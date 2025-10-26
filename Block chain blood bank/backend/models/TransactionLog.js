const mongoose = require('mongoose');

const transactionLogSchema = new mongoose.Schema({
  txId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  type: {
    type: String,
    required: true,
    enum: ['registerDonor', 'donateBlood', 'requestBlood', 'verifyTransaction'],
    index: true
  },
  payload: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  createdBy: {
    type: String,
    required: true,
    index: true
  },
  network: {
    mspId: String,
    channelName: String,
    chaincodeName: String
  },
  result: {
    status: {
      type: String,
      enum: ['success', 'error'],
      required: true
    },
    message: String,
    data: mongoose.Schema.Types.Mixed,
    error: String
  },
  blockchainData: {
    chainTxId: String,
    blockNumber: Number,
    verified: {
      type: Boolean,
      default: false
    },
    verifiedAt: Date
  }
}, {
  timestamps: true
});

// Indexes for better query performance
transactionLogSchema.index({ timestamp: -1 });
transactionLogSchema.index({ type: 1, timestamp: -1 });
transactionLogSchema.index({ createdBy: 1, timestamp: -1 });
transactionLogSchema.index({ 'blockchainData.verified': 1 });
transactionLogSchema.index({ 'blockchainData.chainTxId': 1, unique: true, sparse: true });
transactionLogSchema.index({ txId: 1, unique: true }); // Unique index on txId

module.exports = mongoose.model('TransactionLog', transactionLogSchema);

