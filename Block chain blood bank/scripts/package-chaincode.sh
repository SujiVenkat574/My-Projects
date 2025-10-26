#!/bin/bash

# Blood Bank Chaincode Packaging Script
# Usage: ./package-chaincode.sh <chaincode_path> <chaincode_name> <version>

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
    print_error "Usage: $0 <chaincode_path> <chaincode_name> <version>"
    print_error "Example: $0 ./chaincode-nodejs bloodcc 1.0"
    exit 1
fi

# Parse arguments
CHAINCODE_PATH=$1
CHAINCODE_NAME=$2
VERSION=$3
PACKAGE_NAME="${CHAINCODE_NAME}.tar.gz"

print_header "Blood Bank Chaincode Packaging"
print_status "Chaincode: $CHAINCODE_NAME"
print_status "Version: $VERSION"
print_status "Path: $CHAINCODE_PATH"
print_status "Package: $PACKAGE_NAME"
echo ""

# Function to check if chaincode path exists
check_chaincode_path() {
    print_header "Validating Chaincode Path"
    
    if [ ! -d "$CHAINCODE_PATH" ]; then
        print_error "Chaincode path does not exist: $CHAINCODE_PATH"
        exit 1
    fi
    
    if [ ! -f "$CHAINCODE_PATH/package.json" ]; then
        print_error "package.json not found in chaincode path: $CHAINCODE_PATH"
        exit 1
    fi
    
    print_status "Chaincode path validated: $CHAINCODE_PATH"
    
    # Check for required files
    if [ ! -f "$CHAINCODE_PATH/index.js" ]; then
        print_error "index.js not found in chaincode path: $CHAINCODE_PATH"
        exit 1
    fi
    
    print_status "Required files found: package.json, index.js"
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

# Function to copy chaincode to container
copy_chaincode() {
    print_header "Copying Chaincode to Container"
    
    print_status "Copying chaincode from $CHAINCODE_PATH to container"
    
    # Create chaincode directory in container if it doesn't exist
    docker exec cli mkdir -p ./chaincode
    
    # Copy chaincode files to container
    docker cp $CHAINCODE_PATH/. cli:/opt/gopath/src/github.com/hyperledger/fabric/peer/chaincode/
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode copied successfully to container"
    else
        print_error "Failed to copy chaincode to container"
        exit 1
    fi
}

# Function to package chaincode
package_chaincode() {
    print_header "Packaging Chaincode"
    
    print_status "Packaging $CHAINCODE_NAME version $VERSION"
    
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

# Function to verify package
verify_package() {
    print_header "Verifying Package"
    
    print_status "Verifying package contents"
    
    # Check if package file exists
    if docker exec cli test -f $PACKAGE_NAME; then
        print_status "Package file exists: $PACKAGE_NAME"
        
        # Get package size
        local package_size=$(docker exec cli stat -c%s $PACKAGE_NAME)
        print_status "Package size: $package_size bytes"
        
        if [ $package_size -gt 0 ]; then
            print_status "Package verification successful"
        else
            print_error "Package file is empty"
            exit 1
        fi
    else
        print_error "Package file not found: $PACKAGE_NAME"
        exit 1
    fi
}

# Function to copy package to host
copy_package_to_host() {
    print_header "Copying Package to Host"
    
    print_status "Copying package from container to host"
    
    # Copy package from container to host
    docker cp cli:/opt/gopath/src/github.com/hyperledger/fabric/peer/$PACKAGE_NAME ./
    
    if [ $? -eq 0 ]; then
        print_status "Package copied to host: ./$PACKAGE_NAME"
        
        # Verify package on host
        if [ -f "./$PACKAGE_NAME" ]; then
            local host_package_size=$(stat -c%s ./$PACKAGE_NAME)
            print_status "Host package size: $host_package_size bytes"
        else
            print_error "Package not found on host"
            exit 1
        fi
    else
        print_error "Failed to copy package to host"
        exit 1
    fi
}

# Function to show package info
show_package_info() {
    print_header "Package Information"
    
    print_status "Package Name: $PACKAGE_NAME"
    print_status "Chaincode Name: $CHAINCODE_NAME"
    print_status "Version: $VERSION"
    print_status "Label: ${CHAINCODE_NAME}_${VERSION}"
    print_status "Language: node"
    print_status "Location: ./$PACKAGE_NAME"
    
    if [ -f "./$PACKAGE_NAME" ]; then
        local package_size=$(stat -c%s ./$PACKAGE_NAME)
        print_status "Size: $package_size bytes"
        print_status "Created: $(date)"
    fi
}

# Function to cleanup container
cleanup_container() {
    print_header "Cleanup Container"
    
    print_status "Cleaning up container files"
    
    # Remove chaincode directory from container
    docker exec cli rm -rf ./chaincode
    
    # Remove package file from container
    docker exec cli rm -f $PACKAGE_NAME
    
    print_status "Container cleanup completed"
}

# Main execution
main() {
    # Execute packaging steps
    check_chaincode_path
    check_cli_container
    copy_chaincode
    package_chaincode
    verify_package
    copy_package_to_host
    show_package_info
    cleanup_container
    
    print_header "Packaging Complete"
    print_status "Chaincode $CHAINCODE_NAME version $VERSION has been packaged successfully!"
    print_status "Package file: ./$PACKAGE_NAME"
    print_status "You can now deploy this package using the deploy script."
}

# Trap to ensure cleanup on exit
trap cleanup_container EXIT

# Run main function
main "$@"
