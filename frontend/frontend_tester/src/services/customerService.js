import api from './api';

const customerService = {
  async registerCustomer(data) {
    try {
      const response = await api.post('/customer/register', data);
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  async getCustomerByPhone(phoneNumber) {
    try {
      const response = await api.post('/customers/get-by-phone', {
        phone_number: phoneNumber
      });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  async isCustomerRegistered(plateNumber) {
    try {
      // Use get-by-phone endpoint to check if customer exists
      const response = await api.post('/customers/get-by-phone', {
        plate_number: plateNumber
      });
      
      // If customer exists, return true
      return response.data.customer ? true : false;
    } catch (error) {
      // If we get a 404, it means customer doesn't exist
      if (error.response && error.response.status === 404) {
        return false;
      }
      throw error;
    }
  },

  async getCustomerHistory(email) {
    try {
      const response = await api.post('/customer/history', { email });
      return response.data;
    } catch (error) {
      throw error;
    }
  },

  async getCustomerByPlateNumber(plateNumber) {
    try {
      const response = await api.get(`/customer-by-plate/${plateNumber}`);
      return response.data;
    } catch (error) {
      throw error;
    }
  }
};

export { customerService };
export default customerService;
