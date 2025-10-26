# Blood Bank Management System - Frontend

React frontend for the Blood Bank Management System with Hyperledger Fabric integration.

## Features

- **Donor Registration**: Register new blood donors
- **Blood Donation**: Record blood donations with blockchain verification
- **Hospital Request**: Create blood requests from hospitals
- **Transaction Ledger**: View all blockchain transactions with filters

## Installation

```bash
# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env with your API URL
# REACT_APP_API_URL=http://localhost:5000/api

# Start development server
npm start
```

The app will open at [http://localhost:3000](http://localhost:3000)

## Components

### 1. Donor Registration (`DonorRegistration.jsx`)
- Form to register new blood donors
- Validates input fields
- Shows success/error messages

### 2. Donation Form (`DonationForm.jsx`)
- Record blood donations
- Auto-calculates expiry date (42 days)
- Fetches donors from database
- Shows blockchain transaction ID on success

### 3. Hospital Request (`HospitalRequest.jsx`)
- Create blood requests from hospitals
- Shows matching available blood units
- Displays request results in a table

### 4. Ledger View (`LedgerView.jsx`)
- View all transactions from blockchain
- Filter by blood type, date, transaction ID
- Verify blockchain transactions
- Shows verification status
- Summary statistics

## API Integration

All API calls are handled by `apiClient.js`:
- Automatic token injection from localStorage
- Error handling
- Base URL configuration

## Styling

The app uses Tailwind CSS for styling:
- Responsive design
- Clean, modern UI
- Color-coded status indicators
- Hover effects and animations

## Build for Production

```bash
npm run build
```

This creates an optimized production build in the `build` folder.

## Integration with Backend

The frontend connects to the Node.js/Express backend at `http://localhost:5000`:
- Authentication endpoints
- Donor management
- Donation tracking
- Request processing
- Blockchain verification

## Blockchain Integration

Transactions are recorded on Hyperledger Fabric:
- Each donation gets a blockchain transaction ID
- Verification status shown in ledger
- Click "Verify" to check transaction on blockchain
- All data synced between MongoDB and Fabric

## Screenshots

### Layout Description

1. **Header**: Blood Bank logo and title with blockchain power statement
2. **Navigation Tabs**: 
   - Donor Registration (👤)
   - Blood Donation (🩸)
   - Hospital Request (🏥)
   - Transaction Ledger (📊)

3. **Main Content Area**: 
   - Form-based for data entry (Donor, Donation, Request)
   - Table-based for viewing (Ledger)
   - Real-time feedback on actions

4. **Footer**: Copyright and blockchain transparency notice

### Color Scheme:
- Blue: Primary actions and selected tabs
- Green: Success messages and available status
- Red: Donation actions and errors
- Yellow: Warning messages and pending status
- Purple: Transfused status
- Gray: Default and inactive states

## Development

```bash
# Run with hot reload
npm start

# Run tests
npm test

# Build for production
npm run build
```

## Notes

- All forms include validation
- Real-time blockchain verification
- Responsive design for mobile/tablet/desktop
- Error handling with user-friendly messages
- Loading states for async operations
- Accessibility features (keyboard navigation, focus states)

