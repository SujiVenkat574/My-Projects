const mongoose = require('mongoose');

const chaincodeEventSchema = new mongoose.Schema({
  eventName: {
    type: String,
    required: true,
    enum: ['DonorRegistered', 'BloodDonated', 'BloodRequested'],
    index: true
  },
  transactionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  blockNumber: {
    type: Number,
    required: true,
    index: true
  },
  payload: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now,
    index: true
  },
  network: {
    channelName: String,
    chaincodeName: String,
    organization: String
  },
  processed: {
    type: Boolean,
    default: false,
    index: true
  },
  processedAt: Date
}, {
  timestamps: true
});

// Indexes for better query performance
chaincodeEventSchema.index({ blockNumber: -1 });
chaincodeEventSchema.index({ eventName: 1, timestamp: -1 });
chaincodeEventSchema.index({ processed: 1, timestamp: -1 });
chaincodeEventSchema.index({ transactionId: 1, unique: true }); // Unique index on transaction ID
chaincodeEventSchema.index({ eventName: 1, processed: 1 }); // For event processing queries

module.exports = mongoose.model('ChaincodeEvent', chaincodeEventSchema);

