import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './OwnerRegistration.css';
import { customerService } from '../../services/customerService';

const OwnerRegistration = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    address: ''
  });

  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setLoading(true);
    try {
      // Get plate number from localStorage
      const plateNumber = localStorage.getItem('ownerPlateNumber');
      if (!plateNumber) {
        throw new Error('Plate number not found. Please verify your car first.');
      }

      // Prepare registration data with proper formatting
      const registrationData = {
        first_name: formData.firstName.trim(),
        last_name: formData.lastName.trim(),
        phone_number: formData.phoneNumber.trim(),
        address: formData.address.trim(),
        plate_number: plateNumber
      };

      // Save to customer table
      const response = await customerService.registerCustomer(registrationData);
      
      // Store customer details
      localStorage.setItem('customerName', `${registrationData.first_name} ${registrationData.last_name}`);
      localStorage.setItem('customerPhone', registrationData.phone_number);
      localStorage.setItem('customerPlateNumber', registrationData.plate_number);
      
      // Set success message with owner's name
      setSuccessMessage(`Thank you for your information, ${registrationData.first_name}!`);
      
      // Show success message for 3 seconds
      setTimeout(() => {
        console.log('Navigating to owner landing page...');
        navigate('/owner-landing');
      }, 5000);
    } catch (error) {
      console.error('Registration error:', error);
      if (error.response && error.response.data) {
        if (error.response.data.errors) {
          const backendErrors = error.response.data.errors;
          const newErrors = {};
          Object.keys(backendErrors).forEach(key => {
            newErrors[key] = Array.isArray(backendErrors[key]) 
              ? backendErrors[key].join('\n') 
              : backendErrors[key];
          });
          setErrorMessage(newErrors);
        } else {
          setErrorMessage({
            general: error.response.data.message || 'Failed to register. Please check your input and try again.'
          });
        }
      } else {
        setErrorMessage({
          general: 'Failed to register. Please try again later.'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    const trimmedData = {
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      phoneNumber: formData.phoneNumber.trim(),
      address: formData.address.trim()
    };

    if (!trimmedData.firstName) {
      newErrors.firstName = 'First name is required';
    } else if (trimmedData.firstName.length > 50) {
      newErrors.firstName = 'First name cannot exceed 50 characters';
    }

    if (!trimmedData.lastName) {
      newErrors.lastName = 'Last name is required';
    } else if (trimmedData.lastName.length > 50) {
      newErrors.lastName = 'Last name cannot exceed 50 characters';
    }

    if (!trimmedData.phoneNumber) {
      newErrors.phoneNumber = 'Phone number is required';
    } else if (!/^[0-9]{10}$/.test(trimmedData.phoneNumber)) {
      newErrors.phoneNumber = 'Please enter a valid 10-digit phone number';
    }

    if (!trimmedData.address) {
      newErrors.address = 'Address is required';
    } else if (trimmedData.address.length > 200) {
      newErrors.address = 'Address cannot exceed 200 characters';
    }

    setErrorMessage(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  return (
    <div className="owner-landing-container">
      <main className="owner-main">
        <div className="registration-container">
          <div className="top-right-actions">
            <button 
              type="button"
              onClick={() => navigate('/owner/car-activity')}
              className="activity-history-button"
            >
              Activity History
            </button>
          </div>
          <h2>Owner Registration</h2>
          
          {successMessage && (
            <div className="success-message">
              <p>{successMessage}</p>
              <p>You will be redirected to the owner dashboard shortly...</p>
              <p>Your account has been created successfully.</p>
            </div>
          )}
          
          {Object.keys(errorMessage).length > 0 && (
            <div className="error-message">
              {Object.values(errorMessage).map((error, index) => (
                <p key={index}>{error}</p>
              ))}
            </div>
          )}

          {!successMessage && (
            <form onSubmit={handleSubmit} className="registration-form">
              <div className="form-group">
                <label htmlFor="firstName">First Name</label>
                <input
                  type="text"
                  id="firstName"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  required
                  placeholder="Enter your first name"
                  className={errorMessage.firstName ? 'error' : ''}
                />
                {errorMessage.firstName && <div className="field-error">{errorMessage.firstName}</div>}
              </div>

              <div className="form-group">
                <label htmlFor="lastName">Last Name</label>
                <input
                  type="text"
                  id="lastName"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  required
                  placeholder="Enter your last name"
                  className={errorMessage.lastName ? 'error' : ''}
                />
                {errorMessage.lastName && <div className="field-error">{errorMessage.lastName}</div>}
              </div>

              <div className="form-group">
                <label htmlFor="phoneNumber">Phone Number</label>
                <input
                  type="tel"
                  id="phoneNumber"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  required
                  placeholder="10-digit phone number"
                  pattern="[0-9]{10}"
                  className={errorMessage.phoneNumber ? 'error' : ''}
                />
                {errorMessage.phoneNumber && <div className="field-error">{errorMessage.phoneNumber}</div>}
              </div>

              <div className="form-group">
                <label htmlFor="address">Address</label>
                <textarea
                  id="address"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  required
                  placeholder="Enter your address"
                  rows="4"
                  className={errorMessage.address ? 'error' : ''}
                />
                {errorMessage.address && <div className="field-error">{errorMessage.address}</div>}
              </div>

              <div className="form-group">
                <button type="submit" disabled={loading}>
                  {loading ? 'Registering...' : 'Register'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

export default OwnerRegistration;
