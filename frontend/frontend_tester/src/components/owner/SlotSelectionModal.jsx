import React, { useState, useEffect } from 'react';
import './SlotSelectionModal.css';
import api from '../../services/api';

function SlotSelectionModal({ parkingArea, onClose, onSelectSlot }) {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState('layout'); // 'list' or 'layout'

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
        // The error shows it was trying to access /parking-slots/{id}/slots which returns 404
        // Using the correct endpoint format that matches the backend routes
        const response = await api.post('/slots/parking-slot-id', { parking_slot_id: parkingArea.id });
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

  // Group slots by row for layout view
  const groupSlotsByRow = (slots) => {
    const rows = {};
    
    slots.forEach(slot => {
      // Extract row letter from slot number (e.g., 'A1' -> 'A')
      const rowMatch = slot.slot_number.match(/^([A-Za-z]+)/);
      const rowLabel = rowMatch ? rowMatch[1] : 'Other';
      
      if (!rows[rowLabel]) {
        rows[rowLabel] = [];
      }
      
      rows[rowLabel].push(slot);
    });
    
    // Sort slots within each row
    Object.keys(rows).forEach(rowLabel => {
      rows[rowLabel].sort((a, b) => {
        const aNum = parseInt(a.slot_number.replace(/^[A-Za-z]+/, '')) || 0;
        const bNum = parseInt(b.slot_number.replace(/^[A-Za-z]+/, '')) || 0;
        return aNum - bNum;
      });
    });
    
    return rows;
  };

  const slotRows = groupSlotsByRow(slots);
  const rowLabels = Object.keys(slotRows).sort();

  // Calculate summary statistics
  const totalSpaces = slots.length;
  const freeSpots = slots.filter(slot => slot.status === 'free').length;
  const occupiedSpots = totalSpaces - freeSpots;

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
        <h2>Select a Parking Slot</h2>
        
        <div className="parking-area-info">
          <h3>{parkingArea.location_name}</h3>
          <p className="address">{parkingArea.address}</p>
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
          <div className="parking-layout">
            {slots.length > 0 ? (
              <>
                {/* Parking Grid */}
                <div className="parking-grid">
                  {rowLabels.map(rowLabel => (
                    <React.Fragment key={rowLabel}>
                      <div className="row-label">{rowLabel}</div>
                      {slotRows[rowLabel].map((slot) => {
                        let slotClass = 'parking-slot ';
                        if (slot.slot_number.includes('Entrance') || slot.slot_number === 'ENT') {
                          slotClass += 'entrance';
                        } else if (slot.status === 'free') {
                          slotClass += 'free';
                        } else {
                          slotClass += 'occupied';
                        }
                        
                        return (
                          <div
                            key={slot.id}
                            className={slotClass}
                            onClick={() => slot.status === 'free' ? onSelectSlot(slot) : null}
                          >
                            <div className="slot-number">{slot.slot_number}</div>
                            <div className="slot-status-text">
                              {slot.status === 'free' ? 'Available' : 'Occupied'}
                            </div>
                          </div>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
                
                {/* Legend */}
                <div className="parking-legend">
                  <div className="legend-item">
                    <div className="legend-color free"></div>
                    <div className="legend-label">Available</div>
                  </div>
                  <div className="legend-item">
                    <div className="legend-color occupied"></div>
                    <div className="legend-label">Occupied</div>
                  </div>
                  <div className="legend-item">
                    <div className="legend-color entrance"></div>
                    <div className="legend-label">Entrance</div>
                  </div>
                </div>
              </>
            ) : (
              <div className="no-slots-message">
                <p>No slots available for this parking area.</p>
              </div>
            )}
          </div>
        ) : (
          <div className="slots-list">
            {slots.length > 0 ? (
              <table className="slots-table">
                <thead>
                  <tr>
                    <th>Slot Number</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {slots.map(slot => (
                    <tr key={slot.id} className={slot.status === 'free' ? 'free-slot' : 'occupied-slot'}>
                      <td>{slot.slot_number}</td>
                      <td>
                        <span className={`status-badge ${slot.status}`}>
                          {slot.status === 'free' ? 'Available' : 'Occupied'}
                        </span>
                      </td>
                      <td>
                        {slot.status === 'free' ? (
                          <button 
                            className="select-slot-button"
                            onClick={() => onSelectSlot(slot)}
                          >
                            Select
                          </button>
                        ) : (
                          <span className="unavailable-text">Unavailable</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="no-slots-message">
                <p>No slots available for this parking area.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default SlotSelectionModal;