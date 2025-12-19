import React, { useState } from 'react';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import './CustomerRegistration.css';
import { customerService } from '../../services/customerService';
import Modal from '../Modal';

const CustomerRegistration = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    password: '',
    password_confirmation: '',
    phone: '',
    address: '',
    plate_number: '',
    unique_number: ''
  });
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };
  
  const toggleConfirmPasswordVisibility = () => {
    setShowConfirmPassword(!showConfirmPassword);
  };

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Full name is required';
    }
    
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^\S+@\S+\.\S+$/.test(formData.email)) {
      newErrors.email = 'Email is invalid';
    }
    
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }
    
    if (formData.password !== formData.password_confirmation) {
      newErrors.password_confirmation = 'Passwords do not match';
    }
    
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    }
    
    if (!formData.plate_number.trim()) {
      newErrors.plate_number = 'Plate number is required';
    }
    
    if (!formData.unique_number.trim()) {
      newErrors.unique_number = 'Unique number is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    setLoading(true);
    try {
      const response = await customerService.registerCustomer(formData);
      
      if (response.status === 'success') {
        setSuccessMessage('Registration successful! You will be redirected to the dashboard.');
        
        // Store customer data in localStorage
        localStorage.setItem('customerEmail', formData.email);
        localStorage.setItem('customerName', formData.full_name);
        localStorage.setItem('customerPlateNumber', formData.plate_number);
        
        // Redirect after a short delay
        setTimeout(() => {
          navigate('/customer-dashboard');
        }, 2000);
      }
    } catch (error) {
      console.error('Registration error:', error);
      
      if (error.response && error.response.data) {
        if (error.response.data.errors) {
          // Format backend validation errors
          const backendErrors = {};
          Object.entries(error.response.data.errors).forEach(([key, value]) => {
            backendErrors[key] = Array.isArray(value) ? value[0] : value;
          });
          setErrors(backendErrors);
        } else if (error.response.data.message) {
          setErrors({ general: error.response.data.message });
        }
      } else {
        setErrors({ general: 'Registration failed. Please try again later.' });
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal onClose={onClose}>
      <div className="customer-registration-container">
        <h2>Customer Registration</h2>
        
        {successMessage ? (
          <div className="success-message">
            <p>{successMessage}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="registration-form">
            {errors.general && (
              <div className="error-message general-error">
                {errors.general}
              </div>
            )}
            
            <div className="form-group">
              <label htmlFor="full_name">Full Name</label>
              <input
                type="text"
                id="full_name"
                name="full_name"
                value={formData.full_name}
                onChange={handleChange}
                className={errors.full_name ? 'error' : ''}
              />
              {errors.full_name && <div className="error-text">{errors.full_name}</div>}
            </div>
            
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className={errors.email ? 'error' : ''}
              />
              {errors.email && <div className="error-text">{errors.email}</div>}
            </div>
            
            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="password-input-container">
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className={errors.password ? 'error' : ''}
                />
                <button 
                  type="button" 
                  className="password-toggle" 
                  onClick={togglePasswordVisibility}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
              {errors.password && <div className="error-text">{errors.password}</div>}
            </div>
            
            <div className="form-group">
              <label htmlFor="password_confirmation">Confirm Password</label>
              <div className="password-input-container">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  id="password_confirmation"
                  name="password_confirmation"
                  value={formData.password_confirmation}
                  onChange={handleChange}
                  className={errors.password_confirmation ? 'error' : ''}
                />
                <button 
                  type="button" 
                  className="password-toggle" 
                  onClick={toggleConfirmPasswordVisibility}
                >
                  {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
              {errors.password_confirmation && <div className="error-text">{errors.password_confirmation}</div>}
            </div>
            
            <div className="form-group">
              <label htmlFor="phone">Phone Number</label>
              <input
                type="tel"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className={errors.phone ? 'error' : ''}
              />
              {errors.phone && <div className="error-text">{errors.phone}</div>}
            </div>
            
            <div className="form-group">
              <label htmlFor="address">Address (Optional)</label>
              <textarea
                id="address"
                name="address"
                value={formData.address}
                onChange={handleChange}
                rows="3"
              />
            </div>
            
            <div className="form-group">
              <label htmlFor="plate_number">Car Plate Number</label>
              <input
                type="text"
                id="plate_number"
                name="plate_number"
                value={formData.plate_number}
                onChange={handleChange}
                className={errors.plate_number ? 'error' : ''}
              />
              {errors.plate_number && <div className="error-text">{errors.plate_number}</div>}
            </div>
            
            <div className="form-group">
              <label htmlFor="unique_number">Car Unique Number</label>
              <input
                type="text"
                id="unique_number"
                name="unique_number"
                value={formData.unique_number}
                onChange={handleChange}
                className={errors.unique_number ? 'error' : ''}
              />
              {errors.unique_number && <div className="error-text">{errors.unique_number}</div>}
            </div>
            
            <div className="form-actions">
              <button type="button" onClick={onClose} className="cancel-button">
                Cancel
              </button>
              <button type="submit" className="submit-button" disabled={loading}>
                {loading ? 'Registering...' : 'Register'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};

export default CustomerRegistration;