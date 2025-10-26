const { expect } = require('chai');
const sinon = require('sinon');
const BloodBankContract = require('../index');

describe('BloodBankContract', () => {
    let contract;
    let mockCtx;
    let mockStub;

    beforeEach(() => {
        contract = new BloodBankContract();
        mockStub = {
            putState: sinon.stub(),
            getState: sinon.stub(),
            createCompositeKey: sinon.stub(),
            getStateByPartialCompositeKey: sinon.stub(),
            setEvent: sinon.stub(),
            getTxID: sinon.stub().returns('tx123'),
            getClientIdentity: sinon.stub().returns({
                getMSPID: sinon.stub().returns('Org1MSP')
            })
        };
        mockCtx = {
            stub: mockStub
        };
    });

    afterEach(() => {
        sinon.restore();
    });

    describe('registerDonor', () => {
        it('should successfully register a new donor', async () => {
            // Arrange
            const donorId = 'DONOR001';
            const name = 'John Doe';
            const dob = '1990-01-15';
            const bloodGroup = 'A+';
            const contact = '+1234567890';
            
            mockStub.getState.withArgs(donorId).returns(null);
            mockStub.createCompositeKey.returns('compositeKey');

            // Act
            const result = await contract.registerDonor(
                mockCtx, donorId, name, dob, bloodGroup, contact
            );

            // Assert
            expect(result).to.equal('Donor registered successfully');
            expect(mockStub.putState.calledOnce).to.be.true;
            expect(mockStub.setEvent.calledWith('DonorRegistered')).to.be.true;
            
            const putStateArgs = mockStub.putState.getCall(0).args;
            expect(putStateArgs[0]).to.equal(donorId);
            
            const donorData = JSON.parse(putStateArgs[1]);
            expect(donorData.donorId).to.equal(donorId);
            expect(donorData.name).to.equal(name);
            expect(donorData.bloodGroup).to.equal(bloodGroup);
            expect(donorData.metadata.createdBy).to.equal('Org1MSP');
            expect(donorData.metadata.txId).to.equal('tx123');
        });

        it('should reject duplicate donor registration', async () => {
            // Arrange
            const donorId = 'DONOR001';
            const name = 'John Doe';
            const dob = '1990-01-15';
            const bloodGroup = 'A+';
            const contact = '+1234567890';
            
            const existingDonor = {
                donorId: donorId,
                name: 'Existing Donor',
                bloodGroup: 'B+'
            };
            
            mockStub.getState.withArgs(donorId).returns(Buffer.from(JSON.stringify(existingDonor)));

            // Act & Assert
            try {
                await contract.registerDonor(mockCtx, donorId, name, dob, bloodGroup, contact);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.equal('Donor with ID DONOR001 already exists');
            }
        });

        it('should validate blood group format', async () => {
            // Arrange
            const donorId = 'DONOR001';
            const name = 'John Doe';
            const dob = '1990-01-15';
            const bloodGroup = 'INVALID';
            const contact = '+1234567890';
            
            mockStub.getState.withArgs(donorId).returns(null);

            // Act & Assert
            try {
                await contract.registerDonor(mockCtx, donorId, name, dob, bloodGroup, contact);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.equal('Invalid blood group format. Must be one of: A+, A-, B+, B-, AB+, AB-, O+, O-');
            }
        });

        it('should validate required fields', async () => {
            // Arrange
            const donorId = '';
            const name = '';
            const dob = '1990-01-15';
            const bloodGroup = 'A+';
            const contact = '+1234567890';

            // Act & Assert
            try {
                await contract.registerDonor(mockCtx, donorId, name, dob, bloodGroup, contact);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.include('All fields are required');
            }
        });
    });

    describe('donateBlood', () => {
        it('should successfully record a blood donation', async () => {
            // Arrange
            const donationId = 'DONATION001';
            const donorId = 'DONOR001';
            const bloodType = 'A+';
            const units = 1;
            const donationDate = '2024-01-15';
            const expiryDate = '2024-03-15';
            
            const existingDonor = {
                donorId: donorId,
                name: 'John Doe',
                bloodGroup: 'A+',
                isActive: true
            };
            
            mockStub.getState.withArgs(donorId).returns(Buffer.from(JSON.stringify(existingDonor)));
            mockStub.getState.withArgs(donationId).returns(null);
            mockStub.createCompositeKey.returns('compositeKey');

            // Act
            const result = await contract.donateBlood(
                mockCtx, donationId, donorId, bloodType, units, donationDate, expiryDate
            );

            // Assert
            expect(result).to.equal('Blood donation recorded successfully');
            expect(mockStub.putState.calledTwice).to.be.true;
            expect(mockStub.setEvent.calledWith('BloodDonated')).to.be.true;
            
            const putStateCalls = mockStub.putState.getCalls();
            expect(putStateCalls[0].args[0]).to.equal(donationId);
            
            const donationData = JSON.parse(putStateCalls[0].args[1]);
            expect(donationData.donationId).to.equal(donationId);
            expect(donationData.donorId).to.equal(donorId);
            expect(donationData.bloodType).to.equal(bloodType);
            expect(donationData.status).to.equal('Available');
        });

        it('should reject donation from inactive donor', async () => {
            // Arrange
            const donationId = 'DONATION001';
            const donorId = 'DONOR001';
            const bloodType = 'A+';
            const units = 1;
            const donationDate = '2024-01-15';
            const expiryDate = '2024-03-15';
            
            const inactiveDonor = {
                donorId: donorId,
                name: 'John Doe',
                bloodGroup: 'A+',
                isActive: false
            };
            
            mockStub.getState.withArgs(donorId).returns(Buffer.from(JSON.stringify(inactiveDonor)));

            // Act & Assert
            try {
                await contract.donateBlood(mockCtx, donationId, donorId, bloodType, units, donationDate, expiryDate);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.equal('Donor DONOR001 is not active');
            }
        });

        it('should reject expired donation', async () => {
            // Arrange
            const donationId = 'DONATION001';
            const donorId = 'DONOR001';
            const bloodType = 'A+';
            const units = 1;
            const donationDate = '2024-01-15';
            const expiryDate = '2023-12-15'; // Expired date
            
            const existingDonor = {
                donorId: donorId,
                name: 'John Doe',
                bloodGroup: 'A+',
                isActive: true
            };
            
            mockStub.getState.withArgs(donorId).returns(Buffer.from(JSON.stringify(existingDonor)));

            // Act & Assert
            try {
                await contract.donateBlood(mockCtx, donationId, donorId, bloodType, units, donationDate, expiryDate);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.equal('Expiry date must be after donation date');
            }
        });

        it('should reject duplicate donation ID', async () => {
            // Arrange
            const donationId = 'DONATION001';
            const donorId = 'DONOR001';
            const bloodType = 'A+';
            const units = 1;
            const donationDate = '2024-01-15';
            const expiryDate = '2024-03-15';
            
            const existingDonation = {
                donationId: donationId,
                donorId: donorId,
                bloodType: bloodType
            };
            
            mockStub.getState.withArgs(donationId).returns(Buffer.from(JSON.stringify(existingDonation)));

            // Act & Assert
            try {
                await contract.donateBlood(mockCtx, donationId, donorId, bloodType, units, donationDate, expiryDate);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.equal('Donation with ID DONATION001 already exists');
            }
        });
    });

    describe('requestBlood', () => {
        beforeEach(() => {
            // Mock available blood units
            const availableBlood = [
                {
                    donationId: 'DONATION001',
                    bloodType: 'A+',
                    units: 1,
                    status: 'Available',
                    expiryDate: '2024-03-15'
                },
                {
                    donationId: 'DONATION002',
                    bloodType: 'A+',
                    units: 1,
                    status: 'Available',
                    expiryDate: '2024-03-20'
                }
            ];

            mockStub.getStateByPartialCompositeKey.returns({
                next: sinon.stub().onCall(0).returns({
                    value: Buffer.from(JSON.stringify(availableBlood[0]))
                }).onCall(1).returns({
                    value: Buffer.from(JSON.stringify(availableBlood[1]))
                }).onCall(2).returns(null)
            });
        });

        it('should successfully process blood request with sufficient units', async () => {
            // Arrange
            const requestId = 'REQUEST001';
            const hospitalId = 'HOSPITAL001';
            const bloodType = 'A+';
            const unitsNeeded = 2;
            const priority = 'High';
            
            mockStub.getState.withArgs(requestId).returns(null);

            // Act
            const result = await contract.requestBlood(
                mockCtx, requestId, hospitalId, bloodType, unitsNeeded, priority
            );

            // Assert
            expect(result).to.equal('Blood request processed successfully');
            expect(mockStub.putState.called).to.be.true;
            expect(mockStub.setEvent.calledWith('BloodRequested')).to.be.true;
        });

        it('should fail when insufficient blood units available', async () => {
            // Arrange
            const requestId = 'REQUEST001';
            const hospitalId = 'HOSPITAL001';
            const bloodType = 'A+';
            const unitsNeeded = 5; // More than available
            const priority = 'High';
            
            mockStub.getState.withArgs(requestId).returns(null);
            
            // Mock no available blood
            mockStub.getStateByPartialCompositeKey.returns({
                next: sinon.stub().returns(null)
            });

            // Act & Assert
            try {
                await contract.requestBlood(mockCtx, requestId, hospitalId, bloodType, unitsNeeded, priority);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.equal('Insufficient blood units available. Requested: 5, Available: 0');
            }
        });

        it('should reject duplicate request ID', async () => {
            // Arrange
            const requestId = 'REQUEST001';
            const hospitalId = 'HOSPITAL001';
            const bloodType = 'A+';
            const unitsNeeded = 1;
            const priority = 'High';
            
            const existingRequest = {
                requestId: requestId,
                hospitalId: hospitalId,
                status: 'Pending'
            };
            
            mockStub.getState.withArgs(requestId).returns(Buffer.from(JSON.stringify(existingRequest)));

            // Act & Assert
            try {
                await contract.requestBlood(mockCtx, requestId, hospitalId, bloodType, unitsNeeded, priority);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.equal('Request with ID REQUEST001 already exists');
            }
        });

        it('should validate priority levels', async () => {
            // Arrange
            const requestId = 'REQUEST001';
            const hospitalId = 'HOSPITAL001';
            const bloodType = 'A+';
            const unitsNeeded = 1;
            const priority = 'InvalidPriority';
            
            mockStub.getState.withArgs(requestId).returns(null);

            // Act & Assert
            try {
                await contract.requestBlood(mockCtx, requestId, hospitalId, bloodType, unitsNeeded, priority);
                expect.fail('Expected error to be thrown');
            } catch (error) {
                expect(error.message).to.equal('Invalid priority. Must be one of: Low, Medium, High, Critical');
            }
        });
    });

    describe('verifyTransaction', () => {
        it('should return transaction details and verification status', async () => {
            // Arrange
            const txId = 'tx123';
            const mockTransaction = {
                txId: txId,
                type: 'donation',
                data: {
                    donationId: 'DONATION001',
                    donorId: 'DONOR001',
                    bloodType: 'A+',
                    units: 1
                },
                metadata: {
                    createdAt: '2024-01-15T10:00:00Z',
                    createdBy: 'Org1MSP',
                    txId: txId
                }
            };
            
            mockStub.getState.withArgs(txId).returns(Buffer.from(JSON.stringify(mockTransaction)));

            // Act
            const result = await contract.verifyTransaction(mockCtx, txId);

            // Assert
            expect(result).to.be.an('object');
            expect(result.txId).to.equal(txId);
            expect(result.verified).to.be.true;
            expect(result.data).to.deep.equal(mockTransaction.data);
            expect(result.metadata).to.deep.equal(mockTransaction.metadata);
        });

        it('should return not found for non-existent transaction', async () => {
            // Arrange
            const txId = 'nonexistent';
            mockStub.getState.withArgs(txId).returns(null);

            // Act
            const result = await contract.verifyTransaction(mockCtx, txId);

            // Assert
            expect(result).to.be.an('object');
            expect(result.txId).to.equal(txId);
            expect(result.verified).to.be.false;
            expect(result.error).to.equal('Transaction not found');
        });
    });

    describe('queryDonationsByDonor', () => {
        it('should return donations for a specific donor', async () => {
            // Arrange
            const donorId = 'DONOR001';
            const mockDonations = [
                {
                    donationId: 'DONATION001',
                    donorId: donorId,
                    bloodType: 'A+',
                    status: 'Available'
                },
                {
                    donationId: 'DONATION002',
                    donorId: donorId,
                    bloodType: 'A+',
                    status: 'Used'
                }
            ];

            mockStub.getStateByPartialCompositeKey.returns({
                next: sinon.stub()
                    .onCall(0).returns({ value: Buffer.from(JSON.stringify(mockDonations[0])) })
                    .onCall(1).returns({ value: Buffer.from(JSON.stringify(mockDonations[1])) })
                    .onCall(2).returns(null)
            });

            // Act
            const result = await contract.queryDonationsByDonor(mockCtx, donorId);

            // Assert
            expect(result).to.be.an('array');
            expect(result).to.have.lengthOf(2);
            expect(result[0].donorId).to.equal(donorId);
            expect(result[1].donorId).to.equal(donorId);
        });
    });

    describe('queryDonationsByBloodType', () => {
        it('should return donations for a specific blood type', async () => {
            // Arrange
            const bloodType = 'A+';
            const mockDonations = [
                {
                    donationId: 'DONATION001',
                    bloodType: bloodType,
                    status: 'Available'
                }
            ];

            mockStub.getStateByPartialCompositeKey.returns({
                next: sinon.stub()
                    .onCall(0).returns({ value: Buffer.from(JSON.stringify(mockDonations[0])) })
                    .onCall(1).returns(null)
            });

            // Act
            const result = await contract.queryDonationsByBloodType(mockCtx, bloodType);

            // Assert
            expect(result).to.be.an('array');
            expect(result).to.have.lengthOf(1);
            expect(result[0].bloodType).to.equal(bloodType);
        });
    });
});
