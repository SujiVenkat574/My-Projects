#!/bin/bash

# Blood Bank Chaincode Lifecycle Management Script
# Usage: ./chaincode-lifecycle.sh <action> [arguments...]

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

# Function to show usage
show_usage() {
    echo "Blood Bank Chaincode Lifecycle Management"
    echo ""
    echo "Usage: $0 <action> [arguments...]"
    echo ""
    echo "Actions:"
    echo "  package <chaincode_path> <chaincode_name> <version>"
    echo "    Package chaincode for deployment"
    echo ""
    echo "  install <package_file> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>"
    echo "    Install chaincode on a peer"
    echo ""
    echo "  approve <chaincode_name> <version> <sequence> <package_id> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>"
    echo "    Approve chaincode for an organization"
    echo ""
    echo "  commit <chaincode_name> <version> <sequence>"
    echo "    Commit chaincode to the channel"
    echo ""
    echo "  deploy <chaincode_path> <chaincode_name> <version> [sequence]"
    echo "    Complete deployment (package + install + approve + commit)"
    echo ""
    echo "  status <chaincode_name>"
    echo "    Check chaincode status"
    echo ""
    echo "  test <chaincode_name>"
    echo "    Test chaincode functionality"
    echo ""
    echo "Examples:"
    echo "  $0 package ./chaincode-nodejs bloodcc 1.0"
    echo "  $0 deploy ./chaincode-nodejs bloodcc 1.0 1"
    echo "  $0 status bloodcc"
    echo "  $0 test bloodcc"
}

# Function to check if network is running
check_network() {
    if ! docker exec cli echo "CLI container is running" > /dev/null 2>&1; then
        print_error "CLI container is not running. Please start the network first."
        print_error "Run: docker-compose up -d"
        exit 1
    fi
}

# Function to package chaincode
package_chaincode() {
    if [ $# -lt 3 ]; then
        print_error "Usage: package <chaincode_path> <chaincode_name> <version>"
        exit 1
    fi
    
    local chaincode_path=$1
    local chaincode_name=$2
    local version=$3
    
    print_header "Packaging Chaincode"
    ./scripts/package-chaincode.sh "$chaincode_path" "$chaincode_name" "$version"
}

# Function to install chaincode
install_chaincode() {
    if [ $# -lt 6 ]; then
        print_error "Usage: install <package_file> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>"
        exit 1
    fi
    
    local package_file=$1
    local peer_address=$2
    local tls_ca=$3
    local msp_id=$4
    local admin_msp=$5
    local org_name=$6
    
    print_header "Installing Chaincode"
    ./scripts/install-chaincode.sh "$package_file" "$peer_address" "$tls_ca" "$msp_id" "$admin_msp" "$org_name"
}

# Function to approve chaincode
approve_chaincode() {
    if [ $# -lt 9 ]; then
        print_error "Usage: approve <chaincode_name> <version> <sequence> <package_id> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>"
        exit 1
    fi
    
    local chaincode_name=$1
    local version=$2
    local sequence=$3
    local package_id=$4
    local peer_address=$5
    local tls_ca=$6
    local msp_id=$7
    local admin_msp=$8
    local org_name=$9
    
    print_header "Approving Chaincode"
    ./scripts/approve-chaincode.sh "$chaincode_name" "$version" "$sequence" "$package_id" "$peer_address" "$tls_ca" "$msp_id" "$admin_msp" "$org_name"
}

# Function to commit chaincode
commit_chaincode() {
    if [ $# -lt 3 ]; then
        print_error "Usage: commit <chaincode_name> <version> <sequence>"
        exit 1
    fi
    
    local chaincode_name=$1
    local version=$2
    local sequence=$3
    
    print_header "Committing Chaincode"
    ./scripts/commit-chaincode.sh "$chaincode_name" "$version" "$sequence"
}

# Function to deploy chaincode (complete lifecycle)
deploy_chaincode() {
    if [ $# -lt 3 ]; then
        print_error "Usage: deploy <chaincode_path> <chaincode_name> <version> [sequence]"
        exit 1
    fi
    
    local chaincode_path=$1
    local chaincode_name=$2
    local version=$3
    local sequence=${4:-1}
    
    print_header "Deploying Chaincode (Complete Lifecycle)"
    ./scripts/deploy-chaincode.sh "$chaincode_path" "$chaincode_name" "$version" "$sequence"
}

# Function to check chaincode status
check_status() {
    if [ $# -lt 1 ]; then
        print_error "Usage: status <chaincode_name>"
        exit 1
    fi
    
    local chaincode_name=$1
    local channel_name="bloodchannel"
    
    print_header "Chaincode Status"
    print_status "Checking status for $chaincode_name"
    
    check_network
    
    # Query committed chaincodes
    local committed_output=$(docker exec cli peer lifecycle chaincode querycommitted --channelID $channel_name)
    
    if echo "$committed_output" | grep -q "$chaincode_name"; then
        print_status "Chaincode $chaincode_name is committed to channel $channel_name"
        echo ""
        print_status "Committed chaincodes:"
        echo "$committed_output"
    else
        print_warning "Chaincode $chaincode_name is not committed to channel $channel_name"
    fi
    
    # Query installed chaincodes
    print_status "Installed chaincodes:"
    docker exec cli peer lifecycle chaincode queryinstalled
}

# Function to test chaincode
test_chaincode() {
    if [ $# -lt 1 ]; then
        print_error "Usage: test <chaincode_name>"
        exit 1
    fi
    
    local chaincode_name=$1
    local channel_name="bloodchannel"
    
    print_header "Testing Chaincode"
    print_status "Testing $chaincode_name functionality"
    
    check_network
    
    # Test chaincode by calling a function
    docker exec cli peer chaincode invoke \
        -o orderer.example.com:7050 \
        --tls \
        --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem \
        -C $channel_name \
        -n $chaincode_name \
        --peerAddresses peer0.org1.example.com:7051 \
        --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
        --peerAddresses peer0.org2.example.com:9051 \
        --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt \
        -c '{"function":"getAllDonors","Args":[]}'
    
    if [ $? -eq 0 ]; then
        print_status "Chaincode test successful"
    else
        print_error "Chaincode test failed"
        exit 1
    fi
}

# Function to make scripts executable
make_scripts_executable() {
    print_status "Making scripts executable"
    chmod +x scripts/*.sh
}

# Main execution
main() {
    if [ $# -lt 1 ]; then
        show_usage
        exit 1
    fi
    
    local action=$1
    shift
    
    # Make scripts executable
    make_scripts_executable
    
    case $action in
        package)
            package_chaincode "$@"
            ;;
        install)
            install_chaincode "$@"
            ;;
        approve)
            approve_chaincode "$@"
            ;;
        commit)
            commit_chaincode "$@"
            ;;
        deploy)
            deploy_chaincode "$@"
            ;;
        status)
            check_status "$@"
            ;;
        test)
            test_chaincode "$@"
            ;;
        help|--help|-h)
            show_usage
            ;;
        *)
            print_error "Unknown action: $action"
            show_usage
            exit 1
            ;;
    esac
}

# Run main function
main "$@"
