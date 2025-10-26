# Stages 5 & 6 Implementation Summary

## Stage 5: MongoDB Schema with Blockchain Integration

### Enhanced Models

#### 1. Donor Model (`backend/models/Donor.js`)
**Indexes Added:**
- `{ bloodGroup: 1, availability: 1 }` - For filtering available donors by blood type
- `{ 'blockchainData.verified': 1 }` - For verified donor queries
- `{ donorId: 1, unique: true }` - Primary key index

**Fields:**
- `donorId`, `name`, `age`, `gender`, `bloodGroup`
- `contact` (phone, email)
- `address` (city, state, country, postalCode)
- `availability` (Boolean)
- `blockchainData` (chainTxId, verified, verificationDate)

#### 2. Donation Model (`backend/models/Donation.js`)
**Indexes Added:**
- `{ bloodType: 1, expiryDate: 1 }` - **Compound index for availability queries**
- `{ donorId: 1 }` - **Explicit donor index**
- `{ 'blockchainData.chainTxId': 1 }` - **Index for blockchain tx lookup**

**Fields:**
- `donationId`, `donorId`, `bloodType`, `units` (0.5-2)
- `donationDate`, `expiryDate`
- `chainTxId` (stored in blockchainData)
- `status` (Available, Reserved, Transfused, Expired)
- `verified` (in blockchainData)

#### 3. Request Model (`backend/models/Request.js`)
**Indexes:**
- `{ hospitalId: 1, status: 1 }`
- `{ 'bloodRequirements.bloodType': 1, status: 1 }`
- `{ 'blockchainData.verified': 1 }`

**Fields:**
- `requestId`, `hospitalId`, `hospitalName`
- `patientDetails` (patientId, name, age, gender, bloodGroup)
- `bloodRequirements` (bloodType, unitsRequested, unitsFulfilled)
- `status` (Pending, Approved, Fulfilled)
- `blockchainData` (chainTxId, verified, blockNumber)

#### 4. TransactionLog Model (`backend/models/TransactionLog.js`)
**Indexes:**
- `{ txId: 1, unique: true }` - **Unique index on txId**
- `{ 'blockchainData.chainTxId': 1, unique: true, sparse: true }`
- `{ type: 1, timestamp: -1 }`

**Fields:**
- `txId`, `type` (registerDonor, donateBlood, requestBlood)
- `payload` (full transaction data)
- `timestamp`, `createdBy`
- `blockchainData` (chainTxId, verified, verifiedAt)
- `result` (status, message, data, error)

#### 5. ChaincodeEvent Model (`backend/models/ChaincodeEvent.js`)
**Indexes:**
- `{ transactionId: 1, unique: true }` - **Unique index**
- `{ eventName: 1, processed: 1 }` - For event processing

**Fields:**
- `eventName` (DonorRegistered, BloodDonated, BloodRequested)
- `transactionId`, `blockNumber`
- `payload`, `timestamp`
- `processed` (Boolean)

### Data Import Script

**Location:** `backend/scripts/importDataset.js`

**Features:**
- Reads CSV files from `Project_datasets/`
- Validates data (blood groups, dates, units, etc.)
- Generates unique IDs if missing
- Batch inserts for performance
- Error tracking and reporting

**CSV File Mapping:**
```javascript
// Donor CSV: blood_donor_dataset.csv
donor_id → donorId
name → name
age → age
blood_group → bloodGroup
contact_number → contact.phone
email → contact.email
city → address.city

// Donation CSV: blood_donations.csv
donation_id → donationId
donor_id → donorId
blood_type → bloodType
units_donated → units
donation_date → donationDate
expiry_date → expiryDate
```

**Usage:**
```bash
node backend/scripts/importDataset.js ./Project_datasets
```

### Blockchain Integration

Each donation/request creates a blockchain transaction:
1. Submit to Fabric chaincode
2. Receive `chainTxId`
3. Store in MongoDB with verification status
4. Event listener captures chaincode events

## Stage 6: React Frontend Components

### Components Created

#### 1. DonorRegistration.jsx
- Full registration form
- Client-side validation
- Success/error messaging
- Auto-reset on success

#### 2. DonationForm.jsx
- Donor selection dropdown
- Auto-calculate expiry (42 days)
- Blockchain transaction ID display
- Form validation

#### 3. HospitalRequest.jsx
- Multi-section form
- Patient details
- Blood requirements
- Matching results table
- Priority selection

#### 4. LedgerView.jsx
- Transaction table with filters
- Real-time verification
- Summary statistics
- Blockchain transaction links

### API Client

**Location:** `frontend/src/api/apiClient.js`

**Features:**
- Centralized API calls
- JWT token injection
- Error handling
- Generic fetch wrapper

### App Structure

```
App.js
├── Header (Blood Bank title)
├── Navigation Tabs (4 tabs)
├── Main Content (Conditional rendering)
│   ├── DonorRegistration
│   ├── DonationForm
│   ├── HospitalRequest
│   └── LedgerView
└── Footer (Copyright)
```

### Layout Mockup (Text Description)

```
┌─────────────────────────────────────────────────────────┐
│ 🩸 Blood Bank Management System                         │
│ Powered by Hyperledger Fabric Blockchain               │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ [👤 Donor Registration] [🩸 Donation] [🏥 Request]      │
│ [📊 Ledger]                                            │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│                                                          │
│  ┌──────────────────────────────────────┐              │
│  │ Donor Registration Form              │              │
│  │ ─────────────────────────            │              │
│  │ Name: [____________]                 │              │
│  │ Age:  [____]                         │              │
│  │ Gender: [Male ▼]                     │              │
│  │ Blood Group: [A+ ▼]                  │              │
│  │ Phone: [________]                     │              │
│  │ Email: [________]                     │              │
│  │ City:  [________]                     │              │
│  │ ☑ Available for donation             │              │
│  │ [Register Donor Button]              │              │
│  └──────────────────────────────────────┘              │
│                                                          │
└─────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────┐
│ © 2024 Blood Bank. Blockchain-powered.                   │
└─────────────────────────────────────────────────────────┘
```

## Example Use Cases

### Scenario 1: Register a Donor and Record Donation

1. **Register Donor:**
   - Navigate to "Donor Registration"
   - Fill form: Name, Age, Gender, Blood Group, Contact, Address
   - Submit → MongoDB creates record
   - API returns donor ID

2. **Record Donation:**
   - Navigate to "Blood Donation"
   - Select donor from dropdown
   - Choose blood type, units (1.5), donation date
   - Submit → Creates MongoDB record + Blockchain transaction
   - Display: "Donation recorded! Transaction ID: abc123..."

3. **View in Ledger:**
   - Navigate to "Transaction Ledger"
   - See donation with blockchain verification status
   - Click "Verify" to check on blockchain
   - Filter by blood type, date range, etc.

### Scenario 2: Hospital Requests Blood

1. **Create Request:**
   - Navigate to "Hospital Request"
   - Fill hospital info, patient details
   - Select blood type needed (O+), units (2), priority (High)
   - Submit → Creates request

2. **View Matching Results:**
   - Table shows available O+ blood units
   - Displays expiry dates, units available
   - Click to reserve blood units

3. **Track on Blockchain:**
   - All requests stored on blockchain
   - Verification status shown
   - Full audit trail available

## Integration Points

### MongoDB ↔ Blockchain Sync

1. User submits donation via API
2. Backend creates MongoDB record
3. Backend calls Fabric chaincode
4. Receives `chainTxId`
5. Updates MongoDB with blockchain data
6. Event listener captures chaincode event
7. Updates verification status
8. Frontend shows verified transaction

### Data Flow Diagram

```
Frontend (React)
    ↓ POST /api/donations
Backend API
    ↓ Create MongoDB record
    ↓ Submit to Fabric chaincode
Hyperledger Fabric
    ↓ Return chainTxId
Backend
    ↓ Update MongoDB with chainTxId
Event Listener
    ↓ Capture chaincode event
MongoDB
    ↓ Update verified=true
Frontend
    ↓ Display verified transaction
```

## Testing the Complete Flow

### Test Import Script
```bash
cd backend
node scripts/importDataset.js ../Project_datasets
```

### Expected Output:
```
🚀 Starting dataset import...
📊 Connected to MongoDB
🗑️ Clearing existing data...
👥 Importing donors...
✅ Imported 1000 donors
🩸 Importing donations...
✅ Imported 500 donations
📈 Import Summary:
👥 Donors: 1000 created, 5 errors
🩸 Donations: 500 created, 3 errors
```

### Test Frontend
```bash
cd frontend
npm install
npm start
```

### Test API Endpoints
```bash
# Register donor
curl -X POST http://localhost:5000/api/donors \
  -H "Content-Type: application/json" \
  -d '{
    "donorId": "DONOR001",
    "name": "John Doe",
    "age": 30,
    "gender": "Male",
    "bloodGroup": "A+",
    "contact": {
      "phone": "+1234567890",
      "email": "john@example.com"
    },
    "address": {
      "city": "New York"
    }
  }'

# Record donation
curl -X POST http://localhost:5000/api/donations \
  -H "Content-Type: application/json" \
  -d '{
    "donorId": "DONOR001",
    "bloodType": "A+",
    "units": 1,
    "donationDate": "2024-01-15",
    "expiryDate": "2024-02-26"
  }'
```

## Summary

✅ **Stage 5 Complete:**
- MongoDB schemas with proper indexes
- Compound indexes for blood type + expiry date
- Unique indexes on transaction IDs
- Import script for CSV data
- Blockchain integration in models

✅ **Stage 6 Complete:**
- React frontend with 4 main components
- API client with authentication
- Tab-based navigation
- Blockchain verification UI
- Responsive design with Tailwind CSS
- Complete CRUD operations

The system now provides a complete full-stack solution with:
- MongoDB for efficient queries
- Hyperledger Fabric for blockchain security
- React for modern UI
- Real-time blockchain verification
- Complete audit trail

