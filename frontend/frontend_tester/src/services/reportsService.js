import api from './api';

const reportsService = {
  /**
   * Get reservations report for an agent (alias for getActiveReservationsByAgent)
   * @param {string} email - Agent email
   * @param {string} startDate - Start date (YYYY-MM-DD) - optional
   * @param {string} endDate - End date (YYYY-MM-DD) - optional
   * @returns {Promise} API response
   */
  async getReservationReport(email, startDate = null, endDate = null) {
    return this.getActiveReservationsByAgent(email, startDate, endDate);
  },

  /**
   * Get active reservations for an agent
   * @param {string} email - Agent email
   * @param {string} startDate - Start date (YYYY-MM-DD) - optional
   * @param {string} endDate - End date (YYYY-MM-DD) - optional
   * @returns {Promise} API response
   */
  async getActiveReservationsByAgent(email, startDate = null, endDate = null) {
    try {
      console.log('Sending request to /reports/reservations/agent with email:', email, 'dates:', startDate, endDate);
      
      const requestData = { email };
      if (startDate) requestData.start_date = startDate;
      if (endDate) requestData.end_date = endDate;
      
      const response = await api.post('/reports/reservations/agent', requestData);
      
      if (!response || !response.data) {
        console.error('Invalid API response:', response);
        throw new Error('Invalid response from server');
      }
      
      console.log('API Response:', {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        data: response.data
      });
      
      return response.data;
    } catch (error) {
      console.error('Error fetching active reservations:', {
        message: error.message,
        response: error.response ? {
          status: error.response.status,
          data: error.response.data
        } : 'No response',
        stack: error.stack
      });
      throw error;
    }
  },

  /**
   * Get check-in report for an agent by date range
   * @param {string} userEmail - Agent email
   * @param {string} startDate - Start date (YYYY-MM-DD) - optional
   * @param {string} endDate - End date (YYYY-MM-DD) - optional
   * @returns {Promise} API response
   */
  async getCheckInReport(userEmail, startDate = null, endDate = null) {
    console.log('Sending check-in report request with:', { userEmail, startDate, endDate });
    try {
      const requestData = {
        UserEmail: userEmail
      };
      
      if (startDate) requestData.start_date = startDate;
      if (endDate) requestData.end_date = endDate;
      
      const response = await api.post('/reports/checkins', requestData);
      
      console.log('Received check-in report response:', {
        status: response.status,
        data: response.data,
        headers: response.headers
      });
      
      return response.data;
    } catch (error) {
      console.error('Error in getCheckInReport:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        config: {
          url: error.config?.url,
          method: error.config?.method,
          data: error.config?.data
        }
      });
      throw error;
    }
  },

  /**
   * Get payment report for an agent by date range
   * @param {string} email - Agent email
   * @param {string} startDate - Start date (YYYY-MM-DD) - optional
   * @param {string} endDate - End date (YYYY-MM-DD) - optional
   * @returns {Promise} API response
   */
  async getPricingReport(email, startDate = null, endDate = null) {
    try {
      console.log('Fetching payment report with:', { email, startDate, endDate });
      
      const requestData = { email };
      if (startDate) requestData.start_date = startDate;
      if (endDate) requestData.end_date = endDate;
      
      const response = await api.post('/reports/payments', requestData);
      
      console.log('Raw payment report API response:', response);
      
      return response.data;
    } catch (error) {
      console.error('Error in getPricingReport:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        config: {
          url: error.config?.url,
          method: error.config?.method,
          data: error.config?.data
        }
      });
      throw error;
    }
  },

  /**
   * Get payment report for an agent by date range (alias for backward compatibility)
   * @param {string} email - Agent email
   * @param {string} startDate - Start date (YYYY-MM-DD) - optional
   * @param {string} endDate - End date (YYYY-MM-DD) - optional
   * @returns {Promise} API response
   */
  async getPaymentReport(email, startDate = null, endDate = null) {
    return this.getPricingReport(email, startDate, endDate);
  },

  /**
   * Get comprehensive reports dashboard data
   * @param {string} email - Agent email
   * @param {string} startDate - Start date (YYYY-MM-DD)
   * @param {string} endDate - End date (YYYY-MM-DD)
   * @returns {Promise} Combined reports data
   */
  async getDashboardReports(email, startDate, endDate) {
    try {
      const [reservations, checkIns, payments] = await Promise.all([
        this.getActiveReservationsByAgent(email),
        this.getCheckInReport(startDate, endDate, email),
        this.getPaymentReport(email, startDate, endDate)
      ]);

      return {
        reservations: reservations.reservations || [],
        checkIns: checkIns.data || [],
        payments: payments.payments || [],
        summary: {
          totalReservations: reservations.reservations?.length || 0,
          totalCheckIns: checkIns.data?.overall_stats?.total_check_ins || 0,
          totalRevenue: payments.summary?.total_amount || 0,
          activeParkings: checkIns.data?.overall_stats?.currently_parked || 0
        }
      };
    } catch (error) {
      console.error('Error fetching dashboard reports:', error);
      throw error;
    }
  }
};

export { reportsService };
export default reportsService;