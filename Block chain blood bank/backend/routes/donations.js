const express = require('express');
const router = express.Router();
const Donation = require('../models/Donation');
const Donor = require('../models/Donor');
const { authenticate, authorize, requireDonorMSP } = require('../middleware/auth');
const fabricClient = require('../utils/fabricClient');
const TransactionLog = require('../models/TransactionLog');
const logger = require('../utils/logger');
const { body, validationResult, query } = require('express-validator');

/**
 * POST /api/donations
 * Create a new blood donation
 * Protected route - requires donor authentication
 */
router.post('/', [
  authenticate,
  requireDonorMSP,
  body('donationId').notEmpty(),
  body('donorId').notEmpty(),
  body('bloodType').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  body('units').isInt({ min: 1, max: 2 }),
  body('donationDate').isISO8601(),
  body('expiryDate').isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    // Create donation
    const donation = new Donation(req.body);
    await donation.save();

    logger.info('Donation created', { donationId: req.body.donationId, donorId: req.body.donorId });

    // Call blockchain
    try {
      const args = [
        req.body.donationId,
        req.body.donorId,
        req.body.bloodType,
        req.body.units.toString(),
        req.body.donationDate,
        req.body.expiryDate
      ];

      const result = await fabricClient.submitTransaction('donateBlood', args, req.user.userId, 'org1');

      // Log transaction
      await TransactionLog.create({
        txId: result.txId || req.body.donationId,
        type: 'donateBlood',
        payload: req.body,
        timestamp: new Date(),
        createdBy: req.user.userId,
        network: {
          mspId: req.user.mspId,
          channelName: 'bloodchannel',
          chaincodeName: 'bloodcc'
        },
        result: {
          status: result.success ? 'success' : 'error',
          message: result.message || 'Donation created',
          data: result.data
        },
        blockchainData: {
          verified: result.success,
          verifiedAt: new Date()
        }
      });

      // Update donation with blockchain data
      donation.blockchainData = {
        chainTxId: result.txId || req.body.donationId,
        verified: result.success,
        verificationDate: new Date()
      };
      await donation.save();

      // Update donor stats
      const donor = await Donor.findOne({ donorId: req.body.donorId });
      if (donor) {
        await donor.updateDonationStats(req.body.units);
      }

    } catch (blockchainError) {
      logger.error('Blockchain transaction failed', blockchainError);
    }

    res.status(201).json({
      success: true,
      message: 'Donation created successfully',
      data: donation
    });

  } catch (error) {
    logger.error('Create donation error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create donation',
      error: error.message
    });
  }
});

/**
 * GET /api/donations
 * Get all donations with filtering
 */
router.get('/', [
  authenticate,
  query('bloodType').optional().isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  query('status').optional().isIn(['Collected', 'Tested', 'Available', 'Reserved', 'Transfused', 'Expired', 'Discarded']),
  query('donorId').optional().isString(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const filter = {};
    
    if (req.query.bloodType) {
      filter.bloodType = req.query.bloodType;
    }
    
    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.donorId) {
      filter.donorId = req.query.donorId;
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const [donations, total] = await Promise.all([
      Donation.find(filter)
        .sort({ donationDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Donation.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: {
        donations,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    logger.error('Get donations error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donations',
      error: error.message
    });
  }
});

/**
 * GET /api/donations/:id
 * Get donation by ID
 */
router.get('/:id', authenticate, async (req, res) => {
  try {
    const donation = await Donation.findOne({ donationId: req.params.id });

    if (!donation) {
      return res.status(404).json({
        success: false,
        message: 'Donation not found'
      });
    }

    // Check authorization for donor role
    if (req.user.role === 'donor' && donation.donorId !== req.user.donorId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: donation
    });

  } catch (error) {
    logger.error('Get donation error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donation',
      error: error.message
    });
  }
});

/**
 * GET /api/donations/donor/:donorId
 * Get donations by donor ID
 */
router.get('/donor/:donorId', authenticate, async (req, res) => {
  try {
    const donations = await Donation.findByDonor(req.params.donorId);

    res.json({
      success: true,
      data: donations,
      count: donations.length
    });

  } catch (error) {
    logger.error('Get donations by donor error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donations by donor',
      error: error.message
    });
  }
});

/**
 * GET /api/donations/blood-type/:bloodType
 * Get donations by blood type
 */
router.get('/blood-type/:bloodType', authenticate, async (req, res) => {
  try {
    const donations = await Donation.findAvailableByBloodType(req.params.bloodType);

    res.json({
      success: true,
      data: donations,
      count: donations.length
    });

  } catch (error) {
    logger.error('Get donations by blood type error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donations by blood type',
      error: error.message
    });
  }
});

/**
 * PUT /api/donations/:id/status
 * Update donation status
 * Protected route - requires admin or manager role
 */
router.put('/:id/status', [
  authenticate,
  authorize('admin'),
  body('status').isIn(['Collected', 'Tested', 'Available', 'Reserved', 'Transfused', 'Expired', 'Discarded'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const donation = await Donation.findOne({ donationId: req.params.id });

    if (!donation) {
      return res.status(404).json({
        success: false,
        message: 'Donation not found'
      });
    }

    donation.status = req.body.status;
    donation.updatedAt = new Date();
    await donation.save();

    res.json({
      success: true,
      message: 'Donation status updated successfully',
      data: donation
    });

  } catch (error) {
    logger.error('Update donation status error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update donation status',
      error: error.message
    });
  }
});

module.exports = router;

