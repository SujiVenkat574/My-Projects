# End-to-End Flow Examples

## Flow 1: Donor Registers → Donates → Blockchain Verification

### Step 1: Donor Registration

**Request:**
```bash
curl -X POST http://localhost:5000/api/donors \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "donorId": "DONOR_2024_001",
    "name": "John Doe",
    "age": 32,
    "gender": "Male",
    "bloodGroup": "A+",
    "contact": {
      "phone": "+1234567890",
      "email": "john.doe@example.com"
    },
    "address": {
      "city": "New York",
      "state": "NY",
      "country": "USA",
      "postalCode": "10001"
    },
    "availability": true
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Donor created successfully",
  "data": {
    "donorId": "DONOR_2024_001",
    "name": "John Doe",
    "age": 32,
    "gender": "Male",
    "bloodGroup": "A+",
    "contact": {
      "phone": "+1234567890",
      "email": "john.doe@example.com"
    },
    "address": {
      "city": "New York",
      "state": "NY",
      "country": "USA",
      "postalCode": "10001"
    },
    "availability": true,
    "blockchainData": {
      "verified": false
    },
    "createdAt": "2024-01-15T10:00:00.000Z"
  }
}
```

### Step 2: Record Blood Donation

**Request:**
```bash
curl -X POST http://localhost:5000/api/donations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "donationId": "DONATION_2024_001",
    "donorId": "DONOR_2024_001",
    "bloodType": "A+",
    "units": 1.5,
    "donationDate": "2024-01-15",
    "expiryDate": "2024-02-26"
  }'
```

**Backend Process:**
1. Validates donation data
2. Creates MongoDB record with status "Available"
3. Calls Fabric chaincode: `donateBlood(donationId, donorId, bloodType, units, donationDate, expiryDate)`

**Chaincode Transaction:**
```javascript
// Chaincode receives:
{
  donationId: "DONATION_2024_001",
  donorId: "DONOR_2024_001",
  bloodType: "A+",
  units: 1.5,
  donationDate: "2024-01-15",
  expiryDate: "2024-02-26"
}

// Chaincode validates, stores on blockchain, emits event
ctx.stub.setEvent('BloodDonated', {
  donationId: "DONATION_2024_001",
  donorId: "DONOR_2024_001",
  bloodType: "A+",
  units: 1.5,
  timestamp: "2024-01-15T10:00:00Z"
});

// Returns transaction ID
txId: "abc123def456..."
```

**Response:**
```json
{
  "success": true,
  "message": "Donation created successfully",
  "data": {
    "donationId": "DONATION_2024_001",
    "donorId": "DONOR_2024_001",
    "bloodType": "A+",
    "units": 1.5,
    "donationDate": "2024-01-15T00:00:00.000Z",
    "expiryDate": "2024-02-26T00:00:00.000Z",
    "status": "Available",
    "blockchainData": {
      "chainTxId": "abc123def456...",
      "verified": true,
      "verificationDate": "2024-01-15T10:00:00.000Z"
    },
    "createdAt": "2024-01-15T10:00:00.000Z"
  }
}
```

### Step 3: Frontend Displays Donation

The React frontend shows:
- Donation ID
- Donor ID
- Blood Type
- Units donated
- Donation Date
- Expiry Date
- **Blockchain Transaction ID** (clickable link)
- **Verification Status** (✓ Verified badge)

### Step 4: Verify Transaction

**Request:**
```bash
curl -X GET http://localhost:5000/api/tx/abc123def456 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Response:**
```json
{
  "success": true,
  "txId": "abc123def456",
  "verified": true,
  "data": {
    "donationId": "DONATION_2024_001",
    "donorId": "DONOR_2024_001",
    "bloodType": "A+",
    "units": 1.5
  },
  "blockchainData": {
    "chainTxId": "abc123def456",
    "blockNumber": 1234,
    "verified": true,
    "verificationDate": "2024-01-15T10:00:00.000Z"
  }
}
```

---

## Flow 2: Hospital Requests Blood → Smart Contract Checks & Locks Units

### Step 1: Create Blood Request

**Request:**
```bash
curl -X POST http://localhost:5000/api/requests \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_HOSPITAL_TOKEN" \
  -d '{
    "requestId": "REQ_2024_001",
    "hospitalId": "HOSP_001",
    "hospitalName": "City General Hospital",
    "patientDetails": {
      "patientId": "PAT_001",
      "patientName": "Jane Smith",
      "age": 45,
      "gender": "Female",
      "bloodGroup": "O+",
      "medicalRecordNumber": "MRN123456",
      "diagnosis": "Emergency surgery",
      "urgency": "Critical"
    },
    "bloodRequirements": {
      "bloodType": "O+",
      "unitsRequested": 2,
      "requiredBy": "2024-01-20"
    },
    "priority": "High"
  }'
```

**Backend Process:**
1. Validates request data
2. Creates MongoDB record with status "Pending"
3. Calls Fabric chaincode: `requestBlood(requestId, hospitalId, bloodType, unitsNeeded, priority)`

**Chaincode Processing:**
```javascript
// Chaincode receives request
const args = [
  "REQ_2024_001",  // requestId
  "HOSP_001",      // hospitalId
  "O+",            // bloodType
  "2",             // unitsNeeded
  "High"           // priority
];

// 1. Validates inputs
validateInputs(args);

// 2. Searches available O+ blood units
const bloodTypeKey = ctx.stub.createCompositeKey('donationByBloodType', ['O+']);
const iterator = await ctx.stub.getStateByPartialCompositeKey(bloodTypeKey);

let availableUnits = 0;
const matchedDonations = [];

while (true) {
  const result = await iterator.next();
  if (result.value) {
    const donation = JSON.parse(result.value.value.toString());
    // Check if available and not expired
    if (donation.status === 'Available' && 
        new Date(donation.expiryDate) > new Date()) {
      availableUnits += donation.units;
      matchedDonations.push(donation);
      
      if (availableUnits >= 2) break; // Found enough units
    }
  } else {
    break;
  }
}

// 3. If sufficient units available, lock them
if (availableUnits < 2) {
  throw new Error(`Insufficient blood units. Available: ${availableUnits}, Requested: 2`);
}

// 4. Update matched donations status to "Reserved"
for (const donation of matchedDonations) {
  donation.status = 'Reserved';
  await ctx.stub.putState(donation.donationId, 
    Buffer.from(JSON.stringify(donation)));
}

// 5. Emit event
ctx.stub.setEvent('BloodRequested', {
  requestId: "REQ_2024_001",
  hospitalId: "HOSP_001",
  bloodType: "O+",
  unitsNeeded: 2,
  priority: "High",
  matchedDonations: matchedDonations.map(d => d.donationId),
  timestamp: new Date().toISOString()
});

// 6. Store request on blockchain
const request = {
  requestId: "REQ_2024_001",
  hospitalId: "HOSP_001",
  bloodType: "O+",
  unitsNeeded: 2,
  status: "Fulfilled",
  matchedDonations: matchedDonations,
  metadata: {
    createdAt: new Date().toISOString(),
    createdBy: ctx.stub.getClientIdentity().getMSPID(),
    txId: ctx.stub.getTxID()
  }
};

await ctx.stub.putState("REQ_2024_001", 
  Buffer.from(JSON.stringify(request)));
```

**Chaincode Response:**
```json
{
  "txId": "xyz789ghi012...",
  "requestId": "REQ_2024_001",
  "status": "Fulfilled",
  "matchedDonations": [
    "DONATION_2024_001",
    "DONATION_2024_002"
  ],
  "availableUnits": 2,
  "unitsRequested": 2
}
```

**API Response:**
```json
{
  "success": true,
  "message": "Blood request processed successfully",
  "data": {
    "requestId": "REQ_2024_001",
    "hospitalId": "HOSP_001",
    "status": "Fulfilled",
    "bloodRequirements": {
      "bloodType": "O+",
      "unitsRequested": 2,
      "unitsFulfilled": 2
    },
    "matchedDonations": [
      "DONATION_2024_001",
      "DONATION_2024_002"
    ],
    "blockchainData": {
      "chainTxId": "xyz789ghi012...",
      "verified": true,
      "verificationDate": "2024-01-15T10:30:00.000Z"
    }
  }
}
```

### Step 2: Event Emission and Backend Processing

**Chaincode Event:**
```javascript
{
  eventName: "BloodRequested",
  transactionId: "xyz789ghi012...",
  blockNumber: 1235,
  payload: {
    requestId: "REQ_2024_001",
    hospitalId: "HOSP_001",
    bloodType: "O+",
    unitsNeeded: 2,
    priority: "High",
    matchedDonations: ["DONATION_2024_001", "DONATION_2024_002"],
    timestamp: "2024-01-15T10:30:00Z"
  }
}
```

**Backend Event Listener:**
```javascript
// backend/services/eventListener.js
async handleBloodRequested(event) {
  // 1. Save event to MongoDB
  await ChaincodeEvent.create({
    eventName: 'BloodRequested',
    transactionId: event.transactionId,
    blockNumber: event.blockNumber,
    payload: event.payload,
    processed: false
  });

  // 2. Update request in MongoDB with blockchain data
  const request = await Request.findOne({ 
    requestId: event.payload.requestId 
  });
  
  if (request) {
    request.blockchainData = {
      chainTxId: event.transactionId,
      verified: true,
      verificationDate: new Date(),
      blockNumber: event.blockNumber
    };
    await request.save();
  }

  // 3. Update matched donations status
  for (const donationId of event.payload.matchedDonations) {
    const donation = await Donation.findOne({ donationId });
    if (donation) {
      donation.status = 'Reserved';
      await donation.save();
    }
  }

  // 4. Log transaction
  await TransactionLog.create({
    txId: event.transactionId,
    type: 'requestBlood',
    payload: event.payload,
    timestamp: new Date(),
    result: {
      status: 'success',
      message: 'Blood request processed'
    },
    blockchainData: {
      chainTxId: event.transactionId,
      verified: true,
      verifiedAt: new Date()
    }
  });

  // 5. Notify hospital UI (optional: WebSocket notification)
  // socket.emit('requestFulfilled', { requestId: event.payload.requestId });
}
```

### Step 3: Frontend Notifies Hospital

**React Frontend Update:**
```javascript
// HospitalRequest.jsx - After successful request creation
const [matchingDonations, setMatchingDonations] = useState([]);

// Fetch available units immediately after request
useEffect(() => {
  if (showResults) {
    apiClient.getDonations({
      bloodType: formData.bloodRequirements.bloodType,
      status: 'Available'
    }).then(response => {
      setMatchingDonations(response.data.donations);
    });
  }
}, [showResults]);
```

**Frontend Display:**
- Shows request was created successfully
- Displays matched donations table
- Shows which units were reserved
- Provides transaction ID for blockchain verification

---

## Complete Flow Summary

### Donation Flow
```
Donor fills form → Frontend → POST /api/donations 
  → Backend validates
  → MongoDB stores record
  → Fabric chaincode donateBlood()
  → Returns txId
  → Backend updates with chainTxId
  → Event listener captures event
  → Frontend shows verified donation
```

### Request Flow
```
Hospital fills form → Frontend → POST /api/requests
  → Backend validates
  → MongoDB stores request (Pending)
  → Fabric chaincode requestBlood()
  → Chaincode checks availability
  → Locks matched donations
  → Emits BloodRequested event
  → Backend processes event
  → Updates donations status (Reserved)
  → Frontend shows matched results
  → Hospital notified of fulfillment
```

## Sample Transaction Log (MongoDB)

```json
{
  "_id": "...",
  "txId": "abc123def456",
  "type": "donateBlood",
  "payload": {
    "donationId": "DONATION_2024_001",
    "donorId": "DONOR_2024_001",
    "bloodType": "A+",
    "units": 1.5,
    "donationDate": "2024-01-15",
    "expiryDate": "2024-02-26"
  },
  "timestamp": "2024-01-15T10:00:00.000Z",
  "createdBy": "admin",
  "result": {
    "status": "success",
    "message": "Donation created successfully",
    "data": {
      "transactionId": "abc123def456",
      "donationId": "DONATION_2024_001"
    }
  },
  "blockchainData": {
    "chainTxId": "abc123def456",
    "verified": true,
    "verifiedAt": "2024-01-15T10:00:15.000Z"
  }
}
```

