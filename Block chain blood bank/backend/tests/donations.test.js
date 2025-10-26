const request = require('supertest');
const express = require('express');
const mongoose = require('mongoose');
const sinon = require('sinon');
const app = require('../app');

// Mock fabric-network
jest.mock('fabric-network');
const { Gateway } = require('fabric-network');

describe('Donations API', () => {
  let mockGateway;
  let mockNetwork;
  let mockContract;

  beforeAll(async () => {
    // Connect to test database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/bloodbank_test');
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  beforeEach(() => {
    // Setup mock gateway
    mockContract = {
      submitTransaction: sinon.stub().resolves(Buffer.from('{"txId":"mock-tx-123"}')),
      evaluateTransaction: sinon.stub().resolves(Buffer.from('[]'))
    };

    mockNetwork = {
      getContract: sinon.stub().returns(mockContract)
    };

    mockGateway = {
      connect: sinon.stub().resolves(),
      getNetwork: sinon.stub().resolves(mockNetwork),
      disconnect: sinon.stub().resolves()
    };

    Gateway.prototype.connect = sinon.stub().resolves();
    Gateway.prototype.getNetwork = sinon.stub().resolves(mockNetwork);
    Gateway.prototype.disconnect = sinon.stub().resolves();
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('POST /api/donations', () => {
    it('should create a donation and call blockchain', async () => {
      const donationData = {
        donationId: 'TEST_DONATION_001',
        donorId: 'TEST_DONOR_001',
        bloodType: 'A+',
        units: 1,
        donationDate: '2024-01-15',
        expiryDate: '2024-02-26'
      };

      const response = await request(app)
        .post('/api/donations')
        .set('Authorization', 'Bearer mock-token')
        .send(donationData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.donationId).toBe('TEST_DONATION_001');
      
      // Verify blockchain was called
      expect(mockContract.submitTransaction.calledOnce).toBe(true);
      expect(mockContract.submitTransaction.calledWith(
        'donateBlood',
        sinon.match.any
      )).toBe(true);
    });

    it('should reject invalid blood type', async () => {
      const donationData = {
        donationId: 'TEST_DONATION_002',
        donorId: 'TEST_DONOR_001',
        bloodType: 'INVALID',
        units: 1,
        donationDate: '2024-01-15',
        expiryDate: '2024-02-26'
      };

      const response = await request(app)
        .post('/api/donations')
        .set('Authorization', 'Bearer mock-token')
        .send(donationData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });

    it('should reject expired donation', async () => {
      const donationData = {
        donationId: 'TEST_DONATION_003',
        donorId: 'TEST_DONOR_001',
        bloodType: 'A+',
        units: 1,
        donationDate: '2024-02-26',
        expiryDate: '2024-01-15' // Expired before donation
      };

      const response = await request(app)
        .post('/api/donations')
        .set('Authorization', 'Bearer mock-token')
        .send(donationData)
        .expect(400);

      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/donations', () => {
    it('should get all donations', async () => {
      const response = await request(app)
        .get('/api/donations')
        .set('Authorization', 'Bearer mock-token')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data.donations)).toBe(true);
    });

    it('should filter by blood type', async () => {
      const response = await request(app)
        .get('/api/donations?bloodType=A+')
        .set('Authorization', 'Bearer mock-token')
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/donations/:id', () => {
    it('should get donation by ID', async () => {
      const response = await request(app)
        .get('/api/donations/TEST_DONATION_001')
        .set('Authorization', 'Bearer mock-token')
        .expect(200);

      expect(response.body.success).toBe(true);
    });

    it('should return 404 for non-existent donation', async () => {
      const response = await request(app)
        .get('/api/donations/NON_EXISTENT')
        .set('Authorization', 'Bearer mock-token')
        .expect(404);

      expect(response.body.success).toBe(false);
    });
  });
});

