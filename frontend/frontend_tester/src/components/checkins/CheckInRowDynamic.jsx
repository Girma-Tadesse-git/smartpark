import { useState, useCallback, memo, useEffect } from 'react';
import { parkingSlotService, carService } from '../../services/api';
import { toast } from 'react-toastify';
import './CheckInRowDynamic.css';

const CheckInRowDynamic = memo(({ 
  initialSlot, 
  carPlateInputs,
  onPlateInputChange,
  onSlotUpdate,
  onPaymentModalOpen
}) => {
  const [slot, setSlot] = useState(initialSlot);
  const [isProcessing, setIsProcessing] = useState(false);
  const [rowState, setRowState] = useState(''); // '', 'updating', 'success', 'error'

  // Update slot when initialSlot changes
  useState(() => {
    setSlot(initialSlot);
  }, [initialSlot]);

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

  // Update local slot and notify parent
  const updateSlot = useCallback((updatedSlot) => {
    setSlot(updatedSlot);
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
      const plateNumber = carPlateInputs[slot.id];
      if (!plateNumber || plateNumber.trim() === '') {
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
        if (error.response?.status !== 404) {
          showNotification('Error checking car status: ' + (error.response?.data?.message || error.message), 'error');
          showErrorState();
          return;
        }
      }

      // Proceed with check-in
      const checkInResponse = await parkingSlotService.checkInCar(plateNumber, slot.id);
      if (checkInResponse.data && checkInResponse.data.message === 'Check-in successful') {
        showNotification('Car checked in successfully!');
        
        // Update slot state
        const updatedSlot = {
          ...slot,
          status: 'occupied',
          car_plate: plateNumber
        };
        
        updateSlot(updatedSlot);
        
        // Clear the input field
        if (onPlateInputChange) {
          onPlateInputChange(slot.id, '');
        }
      } else {
        showNotification('Check-in failed: ' + (checkInResponse.data?.message || 'Unknown error'), 'error');
        showErrorState();
      }
    } catch (err) {
      // Check if the error is related to pricing not being set
      if (err.response?.data?.error_code === 'PRICING_NOT_SET' || 
          err.response?.data?.error_code === 'INVALID_PRICING') {
        showNotification(err.response.data.message, 'warning');
      } else {
        showNotification('Check-in failed: ' + (err.response?.data?.message || err.message), 'error');
      }
      showErrorState();
    } finally {
      setIsProcessing(false);
      if (rowState === 'updating') {
        setRowState('');
      }
    }
  }, [slot, carPlateInputs, isProcessing, showNotification, updateSlot, onPlateInputChange]);

  // Handle check-out action
  const handleCheckOut = useCallback(async () => {
    if (isProcessing) return;

    try {
      setIsProcessing(true);
      setRowState('updating');

      // First get the hourly price for this slot
      const hourlyPriceResponse = await carService.getHourlyPrice(slot.id);
      const hourlyPrice = hourlyPriceResponse.data?.price_per_hour;
      
      if (!hourlyPrice) {
        showNotification('Could not retrieve hourly price for this slot', 'error');
        showErrorState();
        return;
      }

      // Then get fee information without confirming payment
      const checkOutResponse = await parkingSlotService.checkOutCar({
        slot_id: slot.id,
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
            slotId: slot.id,
            fee: Math.abs(checkOutResponse.data.fee),
            duration: formattedDuration,
            durationHours: Math.abs(checkOutResponse.data.duration_hours),
            checkInTime: checkOutResponse.data.check_in_time,
            checkOutTime: currentTime.toLocaleString(),
            slotNumber: checkOutResponse.data.slot_number,
            ratePerHour: hourlyPrice,
            plateNumber: slot.car_plate || 'Unknown',
            onPaymentSuccess: () => {
              // Update slot state after successful payment
              const updatedSlot = {
                ...slot,
                status: 'free',
                car_plate: null
              };
              updateSlot(updatedSlot);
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
  }, [slot, isProcessing, showNotification, onPaymentModalOpen, updateSlot]);

  return (
    <tr key={slot.id} className={`slot-row ${slot.status} ${rowState}`}>
      <td>{slot.slot_number}</td>
      <td>
        <span className={`status-badge ${slot.status || 'unknown'}`}>
          {slot.status}
        </span>
      </td>
      <td>
        {slot.status === 'free' && (
          <input
            type="text"
            placeholder="Enter car plate number"
            value={carPlateInputs[slot.id] || ''}
            onChange={(e) => onPlateInputChange && onPlateInputChange(slot.id, e.target.value)}
            className="car-plate-input"
            disabled={isProcessing}
          />
        )}
        {slot.status === 'occupied' && (
          <span className="occupied-plate-number">
            {slot.car_plate || 'Unknown'}
          </span>
        )}
      </td>
      <td className="action-buttons">
        {slot.status === 'free' && (
          <button
            className={`action-button check-in-button ${isProcessing ? 'processing' : ''}`}
            onClick={handleCheckIn}
            disabled={!carPlateInputs[slot.id] || isProcessing}
            data-slot-id={slot.id}
          >
            {isProcessing ? (
             
                <span className="button-loading">
               processing...
              </span>
               
            ) : 'Check In'}
          </button>
        )}
        {slot.status === 'occupied' && (
          <button
            className={`action-button check-out-button ${isProcessing ? 'processing' : ''}`}
            onClick={handleCheckOut}
            disabled={isProcessing}
            data-slot-id={slot.id}
          >
            {isProcessing ? (
              <span className="button-loading">
               processing...
               
              </span>
            ) : 'Check Out'}
          </button>
        )}
        {slot.status === 'reserved' && (
          <span className="reserved-message">
            Slot is reserved, go to reservation
          </span>
        )}
      </td>
    </tr>
  );
});

CheckInRowDynamic.displayName = 'CheckInRowDynamic';

export default CheckInRowDynamic;