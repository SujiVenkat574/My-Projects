# Blood Bank Management System

A comprehensive full-stack blockchain-based blood bank management system built with Hyperledger Fabric, Node.js, React, and MongoDB.

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   React Frontend │    │  Node.js Backend │    │ Hyperledger     │
│                 │◄──►│                 │◄──►│ Fabric Network  │
│  - Dashboard    │    │  - REST API     │    │                 │
│  - Data Import  │    │  - Data Import  │    │ - Orderer       │
│  - Donor Mgmt   │    │  - Validation   │    │ - 2 Peers       │
│  - Blockchain   │    │  - Blockchain   │    │ - Chaincode     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │    MongoDB      │
                       │                 │
                       │ - Donors        │
                       │ - Donations     │
                       │ - Requests      │
                       └─────────────────┘
```

## 🚀 Features

### Core Functionality
- **Donor Management**: Register, update, and track donor information with blockchain verification
- **Blood Donation Tracking**: Record donations with automatic blockchain transaction recording
- **Blood Request Management**: Hospital requests with smart matching and unit locking
- **Real-time Ledger**: View all transactions with blockchain verification status
- **Data Import**: Import existing CSV datasets with validation and blockchain sync

### Technical Features
- **Hyperledger Fabric v2.x**: Enterprise-grade blockchain network with JavaScript chaincode
- **MongoDB**: Flexible document database with optimized indexes for fast queries
- **React Frontend**: Modern UI with Tailwind CSS, responsive design
- **Node.js Backend**: RESTful API with JWT authentication and role-based access
- **Event Listeners**: Real-time blockchain event processing
- **Transaction Logging**: Complete audit trail in MongoDB
- **Docker Support**: Containerized deployment ready
- **Kubernetes**: Production-ready manifests included

## 📁 Project Structure

```
blood-bank-system/
├── backend/                    # Node.js Backend
│   ├── models/                 # Mongoose schemas
│   │   ├── Donor.js
│   │   ├── Donation.js
│   │   └── Request.js
│   ├── routes/                 # API routes
│   │   ├── import.js
│   │   ├── donors.js
│   │   ├── donations.js
│   │   ├── requests.js
│   │   └── blockchain.js
│   ├── scripts/                # Utility scripts
│   │   └── importDataset.js
│   ├── app.js                  # Express server
│   └── package.json
├── frontend/                   # React Frontend
│   ├── src/
│   │   ├── components/         # React components
│   │   │   ├── Dashboard.jsx
│   │   │   ├── DataImport.jsx
│   │   │   ├── DonorManagement.jsx
│   │   │   └── BlockchainIntegration.jsx
│   │   ├── App.js
│   │   └── App.css
│   └── package.json
├── fabric-network/            # Hyperledger Fabric
│   ├── docker-compose.yaml
│   ├── configtx.yaml
│   ├── crypto-config.yaml
│   ├── chaincode/
│   │   └── bloodcc.go
│   └── scripts/
│       └── bootstrap.sh
└── Project_datasets/           # Sample datasets
    ├── blood_donor_dataset.csv
    ├── blood_donations.csv
    └── BloodBankDetail.csv
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js (v16+) and npm
- MongoDB (v5+) or Docker
- Docker & Docker Compose (for containerized deployment)
- Hyperledger Fabric network running (see scripts/)

### Quick Start (Docker Compose)

```bash
# 1. Clone the repository
git clone <repository-url>
cd "Block chain blood bank"

# 2. Start services with Docker Compose
docker-compose up -d

# 3. Access the application
# Frontend: http://localhost:3000
# Backend API: http://localhost:5000
# MongoDB: localhost:27017
```

### Manual Setup

#### 1. Setup Backend
```bash
cd backend
npm install

# Copy environment file
cp env.example .env

# Edit .env with your configuration
nano .env

# Start backend
npm start
```

#### 2. Setup Frontend
```bash
cd frontend
npm install

# Copy environment file
cp .env.example .env

# Start frontend
npm start
# Opens at http://localhost:3000
```

#### 3. Deploy Blockchain Network
```bash
# Start Fabric network
cd scripts
chmod +x *.sh

# Deploy chaincode (first time)
./deploy-chaincode.sh ../chaincode-nodejs bloodcc 1.0 1
```

#### 4. Import Sample Data
```bash
# Import from Project_datasets folder
node backend/scripts/importDataset.js ./Project_datasets

# Or via API
curl -X POST http://localhost:5000/api/import/local \
  -H "Content-Type: application/json" \
  -d '{"datasetPath": "./Project_datasets"}'
```

## 🔧 Configuration

### Environment Variables
Create `.env` file in the backend directory:

```env
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/bloodbank

# Server Configuration
PORT=5000
NODE_ENV=development

# Frontend URL
FRONTEND_URL=http://localhost:3000

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d

# Blockchain Configuration
FABRIC_NETWORK_PATH=./fabric-network
WALLET_PATH=./wallet
```

### MongoDB Collections
The system uses three main collections:
- **donors**: Donor information and statistics
- **donations**: Blood donation records with blockchain verification
- **requests**: Hospital blood requests

## 📊 Data Import

### Supported Formats
- CSV files with specific column mappings
- Automatic data validation and cleaning
- Duplicate detection and handling

### Import Process
1. **Validation**: Check data integrity and format
2. **Transformation**: Convert to MongoDB schema format
3. **Import**: Batch insert with error handling
4. **Sync**: Create blockchain transactions for verification

### Sample Data Structure
```csv
donor_id,name,email,contact_number,city,blood_group,availability
DONOR001,John Doe,john@example.com,+1234567890,New York,A+,Yes
```

## 🔗 Blockchain Integration

### Chaincode Functions
- `CreateBloodUnit`: Record new blood donations
- `ReserveBloodUnit`: Reserve blood for hospitals
- `UseBloodUnit`: Mark blood as transfused
- `QueryBloodUnits`: Retrieve blood unit information

### Transaction Flow
1. **Create**: Donation recorded in MongoDB → Blockchain transaction
2. **Reserve**: Hospital request → Blockchain reservation
3. **Transfer**: Blood unit used → Blockchain update
4. **Verify**: All transactions are cryptographically verified

## 🎯 API Endpoints

### Data Import
- `POST /api/import/local` - Import from local dataset
- `POST /api/import/upload` - Upload CSV files
- `GET /api/import/status` - Get import statistics
- `DELETE /api/import/clear` - Clear all data

### Donor Management
- `GET /api/donors` - List all donors
- `POST /api/donors` - Create new donor
- `PUT /api/donors/:id` - Update donor
- `DELETE /api/donors/:id` - Delete donor

### Blockchain Operations
- `GET /api/blockchain/status` - Network status
- `POST /api/blockchain/sync` - Sync with blockchain
- `GET /api/blockchain/blood-units` - Query blood units
- `POST /api/blockchain/blood-units/:id/reserve` - Reserve blood unit

## 🧪 Testing

### Run All Tests
```bash
# Backend tests
cd backend && npm test

# Frontend tests
cd frontend && npm test

# Chaincode tests  
cd chaincode-nodejs && npm test

# Integration tests
bash tests/curl_tests.sh
```

### Test Files
- `backend/tests/donations.test.js` - Backend unit tests
- `chaincode-nodejs/test/BloodBankTest.js` - Chaincode tests
- `tests/curl_tests.sh` - API integration tests
- `tests/postman_collection.json` - Postman collection

## 🚀 Deployment

### Docker Compose (Recommended)
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Kubernetes
```bash
# Apply manifests
kubectl apply -f k8s/deployment.yaml

# Check status
kubectl get pods -n blood-bank

# Port forward
kubectl port-forward -n blood-bank svc/blood-bank-frontend-service 3000:80
```

### Manual Production
```bash
# Build frontend
cd frontend && npm run build

# Start backend
cd backend && npm start

# Use PM2 for production
pm2 start backend/app.js --name blood-bank-backend
pm2 start "node frontend/build" --name blood-bank-frontend
```

## 🔒 Security Features

- **Data Validation**: Comprehensive input validation
- **Blockchain Verification**: Immutable transaction records
- **Access Control**: Role-based permissions
- **Data Encryption**: Sensitive data protection
- **Audit Trail**: Complete transaction history

## 📈 Monitoring & Analytics

- **Real-time Dashboard**: System status and statistics
- **Transaction Monitoring**: Blockchain transaction tracking
- **Data Analytics**: Donor and donation insights
- **Performance Metrics**: System performance monitoring

## 📚 Documentation

| Document | Description |
|----------|-------------|
| [QUICK_START_GUIDE.md](QUICK_START_GUIDE.md) | Get started in 3 steps |
| [RUNNING_THE_PROJECT.md](RUNNING_THE_PROJECT.md) | Detailed running instructions |
| [PROJECT_COMPLETE_SUMMARY.md](PROJECT_COMPLETE_SUMMARY.md) | Complete implementation summary |
| [FINAL_IMPLEMENTATION_REPORT.md](FINAL_IMPLEMENTATION_REPORT.md) | Final delivery report |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture |
| [docs/E2E_FLOWS.md](docs/E2E_FLOWS.md) | End-to-end flow examples |
| [docs/SEQUENCE_DIAGRAMS.md](docs/SEQUENCE_DIAGRAMS.md) | Sequence diagrams |
| [scripts/README.md](scripts/README.md) | Chaincode deployment guide |
| [frontend/README.md](frontend/README.md) | Frontend documentation |

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check `QUICK_START_GUIDE.md` for common issues
- Review `RUNNING_THE_PROJECT.md` for setup
- See `docs/` folder for architecture

## 🎯 Quick Links

- **Start Here**: [QUICK_START_GUIDE.md](QUICK_START_GUIDE.md)
- **How to Run**: [RUNNING_THE_PROJECT.md](RUNNING_THE_PROJECT.md)  
- **Architecture**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **E2E Examples**: [docs/E2E_FLOWS.md](docs/E2E_FLOWS.md)

---

**Built with ❤️ for the Blood Bank Management System**

**All 10 stages complete and ready to use! 🎉**