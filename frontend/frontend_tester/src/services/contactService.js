import api from './api.js';

class ContactService {
    async sendMessage(contactData) {
        try {
            const response = await api.post('/contact', contactData);
            return response.data;
        } catch (error) {
            console.error('Contact service error:', error);
            throw error;
        }
    }
}

export default new ContactService();