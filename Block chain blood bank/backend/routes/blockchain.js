const express = require('express');
const router = express.Router();
const { Gateway, Wallets } = require('fabric-network');
const path = require('path');
const fs = require('fs');

// Blockchain configuration
const CHANNEL_NAME = 'bloodchannel';
const CHAINCODE_NAME = 'bloodcc';
const MSP_ID_ORG1 = 'Org1MSP';
const MSP_ID_ORG2 = 'Org2MSP';

// Helper function to create gateway
async function createGateway(userId, orgId) {
  const gateway = new Gateway();
  
  const walletPath = path.join(process.cwd(), 'wallet');
  const wallet = await Wallets.newFileSystemWallet(walletPath);
  
  const connectionProfile = path.resolve(__dirname, '../config/connection-org1.json');
  
  const connectionOptions = {
    wallet,
    identity: userId,
    discovery: { enabled: true, asLocalhost: true }
  };
  
  await gateway.connect(connectionProfile, connectionOptions);
  
  return gateway;
}

// Get network status
router.get('/status', async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        channel: CHANNEL_NAME,
        chaincode: CHAINCODE_NAME,
        organizations: [MSP_ID_ORG1, MSP_ID_ORG2],
        status: 'Connected'
      }
    });
  } catch (error) {
    console.error('Blockchain status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get blockchain status',
      error: error.message
    });
  }
});

// Create blood unit on blockchain
router.post('/blood-units', async (req, res) => {
  try {
    const { id, bloodType, rhFactor, donorId, bloodBankId, location, volume } = req.body;
    
    if (!id || !bloodType || !donorId || !bloodBankId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: id, bloodType, donorId, bloodBankId'
      });
    }

    const gateway = await createGateway('admin', 'org1');
    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    const result = await contract.submitTransaction(
      'CreateBloodUnit',
      id,
      bloodType,
      rhFactor || 'Positive',
      donorId,
      bloodBankId,
      location || 'Blood Bank Central',
      volume || 450
    );

    await gateway.disconnect();

    // Update MongoDB with blockchain transaction ID
    const Donation = require('../models/Donation');
    await Donation.findOneAndUpdate(
      { donationId: id },
      {
        'blockchainData.chainTxId': result.toString(),
        'blockchainData.verified': true,
        'blockchainData.verificationDate': new Date()
      }
    );

    res.json({
      success: true,
      message: 'Blood unit created on blockchain',
      data: {
        transactionId: result.toString(),
        bloodUnitId: id
      }
    });

  } catch (error) {
    console.error('Create blood unit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create blood unit on blockchain',
      error: error.message
    });
  }
});

// Query blood units from blockchain
router.get('/blood-units', async (req, res) => {
  try {
    const gateway = await createGateway('admin', 'org1');
    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    const result = await contract.evaluateTransaction('QueryAllBloodUnits');
    const bloodUnits = JSON.parse(result.toString());

    await gateway.disconnect();

    res.json({
      success: true,
      data: bloodUnits
    });

  } catch (error) {
    console.error('Query blood units error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to query blood units from blockchain',
      error: error.message
    });
  }
});

// Query blood unit by ID from blockchain
router.get('/blood-units/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const gateway = await createGateway('admin', 'org1');
    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    const result = await contract.evaluateTransaction('QueryBloodUnit', id);
    const bloodUnit = JSON.parse(result.toString());

    await gateway.disconnect();

    res.json({
      success: true,
      data: bloodUnit
    });

  } catch (error) {
    console.error('Query blood unit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to query blood unit from blockchain',
      error: error.message
    });
  }
});

// Reserve blood unit on blockchain
router.post('/blood-units/:id/reserve', async (req, res) => {
  try {
    const { id } = req.params;
    const { hospitalId } = req.body;
    
    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required field: hospitalId'
      });
    }

    const gateway = await createGateway('admin', 'org1');
    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    const result = await contract.submitTransaction(
      'ReserveBloodUnit',
      id,
      hospitalId
    );

    await gateway.disconnect();

    // Update MongoDB
    const Donation = require('../models/Donation');
    await Donation.findOneAndUpdate(
      { donationId: id },
      {
        status: 'Reserved',
        'reservation.hospitalId': hospitalId,
        'reservation.reservedDate': new Date(),
        'blockchainData.chainTxId': result.toString(),
        'blockchainData.verified': true,
        'blockchainData.verificationDate': new Date()
      }
    );

    res.json({
      success: true,
      message: 'Blood unit reserved on blockchain',
      data: {
        transactionId: result.toString(),
        bloodUnitId: id,
        hospitalId: hospitalId
      }
    });

  } catch (error) {
    console.error('Reserve blood unit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reserve blood unit on blockchain',
      error: error.message
    });
  }
});

// Use blood unit on blockchain
router.post('/blood-units/:id/use', async (req, res) => {
  try {
    const { id } = req.params;
    
    const gateway = await createGateway('admin', 'org1');
    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    const result = await contract.submitTransaction('UseBloodUnit', id);

    await gateway.disconnect();

    // Update MongoDB
    const Donation = require('../models/Donation');
    await Donation.findOneAndUpdate(
      { donationId: id },
      {
        status: 'Transfused',
        'blockchainData.chainTxId': result.toString(),
        'blockchainData.verified': true,
        'blockchainData.verificationDate': new Date()
      }
    );

    res.json({
      success: true,
      message: 'Blood unit marked as used on blockchain',
      data: {
        transactionId: result.toString(),
        bloodUnitId: id
      }
    });

  } catch (error) {
    console.error('Use blood unit error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to use blood unit on blockchain',
      error: error.message
    });
  }
});

// Query blood units by type from blockchain
router.get('/blood-units/type/:bloodType', async (req, res) => {
  try {
    const { bloodType } = req.params;
    
    const gateway = await createGateway('admin', 'org1');
    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    const result = await contract.evaluateTransaction('QueryBloodUnitsByType', bloodType);
    const bloodUnits = JSON.parse(result.toString());

    await gateway.disconnect();

    res.json({
      success: true,
      data: bloodUnits
    });

  } catch (error) {
    console.error('Query blood units by type error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to query blood units by type from blockchain',
      error: error.message
    });
  }
});

// Query blood units by status from blockchain
router.get('/blood-units/status/:status', async (req, res) => {
  try {
    const { status } = req.params;
    
    const gateway = await createGateway('admin', 'org1');
    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    const result = await contract.evaluateTransaction('QueryBloodUnitsByStatus', status);
    const bloodUnits = JSON.parse(result.toString());

    await gateway.disconnect();

    res.json({
      success: true,
      data: bloodUnits
    });

  } catch (error) {
    console.error('Query blood units by status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to query blood units by status from blockchain',
      error: error.message
    });
  }
});

// Sync MongoDB with blockchain
router.post('/sync', async (req, res) => {
  try {
    const Donation = require('../models/Donation');
    const gateway = await createGateway('admin', 'org1');
    const network = await gateway.getNetwork(CHANNEL_NAME);
    const contract = network.getContract(CHAINCODE_NAME);

    // Get all blood units from blockchain
    const result = await contract.evaluateTransaction('QueryAllBloodUnits');
    const blockchainBloodUnits = JSON.parse(result.toString());

    // Get all donations from MongoDB
    const mongoDonations = await Donation.find({}).lean();

    const syncResults = {
      blockchain: blockchainBloodUnits.length,
      mongodb: mongoDonations.length,
      synced: 0,
      errors: []
    };

    // Sync each donation
    for (const donation of mongoDonations) {
      try {
        if (!donation.blockchainData?.verified) {
          // Create on blockchain if not verified
          const result = await contract.submitTransaction(
            'CreateBloodUnit',
            donation.donationId,
            donation.bloodType,
            'Positive', // Default Rh factor
            donation.donorId,
            donation.collectionCenter.name,
            donation.collectionCenter.address,
            donation.units
          );

          // Update MongoDB with blockchain data
          await Donation.findByIdAndUpdate(donation._id, {
            'blockchainData.chainTxId': result.toString(),
            'blockchainData.verified': true,
            'blockchainData.verificationDate': new Date()
          });

          syncResults.synced++;
        }
      } catch (error) {
        syncResults.errors.push({
          donationId: donation.donationId,
          error: error.message
        });
      }
    }

    await gateway.disconnect();

    res.json({
      success: true,
      message: 'Sync completed',
      data: syncResults
    });

  } catch (error) {
    console.error('Sync error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to sync with blockchain',
      error: error.message
    });
  }
});

// Get blockchain transaction history
router.get('/transactions/:donationId', async (req, res) => {
  try {
    const { donationId } = req.params;
    
    const Donation = require('../models/Donation');
    const donation = await Donation.findOne({ donationId: donationId });
    
    if (!donation) {
      return res.status(404).json({
        success: false,
        message: 'Donation not found'
      });
    }

    if (!donation.blockchainData?.chainTxId) {
      return res.status(404).json({
        success: false,
        message: 'No blockchain transaction found for this donation'
      });
    }

    res.json({
      success: true,
      data: {
        donationId: donationId,
        transactionId: donation.blockchainData.chainTxId,
        verified: donation.blockchainData.verified,
        verificationDate: donation.blockchainData.verificationDate,
        blockNumber: donation.blockchainData.blockNumber,
        gasUsed: donation.blockchainData.gasUsed
      }
    });

  } catch (error) {
    console.error('Get transaction history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get transaction history',
      error: error.message
    });
  }
});

module.exports = router;
