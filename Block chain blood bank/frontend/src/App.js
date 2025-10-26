import React, { useState } from 'react';
import DonorRegistration from './components/DonorRegistration';
import DonationForm from './components/DonationForm';
import HospitalRequest from './components/HospitalRequest';
import LedgerView from './components/LedgerView';
import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('donor-registration');

  const tabs = [
    { id: 'donor-registration', name: 'Donor Registration', icon: '👤' },
    { id: 'donation', name: 'Blood Donation', icon: '🩸' },
    { id: 'hospital-request', name: 'Hospital Request', icon: '🏥' },
    { id: 'ledger', name: 'Transaction Ledger', icon: '📊' }
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'donor-registration':
        return <DonorRegistration />;
      case 'donation':
        return <DonationForm />;
      case 'hospital-request':
        return <HospitalRequest />;
      case 'ledger':
        return <LedgerView />;
      default:
        return <DonorRegistration />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <h1 className="text-3xl font-bold text-gray-800">
            🩸 Blood Bank Management System
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Powered by Hyperledger Fabric Blockchain
          </p>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                } whitespace-nowrap`}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.name}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {renderContent()}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-sm text-gray-500">
            © 2024 Blood Bank Management System. Built with React, Hyperledger Fabric, and MongoDB.
          </p>
          <p className="text-center text-xs text-gray-400 mt-2">
            All transactions are recorded on the blockchain for transparency and security.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
