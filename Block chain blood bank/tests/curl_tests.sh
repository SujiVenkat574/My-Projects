#!/bin/bash

# Blood Bank API Test Suite
# Run all API tests with curl

BASE_URL="http://localhost:5000/api"
TOKEN=""

echo "🧪 Blood Bank API Test Suite"
echo "=============================="

# Test 1: Health Check
echo -e "\n1️⃣ Testing Health Check..."
curl -s -X GET http://localhost:5000/health | jq .
echo ""

# Test 2: Login
echo -e "2️⃣ Testing Login..."
RESPONSE=$(curl -s -X POST ${BASE_URL}/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "admin123"
  }')

echo $RESPONSE | jq .
TOKEN=$(echo $RESPONSE | jq -r '.data.token')

if [ "$TOKEN" != "null" ] && [ "$TOKEN" != "" ]; then
  echo "✅ Login successful. Token: ${TOKEN:0:20}..."
else
  echo "❌ Login failed"
  exit 1
fi

# Test 3: Register Donor
echo -e "\n3️⃣ Testing Donor Registration..."
curl -s -X POST ${BASE_URL}/donors \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d '{
    "donorId": "DONOR_TEST_001",
    "name": "Test Donor",
    "age": 30,
    "gender": "Male",
    "bloodGroup": "A+",
    "contact": {
      "phone": "+1234567890",
      "email": "test@example.com"
    },
    "address": {
      "city": "Test City",
      "country": "USA"
    }
  }' | jq .

# Test 4: Create Donation
echo -e "\n4️⃣ Testing Donation Creation..."
DONATION_RESPONSE=$(curl -s -X POST ${BASE_URL}/donations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d '{
    "donationId": "DONATION_TEST_001",
    "donorId": "DONOR_TEST_001",
    "bloodType": "A+",
    "units": 1,
    "donationDate": "2024-01-15",
    "expiryDate": "2024-02-26"
  }')

echo $DONATION_RESPONSE | jq .
TX_ID=$(echo $DONATION_RESPONSE | jq -r '.data.blockchainData.chainTxId')

# Test 5: Verify Transaction
if [ "$TX_ID" != "null" ] && [ "$TX_ID" != "" ]; then
  echo -e "\n5️⃣ Testing Transaction Verification..."
  echo "Transaction ID: $TX_ID"
  curl -s -X GET ${BASE_URL}/blockchain/tx/${TX_ID} \
    -H "Authorization: Bearer ${TOKEN}" | jq .
fi

# Test 6: Create Request
echo -e "\n6️⃣ Testing Blood Request..."
curl -s -X POST ${BASE_URL}/requests \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${TOKEN}" \
  -d '{
    "requestId": "REQ_TEST_001",
    "hospitalId": "HOSP_001",
    "hospitalName": "Test Hospital",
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
    },
    "priority": "High"
  }' | jq .

# Test 7: Get All Donations
echo -e "\n7️⃣ Testing Get All Donations..."
curl -s -X GET "${BASE_URL}/donations?status=Available&bloodType=A+" \
  -H "Authorization: Bearer ${TOKEN}" | jq .

# Test 8: Get Import Status
echo -e "\n8️⃣ Testing Import Status..."
curl -s -X GET ${BASE_URL}/import/status \
  -H "Authorization: Bearer ${TOKEN}" | jq .

echo -e "\n✅ All tests completed!"

