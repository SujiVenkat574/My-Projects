# Blood Bank Management System - Architecture

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       CLIENT LAYER                           │
│  ┌───────────────────────────────────────────────────────┐ │
│  │           React Frontend (Port 3000)                  │ │
│  │  • Donor Registration  • Donation Form               │ │
│  │  • Hospital Requests   • Transaction Ledger          │ │
│  └───────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ HTTPS/REST
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                      API LAYER                              │
│  ┌───────────────────────────────────────────────────────┐ │
│  │      Node.js/Express Backend (Port 5000)            │ │
│  │  • REST API Endpoints                                │ │
│  │  • JWT Authentication                                 │ │
│  │  • Request Validation                                 │ │
│  │  • Event Listener Service                             │ │
│  └───────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
         │                              │
         │                              │
         ↓                              ↓
┌────────────────────────┐    ┌────────────────────────┐
│    MONGODB            │    │  HYPERLEDGER FABRIC     │
│  (Port 27017)        │    │    (Port 7050-9051)    │
│                      │    │                        │
│  • Donors            │    │  • Peer0.Org1          │
│  • Donations         │    │  • Peer0.Org2          │
│  • Requests          │    │  • Orderer             │
│  • TransactionLogs   │    │  • Chaincode           │
│  • ChaincodeEvents   │    │    (JavaScript)        │
│                      │    │                        │
│  Off-chain copy      │    │  Blockchain storage    │
│  for fast queries    │    │  for verification      │
└────────────────────────┘    └────────────────────────┘
```

## Component Details

### 1. Frontend (React)
**Technology:** React 18, Tailwind CSS
**Purpose:** User interface for blood bank operations
**Components:**
- DonorRegistration.jsx
- DonationForm.jsx
- HospitalRequest.jsx
- LedgerView.jsx

**Features:**
- Real-time blockchain verification
- Transaction tracking
- Smart blood unit matching
- Responsive design

### 2. Backend (Node.js/Express)
**Technology:** Node.js 18, Express, MongoDB, fabric-network
**Purpose:** API server and blockchain integration
**Services:**
- REST API endpoints
- Authentication middleware
- Event listener service
- Transaction logging

**Endpoints:**
- `/api/donors` - Donor management
- `/api/donations` - Donation tracking
- `/api/requests` - Blood requests
- `/api/blockchain` - Blockchain operations
- `/api/auth` - Authentication

### 3. MongoDB
**Technology:** MongoDB 5.0
**Purpose:** Off-chain data storage for fast queries
**Collections:**
- `donors` - Donor profiles
- `donations` - Blood donation records
- `requests` - Hospital requests
- `transactionlogs` - All blockchain transactions
- `chaincodeevents` - Chaincode events

**Indexes:**
- Compound: `{ bloodType: 1, expiryDate: 1 }`
- Unique: `{ txId: 1 }`
- Sparse: `{ 'blockchainData.chainTxId': 1 }`

### 4. Hyperledger Fabric
**Technology:** Hyperledger Fabric 2.2
**Purpose:** Blockchain for immutable record keeping
**Network:**
- 2 Organizations (Org1, Org2)
- 2 Peers per organization
- 1 Orderer
- 1 Channel (bloodchannel)

**Chaincode Functions:**
- `registerDonor()` - Register blood donor
- `donateBlood()` - Record donation
- `requestBlood()` - Process request
- `verifyTransaction()` - Verify transaction
- `queryDonationsByDonor()` - Query by donor
- `queryDonationsByBloodType()` - Query by type

## Data Flow

### Donation Flow
```
1. User fills form → Frontend
2. POST /api/donations → Backend
3. Create MongoDB record
4. Submit to Fabric chaincode
5. Receive chainTxId
6. Update MongoDB with chainTxId
7. Event listener captures event
8. Update verification status
9. Frontend displays verified transaction
```

### Request Flow
```
1. Hospital fills form → Frontend
2. POST /api/requests → Backend
3. Submit to Fabric chaincode
4. Chaincode checks availability
5. Locks matched units
6. Emits BloodRequested event
7. Backend processes event
8. Updates donations (Reserved)
9. Frontend shows matched results
```

## Security Architecture

### Authentication
- JWT-based authentication
- Token in Authorization header
- Role-based access control (admin, hospital, donor)
- MSP-based authorization

### Blockchain Security
- Immutable transactions
- Cryptographic verification
- Multi-organization consensus
- Audit trail

## Network Topology

```
Hyperledger Fabric Network:
├── Orderer
│   └── orderer.example.com:7050
├── Org1
│   ├── Peer0 (peer0.org1.example.com:7051)
│   ├── Peer1 (peer1.org1.example.com:8051)
│   └── CA (ca.org1.example.com:7054)
└── Org2
    ├── Peer0 (peer0.org2.example.com:9051)
    ├── Peer1 (peer1.org2.example.com:10051)
    └── CA (ca.org2.example.com:8054)

Channel: bloodchannel
Chaincode: bloodcc (JavaScript)
```

## Deployment Architecture

### Docker Compose
```yaml
Services:
  - mongodb (Port 27017)
  - backend (Port 5000)
  - frontend (Port 3000)
```

### Kubernetes
```yaml
Namespace: blood-bank
Deployments:
  - blood-bank-backend (replicas: 2)
  - blood-bank-mongodb (replicas: 1)
  - blood-bank-frontend (replicas: 2)
Services:
  - LoadBalancer for frontend
  - ClusterIP for internal services
```

## Sequence Diagrams

See `docs/SEQUENCE_DIAGRAMS.md` for detailed sequence diagrams.

## Technology Stack

| Component | Technology | Version |
|-----------|-----------|---------|
| Frontend | React | 18.2.0 |
| Backend | Node.js | 18.x |
| Database | MongoDB | 5.0 |
| Blockchain | Hyperledger Fabric | 2.2 |
| Chaincode | JavaScript | Node 16+ |
| Container | Docker | Latest |
| Orchestration | Kubernetes | 1.24+ |

