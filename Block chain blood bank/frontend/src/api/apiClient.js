// API Client for Blood Bank Management System
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

class ApiClient {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  // Helper method to get auth token
  getAuthToken() {
    return localStorage.getItem('token');
  }

  // Helper method to get default headers
  getHeaders() {
    const headers = {
      'Content-Type': 'application/json',
    };

    const token = this.getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  // Generic fetch method
  async fetch(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const headers = this.getHeaders();

    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Something went wrong');
    }

    return response.json();
  }

  // Authentication endpoints
  async login(username, password) {
    return this.fetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  async register(userData) {
    return this.fetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  // Donor endpoints
  async registerDonor(donorData) {
    return this.fetch('/donors', {
      method: 'POST',
      body: JSON.stringify(donorData),
    });
  }

  async getDonors(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return this.fetch(`/donors?${params}`);
  }

  async getDonorById(donorId) {
    return this.fetch(`/donors/${donorId}`);
  }

  // Donation endpoints
  async createDonation(donationData) {
    return this.fetch('/donations', {
      method: 'POST',
      body: JSON.stringify(donationData),
    });
  }

  async getDonations(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return this.fetch(`/donations?${params}`);
  }

  async getDonationById(donationId) {
    return this.fetch(`/donations/${donationId}`);
  }

  async getDonationsByDonor(donorId) {
    return this.fetch(`/donations/donor/${donorId}`);
  }

  // Request endpoints
  async createRequest(requestData) {
    return this.fetch('/requests', {
      method: 'POST',
      body: JSON.stringify(requestData),
    });
  }

  async getRequests(filters = {}) {
    const params = new URLSearchParams(filters).toString();
    return this.fetch(`/requests?${params}`);
  }

  async getRequestById(requestId) {
    return this.fetch(`/requests/${requestId}`);
  }

  async approveRequest(requestId, approvalData) {
    return this.fetch(`/requests/${requestId}/approve`, {
      method: 'PUT',
      body: JSON.stringify(approvalData),
    });
  }

  async fulfillRequest(requestId, fulfillmentData) {
    return this.fetch(`/requests/${requestId}/fulfill`, {
      method: 'PUT',
      body: JSON.stringify(fulfillmentData),
    });
  }

  // Blockchain endpoints
  async verifyTransaction(txId) {
    return this.fetch(`/blockchain/tx/${txId}`);
  }

  async getTransactionHistory(donorId) {
    return this.fetch(`/blockchain/history/${donorId}`);
  }

  async getBlockchainStatus() {
    return this.fetch('/blockchain/status');
  }

  // Import endpoints
  async importDataset(datasetPath) {
    return this.fetch('/import/local', {
      method: 'POST',
      body: JSON.stringify({ datasetPath }),
    });
  }

  async getImportStatus() {
    return this.fetch('/import/status');
  }
}

// Export singleton instance
export default new ApiClient();

