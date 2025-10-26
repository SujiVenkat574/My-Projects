#!/bin/bash

# Network setup script for Hyperledger Fabric Blood Bank Network
# This script provides commands to start, stop, and manage the network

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

# Start the network
start_network() {
    print_header "Starting Hyperledger Fabric Network"
    print_status "Starting all services..."
    docker-compose up -d
    print_status "Network started successfully!"
    print_status "Services running:"
    docker-compose ps
}

# Stop the network
stop_network() {
    print_header "Stopping Hyperledger Fabric Network"
    print_status "Stopping all services..."
    docker-compose down
    print_status "Network stopped successfully!"
}

# Clean network (remove volumes and data)
clean_network() {
    print_header "Cleaning Hyperledger Fabric Network"
    print_status "Stopping and removing all containers and volumes..."
    docker-compose down -v
    docker system prune -f
    print_status "Network cleaned successfully!"
}

# Show network status
show_status() {
    print_header "Network Status"
    print_status "Container status:"
    docker-compose ps
    echo ""
    print_status "Network logs (last 20 lines):"
    docker-compose logs --tail=20
}

# Show logs
show_logs() {
    print_header "Network Logs"
    if [ -z "$1" ]; then
        print_status "Showing logs for all services..."
        docker-compose logs -f
    else
        print_status "Showing logs for $1..."
        docker-compose logs -f "$1"
    fi
}

# Execute CLI commands
cli_exec() {
    print_header "Executing CLI Command"
    if [ -z "$1" ]; then
        print_error "Please provide a command to execute"
        exit 1
    fi
    
    print_status "Executing: $1"
    docker exec cli $1
}

# Interactive CLI session
cli_interactive() {
    print_header "Starting Interactive CLI Session"
    print_status "Connecting to CLI container..."
    docker exec -it cli bash
}

# Test chaincode
test_chaincode() {
    print_header "Testing Chaincode"
    
    print_status "Querying all blood units..."
    docker exec cli peer chaincode query -C bloodchannel -n bloodcc -c '{"function":"QueryAllBloodUnits","Args":[]}'
    
    print_status "Querying blood units by type (A)..."
    docker exec cli peer chaincode query -C bloodchannel -n bloodcc -c '{"function":"QueryBloodUnitsByType","Args":["A"]}'
    
    print_status "Querying available blood units..."
    docker exec cli peer chaincode query -C bloodchannel -n bloodcc -c '{"function":"QueryBloodUnitsByStatus","Args":["Available"]}'
}

# Create new blood unit
create_blood_unit() {
    print_header "Creating New Blood Unit"
    
    if [ -z "$1" ] || [ -z "$2" ] || [ -z "$3" ] || [ -z "$4" ] || [ -z "$5" ] || [ -z "$6" ]; then
        print_error "Usage: create_blood_unit <id> <bloodType> <rhFactor> <donorID> <bloodBankID> <location>"
        print_status "Example: create_blood_unit BU004 O Positive DONOR004 BB001 'Blood Bank Central'"
        exit 1
    fi
    
    print_status "Creating blood unit: $1"
    docker exec cli peer chaincode invoke -o orderer.example.com:7050 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem -C bloodchannel -n bloodcc --peerAddresses peer0.org1.example.com:7051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt --peerAddresses peer0.org2.example.com:9051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt -c "{\"function\":\"CreateBloodUnit\",\"Args\":[\"$1\",\"$2\",\"$3\",\"$4\",\"$5\",\"$6\",\"450\"]}"
}

# Reserve blood unit
reserve_blood_unit() {
    print_header "Reserving Blood Unit"
    
    if [ -z "$1" ] || [ -z "$2" ]; then
        print_error "Usage: reserve_blood_unit <bloodUnitID> <hospitalID>"
        print_status "Example: reserve_blood_unit BU001 HOSP001"
        exit 1
    fi
    
    print_status "Reserving blood unit $1 for hospital $2"
    docker exec cli peer chaincode invoke -o orderer.example.com:7050 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem -C bloodchannel -n bloodcc --peerAddresses peer0.org1.example.com:7051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt --peerAddresses peer0.org2.example.com:9051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt -c "{\"function\":\"ReserveBloodUnit\",\"Args\":[\"$1\",\"$2\"]}"
}

# Show help
show_help() {
    print_header "Hyperledger Fabric Blood Bank Network Management"
    echo "Usage: $0 <command> [options]"
    echo ""
    echo "Commands:"
    echo "  start                 Start the network"
    echo "  stop                  Stop the network"
    echo "  clean                 Clean the network (remove volumes)"
    echo "  status                Show network status"
    echo "  logs [service]        Show logs (optionally for specific service)"
    echo "  cli <command>         Execute CLI command"
    echo "  interactive           Start interactive CLI session"
    echo "  test                  Test chaincode functionality"
    echo "  create-unit <args>    Create new blood unit"
    echo "  reserve <id> <hosp>   Reserve blood unit for hospital"
    echo "  help                  Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 start"
    echo "  $0 logs orderer.example.com"
    echo "  $0 cli 'peer channel list'"
    echo "  $0 create-unit BU004 O Positive DONOR004 BB001 'Blood Bank Central'"
    echo "  $0 reserve BU001 HOSP001"
}

# Main execution
case "$1" in
    start)
        start_network
        ;;
    stop)
        stop_network
        ;;
    clean)
        clean_network
        ;;
    status)
        show_status
        ;;
    logs)
        show_logs "$2"
        ;;
    cli)
        shift
        cli_exec "$@"
        ;;
    interactive)
        cli_interactive
        ;;
    test)
        test_chaincode
        ;;
    create-unit)
        shift
        create_blood_unit "$@"
        ;;
    reserve)
        reserve_blood_unit "$2" "$3"
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        print_error "Unknown command: $1"
        show_help
        exit 1
        ;;
esac
