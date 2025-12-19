import React, { useState } from 'react';
import reservationService from '../../services/reservationService';
import './OwnerCancelReservation.css';

const OwnerCancelReservation = ({ onClose }) => {
  const [plate, setPlate] = useState('');
  const [uniqueNumber, setUniqueNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [isCancelled, setIsCancelled] = useState(false);

  const handleCancel = async () => {
    if (!plate.trim()) {
      setMessage('Please enter a plate number');
      return;
    }
    if (!uniqueNumber.trim() || uniqueNumber.length !== 6) {
      setMessage('Please enter a valid 6-digit unique number');
      return;
    }

    try {
      setLoading(true);
      await reservationService.cancelReservation(plate, uniqueNumber);
      setMessage('Your reservation has been cancelled successfully');
      setIsCancelled(true);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to cancel reservation');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="cancel-reservation-modal">
        <h3>Cancel Reservation</h3>
        {message && <div className={`message ${message.includes('cancelled') ? 'success' : 'error'}`}>
          {message}
        </div>}
        
        {!isCancelled && (
          <>
            <div className="form-group">
              <label>Plate Number</label>
              <input
                type="text"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                placeholder="Enter plate number"
              />
            </div>

            <div className="form-group">
              <label>Unique Number</label>
              <input
                type="text"
                value={uniqueNumber}
                onChange={(e) => setUniqueNumber(e.target.value)}
                placeholder="Enter 6-digit unique number"
                maxLength="6"
              />
            </div>
          </>
        )}

        <div className="actions">
          <button 
            className="btn" 
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>
          {!isCancelled && (
            <button 
              className="btn-danger" 
              onClick={handleCancel} 
              disabled={loading || !plate.trim() || !uniqueNumber.trim()}
            >
              {loading ? 'Cancelling...' : 'Cancel Reservation'}
            </button>
          )}
          {isCancelled && (
            <button 
              className="btn-success" 
              onClick={onClose}
              disabled={loading}
            >
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default OwnerCancelReservation;
