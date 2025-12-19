import { useState, useCallback, memo, useEffect } from 'react';
import { parkingSlotService, carService } from '../../services/api';
import { toast } from 'react-toastify';
import './CheckInRow.css';

const CheckInRow = memo(({ 
  slot, 
  onSlotUpdate, 
  onPaymentModalOpen,
  selectedParkingArea 
}) => {
  const [carPlateInput, setCarPlateInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [localSlotData, setLocalSlotData] = useState(slot);
  const [rowState, setRowState] = useState(''); // '', 'updating', 'success', 'error'

  // Update local slot data when prop changes
  useState(() => {
    setLocalSlotData(slot);
  }, [slot]);

  // Show notification message
  const showNotification = useCallback((message, type = 'success') => {
    if (type === 'error') {
      toast.error(message);
    } else if (type === 'success') {
      toast.success(message);
    } else if (type === 'warning') {
      toast.warning(message);
    } else {
      toast.info(message);
    }
  }, []);

  // Handle car plate input change
  const handlePlateInput = useCallback((value) => {
    setCarPlateInput(value);
  }, []);

  // Update local slot state and notify parent
  const updateSlotState = useCallback((updatedSlot) => {
    setLocalSlotData(updatedSlot);
    if (onSlotUpdate) {
      onSlotUpdate(updatedSlot);
    }
    
    // Show success state
    setRowState('success');
    setTimeout(() => setRowState(''), 2000);
  }, [onSlotUpdate]);

  // Show error state
  const showErrorState = useCallback(() => {
    setRowState('error');
    setTimeout(() => setRowState(''), 2000);
  }, []);

  // Handle check-in action
  const handleCheckIn = useCallback(async () => {
    if (isProcessing) return;

    try {
      const plateNumber = carPlateInput.trim();
      if (!plateNumber) {
        showNotification('Please enter a valid plate number', 'error');
        return;
      }

      setIsProcessing(true);
      setRowState('updating');

      // First check if car exists
      try {
        const carResponse = await carService.searchCar(plateNumber);
        if (!carResponse.data) {
          showNotification('Car not registered in the system. Please register the car first.', 'error');
          showErrorState();
          return;
        }
      } catch (error) {
        // Check if it's a 404 error (car not found)
        if (error.response && error.response.status === 404) {
          showNotification('Car not registered in the system. Please register the car first.', 'error');
        } else {
          showNotification('Error checking car registration: ' + (error.response?.data?.message || error.message), 'error');
        }
        showErrorState();
        return;
      }

      // Check if car is already checked in somewhere
      try {
        const checkInStatusResponse = await carService.checkIfCarAlreadyCheckedIn(plateNumber);
        if (checkInStatusResponse.data && checkInStatusResponse.data.message === 'Car found') {
          showNotification('This car is already checked in at another slot. Please check out first.', 'error');
          showErrorState();
          return;
        }
      } catch (error) {
        // If 404, car is not checked in, which is what we want
        if (error.response?.status !== 404) {
          showNotification('Error checking car status: ' + (error.response?.data?.message || error.message), 'error');
          showErrorState();
          return;
        }
      }

      // Proceed with check-in
      const checkInResponse = await parkingSlotService.checkInCar(plateNumber, localSlotData.id);
      if (checkInResponse.data && checkInResponse.data.message === 'Check-in successful') {
        showNotification('Car checked in successfully!');
        
        // Update local slot state
        const updatedSlot = {
          ...localSlotData,
          status: 'occupied',
          car_plate: plateNumber
        };
        
        updateSlotState(updatedSlot);
        setCarPlateInput(''); // Clear input
      } else {
        showNotification('Check-in failed: ' + (checkInResponse.data?.message || 'Unknown error'), 'error');
        showErrorState();
      }
    } catch (err) {
      showNotification('Check-in failed: ' + (err.response?.data?.message || err.message), 'error');
      showErrorState();
    } finally {
      setIsProcessing(false);
      if (rowState === 'updating') {
        setRowState('');
      }
    }
  }, [carPlateInput, localSlotData, isProcessing, showNotification, updateSlotState]);

  // Handle check-out action
  const handleCheckOut = useCallback(async () => {
    if (isProcessing) return;

    try {
      setIsProcessing(true);
      setRowState('updating');

      // First get the hourly price for this slot
      const hourlyPriceResponse = await carService.getHourlyPrice(localSlotData.id);
      const hourlyPrice = hourlyPriceResponse.data?.price_per_hour;
      
      if (!hourlyPrice) {
        showNotification('Could not retrieve hourly price for this slot', 'error');
        showErrorState();
        return;
      }

      // Then get fee information without confirming payment
      const checkOutResponse = await parkingSlotService.checkOutCar({
        slot_id: localSlotData.id,
        payment_confirmed: false
      });

      if (checkOutResponse.data) {
        // Calculate current checkout time
        const currentTime = new Date();
        const checkInTime = new Date(checkOutResponse.data.check_in_time);
        
        // Calculate duration in a more readable format
        const durationMs = currentTime - checkInTime;
        const hours = Math.floor(durationMs / (1000 * 60 * 60));
        const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((durationMs % (1000 * 60)) / 1000);
        
        const formattedDuration = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

        // Open payment modal with checkout details
        if (onPaymentModalOpen) {
          onPaymentModalOpen({
            slotId: localSlotData.id,
            fee: Math.abs(checkOutResponse.data.fee),
            duration: formattedDuration,
            durationHours: Math.abs(checkOutResponse.data.duration_hours),
            checkInTime: checkOutResponse.data.check_in_time,
            checkOutTime: currentTime.toLocaleString(),
            slotNumber: checkOutResponse.data.slot_number,
            ratePerHour: hourlyPrice,
            plateNumber: localSlotData.car_plate || 'Unknown',
            onPaymentSuccess: () => {
              // Update slot state after successful payment
              const updatedSlot = {
                ...localSlotData,
                status: 'free',
                car_plate: null
              };
              updateSlotState(updatedSlot);
            }
          });
        }
      } else {
        showNotification('Failed to get checkout information', 'error');
        showErrorState();
      }
    } catch (err) {
      showNotification('Check-out failed: ' + (err.response?.data?.message || err.message), 'error');
      showErrorState();
    } finally {
      setIsProcessing(false);
      if (rowState === 'updating') {
        setRowState('');
      }
    }
  }, [localSlotData, isProcessing, showNotification, onPaymentModalOpen, updateSlotState]);

  return (
    <tr className={`checkin-row slot-row ${localSlotData.status} ${rowState}`}>
      <td>{localSlotData.slot_number}</td>
      <td>
        <span className={`status-badge ${localSlotData.status || 'unknown'}`}>
          {localSlotData.status}
        </span>
      </td>
      <td>
        {localSlotData.status === 'free' && (
          <input
            type="text"
            placeholder="Enter car plate number"
            value={carPlateInput}
            onChange={(e) => handlePlateInput(e.target.value)}
            className="car-plate-input"
            disabled={isProcessing}
          />
        )}
        {localSlotData.status === 'occupied' && (
          <span className="occupied-plate-number">
            {localSlotData.car_plate || 'Unknown'}
          </span>
        )}
        {localSlotData.status === 'reserved' && (
          <span className="reserved-message">
            Reserved
          </span>
        )}
      </td>
      <td className="action-buttons">
        {localSlotData.status === 'free' && (
          <button
            className={`action-button check-in-button ${isProcessing ? 'processing' : ''}`}
            onClick={handleCheckIn}
            disabled={!carPlateInput.trim() || isProcessing}
            data-slot-id={localSlotData.id}
          >
            {isProcessing ? 'Processing...' : 'Check In'}
          </button>
        )}
        {localSlotData.status === 'occupied' && (
          <button
            className={`action-button check-out-button ${isProcessing ? 'processing' : ''}`}
            onClick={handleCheckOut}
            disabled={isProcessing}
            data-slot-id={localSlotData.id}
          >
            {isProcessing ? 'Processing...' : 'Check Out'}
          </button>
        )}
        {localSlotData.status === 'reserved' && (
          <span className="reserved-message">
            Slot is reserved, go to reservation
          </span>
        )}
      </td>
    </tr>
  );
});

CheckInRow.displayName = 'CheckInRow';

export default CheckInRow;