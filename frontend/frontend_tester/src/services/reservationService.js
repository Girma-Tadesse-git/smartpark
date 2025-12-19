import api from './api';

const reservationService = {
  async makeReservation(plateNumber, slotId) {
    try {
      const response = await api.post('/reservations/make', {
        plate_number: plateNumber,
        slot_id: slotId
      });
      return response.data;
    } catch (error) {
      console.error('Error making reservation:', error);
      throw error;
    }
  },

  async getAgentParkingAreas() {
    try {
      const userEmail = localStorage.getItem('UserEmail');
      if (!userEmail) {
        throw new Error('User not found. Please log in again.');
      }
      
      const response = await api.post('/parking-slots/agent', {
        agent_email: userEmail
      });
      
      // Transform the data to include full location path
      const areas = response.data.parking_slots || [];
      return areas.map(area => ({
        ...area,
        locationPath: `${area.city} > ${area.sub_city} > ${area.woreda} > ${area.location_name}`
      }));
    } catch (error) {
      console.error('Error fetching agent parking areas:', error);
      throw error;
    }
  },

  async getAgentSlots(parkingAreaId) {
    try {
      // Customers access slots by parking area via a public endpoint.
      // The auth-protected `/agent/slots` route requires an agent/admin token
      // and will return 403 for unauthenticated customers. Use the public
      // `/slots/parking-slot-id` route which returns slots for a parking area.
      const response = await api.post('/slots/parking-slot-id', {
        parking_slot_id: parkingAreaId
      });

      // Support multiple response shapes: { slots: [...] } or direct array
      if (!response || !response.data) return [];
      if (Array.isArray(response.data)) return response.data;
      return response.data.slots || response.data.data || [];
    } catch (error) {
      console.error('Error fetching agent slots:', error);
      // If the endpoint doesn't exist yet, return a mock response for testing
      if (error.response?.status === 404) {
        console.warn('Using mock slots data - endpoint not implemented');
        return [];
      }
      throw error;
    }
  },

  // Legacy method - keeping for backward compatibility
  async getParkingSlots(parkingAreaId) {
    return this.getAgentSlots(parkingAreaId);
  },

  // Get active reservations for an agent
  async getActiveReservationsByAgent(email) {
    try {
      const response = await api.post('/reservations/agent/active', {
        email: email
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching active reservations:', error);
      throw error;
    }
  },

  // Get all reservations for an agent with customer info, optional status filter, pagination and search
  async getAllReservationsByAgent(email, options = {}) {
    try {
      const payload = { email: email };
      
      // Add optional parameters
      if (options.status) {
        payload.status = options.status;
      }
      if (options.search) {
        payload.search = options.search;
      }
      if (options.page) {
        payload.page = options.page;
      }
      if (options.per_page) {
        payload.per_page = options.per_page;
      }
      
      const response = await api.post('/reservations/agent/all', payload);
      return response.data;
    } catch (error) {
      console.error('Error fetching all reservations:', error);
      throw error;
    }
  },
  
  // Get reservations by parking area
  async getReservationsByParkingArea(email, parkingAreaId) {
    try {
      const response = await api.post('/reservations/area', {
        email: email,
        parking_area_id: parkingAreaId
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching reservations by area:', error);
      throw error;
    }
  },

  // Cancel a reservation by plate number - for owners
  async cancelReservation(plateNumber, uniqueNumber) {
    try {
      const response = await api.post('/reservations/cancel', {
        plate_number: plateNumber,
        unique_number: uniqueNumber
      });
      return response.data;
    } catch (error) {
      console.error('Error cancelling reservation:', error);
      throw error;
    }
  },

  // Cancel a reservation by plate number - for agents only
  async cancelReservationByAgent(plateNumber) {
    try {
      // Get user role from localStorage
      const userRole = localStorage.getItem('userRole');
      if (!userRole || userRole !== 'agent') {
        throw new Error('Only agents can cancel reservations without unique number');
      }

      const userEmail = localStorage.getItem('UserEmail');
      if (!userEmail) {
        throw new Error('Agent not found. Please log in again.');
      }

      // Use the correct endpoint for agent cancellation
      const response = await api.post('/reservations/cancel/agent', {
        plate_number: plateNumber,
        agent_email: userEmail
      });
      return response.data;
    } catch (error) {
      console.error('Error cancelling reservation by agent:', error);
      throw error;
    }
  },

  // Check in a car with an active reservation
  async checkInByReservation(email, plateNumber) {
    try {
      const response = await api.post('/check-in/from-reservation', {
        email,
        plate_number: plateNumber
      });
      return response.data;
    } catch (error) {
      console.error('Error checking in by reservation:', error);
      throw error;
    }
  },

  async getReservationPrice(slotId) {
    try {
      const response = await api.get('/prices/reservation', { params: { slot_id: slotId } });
      return response.data.reservation_price;
    } catch (error) {
      console.error('Error getting reservation price:', error);
      throw error;
    }
  },

  async payForReservation(slotId, plateNumber) {
    try {
      const response = await api.post('/payment/reservation', {
        slot_id: slotId,
        plate_number: plateNumber
      });
      return response.data;
    } catch (error) {
      console.error('Error processing payment:', error);
      throw error;
    }
  },

  // Fetch reservation report for the agent between the specified date range
  async getReservationReport(email, startDate, endDate) {
    try {
      const response = await api.post('/reservations/report', {
        email,
        start_date: startDate,
        end_date: endDate
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching reservation report:', error);
      throw error;
    }
  },

  // Get customer reservation activity count
  async getCustomerReservationActivity(email, startDate, endDate, status, minCount) {
    try {
      const response = await api.post('/reservations/customer-activity', {
        email,
        start_date: startDate,
        end_date: endDate,
        status,
        min_count: minCount
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching customer reservation activity:', error);
      throw error;
    }
  }
};

export default reservationService;
