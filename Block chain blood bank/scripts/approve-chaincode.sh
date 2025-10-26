#!/bin/bash

# Blood Bank Chaincode Approval Script
# Usage: ./approve-chaincode.sh <chaincode_name> <version> <sequence> <package_id> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>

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
if [ $# -lt 9 ]; then
    print_error "Usage: $0 <chaincode_name> <version> <sequence> <package_id> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>"
    print_error "Example: $0 bloodcc 1.0 1 package_id peer0.org1.example.com:7051 /path/to/tls/ca.crt Org1MSP /path/to/admin/msp Org1"
    exit 1
fi

# Parse arguments
CHAINCODE_NAME=$1
VERSION=$2
SEQUENCE=$3
PACKAGE_ID=$4
PEER_ADDRESS=$5
TLS_CA=$6
MSP_ID=$7
ADMIN_MSP=$8
ORG_NAME=$9

# Configuration
CHANNEL_NAME="bloodchannel"
ORDERER_ADDRESS="orderer.example.com:7050"
ORDERER_TLS_CA="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem"

print_header "Blood Bank Chaincode Approval"
print_status "Chaincode: $CHAINCODE_NAME"
print_status "Version: $VERSION"
print_status "Sequence: $SEQUENCE"
print_status "Package ID: $PACKAGE_ID"
print_status "Peer: $PEER_ADDRESS"
print_status "MSP: $MSP_ID"
print_status "Organization: $ORG_NAME"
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

# Function to check if chaincode is installed
check_chaincode_installed() {
    print_header "Checking Chaincode Installation"
    
    print_status "Verifying chaincode is installed on $ORG_NAME"
    
    # Set environment variables for the specific org
    local env_vars=""
    if [ "$MSP_ID" = "Org2MSP" ]; then
        env_vars="-e CORE_PEER_LOCALMSPID=$MSP_ID -e CORE_PEER_MSPCONFIGPATH=$ADMIN_MSP -e CORE_PEER_ADDRESS=$PEER_ADDRESS -e CORE_PEER_TLS_ROOTCERT_FILE=$TLS_CA"
    fi
    
    # Query installed chaincodes
    local installed_output=$(docker exec $env_vars cli peer lifecycle chaincode queryinstalled)
    
    if echo "$installed_output" | grep -q "$PACKAGE_ID"; then
        print_status "Chaincode is installed on $ORG_NAME"
    else
        print_error "Chaincode is not installed on $ORG_NAME. Please install it first."
        exit 1
    fi
}

# Function to approve chaincode
approve_chaincode() {
    print_header "Approving Chaincode for $ORG_NAME"
    
    print_status "Approving $CHAINCODE_NAME version $VERSION for $ORG_NAME"
    
    # Set environment variables for the specific org
    local env_vars=""
    if [ "$MSP_ID" = "Org2MSP" ]; then
        env_vars="-e CORE_PEER_LOCALMSPID=$MSP_ID -e CORE_PEER_MSPCONFIGPATH=$ADMIN_MSP -e CORE_PEER_ADDRESS=$PEER_ADDRESS -e CORE_PEER_TLS_ROOTCERT_FILE=$TLS_CA"
    fi
    
    # Approve chaincode
    docker exec $env_vars cli peer lifecycle chaincode approveformyorg \
        -o $ORDERER_ADDRESS \
        --channelID $CHANNEL_NAME \
        --name $CHAINCODE_NAME \
        --version $VERSION \
        --package-id $PACKAGE_ID \
        --sequence $SEQUENCE \
        --tls \
        --cafile $ORDERER_TLS_CA
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode approved successfully for $ORG_NAME"
    else
        print_error "Failed to approve chaincode for $ORG_NAME"
        exit 1
    fi
}

# Function to verify approval
verify_approval() {
    print_header "Verifying Approval"
    
    print_status "Checking approval status for $ORG_NAME"
    
    # Set environment variables for the specific org
    local env_vars=""
    if [ "$MSP_ID" = "Org2MSP" ]; then
        env_vars="-e CORE_PEER_LOCALMSPID=$MSP_ID -e CORE_PEER_MSPCONFIGPATH=$ADMIN_MSP -e CORE_PEER_ADDRESS=$PEER_ADDRESS -e CORE_PEER_TLS_ROOTCERT_FILE=$TLS_CA"
    fi
    
    # Query committed chaincodes
    local committed_output=$(docker exec $env_vars cli peer lifecycle chaincode querycommitted --channelID $CHANNEL_NAME)
    
    if echo "$committed_output" | grep -q "$CHAINCODE_NAME"; then
        print_status "Chaincode approval verified for $ORG_NAME"
    else
        print_warning "Chaincode approval verification inconclusive (may need to be committed first)"
    fi
}

# Function to show approval status
show_approval_status() {
    print_header "Approval Status"
    
    print_status "Chaincode: $CHAINCODE_NAME"
    print_status "Version: $VERSION"
    print_status "Sequence: $SEQUENCE"
    print_status "Organization: $ORG_NAME"
    print_status "MSP: $MSP_ID"
    print_status "Status: Approved"
}

# Main execution
main() {
    # Execute approval steps
    check_cli_container
    check_channel
    check_chaincode_installed
    approve_chaincode
    verify_approval
    show_approval_status
    
    print_header "Approval Complete"
    print_status "Chaincode $CHAINCODE_NAME has been successfully approved for $ORG_NAME!"
    print_status "You can now commit the chaincode to the channel."
}

# Run main function
main "$@"
