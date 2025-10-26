const mongoose = require('mongoose');

const donorSchema = new mongoose.Schema({
  donorId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  age: {
    type: Number,
    required: true,
    min: 18,
    max: 65
  },
  gender: {
    type: String,
    required: true,
    enum: ['Male', 'Female', 'Other']
  },
  bloodGroup: {
    type: String,
    required: true,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
  },
  contact: {
    phone: {
      type: String,
      required: true,
      validate: {
        validator: function(v) {
          return /^\+?[\d\s\-\(\)]+$/.test(v);
      },
      message: 'Invalid phone number format'
      }
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      validate: {
        validator: function(v) {
          return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
        },
        message: 'Invalid email format'
      }
    }
  },
  address: {
    city: {
      type: String,
      required: true,
      trim: true
    },
    state: {
      type: String,
      trim: true
    },
    country: {
      type: String,
      default: 'India',
      trim: true
    },
    postalCode: {
      type: String,
      trim: true
    }
  },
  availability: {
    type: Boolean,
    default: true
  },
  medicalHistory: {
    hasDiabetes: {
      type: Boolean,
      default: false
    },
    hasHypertension: {
      type: Boolean,
      default: false
    },
    hasHeartDisease: {
      type: Boolean,
      default: false
    },
    lastMedicalCheckup: Date
  },
  donationStats: {
    totalDonations: {
      type: Number,
      default: 0
    },
    totalUnitsDonated: {
      type: Number,
      default: 0
    },
    lastDonationDate: Date,
    monthsSinceFirstDonation: {
      type: Number,
      default: 0
    }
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
    verificationDate: Date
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
donorSchema.index({ bloodGroup: 1, availability: 1 });
donorSchema.index({ 'contact.email': 1 });
donorSchema.index({ 'address.city': 1 });
donorSchema.index({ 'blockchainData.verified': 1 });

// Virtual for full address
donorSchema.virtual('fullAddress').get(function() {
  return `${this.address.city}, ${this.address.state || ''}, ${this.address.country}`.replace(/,\s*,/g, ',').replace(/,$/, '');
});

// Pre-save middleware to update timestamps
donorSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// Static method to find available donors by blood group
donorSchema.statics.findAvailableByBloodGroup = function(bloodGroup) {
  return this.find({
    bloodGroup: bloodGroup,
    availability: true,
    'blockchainData.verified': true
  });
};

// Instance method to update donation stats
donorSchema.methods.updateDonationStats = function(unitsDonated) {
  this.donationStats.totalDonations += 1;
  this.donationStats.totalUnitsDonated += unitsDonated;
  this.donationStats.lastDonationDate = new Date();
  return this.save();
};

module.exports = mongoose.model('Donor', donorSchema);
