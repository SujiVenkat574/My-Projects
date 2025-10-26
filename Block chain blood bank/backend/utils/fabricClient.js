const { Gateway, Wallets } = require('fabric-network');
const path = require('path');
const fs = require('fs');
const logger = require('./logger');

const CHANNEL_NAME = process.env.CHANNEL_NAME || 'bloodchannel';
const CHAINCODE_NAME = process.env.CHAINCODE_NAME || 'bloodcc';
const MSP_ID_ORG1 = 'Org1MSP';
const MSP_ID_ORG2 = 'Org2MSP';

// Wallet path - create wallet directory if it doesn't exist
const WALLET_PATH = path.join(process.cwd(), process.env.WALLET_PATH || 'wallet');

class FabricClient {
  constructor() {
    this.connectionProfiles = {
      org1: path.resolve(__dirname, '../config/connection-org1.json'),
      org2: path.resolve(__dirname, '../config/connection-org2.json')
    };
  }

  /**
   * Create or load wallet
   */
  async getWallet() {
    try {
      const wallet = await Wallets.newFileSystemWallet(WALLET_PATH);
      logger.info('Wallet loaded successfully', { walletPath: WALLET_PATH });
      return wallet;
    } catch (error) {
      logger.error('Failed to load wallet', error);
      throw error;
    }
  }

  /**
   * Check if user identity exists in wallet
   */
  async userExists(userId) {
    try {
      const wallet = await this.getWallet();
      const identity = await wallet.get(userId);
      return identity !== undefined;
    } catch (error) {
      logger.error('Failed to check user existence', error);
      return false;
    }
  }

  /**
   * Create gateway connection
   */
  async createGateway(userId, orgId = 'org1') {
    try {
      const gateway = new Gateway();
      const wallet = await this.getWallet();
      const connectionProfile = this.connectionProfiles[orgId];

      // Check if connection profile exists
      if (!fs.existsSync(connectionProfile)) {
        throw new Error(`Connection profile not found: ${connectionProfile}`);
      }

      const connectionOptions = {
        wallet,
        identity: userId,
        discovery: {
          enabled: true,
          asLocalhost: process.env.NODE_ENV !== 'production'
        },
        eventHandlerOptions: {
          commitTimeout: 300,
          strategy: null
        }
      };

      await gateway.connect(connectionProfile, connectionOptions);
      logger.info('Gateway connected successfully', { userId, orgId });

      return gateway;
    } catch (error) {
      logger.error('Failed to create gateway', error);
      throw error;
    }
  }

  /**
   * Get network contract
   */
  async getContract(gateway) {
    try {
      const network = await gateway.getNetwork(CHANNEL_NAME);
      const contract = network.getContract(CHAINCODE_NAME);
      return contract;
    } catch (error) {
      logger.error('Failed to get contract', error);
      throw error;
    }
  }

  /**
   * Submit transaction to blockchain
   */
  async submitTransaction(functionName, args, userId = 'admin', orgId = 'org1') {
    let gateway;
    let result;
    
    try {
      gateway = await this.createGateway(userId, orgId);
      const contract = await this.getContract(gateway);
      
      logger.info('Submitting transaction', { functionName, args });
      
      // Submit transaction
      const buffer = await contract.submitTransaction(functionName, ...args);
      result = buffer.toString();
      
      logger.info('Transaction submitted successfully', { functionName, result });
      
      return {
        success: true,
        data: result,
        txId: result
      };
    } catch (error) {
      logger.error('Transaction submission failed', error);
      return {
        success: false,
        error: error.message
      };
    } finally {
      if (gateway) {
        await gateway.disconnect();
        logger.info('Gateway disconnected');
      }
    }
  }

  /**
   * Evaluate transaction (query only)
   */
  async evaluateTransaction(functionName, args, userId = 'admin', orgId = 'org1') {
    let gateway;
    let result;
    
    try {
      gateway = await this.createGateway(userId, orgId);
      const contract = await this.getContract(gateway);
      
      logger.info('Evaluating transaction', { functionName, args });
      
      // Evaluate transaction
      const buffer = await contract.evaluateTransaction(functionName, ...args);
      result = buffer.toString();
      
      logger.info('Transaction evaluated successfully', { functionName });
      
      return {
        success: true,
        data: JSON.parse(result)
      };
    } catch (error) {
      logger.error('Transaction evaluation failed', error);
      return {
        success: false,
        error: error.message
      };
    } finally {
      if (gateway) {
        await gateway.disconnect();
        logger.info('Gateway disconnected');
      }
    }
  }

  /**
   * Register event listener for chaincode events
   */
  async registerEventListener(userId = 'admin', orgId = 'org1') {
    try {
      const gateway = await this.createGateway(userId, orgId);
      const network = await gateway.getNetwork(CHANNEL_NAME);
      
      // Add event listener for various events
      const listener = async (event) => {
        try {
          const ChaincodeEvent = require('../models/ChaincodeEvent');
          
          const eventData = {
            eventName: event.eventName,
            transactionId: event.transactionId,
            blockNumber: event.blockNumber.low,
            payload: JSON.parse(event.payload.toString()),
            timestamp: new Date(),
            network: {
              channelName: CHANNEL_NAME,
              chaincodeName: CHAINCODE_NAME,
              organization: orgId === 'org1' ? MSP_ID_ORG1 : MSP_ID_ORG2
            },
            processed: false
          };
          
          // Save event to database
          await ChaincodeEvent.create(eventData);
          logger.info('Chaincode event saved', { eventName: event.eventName, txId: event.transactionId });
          
          // Emit event for real-time processing if needed
          // emitter.emit('chaincodeEvent', eventData);
          
        } catch (error) {
          logger.error('Failed to process chaincode event', error);
        }
      };
      
      network.addContractListener(CHAINCODE_NAME, listener);
      logger.info('Event listener registered successfully');
      
      return { gateway, listener };
    } catch (error) {
      logger.error('Failed to register event listener', error);
      throw error;
    }
  }

  /**
   * Get history for a specific key
   */
  async getHistory(key, userId = 'admin', orgId = 'org1') {
    let gateway;
    
    try {
      gateway = await this.createGateway(userId, orgId);
      const network = await gateway.getNetwork(CHANNEL_NAME);
      const contract = network.getContract(CHAINCODE_NAME);
      
      const history = await contract.evaluateTransaction('getHistoryFor', key);
      const historyArray = JSON.parse(history.toString());
      
      return {
        success: true,
        data: historyArray
      };
    } catch (error) {
      logger.error('Failed to get history', error);
      return {
        success: false,
        error: error.message
      };
    } finally {
      if (gateway) {
        await gateway.disconnect();
      }
    }
  }
}

// Singleton instance
const fabricClient = new FabricClient();

module.exports = fabricClient;

