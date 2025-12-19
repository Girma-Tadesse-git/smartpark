import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import './ContactUs.css'; // Fixed CSS import
import Header from './Header';
import contactService from '../services/contactService';

function ContactUs() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Basic validation
    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      setMessage({ type: 'error', text: 'Please fill in all fields.' });
      return;
    }

    setIsSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const response = await contactService.sendMessage(formData);
      
      if (response.status === 'success') {
        setMessage({ type: 'success', text: response.message });
        // Reset form
        setFormData({
          name: '',
          email: '',
          subject: '',
          message: ''
        });
      } else {
        setMessage({ type: 'error', text: response.message || 'Failed to send message.' });
      }
    } catch (error) {
      console.error('Contact form error:', error);
      
      let errorMessage = 'Failed to send message. Please try again later.';
      
      if (error.response && error.response.data && error.response.data.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setMessage({ type: 'error', text: errorMessage });
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <>
   
    <div className="page-container">
      <div className="content-container">
        <div className="content-section">
          <h2>Get in Touch</h2>
          <p>We'd love to hear from you. Please feel free to reach out with any questions, feedback, or inquiries.</p>
          
          <div className="contact-info">
            <div className="contact-item">
              <h3>Customer Support</h3>
              <p>Email: support@smartparking.com</p>
              <p>Phone: (123) 456-7890</p>
              <p>Hours: Monday-Friday, 9am-5pm</p>
            </div>
            
            <div className="contact-item">
              <h3>Business Inquiries</h3>
              <p>Email: business@smartparking.com</p>
              <p>Phone: (123) 456-7891</p>
            </div>
          </div>
          
          <div className="contact-form">
            <h3>Send us a Message</h3>
            
            {message.text && (
              <div className={`message ${message.type}`}>
                {message.text}
              </div>
            )}
            
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="name">Name</label>
                <input 
                  type="text" 
                  id="name" 
                  name="name" 
                  placeholder="Your name" 
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  disabled={isSubmitting}
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="email">Email</label>
                <input 
                  type="email" 
                  id="email" 
                  name="email" 
                  placeholder="Your email" 
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  disabled={isSubmitting}
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="subject">Subject</label>
                <input 
                  type="text" 
                  id="subject" 
                  name="subject" 
                  placeholder="Subject" 
                  value={formData.subject}
                  onChange={handleInputChange}
                  required
                  disabled={isSubmitting}
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="message">Message</label>
                <textarea 
                  id="message" 
                  name="message" 
                  placeholder="Your message" 
                  rows="5" 
                  value={formData.message}
                  onChange={handleInputChange}
                  required
                  disabled={isSubmitting}
                ></textarea>
              </div>
              
              <button 
                type="submit" 
                className="submit-btn" 
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </div>
      
      
    </div>
    </>
  );
}

export default ContactUs;
