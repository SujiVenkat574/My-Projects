#!/bin/bash

# Blood Bank Chaincode Installation Script
# Usage: ./install-chaincode.sh <package_file> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>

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
if [ $# -lt 6 ]; then
    print_error "Usage: $0 <package_file> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>"
    print_error "Example: $0 bloodcc.tar.gz peer0.org1.example.com:7051 /path/to/tls/ca.crt Org1MSP /path/to/admin/msp Org1"
    exit 1
fi

# Parse arguments
PACKAGE_FILE=$1
PEER_ADDRESS=$2
TLS_CA=$3
MSP_ID=$4
ADMIN_MSP=$5
ORG_NAME=$6

print_header "Blood Bank Chaincode Installation"
print_status "Package: $PACKAGE_FILE"
print_status "Peer: $PEER_ADDRESS"
print_status "MSP: $MSP_ID"
print_status "Organization: $ORG_NAME"
echo ""

# Function to check if package file exists
check_package_file() {
    print_header "Validating Package File"
    
    if [ ! -f "$PACKAGE_FILE" ]; then
        print_error "Package file does not exist: $PACKAGE_FILE"
        exit 1
    fi
    
    local package_size=$(stat -c%s "$PACKAGE_FILE")
    print_status "Package file validated: $PACKAGE_FILE"
    print_status "Package size: $package_size bytes"
    
    if [ $package_size -eq 0 ]; then
        print_error "Package file is empty"
        exit 1
    fi
}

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

# Function to copy package to container
copy_package_to_container() {
    print_header "Copying Package to Container"
    
    print_status "Copying package to container"
    
    # Copy package file to container
    docker cp $PACKAGE_FILE cli:/opt/gopath/src/github.com/hyperledger/fabric/peer/
    
    if [ $? -eq 0 ]; then
        print_status "Package copied successfully to container"
    else
        print_error "Failed to copy package to container"
        exit 1
    fi
}

# Function to install chaincode
install_chaincode() {
    print_header "Installing Chaincode on $ORG_NAME"
    
    print_status "Installing chaincode on $PEER_ADDRESS"
    
    # Set environment variables for the specific org
    local env_vars=""
    if [ "$MSP_ID" = "Org2MSP" ]; then
        env_vars="-e CORE_PEER_LOCALMSPID=$MSP_ID -e CORE_PEER_MSPCONFIGPATH=$ADMIN_MSP -e CORE_PEER_ADDRESS=$PEER_ADDRESS -e CORE_PEER_TLS_ROOTCERT_FILE=$TLS_CA"
    fi
    
    # Install chaincode
    docker exec $env_vars cli peer lifecycle chaincode install $PACKAGE_FILE
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode installed successfully on $ORG_NAME"
    else
        print_error "Failed to install chaincode on $ORG_NAME"
        exit 1
    fi
}

# Function to verify installation
verify_installation() {
    print_header "Verifying Installation"
    
    print_status "Checking installed chaincodes"
    
    # Query installed chaincodes
    local env_vars=""
    if [ "$MSP_ID" = "Org2MSP" ]; then
        env_vars="-e CORE_PEER_LOCALMSPID=$MSP_ID -e CORE_PEER_MSPCONFIGPATH=$ADMIN_MSP -e CORE_PEER_ADDRESS=$PEER_ADDRESS -e CORE_PEER_TLS_ROOTCERT_FILE=$TLS_CA"
    fi
    
    local installed_output=$(docker exec $env_vars cli peer lifecycle chaincode queryinstalled)
    
    if echo "$installed_output" | grep -q "$PACKAGE_FILE"; then
        print_status "Chaincode installation verified on $ORG_NAME"
        
        # Extract package ID
        local package_id=$(echo "$installed_output" | grep -o "[a-f0-9]*" | head -1)
        if [ ! -z "$package_id" ]; then
            print_status "Package ID: $package_id"
        fi
    else
        print_error "Chaincode installation verification failed"
        exit 1
    fi
}

# Function to cleanup
cleanup() {
    print_header "Cleanup"
    
    print_status "Cleaning up container files"
    
    # Remove package file from container
    docker exec cli rm -f $PACKAGE_FILE
    
    print_status "Cleanup completed"
}

# Main execution
main() {
    # Execute installation steps
    check_package_file
    check_cli_container
    copy_package_to_container
    install_chaincode
    verify_installation
    cleanup
    
    print_header "Installation Complete"
    print_status "Chaincode has been successfully installed on $ORG_NAME!"
    print_status "Peer: $PEER_ADDRESS"
    print_status "MSP: $MSP_ID"
}

# Trap to ensure cleanup on exit
trap cleanup EXIT

# Run main function
main "$@"
