import React, { useState } from 'react';
import apiClient from '../api/apiClient';

const HospitalRequest = () => {
  const [formData, setFormData] = useState({
    hospitalId: 'HOSP001',
    hospitalName: '',
    patientDetails: {
      patientName: '',
      patientId: '',
      age: '',
      gender: '',
      bloodGroup: ''
    },
    bloodRequirements: {
      bloodType: '',
      unitsRequested: '',
      requiredBy: ''
    },
    priority: 'Medium'
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [showResults, setShowResults] = useState(false);
  const [matchingDonations, setMatchingDonations] = useState([]);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const generateRequestId = () => {
    return `REQUEST_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const requestData = {
        ...formData,
        requestId: generateRequestId(),
        hospitalId: formData.hospitalId,
        hospitalName: formData.hospitalName || 'General Hospital',
        patientDetails: {
          ...formData.patientDetails,
          patientId: formData.patientDetails.patientId || generateRequestId().replace('REQUEST', 'PATIENT')
        },
        bloodRequirements: {
          ...formData.bloodRequirements,
          unitsRequested: parseInt(formData.bloodRequirements.unitsRequested),
          requiredBy: formData.bloodRequirements.requiredBy
        }
      };

      const response = await apiClient.createRequest(requestData);
      
      // After request creation, fetch matching donations
      const donationsResponse = await apiClient.getDonations({
        bloodType: formData.bloodRequirements.bloodType,
        status: 'Available'
      });

      setMatchingDonations(donationsResponse.data.donations || []);
      setShowResults(true);

      setMessage({
        type: 'success',
        text: `Request created successfully! Request ID: ${response.data.requestId}`
      });

      console.log('Request successful:', response);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.message || 'Failed to create request'
      });
      console.error('Request error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Hospital Blood Request</h2>
      
      {message.text && (
        <div className={`mb-4 p-3 rounded ${
          message.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
        }`}>
          {message.text}
        </div>
      )}

      <div className="bg-white rounded-lg shadow-md p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Hospital Information */}
          <div>
            <h3 className="text-lg font-semibold mb-3 text-gray-700">Hospital Details</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Hospital Name *</label>
                <input
                  type="text"
                  name="hospitalName"
                  value={formData.hospitalName}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Hospital ID</label>
                <input
                  type="text"
                  name="hospitalId"
                  value={formData.hospitalId}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Patient Information */}
          <div>
            <h3 className="text-lg font-semibold mb-3 text-gray-700">Patient Details</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Patient Name *</label>
                <input
                  type="text"
                  name="patientDetails.patientName"
                  value={formData.patientDetails.patientName}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Age *</label>
                <input
                  type="number"
                  name="patientDetails.age"
                  value={formData.patientDetails.age}
                  onChange={handleChange}
                  required
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Gender *</label>
                <select
                  name="patientDetails.gender"
                  value={formData.patientDetails.gender}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group *</label>
                <select
                  name="patientDetails.bloodGroup"
                  value={formData.patientDetails.bloodGroup}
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
            </div>
          </div>

          {/* Blood Requirements */}
          <div>
            <h3 className="text-lg font-semibold mb-3 text-gray-700">Blood Requirements</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Blood Type *</label>
                <select
                  name="bloodRequirements.bloodType"
                  value={formData.bloodRequirements.bloodType}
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
                <label className="block text-sm font-medium text-gray-700 mb-1">Units Needed *</label>
                <input
                  type="number"
                  name="bloodRequirements.unitsRequested"
                  value={formData.bloodRequirements.unitsRequested}
                  onChange={handleChange}
                  required
                  min="1"
                  max="10"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Priority *</label>
                <select
                  name="priority"
                  value={formData.priority}
                  onChange={handleChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Required By *</label>
              <input
                type="date"
                name="bloodRequirements.requiredBy"
                value={formData.bloodRequirements.requiredBy}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creating Request...' : 'Create Blood Request'}
          </button>
        </form>
      </div>

      {/* Matching Results */}
      {showResults && matchingDonations.length > 0 && (
        <div className="mt-6 bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-700">Available Matching Blood Units</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Donation ID</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Blood Type</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Units</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Donation Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Expiry Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {matchingDonations.map((donation) => (
                  <tr key={donation.donationId}>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{donation.donationId}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{donation.bloodType}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{donation.units}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{new Date(donation.donationDate).toLocaleDateString()}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">{new Date(donation.expiryDate).toLocaleDateString()}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        donation.status === 'Available' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {donation.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showResults && matchingDonations.length === 0 && (
        <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <p className="text-yellow-800">No matching blood units available for this request.</p>
        </div>
      )}
    </div>
  );
};

export default HospitalRequest;

