# How to Run the Blood Bank Blockchain Project

## 📋 Complete Step-by-Step Guide

### Prerequisites Check
```bash
# Check Node.js version (need 16+)
node -v

# Check MongoDB (if running locally)
mongo --version

# Check Docker
docker --version

# Check Docker Compose
docker-compose --version
```

## 🚀 Option 1: Quick Start with Docker Compose (Recommended)

### Step 1: Start All Services
```bash
# Navigate to project root
cd "Block chain blood bank"

# Start all services
docker-compose up -d

# Check status
docker-compose ps
```

### Step 2: Access Services
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **MongoDB**: localhost:27017
- **API Health Check**: http://localhost:5000/health

### Step 3: Import Sample Data
```bash
# Using curl
curl -X POST http://localhost:5000/api/import/local \
  -H "Content-Type: application/json" \
  -d '{"datasetPath": "./Project_datasets"}'

# Or via frontend at http://localhost:3000
# Navigate to "Dataset Import" tab
```

## 🛠️ Option 2: Manual Setup (Development)

### Step 1: Start MongoDB
```bash
# If using Docker for MongoDB
docker run -d -p 27017:27017 --name mongodb mongo:5.0

# Or install MongoDB locally
# https://www.mongodb.com/try/download/community
```

### Step 2: Setup Backend
```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp env.example .env

# Edit .env file
# Key variables:
# - MONGODB_URI=mongodb://localhost:27017/bloodbank
# - JWT_SECRET=your-secret-key-here
# - PORT=5000

# Start backend
npm start

# Backend running on http://localhost:5000
```

### Step 3: Setup Frontend
```bash
# Open new terminal
cd frontend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start frontend
npm start

# Frontend opens at http://localhost:3000
```

### Step 4: Deploy Blockchain
```bash
# Open another terminal
cd scripts

# Make scripts executable
chmod +x *.sh

# Deploy chaincode
./deploy-chaincode.sh ../chaincode-nodejs bloodcc 1.0 1

# Verify deployment
./lifecycle-helper.sh status
```

## 🧪 Testing the System

### Test 1: Health Check
```bash
curl http://localhost:5000/health
```

**Expected Response:**
```json
{
  "status": "OK",
  "timestamp": "2024-01-15T10:00:00.000Z",
  "database": "Connected"
}
```

### Test 2: Register a Donor
```bash
curl -X POST http://localhost:5000/api/donors \
  -H "Content-Type: application/json" \
  -d '{
    "donorId": "DONOR_001",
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
```

### Test 3: Record a Donation
```bash
curl -X POST http://localhost:5000/api/donations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "donationId": "DONATION_001",
    "donorId": "DONOR_001",
    "bloodType": "A+",
    "units": 1,
    "donationDate": "2024-01-15",
    "expiryDate": "2024-02-26"
  }'
```

### Test 4: Create a Request
```bash
curl -X POST http://localhost:5000/api/requests \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "hospitalId": "HOSP_001",
    "hospitalName": "City Hospital",
    "patientDetails": {
      "patientName": "Jane Patient",
      "age": 45,
      "gender": "Female",
      "bloodGroup": "A+"
    },
    "bloodRequirements": {
      "bloodType": "A+",
      "unitsRequested": 1,
      "requiredBy": "2024-01-20"
    }
  }'
```

### Test 5: View Ledger
```bash
curl http://localhost:5000/api/donations?status=Available
```

## 📊 Running Tests

### Backend Tests
```bash
cd backend
npm test
```

### Frontend Tests
```bash
cd frontend
npm test
```

### Chaincode Tests
```bash
cd chaincode-nodejs
npm test
```

### Integration Tests
```bash
cd tests
chmod +x curl_tests.sh
bash curl_tests.sh
```

## 🔧 Troubleshooting

### Issue 1: MongoDB Connection Failed
```bash
# Check if MongoDB is running
docker ps | grep mongo

# Start MongoDB if not running
docker start mongodb

# Or check local MongoDB
systemctl status mongod
```

### Issue 2: Port Already in Use
```bash
# Find process using port 5000
lsof -i :5000

# Kill the process
kill -9 <PID>

# Or change port in .env
PORT=5001
```

### Issue 3: Fabric Network Not Running
```bash
# Check Fabric containers
docker ps

# Start Fabric network
cd fabric-network
docker-compose up -d
```

### Issue 4: Chaincode Deployment Failed
```bash
# Check if chaincode directory exists
ls -la chaincode-nodejs/

# Verify package.json
cat chaincode-nodejs/package.json

# Re-deploy chaincode
cd scripts
./deploy-chaincode.sh ../chaincode-nodejs bloodcc 1.0 1
```

### Issue 5: Frontend Cannot Connect to Backend
```bash
# Check CORS settings in backend
# backend/app.js should have:
app.use(cors({
  origin: 'http://localhost:3000'
}))

# Check API URL in frontend/.env
REACT_APP_API_URL=http://localhost:5000/api
```

## 📁 Important Files

### Backend Configuration
- `backend/.env` - Environment variables
- `backend/app.js` - Express server
- `backend/routes/` - API routes
- `backend/models/` - MongoDB schemas

### Frontend Configuration
- `frontend/.env` - API URL
- `frontend/src/App.js` - Main app component
- `frontend/src/components/` - React components

### Blockchain Configuration
- `scripts/deploy-chaincode.sh` - Deployment script
- `chaincode-nodejs/index.js` - Chaincode logic
- `chaincode-nodejs/test/` - Unit tests

## 🎯 Common Workflows

### Workflow 1: Complete Donation Flow
1. Access frontend: http://localhost:3000
2. Navigate to "Donor Registration"
3. Fill and submit donor form
4. Navigate to "Blood Donation"
5. Select donor, fill donation details
6. Submit → See blockchain transaction ID
7. Navigate to "Transaction Ledger"
8. View donation with verification status

### Workflow 2: Hospital Request Flow
1. Access frontend: http://localhost:3000
2. Navigate to "Hospital Request"
3. Fill hospital and patient details
4. Enter blood requirements
5. Submit request
6. View matching blood units
7. See request fulfillment status

### Workflow 3: Import Existing Data
1. Place CSV files in `Project_datasets/`
2. Access frontend or API
3. Import dataset
4. View import statistics
5. Check transactions in ledger

## 📝 Environment Variables

### Backend (.env)
```bash
MONGODB_URI=mongodb://localhost:27017/bloodbank
PORT=5000
JWT_SECRET=your-secret-key
CHANNEL_NAME=bloodchannel
CHAINCODE_NAME=bloodcc
WALLET_PATH=./wallet
ENABLE_EVENT_LISTENER=true
```

### Frontend (.env)
```bash
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_ENV=development
```

## 🚀 Production Deployment

### Using Docker Compose
```bash
docker-compose up -d --build
```

### Using Kubernetes
```bash
# Apply manifests
kubectl apply -f k8s/deployment.yaml

# Check pods
kubectl get pods -n blood-bank

# Check services
kubectl get svc -n blood-bank

# Port forward for access
kubectl port-forward -n blood-bank svc/blood-bank-frontend-service 3000:80
```

## 📚 Additional Documentation

- `docs/ARCHITECTURE.md` - System architecture
- `docs/E2E_FLOWS.md` - End-to-end flow examples
- `docs/SEQUENCE_DIAGRAMS.md` - Sequence diagrams
- `FRONTEND_SUMMARY.md` - Frontend documentation
- `STAGE_5_6_IMPLEMENTATION.md` - Implementation details

## 🎉 Success Indicators

You know the system is running correctly when:
- ✅ Backend health check returns "OK"
- ✅ Frontend loads at http://localhost:3000
- ✅ MongoDB shows connected in health check
- ✅ You can register a donor
- ✅ You can record a donation
- ✅ You can create a request
- ✅ Transaction ledger shows all transactions
- ✅ Blockchain verification works

## 🆘 Getting Help

1. Check logs: `docker-compose logs`
2. Check backend logs: `cd backend && npm start`
3. Check frontend console in browser
4. Review error messages in terminal
5. Check documentation files in `docs/`
6. Review test files in `tests/`

---

**Need more help?** Check the troubleshooting section or review the architecture documentation.

