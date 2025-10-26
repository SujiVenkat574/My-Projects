const fabricClient = require('../utils/fabricClient');
const ChaincodeEvent = require('../models/ChaincodeEvent');
const logger = require('../utils/logger');

class EventListenerService {
  constructor() {
    this.isListening = false;
    this.listeners = [];
  }

  /**
   * Start listening to chaincode events
   */
  async startListening() {
    if (this.isListening) {
      logger.warn('Event listener is already running');
      return;
    }

    try {
      logger.info('Starting chaincode event listener...');

      // Register event listener for Org1
      const { gateway: gateway1, listener: listener1 } = await fabricClient.registerEventListener('admin', 'org1');
      this.listeners.push({ gateway: gateway1, listener: listener1 });
      
      // Register event listener for Org2 (if needed)
      // const { gateway: gateway2, listener: listener2 } = await fabricClient.registerEventListener('admin', 'org2');
      // this.listeners.push({ gateway: gateway2, listener: listener2 });

      this.isListening = true;
      logger.info('Event listener started successfully');
    } catch (error) {
      logger.error('Failed to start event listener', error);
      throw error;
    }
  }

  /**
   * Stop listening to chaincode events
   */
  async stopListening() {
    if (!this.isListening) {
      logger.warn('Event listener is not running');
      return;
    }

    try {
      logger.info('Stopping chaincode event listener...');

      // Disconnect all listeners
      for (const { gateway } of this.listeners) {
        await gateway.disconnect();
      }

      this.listeners = [];
      this.isListening = false;
      logger.info('Event listener stopped successfully');
    } catch (error) {
      logger.error('Failed to stop event listener', error);
      throw error;
    }
  }

  /**
   * Process unprocessed events
   */
  async processUnprocessedEvents() {
    try {
      const unprocessedEvents = await ChaincodeEvent.find({ processed: false })
        .sort({ blockNumber: 1 })
        .limit(100);

      logger.info(`Processing ${unprocessedEvents.length} unprocessed events`);

      for (const event of unprocessedEvents) {
        try {
          await this.processEvent(event);
          event.processed = true;
          event.processedAt = new Date();
          await event.save();
        } catch (error) {
          logger.error(`Failed to process event ${event._id}`, error);
        }
      }
    } catch (error) {
      logger.error('Failed to process unprocessed events', error);
    }
  }

  /**
   * Process a single event
   */
  async processEvent(event) {
    try {
      logger.info('Processing event', { eventName: event.eventName, txId: event.transactionId });

      switch (event.eventName) {
        case 'DonorRegistered':
          await this.handleDonorRegistered(event);
          break;
        case 'BloodDonated':
          await this.handleBloodDonated(event);
          break;
        case 'BloodRequested':
          await this.handleBloodRequested(event);
          break;
        default:
          logger.warn('Unknown event type', { eventName: event.eventName });
      }
    } catch (error) {
      logger.error('Failed to process event', error);
      throw error;
    }
  }

  /**
   * Handle DonorRegistered event
   */
  async handleDonorRegistered(event) {
    const Donor = require('../models/Donor');
    const payload = event.payload;

    try {
      const donor = await Donor.findOne({ donorId: payload.donorId });
      if (donor) {
        donor.blockchainData = {
          ...donor.blockchainData,
          verified: true,
          verificationDate: new Date()
        };
        await donor.save();
        logger.info('Donor blockchain data updated', { donorId: payload.donorId });
      }
    } catch (error) {
      logger.error('Failed to handle DonorRegistered event', error);
    }
  }

  /**
   * Handle BloodDonated event
   */
  async handleBloodDonated(event) {
    const Donation = require('../models/Donation');
    const payload = event.payload;

    try {
      const donation = await Donation.findOne({ donationId: payload.donationId });
      if (donation) {
        donation.blockchainData = {
          ...donation.blockchainData,
          chainTxId: event.transactionId,
          verified: true,
          verificationDate: new Date(),
          blockNumber: event.blockNumber
        };
        await donation.save();
        logger.info('Donation blockchain data updated', { donationId: payload.donationId });
      }
    } catch (error) {
      logger.error('Failed to handle BloodDonated event', error);
    }
  }

  /**
   * Handle BloodRequested event
   */
  async handleBloodRequested(event) {
    const Request = require('../models/Request');
    const payload = event.payload;

    try {
      const request = await Request.findOne({ requestId: payload.requestId });
      if (request) {
        request.blockchainData = {
          ...request.blockchainData,
          chainTxId: event.transactionId,
          verified: true,
          verificationDate: new Date(),
          blockNumber: event.blockNumber
        };
        await request.save();
        logger.info('Request blockchain data updated', { requestId: payload.requestId });
      }
    } catch (error) {
      logger.error('Failed to handle BloodRequested event', error);
    }
  }

  /**
   * Get event statistics
   */
  async getEventStatistics() {
    try {
      const stats = await ChaincodeEvent.aggregate([
        {
          $group: {
            _id: '$eventName',
            count: { $sum: 1 },
            processed: {
              $sum: { $cond: [{ $eq: ['$processed', true] }, 1, 0] }
            },
            unprocessed: {
              $sum: { $cond: [{ $eq: ['$processed', false] }, 1, 0] }
            }
          }
        }
      ]);

      return stats;
    } catch (error) {
      logger.error('Failed to get event statistics', error);
      throw error;
    }
  }
}

// Singleton instance
const eventListenerService = new EventListenerService();

module.exports = eventListenerService;

