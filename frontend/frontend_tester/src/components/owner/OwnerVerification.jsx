import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './OwnerVerification.css';
import apiClient from '../../services/api';

const OwnerVerification = () => {
  const navigate = useNavigate();
  const [plateNumber, setPlateNumber] = useState('');
  const [uniqueNumber, setUniqueNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleVerify = async () => {
    if (!plateNumber.trim()) {
      setMessage('Please enter your plate number');
      return;
    }
    if (!uniqueNumber.trim() || uniqueNumber.length !== 4) {
      setMessage('Please enter a valid 4-digit unique number');
      return;
    }

    try {
      setLoading(true);
      const response = await apiClient.post('/cars/verify-car', {
        plate_number: plateNumber,
        unique_number: uniqueNumber
      });

      if (response.data.valid) {
        localStorage.setItem('ownerPlateNumber', plateNumber);
        localStorage.setItem('ownerUniqueNumber', uniqueNumber);
        navigate('/owner/register', { replace: true });
      } else {
        setMessage('Invalid combination of plate number and unique number');
      }
    } catch (error) {
      console.error('Verification error:', error);
      let errorMessage = 'Failed to verify car details';
      
      // Handle specific error cases
      if (error.response) {
        if (error.response.status === 404) {
          errorMessage = 'Car not found with the provided plate number';
        } else if (error.response.status === 400) {
          errorMessage = 'Invalid verification data';
        } else {
          errorMessage = error.response.data?.message || errorMessage;
        }
      }
      setMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="verification-container">
      <h2>Verify Your Car</h2>
      {message && <div className={`message ${message.includes('Invalid') ? 'error' : 'success'}`}>
        {message}
      </div>}
      
      <div className="form-group">
        <label>Plate Number</label>
        <input
          type="text"
          value={plateNumber}
          onChange={(e) => {
            setPlateNumber(e.target.value);
            setMessage(null);
          }}
          placeholder="Enter your plate number"
          required
        />
      </div>

      <div className="form-group">
        <label>Unique Number</label>
        <input
          type="text"
          value={uniqueNumber}
          onChange={(e) => {
            setUniqueNumber(e.target.value);
            setMessage(null);
          }}
          placeholder="Enter 4-digit unique number"
          maxLength="4"
          required
        />
      </div>

      <button 
        className="verify-btn"
        onClick={handleVerify}
        disabled={loading || !plateNumber.trim() || !uniqueNumber.trim()}
      >
        {loading ? 'Verifying...' : 'Verify and Continue'}
      </button>
    </div>
  );
};

export default OwnerVerification;
