# 🚀 Quick Start Guide - Blood Bank Blockchain System

## ⚡ TL;DR - Get Started in 3 Steps

```bash
# 1. Start everything
docker-compose up -d

# 2. Import data
node backend/scripts/importDataset.js ./Project_datasets

# 3. Access
# Frontend: http://localhost:3000
# Backend: http://localhost:5000/health
```

## 📋 Complete Setup (First Time)

### Step 1: Prerequisites
```bash
# Check Node.js
node -v  # Need 16+

# Check MongoDB (optional if using Docker)
mongod --version

# Check Docker
docker --version
docker-compose --version
```

### Step 2: Start Services
```bash
# Option A: Docker Compose (Easiest)
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f backend
```

### Step 3: Import Data
```bash
# Import sample dataset
node backend/scripts/importDataset.js ./Project_datasets

# Check health
curl http://localhost:5000/health
```

### Step 4: Access
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Docs**: http://localhost:5000/

## 🎯 Try These Actions

### 1. Register a Donor
Go to http://localhost:3000 → "Donor Registration" tab
- Fill in the form
- Submit
- See success message

### 2. Record a Donation  
Go to http://localhost:3000 → "Blood Donation" tab
- Select a donor
- Enter donation details
- Submit
- See blockchain transaction ID

### 3. View Ledger
Go to http://localhost:3000 → "Transaction Ledger" tab
- See all transactions
- Click "Verify" to check blockchain
- Filter by blood type

## 🔧 Troubleshooting

### MongoDB Not Connected
```bash
# Start MongoDB
docker start mongodb

# Or install locally
# https://www.mongodb.com/try/download/community
```

### Port Already in Use
```bash
# Find and kill process on port 5000
lsof -i :5000
kill -9 <PID>

# Or change port in backend/.env
PORT=5001
```

### Frontend Can't Connect
Check:
1. Backend is running: `curl http://localhost:5000/health`
2. API URL in frontend/.env: `REACT_APP_API_URL=http://localhost:5000/api`
3. CORS in backend allows frontend origin

## 📖 Next Steps

1. ✅ **Explore Frontend** - Try all 4 tabs
2. ✅ **Check Ledger** - See blockchain transactions
3. ✅ **Read Docs** - `docs/ARCHITECTURE.md`
4. ✅ **Run Tests** - `npm test` in each directory
5. ✅ **Import Your Data** - Use `Project_datasets/`

## 📚 Documentation Index

| File | What's Inside |
|------|---------------|
| `README.md` | Main documentation |
| `RUNNING_THE_PROJECT.md` | Detailed running guide |
| `PROJECT_COMPLETE_SUMMARY.md` | What's implemented |
| `docs/ARCHITECTURE.md` | System architecture |
| `docs/E2E_FLOWS.md` | Flow examples |
| `scripts/README.md` | Chaincode deployment |
| `frontend/README.md` | Frontend docs |

## 🎓 Learning Path

### Day 1: Setup & Explore
1. Start the system
2. Register a donor
3. Record a donation
4. View the ledger

### Day 2: Deep Dive
1. Read architecture docs
2. Explore API endpoints
3. Check blockchain transactions
4. Review chaincode

### Day 3: Customize
1. Add new fields
2. Create new endpoints
3. Modify chaincode
4. Extend frontend

## ✅ Verification Commands

```bash
# Check backend
curl http://localhost:5000/health

# Check MongoDB
docker exec -it blood-bank-mongodb mongosh --eval "db.adminCommand('ping')"

# Check containers
docker ps

# View logs
docker-compose logs backend
docker-compose logs frontend

# Test API
curl http://localhost:5000/api/donors

# Import data
node backend/scripts/importDataset.js ./Project_datasets
```

## 🎉 Success Indicators

You're ready when:
- ✅ `curl http://localhost:5000/health` returns "OK"
- ✅ Frontend loads at http://localhost:3000
- ✅ You can register a donor
- ✅ You can see transactions in ledger
- ✅ MongoDB has data

## 🆘 Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| Can't connect to MongoDB | `docker start mongodb` |
| Port 3000 in use | Change port in frontend/package.json |
| Port 5000 in use | Change port in backend/.env |
| CORS errors | Check backend CORS config |
| Import fails | Check CSV files in Project_datasets/ |
| Chaincode error | Check Fabric network is running |

## 🔗 Quick Links

- **API**: http://localhost:5000/api
- **Health**: http://localhost:5000/health  
- **Frontend**: http://localhost:3000
- **MongoDB**: localhost:27017
- **GitHub**: Check `.github/workflows/ci.yaml`

## 📦 What's Included

✅ Complete Backend API (Node.js + Express + MongoDB)
✅ React Frontend (4 components, modern UI)
✅ Blockchain Integration (Hyperledger Fabric)
✅ Docker Support (docker-compose.yml)
✅ Kubernetes Manifests (k8s/deployment.yaml)
✅ CI/CD Pipeline (.github/workflows/ci.yaml)
✅ Tests (Backend, Frontend, Chaincode)
✅ Documentation (Architecture, E2E, Diagrams)

## 🎊 You're All Set!

The Blood Bank Blockchain System is fully implemented and ready to use.
Start with `docker-compose up` and explore!

For more details, see:
- `RUNNING_THE_PROJECT.md` - How to run
- `PROJECT_COMPLETE_SUMMARY.md` - What's implemented
- `docs/ARCHITECTURE.md` - System design

