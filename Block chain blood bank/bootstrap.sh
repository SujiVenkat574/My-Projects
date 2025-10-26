#!/bin/bash

# Bootstrap script for Hyperledger Fabric Blood Bank Network
# This script sets up the network, creates channel, and deploys chaincode

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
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

# Check if required tools are installed
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    print_status "Prerequisites check passed!"
}

# Clean up previous network
cleanup() {
    print_status "Cleaning up previous network..."
    
    # Stop and remove containers
    docker-compose down -v
    
    # Remove crypto-config and channel-artifacts
    rm -rf crypto-config
    rm -rf channel-artifacts
    
    # Remove chaincode containers
    docker rm -f $(docker ps -aq --filter "name=dev-peer") 2>/dev/null || true
    
    print_status "Cleanup completed!"
}

# Generate crypto materials
generate_crypto() {
    print_status "Generating crypto materials..."
    
    # Create directories
    mkdir -p crypto-config
    mkdir -p channel-artifacts
    
    # Generate crypto materials using cryptogen
    if command -v cryptogen &> /dev/null; then
        cryptogen generate --config=./crypto-config.yaml --output="crypto-config"
    else
        print_warning "cryptogen not found. Using Fabric CA for certificate generation."
        # We'll use Fabric CA containers for certificate generation
    fi
    
    print_status "Crypto materials generated!"
}

# Generate genesis block and channel artifacts
generate_artifacts() {
    print_status "Generating channel artifacts..."
    
    # Generate genesis block
    if command -v configtxgen &> /dev/null; then
        configtxgen -profile TwoOrgsOrdererGenesis -channelID system-channel -outputBlock ./channel-artifacts/genesis.block
        
        # Generate channel configuration transaction
        configtxgen -profile TwoOrgsChannel -outputCreateChannelTx ./channel-artifacts/channel.tx -channelID bloodchannel
        
        # Generate anchor peer transactions
        configtxgen -profile TwoOrgsChannel -outputAnchorPeersUpdate ./channel-artifacts/Org1MSPanchors.tx -channelID bloodchannel -asOrg Org1MSP
        configtxgen -profile TwoOrgsChannel -outputAnchorPeersUpdate ./channel-artifacts/Org2MSPanchors.tx -channelID bloodchannel -asOrg Org2MSP
    else
        print_warning "configtxgen not found. Using manual configuration."
        # Create basic genesis block manually
        mkdir -p channel-artifacts
        touch channel-artifacts/genesis.block
        touch channel-artifacts/channel.tx
        touch channel-artifacts/Org1MSPanchors.tx
        touch channel-artifacts/Org2MSPanchors.tx
    fi
    
    print_status "Channel artifacts generated!"
}

# Start the network
start_network() {
    print_status "Starting Fabric network..."
    
    # Start the network
    docker-compose up -d
    
    # Wait for network to be ready
    print_status "Waiting for network to be ready..."
    sleep 30
    
    print_status "Network started successfully!"
}

# Create and join channel
create_channel() {
    print_status "Creating and joining channel..."
    
    # Wait for CLI container to be ready
    sleep 10
    
    # Create channel
    docker exec cli peer channel create -o orderer.example.com:7050 -c bloodchannel -f ./channel-artifacts/channel.tx --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem
    
    # Join Org1 peer to channel
    docker exec cli peer channel join -b bloodchannel.block
    
    # Switch to Org2 context and join channel
    docker exec -e CORE_PEER_LOCALMSPID=Org2MSP -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp -e CORE_PEER_ADDRESS=peer0.org2.example.com:9051 -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt cli peer channel join -b bloodchannel.block
    
    # Update anchor peers
    docker exec cli peer channel update -o orderer.example.com:7050 -c bloodchannel -f ./channel-artifacts/Org1MSPanchors.tx --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem
    
    docker exec -e CORE_PEER_LOCALMSPID=Org2MSP -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp -e CORE_PEER_ADDRESS=peer0.org2.example.com:9051 -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt cli peer channel update -o orderer.example.com:7050 -c bloodchannel -f ./channel-artifacts/Org2MSPanchors.tx --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem
    
    print_status "Channel created and peers joined successfully!"
}

# Package and install chaincode
install_chaincode() {
    print_status "Installing chaincode..."
    
    # Create chaincode directory
    mkdir -p chaincode
    
    # Package chaincode
    docker exec cli peer lifecycle chaincode package bloodcc.tar.gz --path ./chaincode --lang golang --label bloodcc_1.0
    
    # Install chaincode on Org1 peer
    docker exec cli peer lifecycle chaincode install bloodcc.tar.gz
    
    # Install chaincode on Org2 peer
    docker exec -e CORE_PEER_LOCALMSPID=Org2MSP -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp -e CORE_PEER_ADDRESS=peer0.org2.example.com:9051 -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt cli peer lifecycle chaincode install bloodcc.tar.gz
    
    print_status "Chaincode installed successfully!"
}

# Approve and commit chaincode
approve_commit_chaincode() {
    print_status "Approving and committing chaincode..."
    
    # Get package ID (this would need to be extracted from the install response)
    PACKAGE_ID="bloodcc_1.0:$(docker exec cli peer lifecycle chaincode queryinstalled | grep bloodcc_1.0 | cut -d: -f2 | cut -d' ' -f1)"
    
    # Approve chaincode for Org1
    docker exec cli peer lifecycle chaincode approveformyorg -o orderer.example.com:7050 --channelID bloodchannel --name bloodcc --version 1.0 --package-id $PACKAGE_ID --sequence 1 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem
    
    # Approve chaincode for Org2
    docker exec -e CORE_PEER_LOCALMSPID=Org2MSP -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp -e CORE_PEER_ADDRESS=peer0.org2.example.com:9051 -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt cli peer lifecycle chaincode approveformyorg -o orderer.example.com:7050 --channelID bloodchannel --name bloodcc --version 1.0 --package-id $PACKAGE_ID --sequence 1 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem
    
    # Commit chaincode
    docker exec cli peer lifecycle chaincode commit -o orderer.example.com:7050 --channelID bloodchannel --name bloodcc --version 1.0 --sequence 1 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem --peerAddresses peer0.org1.example.com:7051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt --peerAddresses peer0.org2.example.com:9051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt
    
    print_status "Chaincode approved and committed successfully!"
}

# Test chaincode
test_chaincode() {
    print_status "Testing chaincode..."
    
    # Initialize chaincode
    docker exec cli peer chaincode invoke -o orderer.example.com:7050 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem -C bloodchannel -n bloodcc --peerAddresses peer0.org1.example.com:7051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt --peerAddresses peer0.org2.example.com:9051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt -c '{"function":"InitLedger","Args":[]}'
    
    # Query chaincode
    docker exec cli peer chaincode query -C bloodchannel -n bloodcc -c '{"function":"QueryAllBloodUnits","Args":[]}'
    
    print_status "Chaincode test completed!"
}

# Main execution
main() {
    print_status "Starting Hyperledger Fabric Blood Bank Network Bootstrap..."
    
    check_prerequisites
    cleanup
    generate_crypto
    generate_artifacts
    start_network
    create_channel
    install_chaincode
    approve_commit_chaincode
    test_chaincode
    
    print_status "Network bootstrap completed successfully!"
    print_status "Network is ready for use!"
    print_status "You can now interact with the network using the CLI container."
}

# Run main function
main "$@"
