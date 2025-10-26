# Blood Bank Chaincode

A Hyperledger Fabric chaincode implementation for managing blood bank operations using Node.js and the fabric-contract-api.

## 🏗️ Architecture

This chaincode implements a comprehensive blood bank management system with the following key components:

### State Schema

#### 1. Donor Record
```json
{
  "donorId": "DONOR001",
  "name": "John Doe",
  "dob": "1990-01-15",
  "bloodGroup": "A+",
  "contact": "+1234567890",
  "isActive": true,
  "totalDonations": 5,
  "metadata": {
    "createdAt": "2024-01-15T10:00:00Z",
    "createdBy": "Org1MSP",
    "txId": "tx123"
  }
}
```

#### 2. Donation Record
```json
{
  "donationId": "DONATION001",
  "donorId": "DONOR001",
  "bloodType": "A+",
  "units": 1,
  "donationDate": "2024-01-15",
  "expiryDate": "2024-03-15",
  "status": "Available",
  "metadata": {
    "createdAt": "2024-01-15T10:00:00Z",
    "createdBy": "Org1MSP",
    "txId": "tx123"
  }
}
```

#### 3. Request Record
```json
{
  "requestId": "REQUEST001",
  "hospitalId": "HOSPITAL001",
  "bloodType": "A+",
  "unitsNeeded": 2,
  "priority": "High",
  "status": "Fulfilled",
  "matchedDonations": [...],
  "metadata": {
    "createdAt": "2024-01-15T10:00:00Z",
    "createdBy": "Org1MSP",
    "txId": "tx123"
  }
}
```

### Composite Keys

The chaincode uses composite keys for efficient querying:

1. **donationByDonor**: `donationByDonor~donorId~donationId`
   - Enables querying all donations by a specific donor

2. **donationByBloodType**: `donationByBloodType~bloodType~donationId`
   - Enables querying all donations by blood type

## 🔧 Functions

### Core Functions

#### `registerDonor(ctx, donorId, name, dob, bloodGroup, contact)`
- Registers a new donor in the system
- Validates blood group format (A+, A-, B+, B-, AB+, AB-, O+, O-)
- Prevents duplicate donor registration
- Emits `DonorRegistered` event

#### `donateBlood(ctx, donationId, donorId, bloodType, units, donationDate, expiryDate)`
- Records a blood donation
- Validates donor exists and is active
- Ensures expiry date is after donation date
- Updates donor's total donation count
- Emits `BloodDonated` event

#### `requestBlood(ctx, requestId, hospitalId, bloodType, unitsNeeded, priority)`
- Processes blood requests from hospitals
- Matches available blood units by type
- Validates sufficient units are available
- Updates donation status to 'Reserved'
- Emits `BloodRequested` event

#### `verifyTransaction(ctx, txId)`
- Verifies transaction existence and returns full record
- Returns verification status and metadata

### Query Functions

#### `queryDonationsByDonor(ctx, donorId)`
- Returns all donations for a specific donor
- Uses composite key for efficient querying

#### `queryDonationsByBloodType(ctx, bloodType)`
- Returns all donations for a specific blood type
- Uses composite key for efficient querying

#### `getAllDonors(ctx)`
- Returns all registered donors
- Excludes composite key records

#### `getAllDonations(ctx)`
- Returns all blood donations
- Excludes composite key records

## 🧪 Testing

### Running Tests
```bash
# Install dependencies
npm install

# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

### Test Coverage
The test suite covers:
- ✅ Donor registration (success and duplicate error)
- ✅ Blood donation (success and validation errors)
- ✅ Blood requests (success and insufficient units)
- ✅ Transaction verification
- ✅ Query functions
- ✅ Input validation
- ✅ Event emission

### Mock Context
Tests use a comprehensive mock context that simulates:
- State storage operations
- Composite key creation
- Event emission
- Client identity information
- Transaction IDs

## 🚀 Deployment

### Prerequisites
- Node.js 16+
- Hyperledger Fabric 2.x
- Docker and Docker Compose

### Installation
```bash
# Install dependencies
npm install

# Package chaincode
npm run package

# Deploy to network
# (Use your network's deployment scripts)
```

### Network Integration
The chaincode integrates with the blood bank network:
- **Channel**: `bloodchannel`
- **Organizations**: Org1 (Hospital), Org2 (Blood Bank)
- **Events**: Emitted for backend synchronization

## 📊 Events

### DonorRegistered
```json
{
  "donorId": "DONOR001",
  "name": "John Doe",
  "bloodGroup": "A+",
  "timestamp": "2024-01-15T10:00:00Z"
}
```

### BloodDonated
```json
{
  "donationId": "DONATION001",
  "donorId": "DONOR001",
  "bloodType": "A+",
  "units": 1,
  "timestamp": "2024-01-15T10:00:00Z"
}
```

### BloodRequested
```json
{
  "requestId": "REQUEST001",
  "hospitalId": "HOSPITAL001",
  "bloodType": "A+",
  "unitsNeeded": 2,
  "priority": "High",
  "timestamp": "2024-01-15T10:00:00Z"
}
```

## 🔒 Security Features

- **Input Validation**: Comprehensive validation of all inputs
- **Access Control**: MSP-based identity verification
- **Audit Trail**: Complete transaction history with metadata
- **Data Integrity**: Immutable blockchain storage
- **Event Logging**: All operations emit events for monitoring

## 📈 Performance Considerations

- **Composite Keys**: Efficient querying by donor and blood type
- **Batch Operations**: Optimized for multiple record operations
- **State Management**: Minimal state storage with maximum queryability
- **Event Optimization**: Lightweight event payloads

## 🛠️ Development

### Code Structure
```
chaincode-nodejs/
├── index.js              # Main chaincode implementation
├── package.json          # Dependencies and scripts
├── test/
│   ├── BloodBankTest.js  # Comprehensive test suite
│   ├── setup.js          # Test configuration
│   └── mocha.opts        # Mocha options
└── README.md             # Documentation
```

### Adding New Functions
1. Implement the function in `index.js`
2. Add comprehensive tests in `BloodBankTest.js`
3. Update documentation
4. Test with the network

### Error Handling
All functions include:
- Input validation
- State existence checks
- Business logic validation
- Descriptive error messages

## 📝 License

MIT License - see LICENSE file for details.

---

**Built for Blood Bank Management System with ❤️**
