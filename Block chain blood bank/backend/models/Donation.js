const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema({
  donationId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  donorId: {
    type: String,
    required: true,
    ref: 'Donor',
    index: true
  },
  bloodType: {
    type: String,
    required: true,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
  },
  units: {
    type: Number,
    required: true,
    min: 1,
    max: 2
  },
  donationDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  expiryDate: {
    type: Date,
    required: true,
    validate: {
      validator: function(v) {
        return v > this.donationDate;
      },
      message: 'Expiry date must be after donation date'
    }
  },
  collectionCenter: {
    name: {
      type: String,
      required: true,
      trim: true
    },
    address: {
      type: String,
      required: true,
      trim: true
    },
    contact: {
      type: String,
      trim: true
    }
  },
  status: {
    type: String,
    enum: ['Collected', 'Tested', 'Available', 'Reserved', 'Transfused', 'Expired', 'Discarded'],
    default: 'Collected'
  },
  testResults: {
    hiv: {
      type: String,
      enum: ['Negative', 'Positive', 'Pending'],
      default: 'Pending'
    },
    hepatitisB: {
      type: String,
      enum: ['Negative', 'Positive', 'Pending'],
      default: 'Pending'
    },
    hepatitisC: {
      type: String,
      enum: ['Negative', 'Positive', 'Pending'],
      default: 'Pending'
    },
    syphilis: {
      type: String,
      enum: ['Negative', 'Positive', 'Pending'],
      default: 'Pending'
    },
    testedDate: Date,
    testedBy: String
  },
  reservation: {
    hospitalId: {
      type: String,
      sparse: true
    },
    hospitalName: {
      type: String,
      sparse: true
    },
    reservedDate: Date,
    reservedBy: String
  },
  transfusion: {
    patientId: {
      type: String,
      sparse: true
    },
    patientName: {
      type: String,
      sparse: true
    },
    hospitalId: {
      type: String,
      sparse: true
    },
    hospitalName: {
      type: String,
      sparse: true
    },
    transfusedDate: Date,
    transfusedBy: String
  },
  blockchainData: {
    chainTxId: {
      type: String,
      sparse: true
    },
    verified: {
      type: Boolean,
      default: false
    },
    verificationDate: Date,
    blockNumber: Number,
    gasUsed: Number
  },
  qualityControl: {
    temperature: {
      type: Number,
      min: 1,
      max: 10
    },
    phLevel: {
      type: Number,
      min: 6.5,
      max: 7.5
    },
    hemoglobin: {
      type: Number,
      min: 12,
      max: 18
    },
    checkedBy: String,
    checkedDate: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes for better query performance
donationSchema.index({ donorId: 1, donationDate: -1 });
donationSchema.index({ bloodType: 1, status: 1 });
donationSchema.index({ bloodType: 1, expiryDate: 1 }); // Compound index for availability queries
donationSchema.index({ donationDate: -1 });
donationSchema.index({ expiryDate: 1 });
donationSchema.index({ 'blockchainData.verified': 1 });
donationSchema.index({ 'blockchainData.chainTxId': 1 }); // Index for blockchain tx lookup
donationSchema.index({ status: 1, bloodType: 1 });
donationSchema.index({ donorId: 1 }); // Explicit donor index

// Virtual for days until expiry
donationSchema.virtual('daysUntilExpiry').get(function() {
  const now = new Date();
  const diffTime = this.expiryDate - now;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for donation age in days
donationSchema.virtual('donationAgeInDays').get(function() {
  const now = new Date();
  const diffTime = now - this.donationDate;
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
});

// Pre-save middleware to update timestamps and validate data
donationSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // Auto-set expiry date if not provided (42 days from donation)
  if (!this.expiryDate) {
    this.expiryDate = new Date(this.donationDate.getTime() + (42 * 24 * 60 * 60 * 1000));
  }
  
  // Check if donation is expired
  if (this.status === 'Available' && new Date() > this.expiryDate) {
    this.status = 'Expired';
  }
  
  next();
});

// Static method to find available donations by blood type
donationSchema.statics.findAvailableByBloodType = function(bloodType) {
  return this.find({
    bloodType: bloodType,
    status: 'Available',
    'blockchainData.verified': true,
    expiryDate: { $gt: new Date() }
  }).sort({ donationDate: -1 });
};

// Static method to find donations by donor
donationSchema.statics.findByDonor = function(donorId) {
  return this.find({ donorId: donorId }).sort({ donationDate: -1 });
};

// Static method to find expired donations
donationSchema.statics.findExpired = function() {
  return this.find({
    status: 'Available',
    expiryDate: { $lt: new Date() }
  });
};

// Instance method to reserve donation
donationSchema.methods.reserve = function(hospitalId, hospitalName, reservedBy) {
  if (this.status !== 'Available') {
    throw new Error('Donation is not available for reservation');
  }
  
  this.status = 'Reserved';
  this.reservation = {
    hospitalId: hospitalId,
    hospitalName: hospitalName,
    reservedDate: new Date(),
    reservedBy: reservedBy
  };
  
  return this.save();
};

// Instance method to mark as transfused
donationSchema.methods.markAsTransfused = function(patientId, patientName, hospitalId, hospitalName, transfusedBy) {
  if (this.status !== 'Reserved') {
    throw new Error('Donation must be reserved before transfusion');
  }
  
  this.status = 'Transfused';
  this.transfusion = {
    patientId: patientId,
    patientName: patientName,
    hospitalId: hospitalId,
    hospitalName: hospitalName,
    transfusedDate: new Date(),
    transfusedBy: transfusedBy
  };
  
  return this.save();
};

// Instance method to update test results
donationSchema.methods.updateTestResults = function(testResults, testedBy) {
  this.testResults = {
    ...this.testResults,
    ...testResults,
    testedDate: new Date(),
    testedBy: testedBy
  };
  
  // If all tests are negative, mark as available
  const allTests = [testResults.hiv, testResults.hepatitisB, testResults.hepatitisC, testResults.syphilis];
  if (allTests.every(test => test === 'Negative')) {
    this.status = 'Available';
  } else if (allTests.some(test => test === 'Positive')) {
    this.status = 'Discarded';
  }
  
  return this.save();
};

module.exports = mongoose.model('Donation', donationSchema);
