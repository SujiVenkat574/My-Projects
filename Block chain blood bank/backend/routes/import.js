const express = require('express');
const router = express.Router();
const DatasetImporter = require('../scripts/importDataset');
const path = require('path');
const multer = require('multer');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: function (req, file, cb) {
    if (file.mimetype === 'text/csv' || path.extname(file.originalname).toLowerCase() === '.csv') {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed!'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Import dataset from uploaded files
router.post('/upload', upload.fields([
  { name: 'donors', maxCount: 1 },
  { name: 'donations', maxCount: 1 },
  { name: 'requests', maxCount: 1 }
]), async (req, res) => {
  try {
    const importer = new DatasetImporter();
    const stats = {
      donors: { processed: 0, created: 0, errors: 0 },
      donations: { processed: 0, created: 0, errors: 0 },
      requests: { processed: 0, created: 0, errors: 0 },
      errors: []
    };

    // Process uploaded files
    if (req.files.donors && req.files.donors[0]) {
      console.log('Processing donors file...');
      const donorStats = await importer.importDonors(req.files.donors[0].path);
      stats.donors = donorStats;
    }

    if (req.files.donations && req.files.donations[0]) {
      console.log('Processing donations file...');
      const donationStats = await importer.importDonations(req.files.donations[0].path);
      stats.donations = donationStats;
    }

    if (req.files.requests && req.files.requests[0]) {
      console.log('Processing requests file...');
      const requestStats = await importer.importRequests(req.files.requests[0].path);
      stats.requests = requestStats;
    }

    // Clean up uploaded files
    Object.values(req.files).forEach(fileArray => {
      fileArray.forEach(file => {
        fs.unlinkSync(file.path);
      });
    });

    res.json({
      success: true,
      message: 'Dataset imported successfully',
      stats: stats
    });

  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({
      success: false,
      message: 'Import failed',
      error: error.message
    });
  }
});

// Import dataset from local files
router.post('/local', async (req, res) => {
  try {
    const { datasetPath } = req.body;
    const fullPath = path.resolve(datasetPath || './Project_datasets');
    
    if (!fs.existsSync(fullPath)) {
      return res.status(400).json({
        success: false,
        message: 'Dataset path does not exist',
        path: fullPath
      });
    }

    const importer = new DatasetImporter();
    const stats = await importer.importDataset(fullPath);

    res.json({
      success: true,
      message: 'Dataset imported successfully',
      stats: stats
    });

  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({
      success: false,
      message: 'Import failed',
      error: error.message
    });
  }
});

// Get import status and statistics
router.get('/status', async (req, res) => {
  try {
    const Donor = require('../models/Donor');
    const Donation = require('../models/Donation');
    const Request = require('../models/Request');

    const [donorCount, donationCount, requestCount] = await Promise.all([
      Donor.countDocuments(),
      Donation.countDocuments(),
      Request.countDocuments()
    ]);

    const recentDonors = await Donor.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('name bloodGroup createdAt');

    const recentDonations = await Donation.find()
      .sort({ donationDate: -1 })
      .limit(5)
      .select('donationId bloodType units donationDate status');

    const recentRequests = await Request.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .select('requestId hospitalName bloodRequirements.status createdAt');

    res.json({
      success: true,
      data: {
        counts: {
          donors: donorCount,
          donations: donationCount,
          requests: requestCount
        },
        recent: {
          donors: recentDonors,
          donations: recentDonations,
          requests: recentRequests
        }
      }
    });

  } catch (error) {
    console.error('Status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get status',
      error: error.message
    });
  }
});

// Validate dataset before import
router.post('/validate', upload.fields([
  { name: 'donors', maxCount: 1 },
  { name: 'donations', maxCount: 1 },
  { name: 'requests', maxCount: 1 }
]), async (req, res) => {
  try {
    const validationResults = {
      donors: { valid: 0, invalid: 0, errors: [] },
      donations: { valid: 0, invalid: 0, errors: [] },
      requests: { valid: 0, invalid: 0, errors: [] }
    };

    const importer = new DatasetImporter();

    // Validate each uploaded file
    if (req.files.donors && req.files.donors[0]) {
      const donorValidation = await importer.validateFile(req.files.donors[0].path, 'donor');
      validationResults.donors = donorValidation;
    }

    if (req.files.donations && req.files.donations[0]) {
      const donationValidation = await importer.validateFile(req.files.donations[0].path, 'donation');
      validationResults.donations = donationValidation;
    }

    if (req.files.requests && req.files.requests[0]) {
      const requestValidation = await importer.validateFile(req.files.requests[0].path, 'request');
      validationResults.requests = requestValidation;
    }

    // Clean up uploaded files
    Object.values(req.files).forEach(fileArray => {
      fileArray.forEach(file => {
        fs.unlinkSync(file.path);
      });
    });

    res.json({
      success: true,
      message: 'Dataset validation completed',
      results: validationResults
    });

  } catch (error) {
    console.error('Validation error:', error);
    res.status(500).json({
      success: false,
      message: 'Validation failed',
      error: error.message
    });
  }
});

// Clear all data
router.delete('/clear', async (req, res) => {
  try {
    const Donor = require('../models/Donor');
    const Donation = require('../models/Donation');
    const Request = require('../models/Request');

    await Promise.all([
      Donor.deleteMany({}),
      Donation.deleteMany({}),
      Request.deleteMany({})
    ]);

    res.json({
      success: true,
      message: 'All data cleared successfully'
    });

  } catch (error) {
    console.error('Clear error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to clear data',
      error: error.message
    });
  }
});

// Export data to CSV
router.get('/export/:type', async (req, res) => {
  try {
    const { type } = req.params;
    const { format = 'csv' } = req.query;

    let data = [];
    let filename = '';

    switch (type) {
      case 'donors':
        const Donor = require('../models/Donor');
        data = await Donor.find().lean();
        filename = 'donors_export.csv';
        break;
      case 'donations':
        const Donation = require('../models/Donation');
        data = await Donation.find().lean();
        filename = 'donations_export.csv';
        break;
      case 'requests':
        const Request = require('../models/Request');
        data = await Request.find().lean();
        filename = 'requests_export.csv';
        break;
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid export type'
        });
    }

    if (format === 'json') {
      res.json({
        success: true,
        data: data,
        count: data.length
      });
    } else {
      // Convert to CSV format
      const csv = convertToCSV(data);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csv);
    }

  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({
      success: false,
      message: 'Export failed',
      error: error.message
    });
  }
});

// Helper function to convert data to CSV
function convertToCSV(data) {
  if (data.length === 0) return '';
  
  const headers = Object.keys(data[0]);
  const csvRows = [headers.join(',')];
  
  for (const row of data) {
    const values = headers.map(header => {
      const value = row[header];
      if (typeof value === 'object' && value !== null) {
        return JSON.stringify(value);
      }
      return value || '';
    });
    csvRows.push(values.join(','));
  }
  
  return csvRows.join('\n');
}

module.exports = router;
