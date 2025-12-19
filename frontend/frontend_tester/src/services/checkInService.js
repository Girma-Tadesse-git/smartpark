// Import the configured API client with authentication
import apiClient from './api.js';

export const checkInService = {
  // Fetch car activity records by customer email with pagination
  getCarActivity: async ({ email, page = 1, perPage = 10 }) => {
    try {
      if (!email) {
        throw new Error('Email is required');
      }

      const response = await apiClient.post('/customer/car-activity', {
        email,
        per_page: perPage,
        page,
      });

      if (!response.data || !response.data.check_ins) {
        throw new Error('Failed to fetch check-in records');
      }

      return response.data;
    } catch (error) {
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        response: error.response?.data,
      });
      throw error;
    }
  },
  
  // Fetch reservation activity by customer email
  getReservationActivity: async ({ email, page = 1, perPage = 5 }) => {
    try {
      if (!email) {
        throw new Error('Email is required');
      }
      
      console.log('Fetching reservation activity for email:', email);
      const response = await apiClient.post('/customer/reservation-activity', {
        email,
        per_page: perPage,
        page,
      });
      
      console.log('Reservation API response:', response.data);
      
      // Handle case where no reservations found
      if (!response.data) {
        console.warn('No data in reservation response');
        return { reservations: [], status_counts: null };
      }
      
      // Ensure we always return the expected structure
      return {
        reservations: response.data.reservations || [],
        status_counts: response.data.status_counts || null,
        meta: response.data.meta || null,
      };
    } catch (error) {
      console.error('Error in getReservationActivity:', {
        message: error.message,
        stack: error.stack,
        response: error.response?.data,
      });
      throw error;
    }
  },
};
