const express = require('express');
const router = express.Router();
const Donor = require('../models/Donor');
const { body, validationResult, query } = require('express-validator');

// Get all donors with pagination and filtering
router.get('/', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('bloodGroup').optional().isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  query('availability').optional().isBoolean(),
  query('city').optional().isString(),
  query('search').optional().isString()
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

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build filter object
    const filter = {};
    
    if (req.query.bloodGroup) {
      filter.bloodGroup = req.query.bloodGroup;
    }
    
    if (req.query.availability !== undefined) {
      filter.availability = req.query.availability === 'true';
    }
    
    if (req.query.city) {
      filter['address.city'] = new RegExp(req.query.city, 'i');
    }
    
    if (req.query.search) {
      filter.$or = [
        { name: new RegExp(req.query.search, 'i') },
        { 'contact.email': new RegExp(req.query.search, 'i') },
        { 'contact.phone': new RegExp(req.query.search, 'i') }
      ];
    }

    const [donors, total] = await Promise.all([
      Donor.find(filter)
        .select('-__v')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Donor.countDocuments(filter)
    ]);

    res.json({
      success: true,
      data: {
        donors,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });

  } catch (error) {
    console.error('Get donors error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donors',
      error: error.message
    });
  }
});

// Get donor by ID
router.get('/:id', async (req, res) => {
  try {
    const donor = await Donor.findOne({ donorId: req.params.id }).select('-__v');
    
    if (!donor) {
      return res.status(404).json({
        success: false,
        message: 'Donor not found'
      });
    }

    res.json({
      success: true,
      data: donor
    });

  } catch (error) {
    console.error('Get donor error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donor',
      error: error.message
    });
  }
});

// Create new donor
router.post('/', [
  body('name').notEmpty().trim().isLength({ min: 2, max: 100 }),
  body('age').isInt({ min: 18, max: 65 }),
  body('gender').isIn(['Male', 'Female', 'Other']),
  body('bloodGroup').isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  body('contact.phone').isMobilePhone(),
  body('contact.email').isEmail(),
  body('address.city').notEmpty().trim()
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

    const donorData = {
      ...req.body,
      donorId: req.body.donorId || `DONOR_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    const donor = new Donor(donorData);
    await donor.save();

    res.status(201).json({
      success: true,
      message: 'Donor created successfully',
      data: donor
    });

  } catch (error) {
    console.error('Create donor error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create donor',
      error: error.message
    });
  }
});

// Update donor
router.put('/:id', [
  body('name').optional().trim().isLength({ min: 2, max: 100 }),
  body('age').optional().isInt({ min: 18, max: 65 }),
  body('gender').optional().isIn(['Male', 'Female', 'Other']),
  body('bloodGroup').optional().isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  body('contact.phone').optional().isMobilePhone(),
  body('contact.email').optional().isEmail(),
  body('availability').optional().isBoolean()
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

    const donor = await Donor.findOneAndUpdate(
      { donorId: req.params.id },
      { ...req.body, updatedAt: new Date() },
      { new: true, runValidators: true }
    );

    if (!donor) {
      return res.status(404).json({
        success: false,
        message: 'Donor not found'
      });
    }

    res.json({
      success: true,
      message: 'Donor updated successfully',
      data: donor
    });

  } catch (error) {
    console.error('Update donor error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update donor',
      error: error.message
    });
  }
});

// Delete donor
router.delete('/:id', async (req, res) => {
  try {
    const donor = await Donor.findOneAndDelete({ donorId: req.params.id });

    if (!donor) {
      return res.status(404).json({
        success: false,
        message: 'Donor not found'
      });
    }

    res.json({
      success: true,
      message: 'Donor deleted successfully'
    });

  } catch (error) {
    console.error('Delete donor error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete donor',
      error: error.message
    });
  }
});

// Get donor statistics
router.get('/:id/stats', async (req, res) => {
  try {
    const donor = await Donor.findOne({ donorId: req.params.id }).select('donationStats');
    
    if (!donor) {
      return res.status(404).json({
        success: false,
        message: 'Donor not found'
      });
    }

    // Get additional statistics from donations
    const Donation = require('../models/Donation');
    const donationStats = await Donation.aggregate([
      { $match: { donorId: req.params.id } },
      {
        $group: {
          _id: null,
          totalDonations: { $sum: 1 },
          totalUnits: { $sum: '$units' },
          avgUnitsPerDonation: { $avg: '$units' },
          lastDonationDate: { $max: '$donationDate' },
          bloodTypes: { $addToSet: '$bloodType' }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        ...donor.donationStats,
        additionalStats: donationStats[0] || {}
      }
    });

  } catch (error) {
    console.error('Get donor stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donor statistics',
      error: error.message
    });
  }
});

// Get donors by blood group
router.get('/blood-group/:bloodGroup', async (req, res) => {
  try {
    const { bloodGroup } = req.params;
    const { availability = true } = req.query;

    const donors = await Donor.find({
      bloodGroup: bloodGroup,
      availability: availability === 'true'
    }).select('-__v').sort({ name: 1 });

    res.json({
      success: true,
      data: donors,
      count: donors.length
    });

  } catch (error) {
    console.error('Get donors by blood group error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donors by blood group',
      error: error.message
    });
  }
});

// Update donor availability
router.patch('/:id/availability', [
  body('availability').isBoolean(),
  body('reason').optional().isString()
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

    const donor = await Donor.findOneAndUpdate(
      { donorId: req.params.id },
      { 
        availability: req.body.availability,
        updatedAt: new Date()
      },
      { new: true }
    );

    if (!donor) {
      return res.status(404).json({
        success: false,
        message: 'Donor not found'
      });
    }

    res.json({
      success: true,
      message: `Donor availability updated to ${req.body.availability}`,
      data: donor
    });

  } catch (error) {
    console.error('Update donor availability error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update donor availability',
      error: error.message
    });
  }
});

module.exports = router;
