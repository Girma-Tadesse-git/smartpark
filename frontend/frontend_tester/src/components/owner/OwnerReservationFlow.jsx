import React, { useEffect, useState } from 'react';
import reservationService from '../../services/reservationService';
import paymentService from '../../services/paymentService';
import api from '../../services/api';
import './OwnerReservationFlow.css';

/**
 * Modal wizard that handles: get price -> pay -> reserve.
 * Props:
 *  - slot (object with id, price_per_hour, etc.)
 *  - onClose() : called when flow finished or cancelled
 */
const OwnerReservationFlow = ({ slot, onClose }) => {
  const [step, setStep] = useState('plate'); // plate | price | pay | done | register
  const [plate, setPlate] = useState('');
  const [uniqueNumber, setUniqueNumber] = useState('');
  const [plateError, setPlateError] = useState('');
  const [uniqueNumberError, setUniqueNumberError] = useState('');
  const [price, setPrice] = useState(null);
  const [carData, setCarData] = useState({ brand: '', color: '' });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    if (!slot) {
      onClose();
    }
  }, [slot, onClose]);

  const handleFetchPrice = async () => {
    try {
      setLoading(true);
      if (!plate.trim()) {
        setPlateError('Please enter a plate number');
        return;
      }
      if (!uniqueNumber.trim() || uniqueNumber.length !== 6) {
        setUniqueNumberError('Please enter a valid 6-digit unique number');
        return;
      }

      // Verify the combination of plate number and unique number
      const response = await api.post('/cars/verify-car', {
        plate_number: plate,
        unique_number: uniqueNumber
      });

      if (response.data.valid) {
        // Car verified, proceed with getting price
        const p = await reservationService.getReservationPrice(slot.id);
        setPrice(p);
        setStep('price');
      } else {
        setPlateError('Invalid combination of plate number and unique number');
      }
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to verify car details');
    } finally {
      setLoading(false);
    }
  };

  const handlePayAndReserve = async () => {
    try {
      setLoading(true);
      // 1. pay
      await paymentService.payForReservation(plate, slot.id);
      // 2. make reservation
      await reservationService.makeReservation(plate, slot.id);
      setStep('done');
    } catch (err) {
      // If backend says car not registered
      if (err.response?.data?.code === 'CAR_NOT_FOUND') {
        setStep('register');
      } else {
        setMessage(err.response?.data?.message || err.message || 'Payment failed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterCar = async () => {
    try {
      setLoading(true);
      await api.post('/cars/register', {
        plate_number: plate,
        brand: carData.brand,
        color: carData.color,
      });
      // after registering, try payment again
      handlePayAndReserve();
    } catch (err) {
      setMessage(err.response?.data?.message || err.message || 'Car registration failed');
    } finally {
      setLoading(false);
    }
  };

  const renderPlateStep = () => (
    <div className="step-wrapper">
      <h3>Enter Car Details</h3>
      <div className="form-group">
        <label>Plate Number</label>
        <input
          type="text"
          value={plate}
          onChange={(e) => {
            setPlate(e.target.value);
            setPlateError('');
          }}
          placeholder="Enter plate number"
        />
        {plateError && <div className="error-msg">{plateError}</div>}
      </div>

      <div className="form-group">
        <label>Unique Number</label>
        <input
          type="text"
          value={uniqueNumber}
          onChange={(e) => {
            setUniqueNumber(e.target.value);
            setUniqueNumberError('');
          }}
          placeholder="Enter your unique number"
          maxLength="6"
        />
        {uniqueNumberError && <div className="error-msg">{uniqueNumberError}</div>}
      </div>

      <div className="actions">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={handleFetchPrice} disabled={loading}>
          {loading ? 'Verifying...' : 'Next'}
        </button>
      </div>
    </div>
  );

  const renderPriceStep = () => (
    <div className="step-wrapper">
      <h3>Reservation Price</h3>
      <span style={{color: 'red'}}>This money is non-refundable</span>
      <p>Reservation fee: <strong>{price} ETB</strong></p>
      <div className="actions">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={handlePayAndReserve} disabled={loading}>
          {loading ? 'Processing...' : 'Pay & Reserve'}
        </button>
      </div>
    </div>
  );

  const renderRegisterStep = () => (
    <div className="step-wrapper">
      <h3>Register Car</h3>
      <p>This plate is not yet registered. Please add car details.</p>
      <input
        type="text"
        placeholder="Brand"
        value={carData.brand}
        onChange={(e) => setCarData({ ...carData, brand: e.target.value })}
      />
      <input
        type="text"
        placeholder="Color"
        value={carData.color}
        onChange={(e) => setCarData({ ...carData, color: e.target.value })}
      />
      <div className="actions">
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={handleRegisterCar} disabled={loading}>
          {loading ? 'Saving...' : 'Register & Continue'}
        </button>
      </div>
    </div>
  );

  const renderDoneStep = () => (
    <div className="step-wrapper">
      <h3>Reservation Confirmed!</h3>
      <p>Your reservation is booked. Thank you.</p>
      <div className="actions">
        <button className="btn-primary" onClick={onClose}>Close</button>
      </div>
    </div>
  );

  return (
    <div className="modal-overlay">
      <div className="modal-bodyy">
        {message && <div className="error-msg">{message}</div>}
        {step === 'plate' && renderPlateStep()}
        {step === 'price' && renderPriceStep()}
        {step === 'register' && renderRegisterStep()}
        {step === 'done' && renderDoneStep()}
      </div>
    </div>
  );
};

export default OwnerReservationFlow;
