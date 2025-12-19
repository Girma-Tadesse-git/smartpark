import { useState } from 'react';
import CheckInRow from './CheckInRow';
import Modal from '../Modal';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './CheckInOut.css';

/**
 * Example component demonstrating how to use CheckInRow
 * This shows how individual rows can be updated without re-rendering the entire table
 */
const CheckInRowExample = () => {
  // Example slot data
  const [slots, setSlots] = useState([
    {
      id: 1,
      slot_number: 'A01',
      status: 'free',
      car_plate: null
    },
    {
      id: 2,
      slot_number: 'A02',
      status: 'occupied',
      car_plate: 'ABC-123'
    },
    {
      id: 3,
      slot_number: 'A03',
      status: 'reserved',
      car_plate: null
    },
    {
      id: 4,
      slot_number: 'A04',
      status: 'free',
      car_plate: null
    }
  ]);

  const [paymentModal, setPaymentModal] = useState(null);

  // Handle individual slot updates
  const handleSlotUpdate = (updatedSlot) => {
    console.log('Slot updated:', updatedSlot);
    setSlots(prevSlots => 
      prevSlots.map(slot => 
        slot.id === updatedSlot.id ? updatedSlot : slot
      )
    );
  };

  // Handle payment modal opening
  const handlePaymentModalOpen = (paymentData) => {
    console.log('Payment modal opened:', paymentData);
    setPaymentModal(paymentData);
  };

  // Handle payment confirmation (mock implementation)
  const handleConfirmPayment = async () => {
    try {
      // Simulate payment processing
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Call the success callback to update the slot
      if (paymentModal.onPaymentSuccess) {
        paymentModal.onPaymentSuccess();
      }
      
      setPaymentModal(null);
      console.log('Payment confirmed successfully');
    } catch (error) {
      console.error('Payment failed:', error);
    }
  };

  return (
    <div className="checkin-out-container">
      <div className="checkin-out-header">
        <h2>CheckInRow Component Example</h2>
        <p>This demonstrates individual row updates without full table re-rendering</p>
      </div>

      <div className="slots-section">
        <h3>Parking Slots</h3>
        <div className="slots-table-container">
          <table className="slots-table">
            <thead>
              <tr>
                <th>Slot Number</th>
                <th>Status</th>
                <th>Car Input</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((slot) => (
                <CheckInRow
                  key={slot.id}
                  slot={slot}
                  onSlotUpdate={handleSlotUpdate}
                  onPaymentModalOpen={handlePaymentModalOpen}
                  selectedParkingArea={{ id: 1, location_name: 'Example Area' }}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="example-info">
        <h4>Features Demonstrated:</h4>
        <ul>
          <li>✅ Individual row updates without full table re-render</li>
          <li>✅ Real-time status changes (free ↔ occupied)</li>
          <li>✅ Car plate input validation</li>
          <li>✅ Check-in/check-out button states</li>
          <li>✅ Payment modal integration</li>
          <li>✅ Loading states during processing</li>
          <li>✅ Error handling and notifications</li>
          <li>✅ Consistent CSS styling</li>
        </ul>
      </div>

      {paymentModal && (
        <Modal onClose={() => setPaymentModal(null)}>
          <div className="payment-modal">
            <h3>Check-Out Payment Confirmation</h3>
            <div className="payment-details">
              <p><strong>Plate Number:</strong> {paymentModal.plateNumber}</p>
              <p><strong>Slot Number:</strong> {paymentModal.slotNumber}</p>
              <p><strong>Check-in Time:</strong> {new Date(paymentModal.checkInTime).toLocaleString()}</p>
              <p><strong>Check-out Time:</strong> {paymentModal.checkOutTime}</p>
              <p><strong>Duration:</strong> {paymentModal.duration}</p>
              <p><strong>Rate:</strong> ${paymentModal.ratePerHour}/hour</p>
              <p className="payment-fee"><strong>Total Fee:</strong> ${paymentModal.fee.toFixed(2)}</p>
            </div>
            <div className="payment-actions">
              <button 
                className="confirm-button confirm-payment-button"
                onClick={handleConfirmPayment}
              >
                Confirm Payment
              </button>
              <button 
                className="cancel-button cancel-payment-button"
                onClick={() => setPaymentModal(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}

      <ToastContainer
        position="top-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
    </div>
  );
};

export default CheckInRowExample;