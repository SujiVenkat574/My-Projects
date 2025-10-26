#!/bin/bash

# Blood Bank Chaincode Lifecycle Helper Script
# A unified interface for chaincode lifecycle operations

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_header() {
    echo -e "${BLUE}=== $1 ===${NC}"
}

print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Configuration
CHAINCODE_PATH="../chaincode-nodejs"
CHAINCODE_NAME="bloodcc"
VERSION="1.0"
SEQUENCE="1"
CHANNEL_NAME="bloodchannel"

# Display usage
usage() {
    echo "Usage: $0 <command> [options]"
    echo ""
    echo "Commands:"
    echo "  package            - Package the chaincode"
    echo "  install-org1       - Install on Org1 peer"
    echo "  install-org2       - Install on Org2 peer"
    echo "  install-all        - Install on all peers"
    echo "  approve-org1       - Approve for Org1"
    echo "  approve-org2       - Approve for Org2"
    echo "  approve-all        - Approve for all organizations"
    echo "  commit             - Commit chaincode to channel"
    echo "  status             - Check deployment status"
    echo "  test               - Test chaincode"
    echo "  full-deploy        - Complete deployment (recommended)"
    echo ""
    echo "Examples:"
    echo "  $0 full-deploy"
    echo "  $0 package"
    echo "  $0 commit"
    exit 1
}

# Package chaincode
package() {
    print_header "Packaging Chaincode"
    ./package-chaincode.sh $CHAINCODE_PATH $CHAINCODE_NAME $VERSION
}

# Install on Org1
install_org1() {
    print_header "Installing on Org1"
    ./install-chaincode.sh ${CHAINCODE_NAME}.tar.gz \
        peer0.org1.example.com:7051 \
        /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
        Org1MSP \
        /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
        Org1
}

# Install on Org2
install_org2() {
    print_header "Installing on Org2"
    ./install-chaincode.sh ${CHAINCODE_NAME}.tar.gz \
        peer0.org2.example.com:9051 \
        /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt \
        Org2MSP \
        /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp \
        Org2
}

# Install on all peers
install_all() {
    install_org1
    install_org2
}

# Approve for Org1 (requires package ID)
approve_org1() {
    if [ -z "$PACKAGE_ID" ]; then
        print_error "Package ID required. Get it from installation output or use 'status' command"
        exit 1
    fi
    print_header "Approving for Org1"
    ./approve-chaincode.sh $CHAINCODE_NAME $VERSION $SEQUENCE $PACKAGE_ID \
        peer0.org1.example.com:7051 \
        /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
        Org1MSP \
        /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
        Org1
}

# Approve for Org2 (requires package ID)
approve_org2() {
    if [ -z "$PACKAGE_ID" ]; then
        print_error "Package ID required. Get it from installation output or use 'status' command"
        exit 1
    fi
    print_header "Approving for Org2"
    ./approve-chaincode.sh $CHAINCODE_NAME $VERSION $SEQUENCE $PACKAGE_ID \
        peer0.org2.example.com:9051 \
        /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt \
        Org2MSP \
        /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp \
        Org2
}

# Approve for all organizations
approve_all() {
    approve_org1
    approve_org2
}

# Commit chaincode
commit() {
    print_header "Committing Chaincode"
    ./commit-chaincode.sh $CHAINCODE_NAME $VERSION $SEQUENCE
}

# Check deployment status
status() {
    print_header "Deployment Status"
    
    print_status "Checking CLI container..."
    if docker exec cli echo "CLI container is running" > /dev/null 2>&1; then
        print_status "✓ CLI container is running"
    else
        print_error "✗ CLI container is not running"
    fi
    
    print_status "Checking channel..."
    if docker exec cli peer channel list | grep -q "$CHANNEL_NAME"; then
        print_status "✓ Channel $CHANNEL_NAME exists"
    else
        print_error "✗ Channel $CHANNEL_NAME does not exist"
    fi
    
    print_status "Checking installed chaincodes..."
    docker exec cli peer lifecycle chaincode queryinstalled
    
    print_status "Checking committed chaincodes..."
    docker exec cli peer lifecycle chaincode querycommitted --channelID $CHANNEL_NAME
}

# Test chaincode
test() {
    print_header "Testing Chaincode"
    
    docker exec cli peer chaincode query -C $CHANNEL_NAME -n $CHAINCODE_NAME \
        -c '{"function":"getAllDonors","Args":[]}'
}

# Full deployment
full_deploy() {
    print_header "Full Chaincode Deployment"
    print_status "This will package, install, approve, and commit the chaincode"
    
    # Package
    package
    
    # Install
    install_all
    
    # Get package ID
    print_status "Getting package ID..."
    OUTPUT=$(docker exec cli peer lifecycle chaincode queryinstalled 2>&1)
    PACKAGE_ID=$(echo "$OUTPUT" | grep -o "${CHAINCODE_NAME}_${VERSION}:[a-f0-9]*" | head -1)
    
    if [ -z "$PACKAGE_ID" ]; then
        print_error "Failed to get package ID"
        exit 1
    fi
    
    print_status "Package ID: $PACKAGE_ID"
    
    # Approve
    approve_all
    
    # Commit
    commit
    
    # Status
    status
    
    print_header "Deployment Complete"
}

# Main
if [ $# -eq 0 ]; then
    usage
fi

COMMAND=$1
shift

case $COMMAND in
    package)
        package
        ;;
    install-org1)
        install_org1
        ;;
    install-org2)
        install_org2
        ;;
    install-all)
        install_all
        ;;
    approve-org1)
        PACKAGE_ID=$1
        approve_org1
        ;;
    approve-org2)
        PACKAGE_ID=$1
        approve_org2
        ;;
    approve-all)
        PACKAGE_ID=$1
        approve_all
        ;;
    commit)
        commit
        ;;
    status)
        status
        ;;
    test)
        test
        ;;
    full-deploy)
        full_deploy
        ;;
    *)
        print_error "Unknown command: $COMMAND"
        usage
        ;;
esac

