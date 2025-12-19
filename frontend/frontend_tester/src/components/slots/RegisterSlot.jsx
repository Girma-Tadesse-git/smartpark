import { useState, useEffect } from 'react';
import { parkingSlotService } from '../../services/api';
import './RegisterSlot.css';

function RegisterSlot({ parkingAreaId, onClose }) {
  // Form input states
  const [slotNumber, setSlotNumber] = useState('');
  const [status, setStatus] = useState('free');
  
  // UI states
  const [loading, setLoading] = useState(false);
  const [loadingParkingSlots, setLoadingParkingSlots] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  // Parking slots data
  const [parkingSlots, setParkingSlots] = useState([]);
  const [selectedParkingSlot, setSelectedParkingSlot] = useState(null);
  const [showForm, setShowForm] = useState(false);

  // Set the selected parking area if parkingAreaId is provided
  useEffect(() => {
    const fetchAndSetParkingArea = async () => {
      try {
        setLoadingParkingSlots(true);
        setError(null);
        if (parkingAreaId) {
          // If parkingAreaId is provided, use it directly and show form
          const userId = localStorage.getItem('UserEmail');
          if (!userId) {
            throw new Error('User ID not found. Please login again.');
          }
          const response = await parkingSlotService.getAgentParkingSlots(userId);
          if (response.data?.parking_slots) {
            const parkingArea = response.data.parking_slots.find(
              slot => slot.id === parkingAreaId
            );
            if (parkingArea) {
              setSelectedParkingSlot(parkingArea);
              setShowForm(true);
              setLoadingParkingSlots(false);
              return;
            } else {
              throw new Error('Selected parking area not found');
            }
          }
        } else {
          // Original behavior - show list of parking areas
          const userId = localStorage.getItem('UserEmail');
          if (!userId) {
            throw new Error('User ID not found. Please login again.');
          }
          const response = await parkingSlotService.getAgentParkingSlots(userId);
          if (response.data?.parking_slots) {
            setParkingSlots(response.data.parking_slots);
          } else {
            throw new Error('No parking slots found or unexpected response format');
          }
        }
      } catch (err) {
        console.error('Error:', err);
        setError(err.response?.data?.message || err.message || 'An error occurred');
      } finally {
        setLoadingParkingSlots(false);
      }
    };
    fetchAndSetParkingArea();
  }, [parkingAreaId]);
  
  // Handle parking slot selection
  const handleParkingSlotSelect = (parkingSlot) => {
    setSelectedParkingSlot(parkingSlot);
    setShowForm(true);
    // Reset form and error/success messages
    setSlotNumber('');
    setStatus('free');
    setError(null);
    setSuccess(null);
  };
  
  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      // Get user ID from local storage
      const userId = localStorage.getItem('UserEmail');
      
      if (!userId) {
        throw new Error('User ID not found. Please login again.');
      }
      
      if (!selectedParkingSlot) {
        throw new Error('No parking slot selected');
      }

      // Prepare data for API call
      const slotData = {
        agent_email: userId,
        parking_slot_id: selectedParkingSlot.id,
        slot_number: slotNumber,
        status: status
      };

      // Make API call to register the slot
      const response = await parkingSlotService.registerSlot(slotData);
      
      // Handle success
      handleSuccess();
      console.log('Slot registered:', response.data.slot);
    } catch (err) {
      // Handle error
      setError(
        err.response?.data?.message || 
        err.message || 
        'An error occurred while registering the slot'
      );
      console.error('Registration error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Go back to parking slot selection or close modal if opened from table
  const handleBackToSelection = () => {
    if (parkingAreaId) {
      // If opened from table with a specific parking area, close the modal
      if (onClose) onClose();
    } else {
      // Original behavior - go back to selection
      setShowForm(false);
      setSelectedParkingSlot(null);
    }
  };

  // Handle successful slot registration
  const handleSuccess = () => {
    setSuccess('Slot registered successfully!');
    setSlotNumber('');
    
    // If opened from table, close after a delay
    if (parkingAreaId && onClose) {
      setTimeout(() => {
        onClose();
      }, 1500);
    }
  };

  return (
    <div className="register-slot-container">
      
      {error && (
        <div className="error-message">{error}</div>
      )}
      {success && (
        <div className="success-message">{success}</div>
      )}
      {loadingParkingSlots ? (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading parking Area...</p>
        </div>
      ) : parkingAreaId && selectedParkingSlot ? (
        <div className="slot-registration-form">
          <div className="selected-parking-slot-info">
            <h3>Selected Parking Area</h3>
            <div className="parking-slot-info">
              <p style={{display:'none'}}><strong>ID:</strong> {selectedParkingSlot.id}</p>
              <p><strong>City:</strong> {selectedParkingSlot.city || 'N/A'}</p>
              <p><strong>Sub City:</strong> {selectedParkingSlot.sub_city || 'N/A'}</p>
              <p><strong>Woreda:</strong> {selectedParkingSlot.woreda || 'N/A'}</p>
              <p><strong>Location:</strong> {selectedParkingSlot.location_name || 'N/A'}</p>
            </div>
          </div>
          <form onSubmit={handleSubmit} className="register-slot-form">
            <div className="form-group">
              <label htmlFor="slotNumber">Slot Number *</label>
              <input
                type="text"
                id="slotNumber"
                value={slotNumber}
                onChange={(e) => setSlotNumber(e.target.value)}
                placeholder="Enter unique slot number"
                required
                disabled={loading}
              />
              <small>This must be unique across all slots</small>
            </div>
            <div className="form-group">
              <label htmlFor="status">Status</label>
              <select
                id="status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={loading}
              >
                <option value="free">Free</option>
                <option value="occupied">Occupied</option>
              </select>
            </div>
            <button 
              type="submit" 
              className="register-button" 
              disabled={loading || !slotNumber.trim()}
            >
              {loading ? 'Registering...' : 'Register Slot'}
            </button>
          </form>
        </div>
      ) : !showForm ? (
        <div className="parking-slots-selection">
          <h3>Select a Parking Area:</h3>
          <div className="parking-slots-grid">
            {parkingSlots.map((parkingSlot) => (
              <div 
                key={parkingSlot.id}
                className="parking-slot-card"
                onClick={() => handleParkingSlotSelect(parkingSlot)}
              >
                <div className="parking-slot-header">
                  <h4>Parking area #{parkingSlot.id}</h4>
                </div>
                <div className="parking-slot-details">
                  <p><strong>City:</strong> {parkingSlot.city || 'N/A'}</p>
                  <p><strong>Location:</strong> {parkingSlot.location_name || 'N/A'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="no-slots-message">
          No parking area found for this agent. You need to create a parking area first.
        </div>
      )}
    </div>
  );
}

export default RegisterSlot;
