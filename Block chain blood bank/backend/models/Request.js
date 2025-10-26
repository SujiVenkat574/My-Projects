const mongoose = require('mongoose');

const requestSchema = new mongoose.Schema({
  requestId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  hospitalId: {
    type: String,
    required: true,
    index: true
  },
  hospitalName: {
    type: String,
    required: true,
    trim: true
  },
  patientDetails: {
    patientId: {
      type: String,
      required: true
    },
    patientName: {
      type: String,
      required: true,
      trim: true
    },
    age: {
      type: Number,
      required: true,
      min: 0,
      max: 120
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
    medicalRecordNumber: String,
    diagnosis: String,
    urgency: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium'
    }
  },
  bloodRequirements: {
    bloodType: {
      type: String,
      required: true,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
    },
    unitsRequested: {
      type: Number,
      required: true,
      min: 1,
      max: 10
    },
    unitsFulfilled: {
      type: Number,
      default: 0
    },
    requiredBy: {
      type: Date,
      required: true
    },
    specialRequirements: {
      type: String,
      trim: true
    }
  },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Partially_Fulfilled', 'Fulfilled', 'Cancelled', 'Expired'],
    default: 'Pending'
  },
  approval: {
    approvedBy: String,
    approvedDate: Date,
    approvalNotes: String,
    priority: {
      type: Number,
      min: 1,
      max: 10,
      default: 5
    }
  },
  fulfillment: {
    assignedDonations: [{
      donationId: {
        type: String,
        ref: 'Donation'
      },
      units: Number,
      assignedDate: Date,
      assignedBy: String
    }],
    fulfillmentDate: Date,
    fulfilledBy: String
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
    blockNumber: Number
  },
  tracking: {
    createdBy: {
      type: String,
      required: true
    },
    lastUpdatedBy: String,
    lastUpdatedDate: {
      type: Date,
      default: Date.now
    },
    notes: [{
      note: String,
      addedBy: String,
      addedDate: {
        type: Date,
        default: Date.now
      }
    }]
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
requestSchema.index({ hospitalId: 1, status: 1 });
requestSchema.index({ 'patientDetails.bloodGroup': 1, status: 1 });
requestSchema.index({ 'bloodRequirements.bloodType': 1, status: 1 });
requestSchema.index({ 'bloodRequirements.requiredBy': 1 });
requestSchema.index({ status: 1, 'approval.priority': -1 });
requestSchema.index({ 'blockchainData.verified': 1 });

// Virtual for fulfillment percentage
requestSchema.virtual('fulfillmentPercentage').get(function() {
  if (this.bloodRequirements.unitsRequested === 0) return 0;
  return Math.round((this.bloodRequirements.unitsFulfilled / this.bloodRequirements.unitsRequested) * 100);
});

// Virtual for days until required
requestSchema.virtual('daysUntilRequired').get(function() {
  const now = new Date();
  const diffTime = this.bloodRequirements.requiredBy - now;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for request age in days
requestSchema.virtual('requestAgeInDays').get(function() {
  const now = new Date();
  const diffTime = now - this.createdAt;
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
});

// Pre-save middleware to update timestamps and validate data
requestSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  this.tracking.lastUpdatedDate = new Date();
  
  // Check if request is expired
  if (this.status === 'Pending' && new Date() > this.bloodRequirements.requiredBy) {
    this.status = 'Expired';
  }
  
  // Calculate units fulfilled
  if (this.fulfillment.assignedDonations.length > 0) {
    this.bloodRequirements.unitsFulfilled = this.fulfillment.assignedDonations.reduce((total, donation) => {
      return total + donation.units;
    }, 0);
    
    // Update status based on fulfillment
    if (this.bloodRequirements.unitsFulfilled >= this.bloodRequirements.unitsRequested) {
      this.status = 'Fulfilled';
      this.fulfillment.fulfillmentDate = new Date();
    } else if (this.bloodRequirements.unitsFulfilled > 0) {
      this.status = 'Partially_Fulfilled';
    }
  }
  
  next();
});

// Static method to find requests by blood type and status
requestSchema.statics.findByBloodTypeAndStatus = function(bloodType, status) {
  return this.find({
    'bloodRequirements.bloodType': bloodType,
    status: status
  }).sort({ 'approval.priority': -1, createdAt: 1 });
};

// Static method to find urgent requests
requestSchema.statics.findUrgent = function() {
  return this.find({
    'patientDetails.urgency': { $in: ['High', 'Critical'] },
    status: { $in: ['Pending', 'Approved'] }
  }).sort({ 'approval.priority': -1, 'bloodRequirements.requiredBy': 1 });
};

// Static method to find requests by hospital
requestSchema.statics.findByHospital = function(hospitalId) {
  return this.find({ hospitalId: hospitalId }).sort({ createdAt: -1 });
};

// Instance method to approve request
requestSchema.methods.approve = function(approvedBy, approvalNotes, priority = 5) {
  if (this.status !== 'Pending') {
    throw new Error('Only pending requests can be approved');
  }
  
  this.status = 'Approved';
  this.approval = {
    approvedBy: approvedBy,
    approvedDate: new Date(),
    approvalNotes: approvalNotes,
    priority: priority
  };
  
  this.tracking.lastUpdatedBy = approvedBy;
  
  return this.save();
};

// Instance method to assign donation
requestSchema.methods.assignDonation = function(donationId, units, assignedBy) {
  if (this.status !== 'Approved' && this.status !== 'Partially_Fulfilled') {
    throw new Error('Request must be approved before assigning donations');
  }
  
  if (this.bloodRequirements.unitsFulfilled + units > this.bloodRequirements.unitsRequested) {
    throw new Error('Cannot assign more units than requested');
  }
  
  this.fulfillment.assignedDonations.push({
    donationId: donationId,
    units: units,
    assignedDate: new Date(),
    assignedBy: assignedBy
  });
  
  this.tracking.lastUpdatedBy = assignedBy;
  
  return this.save();
};

// Instance method to add note
requestSchema.methods.addNote = function(note, addedBy) {
  this.tracking.notes.push({
    note: note,
    addedBy: addedBy,
    addedDate: new Date()
  });
  
  this.tracking.lastUpdatedBy = addedBy;
  
  return this.save();
};

// Instance method to cancel request
requestSchema.methods.cancel = function(cancelledBy, reason) {
  if (this.status === 'Fulfilled') {
    throw new Error('Cannot cancel a fulfilled request');
  }
  
  this.status = 'Cancelled';
  this.addNote(`Request cancelled: ${reason}`, cancelledBy);
  
  return this.save();
};

module.exports = mongoose.model('Request', requestSchema);
