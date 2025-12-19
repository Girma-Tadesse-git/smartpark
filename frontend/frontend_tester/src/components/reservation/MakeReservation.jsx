import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCheckCircle, FiAlertCircle, FiClock } from 'react-icons/fi';
import reservationService from '../../services/reservationService';
import { carService } from '../../services/api';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './makeReservation.css';

function MakeReservation({ onClose, onReservationMade }) {
  // State for parking areas and slots
  const [parkingAreas, setParkingAreas] = useState([]);
  const [selectedParkingArea, setSelectedParkingArea] = useState(null);
  const [slots, setSlots] = useState([]);
  
  // State for car information
  const [plateNumber, setPlateNumber] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  
  // State for autocomplete
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const suggestionRefs = useRef([]);
  const inputRef = useRef(null);
  
  // State for pricing and payment
  const [price, setPrice] = useState(null);
  const [isPaying, setIsPaying] = useState(false);
  
  
  // State for UI feedback
  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);

  
  const navigate = useNavigate();

  // Friendly error mapping
  const getFriendlyError = (errMsg) => {
    if (errMsg?.toLowerCase().includes('plate number') && errMsg.toLowerCase().includes('invalid')) {
      return 'Plate number is not registered.';
    }
    return errMsg;
  };

  // Show notification message
  const showNotification = (message, type = 'success') => {
    if (type === 'error') {
      toast.error(message);
    } else if (type === 'success') {
      toast.success(message);
    } else {
      toast.info(message);
    }
  };

  // Fetch parking areas when component mounts
  useEffect(() => {
    const fetchParkingAreas = async () => {
      try {
        setLoading(true);
        const areas = await reservationService.getAgentParkingAreas();
        setParkingAreas(areas);
      } catch (err) {
        console.error('Error fetching parking areas:', err);
        showNotification('Failed to fetch parking areas: ' + (err.message || 'Unknown error'), 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchParkingAreas();
  }, []);

  // Handle plate number input change with autocomplete
  const handlePlateNumberChange = async (e) => {
    const value = e.target.value.toUpperCase();
    setPlateNumber(value);
    setSelectedSuggestion(null);

    if (value.length >= 2) {
      setIsSearching(true);
      try {
        const response = await carService.autocompleteCars(value);
        if (response.data && response.data.success && response.data.cars) {
          setSuggestions(response.data.cars);
          setShowSuggestions(response.data.cars.length > 0);
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } catch (err) {
        console.error('Error searching cars:', err);
        setSuggestions([]);
        setShowSuggestions(false);
      } finally {
        setIsSearching(false);
      }
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  // Handle suggestion selection
  const handleSuggestionSelect = (car) => {
    setPlateNumber(car.plate_number);
    setSelectedSuggestion(car);
    setSuggestions([]);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  // Handle keyboard navigation for suggestions
  const handleKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) return;

    const currentIndex = suggestions.findIndex(s => s.id === selectedSuggestion?.id);
    
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        const nextIndex = currentIndex < suggestions.length - 1 ? currentIndex + 1 : 0;
        setSelectedSuggestion(suggestions[nextIndex]);
        suggestionRefs.current[nextIndex]?.scrollIntoView({ block: 'nearest' });
        break;
      case 'ArrowUp':
        e.preventDefault();
        const prevIndex = currentIndex > 0 ? currentIndex - 1 : suggestions.length - 1;
        setSelectedSuggestion(suggestions[prevIndex]);
        suggestionRefs.current[prevIndex]?.scrollIntoView({ block: 'nearest' });
        break;
      case 'Enter':
        e.preventDefault();
        if (selectedSuggestion) {
          handleSuggestionSelect(selectedSuggestion);
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        setSelectedSuggestion(null);
        break;
    }
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (inputRef.current && !inputRef.current.contains(event.target)) {
        setShowSuggestions(false);
        setSelectedSuggestion(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch slots when parking area is selected
  const handleParkingAreaChange = async (e) => {
    const areaId = Number(e.target.value);
    const selectedArea = parkingAreas.find(area => area.id === areaId);
    
    setSelectedParkingArea(selectedArea || null);
    setSelectedSlot(null);
    setPrice(null);
    
    if (!areaId) {
      setSlots([]);
      return;
    }

    try {
      setLoadingSlots(true);
      const slotsData = await reservationService.getAgentSlots(areaId);
      setSlots(slotsData);
    } catch (err) {
      console.error('Error fetching slots:', err);
      showNotification('Failed to fetch parking slots', 'error');
    } finally {
      setLoadingSlots(false);
    }
  };

  // Handle slot selection and get price
  const handleSlotSelect = async (slot) => {
    setSelectedSlot(slot);
    
    try {
      const slotPrice = await reservationService.getReservationPrice(slot.id);
      setPrice(slotPrice);
    } catch (err) {
      console.error('Error fetching price:', err);
      showNotification('Failed to get reservation price', 'error');
    }
  };

  // Handle payment then reservation
  const handlePayAndReserve = async () => {
    if (!plateNumber.trim()) {
      showNotification('Please enter a valid plate number', 'error');
      return;
    }

    if (!selectedSlot) {
      showNotification('Please select a parking slot', 'error');
      return;
    }

    try {
      setIsPaying(true);
      
      // Process payment
      await reservationService.payForReservation(selectedSlot.id, plateNumber);

      // Payment ok -> create reservation
      const reservation = await reservationService.makeReservation(plateNumber, selectedSlot.id);

      // Live-update slot status locally
      setSlots(prev => prev.map(s => (s.id === selectedSlot.id ? { ...s, status: 'reserved' } : s)));
      setSelectedSlot(null);
      setPrice(null);

      // Show success message
      showNotification('Reservation created successfully!', 'success');

      // Refresh parent but don't close modal
      if (onReservationMade) {
        onReservationMade();
      }
    } catch (err) {
      console.error('Error processing payment:', err);
      showNotification(
        getFriendlyError(err.response?.data?.message) || 'Failed to process reservation',
        'error'
      );
    } finally {
      setIsPaying(false);
    }
  };

  // Handle back button
  // const handleBack = () => {
  //   if (selectedSlot) {
  //     setSelectedSlot(null);
  //     setPrice(null);
  //   } else if (selectedParkingArea) {
  //     setSelectedParkingArea(null);
  //     setSlots([]);
  //   } else {
  //     navigate(-1);
  //   }
  // };

  // Loading state
  if (loading) {
    return (
      <div className="make-reservation">
        <div className="loading">
          <div className="loading-spinner"></div>
          <p>Loading parking areas...</p>
        </div>
      </div>
    );
  }

  // Format price for display
  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-ET', {
      style: 'currency',
      currency: 'ETB',
      minimumFractionDigits: 2
    }).format(price);
  };

  return (
    <div className="make-reservation" >
      <div className="reservation-header">
        <h2>Make a Reservation</h2>
      </div>

      <div className="reservation-content" style={{ marginLeft: '0px' }}>
        <div className="form-group">
          <label htmlFor="plateNumber">License Plate Number *</label>
          <div className="autocomplete-container" ref={inputRef}>
            <input
              type="text"
              id="plateNumber"
              value={plateNumber}
              onChange={handlePlateNumberChange}
              onKeyDown={handleKeyDown}
              placeholder="Enter license plate number"
              className="form-control"
              disabled={isPaying}
              autoComplete="off"
            />
            {isSearching && (
              <div className="autocomplete-loading">
                <div className="spinner-small"></div>
              </div>
            )}
            {showSuggestions && suggestions.length > 0 && (
              <div className="autocomplete-dropdown">
                {suggestions.map((car, index) => (
                  <div
                    key={car.id}
                    ref={el => suggestionRefs.current[index] = el}
                    className={`autocomplete-item ${
                      selectedSuggestion?.id === car.id ? 'highlighted' : ''
                    }`}
                    onClick={() => handleSuggestionSelect(car)}
                    onMouseEnter={() => setSelectedSuggestion(car)}
                  >
                    <div className="suggestion-main">
                      <span className="plate-number">{car.plate_number}</span>
                      <span className="customer-name">{car.customer_name || 'N/A'}</span>
                    </div>
                    <div className="suggestion-details">
                      <span className="unique-number">ID: {car.unique_number || 'N/A'}</span>
                      <span className="phone">{car.phone_number || 'N/A'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {selectedSuggestion && (
            <div className="selected-car-info">
              <div className="car-info-row">
                <span className="info-label">Customer:</span>
                <span className="info-value">{selectedSuggestion.customer_name || 'N/A'}</span>
              </div>
              <div className="car-info-row">
                <span className="info-label">Unique ID:</span>
                <span className="info-value">{selectedSuggestion.unique_number || 'N/A'}</span>
              </div>
              <div className="car-info-row">
                <span className="info-label">Phone:</span>
                <span className="info-value">{selectedSuggestion.phone_number || 'N/A'}</span>
              </div>
            </div>
          )}
        </div>

        <div className="form-group">
          <label>Select Parking Area *</label>
          <select 
            value={selectedParkingArea?.id || ''}
            onChange={handleParkingAreaChange}
            disabled={loading || isPaying}
            className="form-control"
          >
            <option value="">Select a parking area</option>
            {parkingAreas.map(area => (
              <option key={area.id} value={area.id}>
                {area.locationPath || `Parking Area ${area.id}`}
              </option>
            ))}
          </select>
        </div>

        {selectedParkingArea && (
          <div className="form-group">
            <label>Select a Parking Slot *</label>
            {loadingSlots ? (
              <div className="loading-slots">
                <div className="spinner"></div>
                <p>Loading available slots...</p>
              </div>
            ) : (
              <div className="slots-grid">
                {slots.length === 0 ? (
                  <div className="no-slots">No slots available in this area</div>
                ) : (
                  slots.map(slot => (
                    <div 
                      key={slot.id}
                      className={`slot ${slot.status} ${selectedSlot?.id === slot.id ? 'selected' : ''}`}
                      onClick={() => handleSlotSelect(slot)}
                    >
                      <span className="slot-number">{slot.slot_number}</span>
                      <span className="slot-status">{slot.status}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {price !== null && (
          <div className="price-summary">
            <h3>Reservation Summary</h3>
            <div className="price-row">
              <span>Reservation Price:</span>
              <span>{formatPrice(price)}</span>
            </div>
          </div>
        )}

        <div className="form-actions">
          {/* <button 
            type="button"
            className="btn btn-secondary"
            onClick={handleBack}
            disabled={isPaying}
          >
            Back
          </button> */}
          <button
            type="button"
            className="btn btn-primary"
            onClick={handlePayAndReserve}
            disabled={!selectedSlot || !plateNumber.trim() || isPaying}
          >
            {isPaying ? 'Processing...' : 'Pay & Reserve'}
          </button>
        </div>
      </div>
      
      {/* Toast Container */}
      <ToastContainer
        position="top-right"
        autoClose={4000}
        hideProgressBar={false}
        newestOnTop={true}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="colored"
        toastClassName="custom-toast"
        bodyClassName="custom-toast-body"
        progressClassName="custom-toast-progress"
      />
    </div>
  );
}

export default MakeReservation;