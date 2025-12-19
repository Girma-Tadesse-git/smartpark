import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import reservationService from '../../services/reservationService';
import { toast } from 'react-toastify';
import './SlotSelectionModal.css';

function SlotSelectionModal({ parkingArea, onClose, onSelectSlot, plateNumber: parentPlateNumber, onReservationComplete }) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState('layout'); // 'list' or 'layout'
  const [selectedSlotLocal, setSelectedSlotLocal] = useState(null);
  const [isPayingLocal, setIsPayingLocal] = useState(false);
  const [priceLocal, setPriceLocal] = useState(null);

  useEffect(() => {
    const fetchSlots = async () => {
      if (!parkingArea || !parkingArea.id) {
        setError('No parking area selected');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        // Fix: Use the correct API endpoint format
        // The error shows it's trying to access /parking-slots/6/slots which is returning 404
        // Using the correct endpoint format that matches the backend routes
        const response = await api.post('/slots/parking-slot-id', { parking_slot_id: parkingArea.id });
        console.log('Slots response:', response.data);
  setSlots(response.data.slots || []);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching slots:', err);
        setError('Failed to load parking slots');
        setLoading(false);
      }
    };

    fetchSlots();
  }, [parkingArea]);

  

  // Calculate summary statistics
  const totalSpaces = slots.length;
  const freeSpots = slots.filter(slot => slot.status === 'free').length;
  const occupiedSpots = totalSpaces - freeSpots;

  // fetch price for a selected slot
  const fetchPriceForSlot = async (slotId) => {
    try {
      const p = await reservationService.getReservationPrice(slotId);
      setPriceLocal(p);
    } catch (err) {
      console.error('Failed to fetch price for slot', err);
      setPriceLocal(null);
    }
  };

  const handleSlotChoose = async (slot) => {
    if (!slot) return;
    if (slot.status !== 'free') return toast.info('Slot is occupied');
    setSelectedSlotLocal(slot);
    setPriceLocal(null);
    await fetchPriceForSlot(slot.id);
  };

  const handlePayAndReserveLocal = async () => {
    const plate = parentPlateNumber || '';
    if (!plate || !plate.trim()) {
      return toast.error('Please provide a license plate number before payment');
    }
    if (!selectedSlotLocal) return toast.error('Please select a slot');

    // No card fields in modal - backend handles payment using stored or simplified method

    try {
      setIsPayingLocal(true);
      // Call backend payment endpoint (reservationService handles /payment/reservation)
      await reservationService.payForReservation(selectedSlotLocal.id, plate);
      // Create reservation after successful payment
      await reservationService.makeReservation(plate, selectedSlotLocal.id);
      toast.success('Payment successful and reservation created');
      // Inform parent and close
      if (onReservationComplete) onReservationComplete(selectedSlotLocal);
      if (onSelectSlot) onSelectSlot(selectedSlotLocal);
      onClose();
    } catch (err) {
      console.error('Payment/reservation failed', err);
      toast.error('Payment or reservation failed');
    } finally {
      setIsPayingLocal(false);
    }
  };

  if (loading) {
    return (
      <div className="slot-selection-modal">
        <div className="slot-selection-content">
          <button className="close-button" onClick={onClose}>×</button>
          <h2>Loading Parking Slots...</h2>
          <div className="loading-spinner"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="slot-selection-modal">
        <div className="slot-selection-content">
          <button className="close-button" onClick={onClose}>×</button>
          <h2>Error</h2>
          <p className="error-message">{error}</p>
          <button className="try-again-button" onClick={onClose}>Close</button>
        </div>
      </div>
    );
  }

  return (
    <div className="slot-selection-modal">
      <div className="slot-selection-content">
        <button className="close-button" onClick={onClose}>×</button>

  <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="modal-gradient">P</div>
            <div>
              <div className="modal-title">Select a Parking Slot</div>
              <div className="modal-subtitle">{parkingArea?.location_name || ''} • {parkingArea?.address || ''}</div>
            </div>
          </div>
          <div className="modal-subtitle">{totalSpaces} total — {freeSpots} available</div>
        </div>

        {/* Summary Cards */}
        <div className="parking-summary-cards">
          <div className="parking-summary-card total">
            <div className="parking-summary-title">Total Slots</div>
            <div className="parking-summary-value">{totalSpaces}</div>
          </div>
          <div className="parking-summary-card free">
            <div className="parking-summary-title">Available Slots</div>
            <div className="parking-summary-value">{freeSpots}</div>
          </div>
          <div className="parking-summary-card occupied">
            <div className="parking-summary-title">Occupied Slots</div>
            <div className="parking-summary-value">{occupiedSpots}</div>
          </div>
        </div>

        {/* Occupancy Bar */}
        <div className="occupancy-bar">
          <div
            className="occupancy-fill"
            style={{ width: `${totalSpaces > 0 ? (occupiedSpots / totalSpaces) * 100 : 0}%` }}
          />
          <div className="occupancy-label">
            Occupancy {totalSpaces > 0 ? (occupiedSpots / totalSpaces * 100).toFixed(0) : 0}%
          </div>
        </div>

        {/* View Mode Toggle */}
        <div className="view-mode-toggle">
          <button 
            className={`view-mode-button ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            List View
          </button>
          <button 
            className={`view-mode-button ${viewMode === 'layout' ? 'active' : ''}`}
            onClick={() => setViewMode('layout')}
          >
            Layout View
          </button>
        </div>

        {viewMode === 'layout' ? (
          <div>
            {slots.length > 0 ? (
              <div className="slot-cards">
                {slots.map(slot => (
                  <div key={slot.id} className={`slot-card ${slot.status} ${selectedSlotLocal?.id === slot.id ? 'local-selected' : ''}`} onClick={() => slot.status === 'free' ? handleSlotChoose(slot) : null}>
                    <div className="slot-number">{slot.slot_number}</div>
                    <div className="slot-status">{slot.status === 'free' ? 'Available' : 'Occupied'}</div>
                    <div style={{ fontSize: 12, color: '#9aa3b2' }}>{slot.agent?.name || ''}</div>
                    {slot.status === 'free' ? (
                      <div className="select-cta" onClick={(e) => { e.stopPropagation(); handleSlotChoose(slot); }}>{selectedSlotLocal?.id === slot.id ? 'Selected' : 'Select'}</div>
                    ) : (
                      <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>Unavailable</div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-slots-illustration">
                <p>No slots available for this parking area.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="slots-list">
            {slots.length > 0 ? (
              <div className="slot-cards">
                {slots.map(slot => (
                  <div key={slot.id} className={`slot-card ${slot.status} ${selectedSlotLocal?.id === slot.id ? 'local-selected' : ''}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div className="slot-number">{slot.slot_number}</div>
                        <div className="slot-status">{slot.status === 'free' ? 'Available' : 'Occupied'}</div>
                      </div>
                      {slot.status === 'free' ? (
                        <div className="select-cta" onClick={() => handleSlotChoose(slot)}>{selectedSlotLocal?.id === slot.id ? 'Selected' : 'Select'}</div>
                      ) : (
                        <div style={{ color: '#999' }}>Unavailable</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-slots-illustration">
                <p>No slots available for this parking area.</p>
              </div>
            )}
          </div>
        )}

        {/* In-modal payment panel */}
        <div className="modal-payment-panel">
          <h4>Reserve & Pay</h4>
          <div style={{ marginBottom: 8 }}>Plate: <strong>{parentPlateNumber || '—'}</strong></div>
          {selectedSlotLocal ? (
            <div>
              <div style={{ marginBottom: 8 }}>Selected Slot: <strong>{selectedSlotLocal.slot_number}</strong></div>
              <div style={{ marginBottom: 8 }}>Price: <strong>{priceLocal !== null ? new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB' }).format(priceLocal) : 'Loading...'}</strong></div>

              <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary" onClick={() => { setSelectedSlotLocal(null); setPriceLocal(null); }}>Change Slot</button>
                <button className="btn btn-primary" onClick={handlePayAndReserveLocal} disabled={isPayingLocal}>{isPayingLocal ? 'Processing...' : 'Pay & Reserve'}</button>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 13, color: '#666' }}>Select a free slot above to continue to payment.</div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SlotSelectionModal;