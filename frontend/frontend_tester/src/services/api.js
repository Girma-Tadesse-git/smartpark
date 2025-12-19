import axios from 'axios';
import authService from './authService';

// Create axios instance with base URL
// Production-ready API configuration for FREE hosting
const API_BASE_URL = process.env.REACT_APP_API_URL || 
  (process.env.REACT_APP_ENVIRONMENT === 'production' 
    ? 'https://your-backend.railway.app/api' 
    : 'http://localhost:8000/api');

console.log('🌐 API Configuration:', {
  baseURL: API_BASE_URL,
  environment: process.env.REACT_APP_ENVIRONMENT || 'development',
  wsURL: process.env.REACT_APP_WS_URL || 'http://localhost:6001'
});

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Add request interceptor for authentication and logging
apiClient.interceptors.request.use(
  (config) => {
    // Check if this is a FormData request (file upload)
    const isFormData = config.data instanceof FormData;
    
    // Add authentication token if available using secure auth service
    // For FormData, don't include Content-Type header
    const authHeaders = authService.getAuthHeader(!isFormData);
    if (authHeaders) {
      Object.assign(config.headers, authHeaders);
    }
    
    // For FormData requests, remove any Content-Type header to let browser set it
    if (isFormData && config.headers['Content-Type']) {
      delete config.headers['Content-Type'];
    }
    
    console.log('🚀 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      isFormData: isFormData,
      hasAuth: !!authHeaders,
      authHeaders: authHeaders,
      token: authHeaders ? authHeaders.Authorization : 'No token',
      contentType: config.headers['Content-Type'] || 'Not set (browser will set for FormData)'
    });
    return config;
  },
  (error) => {
    console.error('❌ API Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling and token management
apiClient.interceptors.response.use(
  (response) => {
    console.log('✅ API Response:', {
      status: response.status,
      url: response.config.url,
      method: response.config.method?.toUpperCase()
    });
    return response;
  },
  (error) => {
    console.error('❌ API Response Error:', error);
    
    // Handle authentication errors
    if (error.response) {
      const { status } = error.response;
      
      // Handle unauthorized access (401) or forbidden (403)
      if (status === 401) {
        console.log('🔒 Unauthorized access - clearing auth data and redirecting to login');
        authService.clearAuthData();
        // Don't redirect immediately if we're already on login page
        if (!window.location.pathname.includes('/login')) {
          window.location.href = '/login';
        }
      } else if (status === 403) {
        console.log('🚫 Forbidden access - insufficient permissions');
        // Could show a permission denied message
      }
      
      console.error('Response Data:', error.response.data);
      console.error('Response Status:', error.response.status);
      console.error('Response Headers:', error.response.headers);
      
      // Enhanced logging for validation errors
      if (status === 422 && error.response.data?.errors) {
        console.error('🔍 Validation Errors Details:', JSON.stringify(error.response.data.errors, null, 2));
      }
    } else if (error.request) {
      console.error('No response received:', error.request);
    } else {
      console.error('Error setting up request:', error.message);
    }
    return Promise.reject(error);
  }
);

// Authentication API services
export const authAPI = {
  // Login user
  login: (email, password) => {
    return apiClient.post('/login', { email, password });
  },
  
  // Logout user
  logout: () => {
    return apiClient.post('/logout');
  },
  
  // Forgot password - send reset link
  forgotPassword: (email) => {
    return apiClient.post('/forgot-password', { email });
  },
  
  // Reset password with token
  resetPassword: (token, email, password, password_confirmation) => {
    return apiClient.post('/reset-password', {
      token,
      email,
      password,
      password_confirmation
    });
  }
};

// User API services
export const userService = {
  // Find a user by email
  findUserByEmail: (email) => {
    return apiClient.post('/users/find', { email });
  },
  // Get all users
  getUsers: () => {
    return apiClient.get('/users');
  },
  
  // Search users by name
  searchUsersByName: (name) => {
    return apiClient.get('/users/search', {
      params: { name }
    });
  },
  
  // Get a single user by email
  getUser: (data) => {
    return apiClient.get(`/users/find`,data);
  },
  
  // Create a new user
  createUser: (data) => {
    return apiClient.post('/users', data);
  },
  
  // Update a user
  updateUser: (data) => {
    return apiClient.post('/users/update', data);
  },
  
  // Delete a user
  deleteUser: (id) => {
    return apiClient.delete(`/users/${id}`);
  },
  
  // Update user status
  updateUserStatus: (id, status) => {
    return apiClient.patch(`/users/${id}/status`, { status });
  },
  
  // Count all users
  countAllUsers: () => {
    return apiClient.post('/users/count');
  },
  
  // Count active users
  countActiveUsers: () => {
    return apiClient.post('/users/active/count');
  },
  
  // Count agents
  countAgents: () => {
    return apiClient.post('/users/agents/count');
  }
};

// Parking slot API services
export const parkingSlotService = {
  // Search for agents by email, name, or user code
  searchAgents: async (params) => {
    try {
      const response = await apiClient.get('/users/agents/search', { 
        params: { 
          query: params?.query || '',
          limit: params?.limit || 10
        } 
      });
      
      // Ensure we always return an array with the expected structure
      if (response.data && Array.isArray(response.data)) {
        return response;
      }
      
      // If the response doesn't have the expected format, return an empty array
      return { data: [] };
    } catch (error) {
      console.error('Error searching for agents:', error);
      // Return an empty array in case of error to prevent UI breakage
      return { data: [] };
    }
  },
  
  // Create a new parking slot
  createParkingSlot: (data) => {
    return apiClient.post('/parking-slots', data);
  },
  getAllParkingSlots: () => {
    return apiClient.get('/parking-slots');
  },
  
  // Get parking slots for a specific agent
  getAgentParkingSlots: (agentEmail) => {
    return apiClient.post('/parking-slots/agent', { 
      agent_email: agentEmail 
    });
  },

  // Find parking area by location name, city, sub-city, and woreda
  findParkingArea: (data) => {
    return apiClient.post('/parking-slots/area', {
      city: data.city,
      sub_city: data.sub_city,
      woreda: data.woreda,
      location_name: data.location_name
    });
  },

  // Find parking area by parking slot ID
  findParkingAreaBySlotId: (parkingSlotId) => {
    return apiClient.post('/parking-slots/area/parking-slot-id', { 
      parking_slot_id: parkingSlotId 
    });
  },
  
  // Find a specific parking slot by ID
  findParkingSlotById: (id) => {
    return apiClient.get(`/parking-slots/${id}`);
  },
  
  // Update a parking slot
  updateParkingSlot: (id, data) => {
    const payload = {
      parking_slot_id: id,
      agent_email: data.agent_email, // Current agent's email
      city: data.city,
      sub_city: data.sub_city,
      woreda: data.woreda,
      location_name: data.location_name,
      status: data.status
    };

    // Add new_agent_email to the payload if it exists and is different from current agent
    if (data.new_agent_email && data.new_agent_email !== data.agent_email) {
      payload.new_agent_email = data.new_agent_email;
    }

    // Add coordinates if provided
    if (data.latitude !== undefined) {
      payload.latitude = data.latitude;
    }
    if (data.longitude !== undefined) {
      payload.longitude = data.longitude;
    }

    console.log('Sending update request with payload:', payload);
    return apiClient.post('/parking-slots/update', payload);
  },

  // Delete a parking slot
  deleteParkingSlot: (id) => {
    return apiClient.delete(`/parking-slots/${id}`);
  },
  
  // Count available parking slots
  countAvailableParkingSlots: () => {
    return apiClient.get('/parking-slots/available/count');
  },
  
  // Count total parking slots
  countTotalParkingSlots: () => {
    return apiClient.get('/parking-slots/total/count');
  },
  
  // Get all parking areas and slots for a specific agent
  getAgentSlots: (agentId) => {
    return apiClient.get('/parking-slots/agent', { 
      params: { agent_id: agentId } 
    });
  },
  
  // Register a new slot
  registerSlot: (data) => {
    return apiClient.post('/slots', data);
  },
  
  // Update slot status
  updateSlotStatus: (slotId, UserEmail, status) => {
    return apiClient.post('/slots/update-status', {
      slot_id: slotId,
      UserEmail: UserEmail,
      status: status
    });
  },
  
  // Check in a car to a parking slot
  checkInCar: (plateNumber, slotId) => {
    return apiClient.post('/check-ins', {
      car_id: plateNumber, // Backend expects plate_number in car_id field
      slot_id: slotId
    });
  },
  
  // Check out a car from a parking slot
  checkOutCar: (data) => {
    return apiClient.post('/check-outs', data);
  },
  
  // Get slots for a specific parking slot
  getAgentSlots: (UserEmail, parkingSlotId) => {
    return apiClient.post('/agent/slots', {
      UserEmail: UserEmail,
      parking_slot_id: parkingSlotId
    });
  },
  
  // Get check-in report by date range
  getCheckInReport: (startDate, endDate, UserEmail) => {
    return apiClient.post('/agent/slots/report', {
      start_date: startDate,
      end_date: endDate,
      UserEmail: UserEmail
    });
  },
  
  // Get today's check-ins count for a specific agent
  getTodayCheckIns: (UserEmail) => {
    return apiClient.post('/today/check-ins', {
      UserEmail: UserEmail
    });
  },
  
  // Get active check-in for a specific slot
  getSlotCheckIn: (slotId) => {
    return apiClient.get(`/slot-checkin/${slotId}`);
  },
  
  // Get count of available and unavailable slots
  getAvailableAndUnavailableSlots: (UserEmail) => {
    return apiClient.post('/slots/available/count', {
      UserEmail: UserEmail
    });
  },
  
  // Get revenue by area for a specific date range
  getRevenueByArea: (startDate, endDate) => {
    return apiClient.post('/revenue/by-area', {
      start_date: startDate,
      end_date: endDate
    });
  },
  
  // Get top checked-in areas
  getTopCheckedInAreas: () => {
    return apiClient.get('/parking-slots/top-checkins');
  },

  // Image management methods
  addParkingSlotImage: (slotId, agentEmail, imageFile) => {
    console.log('🔍 Debug - addParkingSlotImage called with:', {
      slotId,
      agentEmail,
      imageFile: imageFile ? {
        name: imageFile.name,
        size: imageFile.size,
        type: imageFile.type
      } : 'null'
    });
    
    // Validate inputs
    if (!imageFile) {
      throw new Error('Image file is required');
    }
    if (!agentEmail) {
      throw new Error('Agent email is required');
    }
    if (!slotId) {
      throw new Error('Slot ID is required');
    }
    
    const formData = new FormData();
    formData.append('agent_email', agentEmail);
    formData.append('image', imageFile);
    
    // Debug FormData contents
    console.log('📦 FormData contents:');
    for (let [key, value] of formData.entries()) {
      console.log(`  ${key}:`, value instanceof File ? `File: ${value.name} (${value.size} bytes, ${value.type})` : value);
    }
    
    // Additional debugging
    console.log('📍 Request URL:', `/parking-slots/${slotId}/add-image`);
    console.log('📍 Full URL:', `${API_BASE_URL}/parking-slots/${slotId}/add-image`);
    
    return apiClient.post(`/parking-slots/${slotId}/add-image`, formData);
  },

  updateParkingSlotImage: (slotId, agentEmail, imageFile) => {
    console.log('🔍 Debug - updateParkingSlotImage called with:', {
      slotId,
      agentEmail,
      imageFile: imageFile ? {
        name: imageFile.name,
        size: imageFile.size,
        type: imageFile.type
      } : 'null'
    });
    
    const formData = new FormData();
    formData.append('agent_email', agentEmail);
    formData.append('image', imageFile);
    
    // Debug FormData contents
    console.log('📦 FormData contents (update):');
    for (let [key, value] of formData.entries()) {
      console.log(`  ${key}:`, value instanceof File ? `File: ${value.name} (${value.size} bytes, ${value.type})` : value);
    }
    
    return apiClient.post(`/parking-slots/${slotId}/update-image`, formData);
  },

  viewParkingSlotImage: (slotId, agentEmail) => {
    return apiClient.post(`/parking-slots/${slotId}/view-image`, {
      agent_email: agentEmail
    });
  },

  // Reports API methods
  getActiveReservationsByAgent: async (email) => {
    try {
      console.log('Sending request to /reports/reservations/agent with email:', email);
      const response = await apiClient.post('/reports/reservations/agent', {
        email: email
      });
      
      console.log('API Response:', {
        status: response.status,
        data: response.data
      });
      
      return response.data;
    } catch (error) {
      console.error('Error fetching active reservations:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      throw error;
    }
  },

  getReportsCheckInReport: async (startDate, endDate, userEmail) => {
    console.log('Sending reports check-in request with:', { startDate, endDate, userEmail });
    try {
      const response = await apiClient.post('/reports/checkins', {
        start_date: startDate,
        end_date: endDate,
        UserEmail: userEmail
      });
      
      console.log('Received reports check-in response:', {
        status: response.status,
        data: response.data
      });
      
      return response;
    } catch (error) {
      console.error('Error in getReportsCheckInReport:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      throw error;
    }
  },

  getReportsPaymentReport: async (email, startDate, endDate) => {
    try {
      console.log('Fetching reports payment data with:', { email, startDate, endDate });
      const response = await apiClient.post('/reports/payments', {
        email,
        start_date: startDate,
        end_date: endDate
      });
      
      console.log('Raw reports payment API response:', response);
      
      return response.data;
    } catch (error) {
      console.error('Error in getReportsPaymentReport:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      throw error;
    }
  }
};

// Car API services
export const carService = {
  // Register a new car
  registerCar: (data) => {
    return apiClient.post('/cars', data);
  },
  
  // Search for a car by plate number
  searchCar: (plateNumber) => {
    return apiClient.get('/cars/search', {
      params: { plate_number: plateNumber }
    });
  },

  // Autocomplete search for cars (optimized for reservation forms)
  autocompleteCars: (searchTerm) => {
    return apiClient.get('/cars/autocomplete', {
      params: { q: searchTerm }
    });
  },

  getAllCars: async (page = 1, perPage = 8) => {
    try {
      const response = await apiClient.get('/cars', {
        params: {
          page: page,
          per_page: perPage
        }
      });
      return response;
    } catch (error) {
      throw error;
    }
  },
  
  // Check if a car is already checked in and not checked out
  checkIfCarAlreadyCheckedIn: (plateNumber) => {
    return apiClient.post('/cars/in-checkins', {
      plate_number: plateNumber
    });
  },
  
  // Update car information based on plate number
  updateCar: (plateNumber, data) => {
    return apiClient.put(`/cars/${plateNumber}`, data);
  },

  // Delete a car
  deleteCar: (plateNumber) => {
    return apiClient.delete(`/cars/${plateNumber}`);
  },
  
  // Create a payment record
  createPayment: (data) => {
    return apiClient.post('/payment/check-in', {
      plate_number: data.plate_number,
      slot_id: data.slot_id,
      amount: data.amount
    });
  },
  
  // Get hourly price for a slot
  getHourlyPrice: (slotId) => {
    return apiClient.get('/prices/hourly', {
      params: { slot_id: slotId }
    });
  }
};

// Slot API services
export const slotService = {
  // Get agent slots for a specific parking slot
  getAgentSlots: (UserEmail, parkingSlotId) => {
    return apiClient.post('/agent/slots', {
      UserEmail: UserEmail,
      parking_slot_id: parkingSlotId
    });
  },

  // Register a new slot
  registerSlot: (data) => {
    return apiClient.post('/slots/register', data);
  },

  // Get slots by parking slot ID
  getSlotsByParkingSlotId: (parkingSlotId) => {
    return apiClient.post('/slots/by-parking-slot', {
      parking_slot_id: parkingSlotId
    });
  },

  // Get total slots count
  getTotalSlots: () => {
    return apiClient.get('/slots/total');
  },

  // Get available and unavailable slots count for an agent
  getAvailableSlots: (UserEmail) => {
    return apiClient.post('/slots/available', {
      UserEmail: UserEmail
    });
  },

  // Update slot status
  updateSlotStatus: (slotId, status, UserEmail) => {
    return apiClient.post('/slots/update-status', {
      slot_id: slotId,
      status: status,
      UserEmail: UserEmail
    });
  },

  // Search agent parking areas
  searchAgentParkingAreas: (UserEmail, searchQuery) => {
    return apiClient.post('/slots/search-areas', {
      UserEmail: UserEmail,
      search_query: searchQuery
    });
  }
};

// Revenue Analytics API services
export const revenueService = {
  // Get comprehensive revenue analytics for an agent
  getAgentRevenueAnalytics: (email) => {
    return apiClient.post('/payments/agent/revenue-analytics', { email });
  }
};

export default apiClient;
/**
 * import axios from 'axios';
This imports the Axios library, which is used to make HTTP requests (GET, POST, PUT, etc.) in JavaScript.



// Create axios instance with base URL
// Replace with your actual API base URL
const API_BASE_URL = 'http://localhost:8000/api';
A constant API_BASE_URL is declared and assigned the base URL for the backend API.

In this case, it's pointing to a Laravel backend running locally on port 8000.

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});
This creates an Axios instance called apiClient using the axios.create() method.

It sets the default baseURL for all requests.

Also sets HTTP headers so that the client sends and accepts JSON data by default.

// Parking slot API services
export const parkingSlotService = {
You are defining and exporting a parkingSlotService object that holds methods to interact with your backend API related to parking slots.


  // Create a new parking slot
  createParkingSlot: (data) => {
    return apiClient.post('/parking-slots', data);
  },
This method sends a POST request to /parking-slots to create a new slot.

data is the body of the request, containing slot information.


  // Get parking slots for a specific agent
  getAgentParkingSlots: (agentId) => {
    return apiClient.get('/parking-slots/agent', { 
      params: { agent_id: agentId } 
    });
  },
This sends a GET request to /parking-slots/agent.

It passes the agentId as a query parameter (e.g., /parking-slots/agent?agent_id=5).

Used to fetch parking slots assigned to a specific agent.

  // Update a parking slot
  updateParkingSlot: (id, data) => {
    return apiClient.put(`/parking-slots/${id}`, data);
  },
Sends a PUT request to update a specific parking slot using its id.

data contains the new values for the slot.

  // Count available parking slots
  countAvailableParkingSlots: () => {
    return apiClient.get('/parking-slots/available/count');
  }
Sends a GET request to get the count of available parking slots.

No parameters are needed.


};
Closes the parkingSlotService object.


export default apiClient;
Exports the apiClient as the default export, so it can be used in other files (e.g., for requests unrelated to parking slots).
 */
