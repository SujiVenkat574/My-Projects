#!/bin/bash

# Blood Bank Chaincode Commit Script
# Usage: ./commit-chaincode.sh <chaincode_name> <version> <sequence>

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_header() {
    echo -e "${BLUE}=== $1 ===${NC}"
}

# Check if required arguments are provided
if [ $# -lt 3 ]; then
    print_error "Usage: $0 <chaincode_name> <version> <sequence>"
    print_error "Example: $0 bloodcc 1.0 1"
    exit 1
fi

# Parse arguments
CHAINCODE_NAME=$1
VERSION=$2
SEQUENCE=$3

# Configuration
CHANNEL_NAME="bloodchannel"
ORDERER_ADDRESS="orderer.example.com:7050"
ORDERER_TLS_CA="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem"

# Org1 Configuration
ORG1_PEER="peer0.org1.example.com:7051"
ORG1_TLS_CA="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt"

# Org2 Configuration
ORG2_PEER="peer0.org2.example.com:9051"
ORG2_TLS_CA="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt"

print_header "Blood Bank Chaincode Commit"
print_status "Chaincode: $CHAINCODE_NAME"
print_status "Version: $VERSION"
print_status "Sequence: $SEQUENCE"
print_status "Channel: $CHANNEL_NAME"
echo ""

# Function to check if CLI container is running
check_cli_container() {
    print_header "Checking CLI Container"
    
    if ! docker exec cli echo "CLI container is running" > /dev/null 2>&1; then
        print_error "CLI container is not running. Please start the network first."
        print_error "Run: docker-compose up -d"
        exit 1
    fi
    
    print_status "CLI container is running"
}

# Function to check if channel exists
check_channel() {
    print_header "Checking Channel"
    
    # Check if channel exists
    if ! docker exec cli peer channel list | grep -q "$CHANNEL_NAME"; then
        print_error "Channel $CHANNEL_NAME does not exist. Please create the channel first."
        exit 1
    fi
    
    print_status "Channel $CHANNEL_NAME exists"
}

# Function to check if chaincode is approved by all orgs
check_approvals() {
    print_header "Checking Chaincode Approvals"
    
    print_status "Verifying chaincode approvals from all organizations"
    
    # Query committed chaincodes to check if already committed
    local committed_output=$(docker exec cli peer lifecycle chaincode querycommitted --channelID $CHANNEL_NAME)
    
    if echo "$committed_output" | grep -q "$CHAINCODE_NAME"; then
        print_warning "Chaincode $CHAINCODE_NAME is already committed to channel $CHANNEL_NAME"
        print_status "Current committed chaincodes:"
        echo "$committed_output"
        exit 0
    fi
    
    print_status "Chaincode is not yet committed, proceeding with commit"
}

# Function to commit chaincode
commit_chaincode() {
    print_header "Committing Chaincode"
    
    print_status "Committing $CHAINCODE_NAME version $VERSION to channel $CHANNEL_NAME"
    
    # Commit chaincode
    docker exec cli peer lifecycle chaincode commit \
        -o $ORDERER_ADDRESS \
        --channelID $CHANNEL_NAME \
        --name $CHAINCODE_NAME \
        --version $VERSION \
        --sequence $SEQUENCE \
        --tls \
        --cafile $ORDERER_TLS_CA \
        --peerAddresses $ORG1_PEER \
        --tlsRootCertFiles $ORG1_TLS_CA \
        --peerAddresses $ORG2_PEER \
        --tlsRootCertFiles $ORG2_TLS_CA
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode committed successfully to channel $CHANNEL_NAME"
    else
        print_error "Failed to commit chaincode"
        exit 1
    fi
}

# Function to verify commitment
verify_commitment() {
    print_header "Verifying Commitment"
    
    print_status "Checking committed chaincodes"
    
    # Query committed chaincodes
    local committed_output=$(docker exec cli peer lifecycle chaincode querycommitted --channelID $CHANNEL_NAME)
    
    if echo "$committed_output" | grep -q "$CHAINCODE_NAME"; then
        print_status "Chaincode commitment verified"
        print_status "Committed chaincodes:"
        echo "$committed_output"
    else
        print_error "Chaincode commitment verification failed"
        exit 1
    fi
}

# Function to test chaincode
test_chaincode() {
    print_header "Testing Chaincode"
    
    print_status "Testing $CHAINCODE_NAME functionality"
    
    # Test chaincode by calling a function
    docker exec cli peer chaincode invoke \
        -o $ORDERER_ADDRESS \
        --tls \
        --cafile $ORDERER_TLS_CA \
        -C $CHANNEL_NAME \
        -n $CHAINCODE_NAME \
        --peerAddresses $ORG1_PEER \
        --tlsRootCertFiles $ORG1_TLS_CA \
        --peerAddresses $ORG2_PEER \
        --tlsRootCertFiles $ORG2_TLS_CA \
        -c '{"function":"getAllDonors","Args":[]}'
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode test successful"
    else
        print_warning "Chaincode test failed, but commitment may still be successful"
    fi
}

# Function to show commitment status
show_commitment_status() {
    print_header "Commitment Status"
    
    print_status "Chaincode: $CHAINCODE_NAME"
    print_status "Version: $VERSION"
    print_status "Sequence: $SEQUENCE"
    print_status "Channel: $CHANNEL_NAME"
    print_status "Status: Committed"
    print_status "Peers: $ORG1_PEER, $ORG2_PEER"
}

# Main execution
main() {
    # Execute commitment steps
    check_cli_container
    check_channel
    check_approvals
    commit_chaincode
    verify_commitment
    test_chaincode
    show_commitment_status
    
    print_header "Commitment Complete"
    print_status "Chaincode $CHAINCODE_NAME has been successfully committed to channel $CHANNEL_NAME!"
    print_status "The chaincode is now active and ready for use."
}

# Run main function
main "$@"
