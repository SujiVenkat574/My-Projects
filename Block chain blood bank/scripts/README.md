# Blood Bank Chaincode Deployment Scripts

This directory contains scripts for managing the complete lifecycle of the Blood Bank chaincode on Hyperledger Fabric.

## Overview

The deployment process follows these steps:

1. **Package** - Package the chaincode into a tar.gz file
2. **Install** - Install the chaincode on each peer
3. **Approve** - Approve the chaincode for each organization
4. **Commit** - Commit the chaincode definition to the channel
5. **Verify** - Verify the deployment and test functionality

## Prerequisites

- Hyperledger Fabric network running (docker-compose up -d)
- Channel `bloodchannel` created
- CLI container running
- Proper crypto-material generated

## Scripts

### 1. `package-chaincode.sh`

Packages the chaincode into a deployable tar.gz file.

**Usage:**
```bash
./package-chaincode.sh <chaincode_path> <chaincode_name> <version>
```

**Example:**
```bash
./package-chaincode.sh ./chaincode-nodejs bloodcc 1.0
```

**What it does:**
- Validates chaincode directory and package.json
- Creates tar.gz package with label
- Outputs package file: `<chaincode_name>.tar.gz`

### 2. `install-chaincode.sh`

Installs the chaincode on a specific peer.

**Usage:**
```bash
./install-chaincode.sh <package_file> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>
```

**Example for Org1:**
```bash
./install-chaincode.sh bloodcc.tar.gz \
  peer0.org1.example.com:7051 \
  /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
  Org1MSP \
  /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
  Org1
```

**Example for Org2:**
```bash
./install-chaincode.sh bloodcc.tar.gz \
  peer0.org2.example.com:9051 \
  /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/peers/peer0.org2.example.com/tls/ca.crt \
  Org2MSP \
  /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org2.example.com/users/Admin@org2.example.com/msp \
  Org2
```

**What it does:**
- Validates package file exists
- Copies package to CLI container
- Installs chaincode on specified peer
- Verifies installation
- Returns package ID

### 3. `approve-chaincode.sh`

Approves the chaincode for a specific organization.

**Usage:**
```bash
./approve-chaincode.sh <chaincode_name> <version> <sequence> <package_id> <peer_address> <tls_ca> <msp_id> <admin_msp> <org_name>
```

**Example for Org1:**
```bash
./approve-chaincode.sh bloodcc 1.0 1 <package_id> \
  peer0.org1.example.com:7051 \
  /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt \
  Org1MSP \
  /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp \
  Org1
```

**What it does:**
- Validates CLI container and channel
- Checks if chaincode is installed
- Approves chaincode for organization
- Verifies approval status

### 4. `commit-chaincode.sh`

Commits the chaincode definition to the channel.

**Usage:**
```bash
./commit-chaincode.sh <chaincode_name> <version> <sequence>
```

**Example:**
```bash
./commit-chaincode.sh bloodcc 1.0 1
```

**What it does:**
- Validates CLI container and channel
- Checks if chaincode is approved by all orgs
- Commits chaincode to channel
- Verifies commitment
- Tests chaincode functionality

### 5. `deploy-chaincode.sh` (Recommended)

Complete deployment script that orchestrates all steps.

**Usage:**
```bash
./deploy-chaincode.sh <chaincode_path> <chaincode_name> <version> [sequence]
```

**Example:**
```bash
./deploy-chaincode.sh ./chaincode-nodejs bloodcc 1.0 1
```

**What it does:**
- Packages chaincode
- Installs on peer0.org1 and peer0.org2
- Gets package ID
- Approves for Org1 and Org2
- Commits to channel
- Verifies deployment
- Tests chaincode

## Quick Start

### Option 1: Use the Complete Deployment Script (Recommended)

```bash
# Navigate to scripts directory
cd scripts

# Make scripts executable
chmod +x *.sh

# Deploy chaincode
./deploy-chaincode.sh ../chaincode-nodejs bloodcc 1.0 1
```

### Option 2: Step-by-Step Deployment

```bash
# 1. Package chaincode
./package-chaincode.sh ../chaincode-nodejs bloodcc 1.0

# 2. Install on Org1
./install-chaincode.sh bloodcc.tar.gz peer0.org1.example.com:7051 \
  /path/to/org1/tls/ca.crt Org1MSP /path/to/org1/admin/msp Org1

# Get package ID from output, then install on Org2
./install-chaincode.sh bloodcc.tar.gz peer0.org2.example.com:9051 \
  /path/to/org2/tls/ca.crt Org2MSP /path/to/org2/admin/msp Org2

# 3. Approve for Org1 (use package ID from step 2)
./approve-chaincode.sh bloodcc 1.0 1 <package_id> \
  peer0.org1.example.com:7051 /path/to/org1/tls/ca.crt Org1MSP /path/to/org1/admin/msp Org1

# 4. Approve for Org2
./approve-chaincode.sh bloodcc 1.0 1 <package_id> \
  peer0.org2.example.com:9051 /path/to/org2/tls/ca.crt Org2MSP /path/to/org2/admin/msp Org2

# 5. Commit chaincode
./commit-chaincode.sh bloodcc 1.0 1
```

## Configuration

All scripts use the following default configuration:

- **Channel Name:** `bloodchannel`
- **Orderer Address:** `orderer.example.com:7050`
- **Org1 Peer:** `peer0.org1.example.com:7051`
- **Org2 Peer:** `peer0.org2.example.com:9051`
- **MSP IDs:** `Org1MSP`, `Org2MSP`

Modify these constants in each script if your network configuration differs.

## Troubleshooting

### Error: CLI container is not running
```bash
# Start the network
docker-compose up -d

# Check container status
docker ps
```

### Error: Channel does not exist
```bash
# Create the channel
docker exec cli peer channel create -o orderer.example.com:7050 \
  -c bloodchannel -f ./channel-artifacts/bloodchannel.tx --tls \
  --cafile /opt/gopath/src/github.com/hyperledger/fabric/peer/crypto/ordererOrganizations/example.com/orderers/orderer.example.com/msp/tlscacerts/tlsca.example.com-cert.pem
```

### Error: Chaincode already installed
```bash
# Query installed chaincodes
docker exec cli peer lifecycle chaincode queryinstalled

# If you need to reinstall, increment the version
./package-chaincode.sh ../chaincode-nodejs bloodcc 1.1
```

### Error: Chaincode test failed
```bash
# This is a warning, not an error
# Check chaincode logs
docker logs peer0.org1.example.com
docker logs peer0.org2.example.com
```

## Updating Chaincode

To update an existing chaincode:

1. Increment the version number
2. Increment the sequence number
3. Run the deployment script again

```bash
# Example: Update from version 1.0 to 1.1
./deploy-chaincode.sh ../chaincode-nodejs bloodcc 1.1 2
```

## Verifying Deployment

After deployment, verify the chaincode is working:

```bash
# Query all donors
docker exec cli peer chaincode query -C bloodchannel -n bloodcc \
  -c '{"function":"getAllDonors","Args":[]}'

# Query a specific donor
docker exec cli peer chaincode query -C bloodchannel -n bloodcc \
  -c '{"function":"queryDonationsByDonor","Args":["DONOR001"]}'
```

## Additional Scripts

### `chaincode-lifecycle.sh`
Helper script with common chaincode lifecycle commands.

**Usage:**
```bash
./chaincode-lifecycle.sh <command> [args]
```

**Commands:**
- `package` - Package chaincode
- `install` - Install chaincode
- `approve` - Approve chaincode
- `commit` - Commit chaincode
- `test` - Test chaincode
- `status` - Check deployment status

### `network-setup.sh`
Sets up the Hyperledger Fabric network.

**Usage:**
```bash
./network-setup.sh
```

This script:
- Generates crypto material
- Creates channel artifacts
- Starts docker containers
- Creates channel
- Joins peers to channel

## Notes

- All scripts include colored output for better readability
- Progress is logged at each step
- Scripts validate prerequisites before execution
- Error handling is comprehensive
- Scripts are idempotent (can be run multiple times safely)

## Support

For issues or questions:
1. Check the logs: `docker logs <container-name>`
2. Verify network status: `docker ps`
3. Check peer logs: `docker logs peer0.org1.example.com`
4. Review Fabric documentation: https://hyperledger-fabric.readthedocs.io/
