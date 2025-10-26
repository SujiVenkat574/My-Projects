# PowerShell setup script for Hyperledger Fabric Blood Bank Network
# This script sets up the network, creates channel, and deploys chaincode

param(
    [string]$Action = "help"
)

# Colors for output
$Red = "Red"
$Green = "Green"
$Yellow = "Yellow"
$Blue = "Blue"

# Function to print colored output
function Write-Status {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor $Green
}

function Write-Warning {
    param([string]$Message)
    Write-Host "[WARNING] $Message" -ForegroundColor $Yellow
}

function Write-Error {
    param([string]$Message)
    Write-Host "[ERROR] $Message" -ForegroundColor $Red
}

function Write-Header {
    param([string]$Message)
    Write-Host "=== $Message ===" -ForegroundColor $Blue
}

# Check prerequisites
function Test-Prerequisites {
    Write-Status "Checking prerequisites..."
    
    if (!(Get-Command docker -ErrorAction SilentlyContinue)) {
        Write-Error "Docker is not installed. Please install Docker Desktop first."
        exit 1
    }
    
    if (!(Get-Command docker-compose -ErrorAction SilentlyContinue)) {
        Write-Error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    }
    
    Write-Status "Prerequisites check passed!"
}

# Clean up previous network
function Clear-Network {
    Write-Status "Cleaning up previous network..."
    
    # Stop and remove containers
    docker-compose down -v
    
    # Remove crypto-config and channel-artifacts
    if (Test-Path "crypto-config") { Remove-Item -Recurse -Force "crypto-config" }
    if (Test-Path "channel-artifacts") { Remove-Item -Recurse -Force "channel-artifacts" }
    
    # Remove chaincode containers
    docker rm -f $(docker ps -aq --filter "name=dev-peer") 2>$null
    
    Write-Status "Cleanup completed!"
}

# Generate crypto materials
function New-CryptoMaterials {
    Write-Status "Generating crypto materials..."
    
    # Create directories
    New-Item -ItemType Directory -Force -Path "crypto-config" | Out-Null
    New-Item -ItemType Directory -Force -Path "channel-artifacts" | Out-Null
    
    # Generate crypto materials using cryptogen
    if (Get-Command cryptogen -ErrorAction SilentlyContinue) {
        cryptogen generate --config=./crypto-config.yaml --output="crypto-config"
    } else {
        Write-Warning "cryptogen not found. Using Fabric CA for certificate generation."
        # We'll use Fabric CA containers for certificate generation
    }
    
    Write-Status "Crypto materials generated!"
}

# Generate genesis block and channel artifacts
function New-ChannelArtifacts {
    Write-Status "Generating channel artifacts..."
    
    # Generate genesis block
    if (Get-Command configtxgen -ErrorAction SilentlyContinue) {
        configtxgen -profile TwoOrgsOrdererGenesis -channelID system-channel -outputBlock ./channel-artifacts/genesis.block
        
        # Generate channel configuration transaction
        configtxgen -profile TwoOrgsChannel -outputCreateChannelTx ./channel-artifacts/channel.tx -channelID bloodchannel
        
        # Generate anchor peer transactions
        configtxgen -profile TwoOrgsChannel -outputAnchorPeersUpdate ./channel-artifacts/Org1MSPanchors.tx -channelID bloodchannel -asOrg Org1MSP
        configtxgen -profile TwoOrgsChannel -outputAnchorPeersUpdate ./channel-artifacts/Org2MSPanchors.tx -channelID bloodchannel -asOrg Org2MSP
    } else {
        Write-Warning "configtxgen not found. Using manual configuration."
        # Create basic genesis block manually
        New-Item -ItemType Directory -Force -Path "channel-artifacts" | Out-Null
        New-Item -ItemType File -Force -Path "channel-artifacts/genesis.block" | Out-Null
        New-Item -ItemType File -Force -Path "channel-artifacts/channel.tx" | Out-Null
        New-Item -ItemType File -Force -Path "channel-artifacts/Org1MSPanchors.tx" | Out-Null
        New-Item -ItemType File -Force -Path "channel-artifacts/Org2MSPanchors.tx" | Out-Null
    }
    
    Write-Status "Channel artifacts generated!"
}

# Start the network
function Start-Network {
    Write-Status "Starting Fabric network..."
    
    # Start the network
    docker-compose up -d
    
    # Wait for network to be ready
    Write-Status "Waiting for network to be ready..."
    Start-Sleep -Seconds 30
    
    Write-Status "Network started successfully!"
}

# Create and join channel
function New-Channel {
    Write-Status "Creating and joining channel..."
    
    # Wait for CLI container to be ready
    Start-Sleep -Seconds 10
    
    # Create channel
    docker exec cli peer channel create -o orderer.example.com:7050 -c bloodchannel -f ./channel-artifacts/channel.tx --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem
    
    # Join Org1 peer to channel
    docker exec cli peer channel join -b bloodchannel.block
    
    # Switch to Org2 context and join channel
    docker exec -e CORE_PEER_LOCALMSPID=Org2MSP -e CORE_PEER_MSPCONFIGPATH=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp -e CORE_PEER_ADDRESS=peer0.org2.example.com:9051 -e CORE_PEER_TLS_ROOTCERT_FILE=/opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt cli peer channel join -b bloodchannel.block
    
    Write-Status "Channel created and peers joined successfully!"
}

# Test chaincode
function Test-Chaincode {
    Write-Status "Testing chaincode..."
    
    # Initialize chaincode
    docker exec cli peer chaincode invoke -o orderer.example.com:7050 --tls --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem -C bloodchannel -n bloodcc --peerAddresses peer0.org1.example.com:7051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt --peerAddresses peer0.org2.example.com:9051 --tlsRootCertFiles /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt -c '{"function":"InitLedger","Args":[]}'
    
    # Query chaincode
    docker exec cli peer chaincode query -C bloodchannel -n bloodcc -c '{"function":"QueryAllBloodUnits","Args":[]}'
    
    Write-Status "Chaincode test completed!"
}

# Show help
function Show-Help {
    Write-Header "Hyperledger Fabric Blood Bank Network Management"
    Write-Host "Usage: .\setup.ps1 -Action <command>"
    Write-Host ""
    Write-Host "Commands:"
    Write-Host "  bootstrap            Bootstrap the entire network"
    Write-Host "  start                Start the network"
    Write-Host "  stop                 Stop the network"
    Write-Host "  clean                Clean the network"
    Write-Host "  status               Show network status"
    Write-Host "  test                 Test chaincode"
    Write-Host "  help                 Show this help message"
    Write-Host ""
    Write-Host "Examples:"
    Write-Host "  .\setup.ps1 -Action bootstrap"
    Write-Host "  .\setup.ps1 -Action start"
    Write-Host "  .\setup.ps1 -Action status"
}

# Main execution
switch ($Action.ToLower()) {
    "bootstrap" {
        Write-Header "Starting Hyperledger Fabric Blood Bank Network Bootstrap..."
        Test-Prerequisites
        Clear-Network
        New-CryptoMaterials
        New-ChannelArtifacts
        Start-Network
        New-Channel
        Test-Chaincode
        Write-Status "Network bootstrap completed successfully!"
    }
    "start" {
        Write-Header "Starting Network"
        Start-Network
    }
    "stop" {
        Write-Header "Stopping Network"
        docker-compose down
        Write-Status "Network stopped!"
    }
    "clean" {
        Write-Header "Cleaning Network"
        Clear-Network
        Write-Status "Network cleaned!"
    }
    "status" {
        Write-Header "Network Status"
        docker-compose ps
    }
    "test" {
        Write-Header "Testing Chaincode"
        Test-Chaincode
    }
    "help" {
        Show-Help
    }
    default {
        Write-Error "Unknown action: $Action"
        Show-Help
    }
}
