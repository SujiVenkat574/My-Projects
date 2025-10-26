const { Contract } = require('fabric-contract-api');

class BloodBankContract extends Contract {
    constructor() {
        super('BloodBankContract');
    }

    /**
     * Register a new donor in the system
     * @param {Context} ctx - The transaction context
     * @param {string} donorId - Unique donor identifier
     * @param {string} name - Donor's full name
     * @param {string} dob - Date of birth (YYYY-MM-DD)
     * @param {string} bloodGroup - Blood group (A+, A-, B+, B-, AB+, AB-, O+, O-)
     * @param {string} contact - Contact information
     * @returns {string} Success message
     */
    async registerDonor(ctx, donorId, name, dob, bloodGroup, contact) {
        // Validate inputs
        if (!donorId || !name || !dob || !bloodGroup || !contact) {
            throw new Error('All fields are required');
        }

        // Validate blood group format
        const validBloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
        if (!validBloodGroups.includes(bloodGroup)) {
            throw new Error('Invalid blood group format. Must be one of: A+, A-, B+, B-, AB+, AB-, O+, O-');
        }

        // Check if donor already exists
        const existingDonor = await ctx.stub.getState(donorId);
        if (existingDonor && existingDonor.length > 0) {
            throw new Error(`Donor with ID ${donorId} already exists`);
        }

        // Create donor object
        const donor = {
            donorId: donorId,
            name: name,
            dob: dob,
            bloodGroup: bloodGroup,
            contact: contact,
            isActive: true,
            totalDonations: 0,
            metadata: {
                createdAt: new Date().toISOString(),
                createdBy: ctx.stub.getClientIdentity().getMSPID(),
                txId: ctx.stub.getTxID()
            }
        };

        // Store donor
        await ctx.stub.putState(donorId, Buffer.from(JSON.stringify(donor)));

        // Create composite key for querying
        const donorKey = ctx.stub.createCompositeKey('donor', [donorId]);
        await ctx.stub.putState(donorKey, Buffer.from(JSON.stringify(donor)));

        // Emit event
        ctx.stub.setEvent('DonorRegistered', Buffer.from(JSON.stringify({
            donorId: donorId,
            name: name,
            bloodGroup: bloodGroup,
            timestamp: new Date().toISOString()
        })));

        return 'Donor registered successfully';
    }

    /**
     * Record a blood donation
     * @param {Context} ctx - The transaction context
     * @param {string} donationId - Unique donation identifier
     * @param {string} donorId - Donor identifier
     * @param {string} bloodType - Blood type
     * @param {number} units - Number of units donated
     * @param {string} donationDate - Date of donation (YYYY-MM-DD)
     * @param {string} expiryDate - Expiry date (YYYY-MM-DD)
     * @returns {string} Success message
     */
    async donateBlood(ctx, donationId, donorId, bloodType, units, donationDate, expiryDate) {
        // Validate inputs
        if (!donationId || !donorId || !bloodType || !units || !donationDate || !expiryDate) {
            throw new Error('All fields are required');
        }

        // Validate blood type
        const validBloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
        if (!validBloodTypes.includes(bloodType)) {
            throw new Error('Invalid blood type format');
        }

        // Validate units
        if (units <= 0 || units > 2) {
            throw new Error('Units must be between 1 and 2');
        }

        // Check if donation already exists
        const existingDonation = await ctx.stub.getState(donationId);
        if (existingDonation && existingDonation.length > 0) {
            throw new Error(`Donation with ID ${donationId} already exists`);
        }

        // Verify donor exists and is active
        const donorBytes = await ctx.stub.getState(donorId);
        if (!donorBytes || donorBytes.length === 0) {
            throw new Error(`Donor with ID ${donorId} not found`);
        }

        const donor = JSON.parse(donorBytes.toString());
        if (!donor.isActive) {
            throw new Error(`Donor ${donorId} is not active`);
        }

        // Validate dates
        const donationDateObj = new Date(donationDate);
        const expiryDateObj = new Date(expiryDate);
        
        if (expiryDateObj <= donationDateObj) {
            throw new Error('Expiry date must be after donation date');
        }

        // Create donation object
        const donation = {
            donationId: donationId,
            donorId: donorId,
            bloodType: bloodType,
            units: units,
            donationDate: donationDate,
            expiryDate: expiryDate,
            status: 'Available',
            metadata: {
                createdAt: new Date().toISOString(),
                createdBy: ctx.stub.getClientIdentity().getMSPID(),
                txId: ctx.stub.getTxID()
            }
        };

        // Store donation
        await ctx.stub.putState(donationId, Buffer.from(JSON.stringify(donation)));

        // Create composite keys for querying
        const donationByDonorKey = ctx.stub.createCompositeKey('donationByDonor', [donorId, donationId]);
        const donationByBloodTypeKey = ctx.stub.createCompositeKey('donationByBloodType', [bloodType, donationId]);
        
        await ctx.stub.putState(donationByDonorKey, Buffer.from(JSON.stringify(donation)));
        await ctx.stub.putState(donationByBloodTypeKey, Buffer.from(JSON.stringify(donation)));

        // Update donor's total donations
        donor.totalDonations += 1;
        await ctx.stub.putState(donorId, Buffer.from(JSON.stringify(donor)));

        // Emit event
        ctx.stub.setEvent('BloodDonated', Buffer.from(JSON.stringify({
            donationId: donationId,
            donorId: donorId,
            bloodType: bloodType,
            units: units,
            timestamp: new Date().toISOString()
        })));

        return 'Blood donation recorded successfully';
    }

    /**
     * Process a blood request from a hospital
     * @param {Context} ctx - The transaction context
     * @param {string} requestId - Unique request identifier
     * @param {string} hospitalId - Hospital identifier
     * @param {string} bloodType - Required blood type
     * @param {number} unitsNeeded - Number of units needed
     * @param {string} priority - Request priority (Low, Medium, High, Critical)
     * @returns {string} Success message
     */
    async requestBlood(ctx, requestId, hospitalId, bloodType, unitsNeeded, priority) {
        // Validate inputs
        if (!requestId || !hospitalId || !bloodType || !unitsNeeded || !priority) {
            throw new Error('All fields are required');
        }

        // Validate priority
        const validPriorities = ['Low', 'Medium', 'High', 'Critical'];
        if (!validPriorities.includes(priority)) {
            throw new Error('Invalid priority. Must be one of: Low, Medium, High, Critical');
        }

        // Check if request already exists
        const existingRequest = await ctx.stub.getState(requestId);
        if (existingRequest && existingRequest.length > 0) {
            throw new Error(`Request with ID ${requestId} already exists`);
        }

        // Find available blood units
        const bloodTypeKey = ctx.stub.createCompositeKey('donationByBloodType', [bloodType]);
        const iterator = await ctx.stub.getStateByPartialCompositeKey(bloodTypeKey);
        
        let availableUnits = 0;
        const matchedDonations = [];
        
        try {
            while (true) {
                const result = await iterator.next();
                if (result.value) {
                    const donation = JSON.parse(result.value.value.toString());
                    if (donation.status === 'Available' && new Date(donation.expiryDate) > new Date()) {
                        availableUnits += donation.units;
                        matchedDonations.push(donation);
                        
                        if (availableUnits >= unitsNeeded) {
                            break;
                        }
                    }
                } else {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        // Check if sufficient units are available
        if (availableUnits < unitsNeeded) {
            throw new Error(`Insufficient blood units available. Requested: ${unitsNeeded}, Available: ${availableUnits}`);
        }

        // Create request object
        const request = {
            requestId: requestId,
            hospitalId: hospitalId,
            bloodType: bloodType,
            unitsNeeded: unitsNeeded,
            priority: priority,
            status: 'Fulfilled',
            matchedDonations: matchedDonations.slice(0, Math.ceil(unitsNeeded)),
            metadata: {
                createdAt: new Date().toISOString(),
                createdBy: ctx.stub.getClientIdentity().getMSPID(),
                txId: ctx.stub.getTxID()
            }
        };

        // Store request
        await ctx.stub.putState(requestId, Buffer.from(JSON.stringify(request)));

        // Update matched donations status
        for (const donation of request.matchedDonations) {
            donation.status = 'Reserved';
            await ctx.stub.putState(donation.donationId, Buffer.from(JSON.stringify(donation)));
        }

        // Emit event
        ctx.stub.setEvent('BloodRequested', Buffer.from(JSON.stringify({
            requestId: requestId,
            hospitalId: hospitalId,
            bloodType: bloodType,
            unitsNeeded: unitsNeeded,
            priority: priority,
            timestamp: new Date().toISOString()
        })));

        return 'Blood request processed successfully';
    }

    /**
     * Verify a transaction and return its details
     * @param {Context} ctx - The transaction context
     * @param {string} txId - Transaction ID to verify
     * @returns {Object} Transaction details and verification status
     */
    async verifyTransaction(ctx, txId) {
        if (!txId) {
            throw new Error('Transaction ID is required');
        }

        // Try to find the transaction by ID
        const txBytes = await ctx.stub.getState(txId);
        
        if (!txBytes || txBytes.length === 0) {
            return {
                txId: txId,
                verified: false,
                error: 'Transaction not found'
            };
        }

        const transaction = JSON.parse(txBytes.toString());
        
        return {
            txId: txId,
            verified: true,
            data: transaction,
            metadata: transaction.metadata || {},
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Query donations by donor ID
     * @param {Context} ctx - The transaction context
     * @param {string} donorId - Donor ID to query
     * @returns {Array} Array of donations for the donor
     */
    async queryDonationsByDonor(ctx, donorId) {
        if (!donorId) {
            throw new Error('Donor ID is required');
        }

        const donorKey = ctx.stub.createCompositeKey('donationByDonor', [donorId]);
        const iterator = await ctx.stub.getStateByPartialCompositeKey(donorKey);
        
        const donations = [];
        
        try {
            while (true) {
                const result = await iterator.next();
                if (result.value) {
                    const donation = JSON.parse(result.value.value.toString());
                    donations.push(donation);
                } else {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        return donations;
    }

    /**
     * Query donations by blood type
     * @param {Context} ctx - The transaction context
     * @param {string} bloodType - Blood type to query
     * @returns {Array} Array of donations for the blood type
     */
    async queryDonationsByBloodType(ctx, bloodType) {
        if (!bloodType) {
            throw new Error('Blood type is required');
        }

        const bloodTypeKey = ctx.stub.createCompositeKey('donationByBloodType', [bloodType]);
        const iterator = await ctx.stub.getStateByPartialCompositeKey(bloodTypeKey);
        
        const donations = [];
        
        try {
            while (true) {
                const result = await iterator.next();
                if (result.value) {
                    const donation = JSON.parse(result.value.value.toString());
                    donations.push(donation);
                } else {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        return donations;
    }

    /**
     * Get all donors
     * @param {Context} ctx - The transaction context
     * @returns {Array} Array of all donors
     */
    async getAllDonors(ctx) {
        const iterator = await ctx.stub.getStateByRange('', '');
        const donors = [];
        
        try {
            while (true) {
                const result = await iterator.next();
                if (result.value) {
                    const key = result.value.key;
                    const value = result.value.value;
                    
                    // Only include donor records (not composite keys)
                    if (!key.includes('donationByDonor') && !key.includes('donationByBloodType')) {
                        const donor = JSON.parse(value.toString());
                        if (donor.donorId && donor.name) {
                            donors.push(donor);
                        }
                    }
                } else {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        return donors;
    }

    /**
     * Get all donations
     * @param {Context} ctx - The transaction context
     * @returns {Array} Array of all donations
     */
    async getAllDonations(ctx) {
        const iterator = await ctx.stub.getStateByRange('', '');
        const donations = [];
        
        try {
            while (true) {
                const result = await iterator.next();
                if (result.value) {
                    const key = result.value.key;
                    const value = result.value.value;
                    
                    // Only include donation records (not composite keys)
                    if (!key.includes('donationByDonor') && !key.includes('donationByBloodType') && !key.includes('donor')) {
                        const donation = JSON.parse(value.toString());
                        if (donation.donationId && donation.donorId) {
                            donations.push(donation);
                        }
                    }
                } else {
                    break;
                }
            }
        } finally {
            await iterator.close();
        }

        return donations;
    }
}

module.exports = BloodBankContract;
