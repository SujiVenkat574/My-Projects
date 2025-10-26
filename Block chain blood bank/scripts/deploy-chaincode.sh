#!/bin/bash

# Blood Bank Chaincode Deployment Script
# Usage: ./deploy-chaincode.sh <chaincode_path> <chaincode_name> <version> [sequence]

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
    print_error "Usage: $0 <chaincode_path> <chaincode_name> <version> [sequence]"
    print_error "Example: $0 ./chaincode-nodejs bloodcc 1.0 1"
    exit 1
fi

# Parse arguments
CHAINCODE_PATH=$1
CHAINCODE_NAME=$2
VERSION=$3
SEQUENCE=${4:-1}

# Configuration
CHANNEL_NAME="bloodchannel"
PACKAGE_NAME="${CHAINCODE_NAME}.tar.gz"
ORDERER_ADDRESS="orderer.example.com:7050"
ORDERER_TLS_CA="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem"

# Org1 Configuration
ORG1_PEER="peer0.org1.example.com:7051"
ORG1_TLS_CA="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt"
ORG1_MSP="Org1MSP"
ORG1_ADMIN_MSP="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp"

# Org2 Configuration
ORG2_PEER="peer0.org2.example.com:9051"
ORG2_TLS_CA="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt"
ORG2_MSP="Org2MSP"
ORG2_ADMIN_MSP="/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp"

# Function to check if chaincode path exists
check_chaincode_path() {
    if [ ! -d "$CHAINCODE_PATH" ]; then
        print_error "Chaincode path does not exist: $CHAINCODE_PATH"
        exit 1
    fi
    
    if [ ! -f "$CHAINCODE_PATH/package.json" ]; then
        print_error "package.json not found in chaincode path: $CHAINCODE_PATH"
        exit 1
    fi
    
    print_status "Chaincode path validated: $CHAINCODE_PATH"
}

# Function to check if network is running
check_network() {
    print_header "Checking Network Status"
    
    # Check if CLI container is running
    if ! docker exec cli echo "CLI container is running" > /dev/null 2>&1; then
        print_error "CLI container is not running. Please start the network first."
        print_error "Run: docker-compose up -d"
        exit 1
    fi
    
    # Check if channel exists
    if ! docker exec cli peer channel list | grep -q "$CHANNEL_NAME"; then
        print_error "Channel $CHANNEL_NAME does not exist. Please create the channel first."
        exit 1
    fi
    
    print_status "Network is running and channel $CHANNEL_NAME exists"
}

# Function to package chaincode
package_chaincode() {
    print_header "Packaging Chaincode"
    
    print_status "Packaging $CHAINCODE_NAME version $VERSION from $CHAINCODE_PATH"
    
    # Package the chaincode
    docker exec cli peer lifecycle chaincode package $PACKAGE_NAME \
        --path ./chaincode \
        --lang node \
        --label ${CHAINCODE_NAME}_${VERSION}
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode packaged successfully: $PACKAGE_NAME"
    else
        print_error "Failed to package chaincode"
        exit 1
    fi
}

# Function to install chaincode on peer
install_chaincode() {
    local peer_address=$1
    local tls_ca=$2
    local msp_id=$3
    local admin_msp=$4
    local org_name=$5
    
    print_header "Installing Chaincode on $org_name"
    
    print_status "Installing $CHAINCODE_NAME on $peer_address"
    
    # Set environment variables for the specific org
    local env_vars=""
    if [ "$msp_id" = "Org2MSP" ]; then
        env_vars="-e CORE_PEER_LOCALMSPID=$msp_id -e CORE_PEER_MSPCONFIGPATH=$admin_msp -e CORE_PEER_ADDRESS=$peer_address -e CORE_PEER_TLS_ROOTCERT_FILE=$tls_ca"
    fi
    
    # Install chaincode
    docker exec $env_vars cli peer lifecycle chaincode install $PACKAGE_NAME
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode installed successfully on $org_name"
    else
        print_error "Failed to install chaincode on $org_name"
        exit 1
    fi
}

# Function to get package ID
get_package_id() {
    print_status "Getting package ID for $CHAINCODE_NAME"
    
    # Query installed chaincodes
    local installed_output=$(docker exec cli peer lifecycle chaincode queryinstalled)
    
    # Extract package ID for our chaincode
    local package_id=$(echo "$installed_output" | grep -o "${CHAINCODE_NAME}_${VERSION}:[a-f0-9]*" | head -1)
    
    if [ -z "$package_id" ]; then
        print_error "Failed to get package ID for $CHAINCODE_NAME"
        exit 1
    fi
    
    print_status "Package ID: $package_id"
    echo "$package_id"
}

# Function to approve chaincode for org
approve_chaincode() {
    local peer_address=$1
    local tls_ca=$2
    local msp_id=$3
    local admin_msp=$4
    local org_name=$5
    local package_id=$6
    
    print_header "Approving Chaincode for $org_name"
    
    print_status "Approving $CHAINCODE_NAME for $org_name"
    
    # Set environment variables for the specific org
    local env_vars=""
    if [ "$msp_id" = "Org2MSP" ]; then
        env_vars="-e CORE_PEER_LOCALMSPID=$msp_id -e CORE_PEER_MSPCONFIGPATH=$admin_msp -e CORE_PEER_ADDRESS=$peer_address -e CORE_PEER_TLS_ROOTCERT_FILE=$tls_ca"
    fi
    
    # Approve chaincode
    docker exec $env_vars cli peer lifecycle chaincode approveformyorg \
        -o $ORDERER_ADDRESS \
        --channelID $CHANNEL_NAME \
        --name $CHAINCODE_NAME \
        --version $VERSION \
        --package-id $package_id \
        --sequence $SEQUENCE \
        --tls \
        --cafile $ORDERER_TLS_CA
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode approved successfully for $org_name"
    else
        print_error "Failed to approve chaincode for $org_name"
        exit 1
    fi
}

# Function to commit chaincode
commit_chaincode() {
    print_header "Committing Chaincode"
    
    print_status "Committing $CHAINCODE_NAME to channel $CHANNEL_NAME"
    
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

# Function to verify deployment
verify_deployment() {
    print_header "Verifying Deployment"
    
    print_status "Checking chaincode deployment status"
    
    # Query committed chaincodes
    local committed_output=$(docker exec cli peer lifecycle chaincode querycommitted --channelID $CHANNEL_NAME)
    
    if echo "$committed_output" | grep -q "$CHAINCODE_NAME"; then
        print_status "Chaincode $CHAINCODE_NAME is successfully deployed and committed"
        print_status "Version: $VERSION"
        print_status "Sequence: $SEQUENCE"
        print_status "Channel: $CHANNEL_NAME"
    else
        print_error "Chaincode deployment verification failed"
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
        print_warning "Chaincode test failed, but deployment may still be successful"
    fi
}

# Function to cleanup
cleanup() {
    print_header "Cleanup"
    
    # Remove package file
    if [ -f "$PACKAGE_NAME" ]; then
        rm -f $PACKAGE_NAME
        print_status "Cleaned up package file: $PACKAGE_NAME"
    fi
}

# Main execution
main() {
    print_header "Blood Bank Chaincode Deployment"
    print_status "Chaincode: $CHAINCODE_NAME"
    print_status "Version: $VERSION"
    print_status "Sequence: $SEQUENCE"
    print_status "Path: $CHAINCODE_PATH"
    print_status "Channel: $CHANNEL_NAME"
    echo ""
    
    # Execute deployment steps
    check_chaincode_path
    check_network
    package_chaincode
    install_chaincode $ORG1_PEER $ORG1_TLS_CA $ORG1_MSP $ORG1_ADMIN_MSP "Org1"
    install_chaincode $ORG2_PEER $ORG2_TLS_CA $ORG2_MSP $ORG2_ADMIN_MSP "Org2"
    
    # Get package ID
    PACKAGE_ID=$(get_package_id)
    
    # Approve for both orgs
    approve_chaincode $ORG1_PEER $ORG1_TLS_CA $ORG1_MSP $ORG1_ADMIN_MSP "Org1" $PACKAGE_ID
    approve_chaincode $ORG2_PEER $ORG2_TLS_CA $ORG2_MSP $ORG2_ADMIN_MSP "Org2" $PACKAGE_ID
    
    # Commit chaincode
    commit_chaincode
    
    # Verify deployment
    verify_deployment
    
    # Test chaincode
    test_chaincode
    
    # Cleanup
    cleanup
    
    print_header "Deployment Complete"
    print_status "Chaincode $CHAINCODE_NAME version $VERSION has been successfully deployed!"
    print_status "You can now interact with the chaincode using the CLI or your application."
}

# Trap to ensure cleanup on exit
trap cleanup EXIT

# Run main function
main "$@"
