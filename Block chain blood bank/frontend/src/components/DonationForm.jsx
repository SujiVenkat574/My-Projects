import React, { useState, useEffect } from 'react';
import apiClient from '../api/apiClient';

const DonationForm = () => {
  const [formData, setFormData] = useState({
    donationId: '',
    donorId: '',
    bloodType: '',
    units: '',
    donationDate: '',
    expiryDate: ''
  });

  const [donors, setDonors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchDonors();
  }, []);

  const fetchDonors = async () => {
    try {
      const response = await apiClient.getDonors({ limit: 100 });
      setDonors(response.data.donors || []);
    } catch (error) {
      console.error('Failed to fetch donors:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const generateDonationId = () => {
    return `DONATION_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const donationData = {
        ...formData,
        donationId: formData.donationId || generateDonationId(),
        units: parseFloat(formData.units),
        donationDate: formData.donationDate,
        expiryDate: formData.expiryDate
      };

      const response = await apiClient.createDonation(donationData);
      setMessage({
        type: 'success',
        text: `Donation recorded successfully! Transaction ID: ${response.data.blockchainData?.chainTxId || 'N/A'}`
      });
      
      console.log('Donation successful:', response);
      // Reset form
      setFormData({
        donationId: '',
        donorId: '',
        bloodType: '',
        units: '',
        donationDate: '',
        expiryDate: ''
      });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.message || 'Failed to record donation'
      });
      console.error('Donation error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Calculate expiry date automatically (42 days from donation date)
  const handleDonationDateChange = (e) => {
    const donationDate = e.target.value;
    if (donationDate) {
      const date = new Date(donationDate);
      date.setDate(date.getDate() + 42); // 42 days expiry
      const expiryDateStr = date.toISOString().split('T')[0];
      setFormData(prev => ({
        ...prev,
        donationDate,
        expiryDate: expiryDateStr
      }));
    } else {
      handleChange(e);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-md">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Blood Donation</h2>
      
      {message.text && (
        <div className={`mb-4 p-3 rounded ${
          message.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
        }`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Donor ID *</label>
          <select
            name="donorId"
            value={formData.donorId}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Select Donor</option>
            {donors.map(donor => (
              <option key={donor.donorId} value={donor.donorId}>
                {donor.name} ({donor.bloodGroup})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Blood Type *</label>
            <select
              name="bloodType"
              value={formData.bloodType}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Units (0.5-2) *</label>
            <input
              type="number"
              name="units"
              value={formData.units}
              onChange={handleChange}
              required
              min="0.5"
              max="2"
              step="0.5"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Donation Date *</label>
            <input
              type="date"
              name="donationDate"
              value={formData.donationDate}
              onChange={handleDonationDateChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Expiry Date *</label>
            <input
              type="date"
              name="expiryDate"
              value={formData.expiryDate}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Recording Donation...' : 'Record Donation'}
        </button>
      </form>
    </div>
  );
};

export default DonationForm;

