const mongoose = require('mongoose');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// Import models
const Donor = require('../models/Donor');
const Donation = require('../models/Donation');
const Request = require('../models/Request');

class DatasetImporter {
  constructor() {
    this.stats = {
      donors: { processed: 0, created: 0, errors: 0 },
      donations: { processed: 0, created: 0, errors: 0 },
      requests: { processed: 0, created: 0, errors: 0 },
      errors: []
    };
  }

  // Validate blood group format
  validateBloodGroup(bloodGroup) {
    const validGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    return validGroups.includes(bloodGroup);
  }

  // Validate email format
  validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // Validate phone number format
  validatePhone(phone) {
    const phoneRegex = /^\+?[\d\s\-\(\)]+$/;
    return phoneRegex.test(phone);
  }

  // Generate unique ID
  generateId(prefix = '') {
    return prefix + uuidv4().replace(/-/g, '').substring(0, 8);
  }

  // Parse date string
  parseDate(dateString) {
    if (!dateString) return null;
    
    // Handle different date formats
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      return null;
    }
    return date;
  }

  // Validate and clean donor data
  validateDonorData(row) {
    const errors = [];
    
    // Required fields validation
    if (!row.donor_id) errors.push('Missing donor_id');
    if (!row.name) errors.push('Missing name');
    if (!row.blood_group) errors.push('Missing blood_group');
    if (!row.contact_number) errors.push('Missing contact_number');
    if (!row.email) errors.push('Missing email');
    if (!row.city) errors.push('Missing city');

    // Blood group validation
    if (row.blood_group && !this.validateBloodGroup(row.blood_group)) {
      errors.push(`Invalid blood group: ${row.blood_group}`);
    }

    // Email validation
    if (row.email && !this.validateEmail(row.email)) {
      errors.push(`Invalid email format: ${row.email}`);
    }

    // Phone validation
    if (row.contact_number && !this.validatePhone(row.contact_number)) {
      errors.push(`Invalid phone format: ${row.contact_number}`);
    }

    // Age validation
    if (row.age) {
      const age = parseInt(row.age);
      if (isNaN(age) || age < 18 || age > 65) {
        errors.push(`Invalid age: ${row.age}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }

  // Validate and clean donation data
  validateDonationData(row) {
    const errors = [];
    
    // Required fields validation
    if (!row.donation_id) errors.push('Missing donation_id');
    if (!row.donor_id) errors.push('Missing donor_id');
    if (!row.blood_type) errors.push('Missing blood_type');
    if (!row.units_donated) errors.push('Missing units_donated');

    // Blood type validation
    if (row.blood_type && !this.validateBloodGroup(row.blood_type)) {
      errors.push(`Invalid blood type: ${row.blood_type}`);
    }

    // Units validation
    if (row.units_donated) {
      const units = parseFloat(row.units_donated);
      if (isNaN(units) || units < 0.5 || units > 2) {
        errors.push(`Invalid units donated: ${row.units_donated}`);
      }
    }

    // Date validation
    const donationDate = this.parseDate(row.donation_date);
    const expiryDate = this.parseDate(row.expiry_date);
    
    if (!donationDate) {
      errors.push(`Invalid donation date: ${row.donation_date}`);
    }
    
    if (!expiryDate) {
      errors.push(`Invalid expiry date: ${row.expiry_date}`);
    }
    
    if (donationDate && expiryDate && expiryDate <= donationDate) {
      errors.push('Expiry date must be after donation date');
    }

    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }

  // Validate and clean request data
  validateRequestData(row) {
    const errors = [];
    
    // Required fields validation
    if (!row.request_id) errors.push('Missing request_id');
    if (!row.hospital_name) errors.push('Missing hospital_name');
    if (!row.blood_type) errors.push('Missing blood_type');
    if (!row.units_requested) errors.push('Missing units_requested');

    // Blood type validation
    if (row.blood_type && !this.validateBloodGroup(row.blood_type)) {
      errors.push(`Invalid blood type: ${row.blood_type}`);
    }

    // Units validation
    if (row.units_requested) {
      const units = parseInt(row.units_requested);
      if (isNaN(units) || units < 1 || units > 10) {
        errors.push(`Invalid units requested: ${row.units_requested}`);
      }
    }

    // Date validation
    const requestDate = this.parseDate(row.request_date);
    if (!requestDate) {
      errors.push(`Invalid request date: ${row.request_date}`);
    }

    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }

  // Import donors from CSV
  async importDonors(filePath) {
    return new Promise((resolve, reject) => {
      const donors = [];
      
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (row) => {
          this.stats.donors.processed++;
          
          const validation = this.validateDonorData(row);
          
          if (validation.isValid) {
            const donorData = {
              donorId: row.donor_id || this.generateId('DONOR'),
              name: row.name.trim(),
              age: parseInt(row.age) || 25,
              gender: row.gender || 'Other',
              bloodGroup: row.blood_group,
              contact: {
                phone: row.contact_number,
                email: row.email.toLowerCase()
              },
              address: {
                city: row.city.trim(),
                state: row.state || '',
                country: row.country || 'India'
              },
              availability: row.availability === 'Yes' || row.availability === 'true',
              donationStats: {
                totalDonations: parseInt(row.number_of_donation) || 0,
                totalUnitsDonated: parseFloat(row.pints_donated) || 0,
                monthsSinceFirstDonation: parseInt(row.months_since_first_donation) || 0
              }
            };
            
            donors.push(donorData);
          } else {
            this.stats.donors.errors++;
            this.stats.errors.push({
              type: 'donor',
              id: row.donor_id || 'unknown',
              errors: validation.errors
            });
          }
        })
        .on('end', async () => {
          try {
            // Insert donors in batches
            const batchSize = 100;
            for (let i = 0; i < donors.length; i += batchSize) {
              const batch = donors.slice(i, i + batchSize);
              await Donor.insertMany(batch, { ordered: false });
              this.stats.donors.created += batch.length;
            }
            
            console.log(`✅ Imported ${this.stats.donors.created} donors`);
            resolve();
          } catch (error) {
            console.error('❌ Error importing donors:', error.message);
            reject(error);
          }
        })
        .on('error', reject);
    });
  }

  // Import donations from CSV
  async importDonations(filePath) {
    return new Promise((resolve, reject) => {
      const donations = [];
      
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (row) => {
          this.stats.donations.processed++;
          
          const validation = this.validateDonationData(row);
          
          if (validation.isValid) {
            const donationData = {
              donationId: row.donation_id || this.generateId('DONATION'),
              donorId: row.donor_id,
              bloodType: row.blood_type,
              units: parseFloat(row.units_donated),
              donationDate: this.parseDate(row.donation_date),
              expiryDate: this.parseDate(row.expiry_date),
              collectionCenter: {
                name: row.hospital_name || 'Blood Bank Central',
                address: row.address || 'Central Location',
                contact: row.contact || ''
              },
              status: 'Available',
              testResults: {
                hiv: 'Negative',
                hepatitisB: 'Negative',
                hepatitisC: 'Negative',
                syphilis: 'Negative',
                testedDate: new Date(),
                testedBy: 'System Import'
              }
            };
            
            donations.push(donationData);
          } else {
            this.stats.donations.errors++;
            this.stats.errors.push({
              type: 'donation',
              id: row.donation_id || 'unknown',
              errors: validation.errors
            });
          }
        })
        .on('end', async () => {
          try {
            // Insert donations in batches
            const batchSize = 100;
            for (let i = 0; i < donations.length; i += batchSize) {
              const batch = donations.slice(i, i + batchSize);
              await Donation.insertMany(batch, { ordered: false });
              this.stats.donations.created += batch.length;
            }
            
            console.log(`✅ Imported ${this.stats.donations.created} donations`);
            resolve();
          } catch (error) {
            console.error('❌ Error importing donations:', error.message);
            reject(error);
          }
        })
        .on('error', reject);
    });
  }

  // Import requests from CSV
  async importRequests(filePath) {
    return new Promise((resolve, reject) => {
      const requests = [];
      
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (row) => {
          this.stats.requests.processed++;
          
          const validation = this.validateRequestData(row);
          
          if (validation.isValid) {
            const requestData = {
              requestId: row.request_id || this.generateId('REQUEST'),
              hospitalId: row.hospital_id || this.generateId('HOSP'),
              hospitalName: row.hospital_name.trim(),
              patientDetails: {
                patientId: row.patient_id || this.generateId('PATIENT'),
                patientName: row.patient_name || 'Unknown Patient',
                age: parseInt(row.patient_age) || 30,
                gender: row.patient_gender || 'Other',
                bloodGroup: row.blood_type,
                medicalRecordNumber: row.medical_record_number || '',
                diagnosis: row.diagnosis || '',
                urgency: row.urgency || 'Medium'
              },
              bloodRequirements: {
                bloodType: row.blood_type,
                unitsRequested: parseInt(row.units_requested),
                requiredBy: this.parseDate(row.required_by) || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
              },
              status: row.request_status || 'Pending',
              tracking: {
                createdBy: row.created_by || 'System Import'
              }
            };
            
            requests.push(requestData);
          } else {
            this.stats.requests.errors++;
            this.stats.errors.push({
              type: 'request',
              id: row.request_id || 'unknown',
              errors: validation.errors
            });
          }
        })
        .on('end', async () => {
          try {
            // Insert requests in batches
            const batchSize = 100;
            for (let i = 0; i < requests.length; i += batchSize) {
              const batch = requests.slice(i, i + batchSize);
              await Request.insertMany(batch, { ordered: false });
              this.stats.requests.created += batch.length;
            }
            
            console.log(`✅ Imported ${this.stats.requests.created} requests`);
            resolve();
          } catch (error) {
            console.error('❌ Error importing requests:', error.message);
            reject(error);
          }
        })
        .on('error', reject);
    });
  }

  // Main import function
  async importDataset(datasetPath) {
    try {
      console.log('🚀 Starting dataset import...');
      
      // Connect to MongoDB
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/bloodbank', {
        useNewUrlParser: true,
        useUnifiedTopology: true
      });
      
      console.log('📊 Connected to MongoDB');
      
      // Clear existing data (optional)
      console.log('🗑️ Clearing existing data...');
      await Donor.deleteMany({});
      await Donation.deleteMany({});
      await Request.deleteMany({});
      
      // Import donors
      const donorFile = path.join(datasetPath, 'blood_donor_dataset.csv');
      if (fs.existsSync(donorFile)) {
        console.log('👥 Importing donors...');
        await this.importDonors(donorFile);
      }
      
      // Import donations
      const donationFile = path.join(datasetPath, 'blood_donations.csv');
      if (fs.existsSync(donationFile)) {
        console.log('🩸 Importing donations...');
        await this.importDonations(donationFile);
      }
      
      // Import requests (if available)
      const requestFile = path.join(datasetPath, 'requests.csv');
      if (fs.existsSync(requestFile)) {
        console.log('🏥 Importing requests...');
        await this.importRequests(requestFile);
      }
      
      // Print summary
      console.log('\n📈 Import Summary:');
      console.log(`👥 Donors: ${this.stats.donors.created} created, ${this.stats.donors.errors} errors`);
      console.log(`🩸 Donations: ${this.stats.donations.created} created, ${this.stats.donations.errors} errors`);
      console.log(`🏥 Requests: ${this.stats.requests.created} created, ${this.stats.requests.errors} errors`);
      
      if (this.stats.errors.length > 0) {
        console.log('\n❌ Errors encountered:');
        this.stats.errors.slice(0, 10).forEach(error => {
          console.log(`  ${error.type} ${error.id}: ${error.errors.join(', ')}`);
        });
        if (this.stats.errors.length > 10) {
          console.log(`  ... and ${this.stats.errors.length - 10} more errors`);
        }
      }
      
      return this.stats;
      
    } catch (error) {
      console.error('❌ Import failed:', error.message);
      throw error;
    } finally {
      await mongoose.disconnect();
      console.log('🔌 Disconnected from MongoDB');
    }
  }
}

// CLI usage
if (require.main === module) {
  const datasetPath = process.argv[2] || './Project_datasets';
  const importer = new DatasetImporter();
  
  importer.importDataset(datasetPath)
    .then(stats => {
      console.log('✅ Import completed successfully!');
      process.exit(0);
    })
    .catch(error => {
      console.error('❌ Import failed:', error.message);
      process.exit(1);
    });
}

module.exports = DatasetImporter;
