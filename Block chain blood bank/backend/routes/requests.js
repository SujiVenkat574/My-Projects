const express = require('express');
const router = express.Router();
const Request = require('../models/Request');
const Donation = require('../models/Donation');
const { authenticate, authorize, requireHospitalMSP } = require('../middleware/auth');
const fabricClient = require('../utils/fabricClient');
const TransactionLog = require('../models/TransactionLog');
const logger = require('../utils/logger');
const { body, validationResult, query } = require('express-validator');

/**
 * POST /api/requests
 * Create a new blood request
 * Protected route - requires hospital authentication
 */
router.post('/', [
  authenticate,
  requireHospitalMSP,
  body('hospitalId').notEmpty().trim(),
  body('hospitalName').notEmpty().trim(),
  body('patientDetails.patientId').notEmpty(),
  body('patientDetails.patientName').notEmpty().trim(),
  body('patientDetails.bloodGroup').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  body('bloodRequirements.bloodType').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  body('bloodRequirements.unitsRequested').isInt({ min: 1, max: 10 }),
  body('bloodRequirements.requiredBy').isISO8601()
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

    // Generate request ID
    const requestId = `REQ_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Create request
    const requestData = {
      ...req.body,
      requestId,
      tracking: {
        ...req.body.tracking,
        createdBy: req.user.userId
      }
    };

    const request = new Request(requestData);
    await request.save();

    logger.info('Blood request created', { requestId, hospitalId: req.body.hospitalId });

    // Call blockchain
    try {
      const args = [
        requestId,
        req.body.hospitalId,
        req.body.bloodRequirements.bloodType,
        req.body.bloodRequirements.unitsRequested,
        req.body.patientDetails.urgency || 'Medium'
      ];

      const result = await fabricClient.submitTransaction('requestBlood', args, req.user.userId, 'org1');

      // Log transaction
      await TransactionLog.create({
        txId: result.txId || requestId,
        type: 'requestBlood',
        payload: requestData,
        timestamp: new Date(),
        createdBy: req.user.userId,
        network: {
          mspId: req.user.mspId,
          channelName: 'bloodchannel',
          chaincodeName: 'bloodcc'
        },
        result: {
          status: result.success ? 'success' : 'error',
          message: result.message || 'Request created',
          data: result.data
        },
        blockchainData: {
          verified: result.success,
          verifiedAt: new Date()
        }
      });

      // Update request with blockchain data
      request.blockchainData = {
        chainTxId: result.txId || requestId,
        verified: result.success,
        verificationDate: new Date()
      };
      await request.save();

    } catch (blockchainError) {
      logger.error('Blockchain transaction failed', blockchainError);
    }

    res.status(201).json({
      success: true,
      message: 'Blood request created successfully',
      data: request
    });

  } catch (error) {
    logger.error('Create request error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create blood request',
      error: error.message
    });
  }
});

/**
 * GET /api/requests
 * Get all blood requests
 */
router.get('/', [
  authenticate,
  query('status').optional().isIn(['Pending', 'Approved', 'Partially_Fulfilled', 'Fulfilled', 'Cancelled', 'Expired']),
  query('bloodType').optional().isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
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
    
    if (req.query.status) {
      filter.status = req.query.status;
    }
    
    if (req.query.bloodType) {
      filter['bloodRequirements.bloodType'] = req.query.bloodType;
    }

    // If hospital role, filter by hospital
    if (req.user.role === 'hospital') {
      filter.hospitalId = req.query.hospitalId || req.user.hospitalId;
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const [requests, total] = await Promise.all([
      Request.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Request.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: {
        requests,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    logger.error('Get requests error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch requests',
      error: error.message
    });
  }
});

/**
 * GET /api/requests/:id
 * Get request by ID
 */
router.get('/:id', authenticate, async (req, res) => {
  try {
    const request = await Request.findOne({ requestId: req.params.id });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found'
      });
    }

    // Check authorization for hospital role
    if (req.user.role === 'hospital' && request.hospitalId !== req.user.hospitalId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: request
    });

  } catch (error) {
    logger.error('Get request error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch request',
      error: error.message
    });
  }
});

/**
 * PUT /api/requests/:id/approve
 * Approve a blood request
 * Protected route - requires admin or manager role
 */
router.put('/:id/approve', [
  authenticate,
  authorize('admin'),
  body('approvalNotes').optional().isString(),
  body('priority').optional().isInt({ min: 1, max: 10 })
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

    const request = await Request.findOne({ requestId: req.params.id });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found'
      });
    }

    if (request.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: 'Only pending requests can be approved'
      });
    }

    await request.approve(
      req.user.userId,
      req.body.approvalNotes,
      req.body.priority || 5
    );

    res.json({
      success: true,
      message: 'Request approved successfully',
      data: request
    });

  } catch (error) {
    logger.error('Approve request error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve request',
      error: error.message
    });
  }
});

/**
 * PUT /api/requests/:id/fulfill
 * Fulfill a blood request by assigning donations
 * Protected route - requires admin or manager role
 */
router.put('/:id/fulfill', [
  authenticate,
  authorize('admin'),
  body('donations').isArray().notEmpty(),
  body('donations.*.donationId').notEmpty(),
  body('donations.*.units').isInt({ min: 1 })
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

    const request = await Request.findOne({ requestId: req.params.id });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found'
      });
    }

    if (request.status !== 'Approved' && request.status !== 'Partially_Fulfilled') {
      return res.status(400).json({
        success: false,
        message: 'Request must be approved before fulfillment'
      });
    }

    // Check availability of donations
    for (const donationReq of req.body.donations) {
      const donation = await Donation.findOne({ donationId: donationReq.donationId });
      
      if (!donation) {
        return res.status(404).json({
          success: false,
          message: `Donation ${donationReq.donationId} not found`
        });
      }

      if (donation.status !== 'Available') {
        return res.status(400).json({
          success: false,
          message: `Donation ${donationReq.donationId} is not available`
        });
      }

      if (donation.bloodType !== request.bloodRequirements.bloodType) {
        return res.status(400).json({
          success: false,
          message: `Blood type mismatch for donation ${donationReq.donationId}`
        });
      }

      // Reserve donation
      await donation.reserve(
        request.hospitalId,
        request.hospitalName,
        req.user.userId
      );

      // Assign donation to request
      await request.assignDonation(
        donationReq.donationId,
        donationReq.units,
        req.user.userId
      );
    }

    await request.save();

    res.json({
      success: true,
      message: 'Request fulfillment updated',
      data: request
    });

  } catch (error) {
    logger.error('Fulfill request error', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fulfill request',
      error: error.message
    });
  }
});

module.exports = router;

