import React, { useState } from 'react';
import './SearchResults.css';

function SearchResults({ parkingArea, onClose, onReserve }) {
  if (!parkingArea) return null;

  const [selectedAreaIndex, setSelectedAreaIndex] = useState(0);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'layout'
  
  // Handle the case where we have search results vs a single parking area
  const searchResults = parkingArea.searchResults || [];
  const selectedLocation = parkingArea.selectedLocation || '';
  const locationPath = parkingArea.locationPath || '';
  const noResults = parkingArea.noResults || false;
  const noAvailableSlots = parkingArea.noAvailableSlots || false;
  
  // If we have search results, use the selected area, otherwise use the parking area directly
  const currentArea = searchResults.length > 0 ? searchResults[selectedAreaIndex] : parkingArea;
  
  // Calculate actual slot counts from slotDetails if available
  const calculateSlotCounts = (area) => {
    if (area.slotDetails && Array.isArray(area.slotDetails)) {
      const total = area.slotDetails.length;
      const free = area.slotDetails.filter(slot => slot.status === 'free' || slot.status === 'available').length;
      const occupied = area.slotDetails.filter(slot => slot.status === 'occupied' || slot.status === 'reserved').length;
      return { freeSpots: free, occupiedSpots: occupied, totalSpaces: total };
    }
    // Fallback to provided values
    return {
      freeSpots: area.freeSpots || 0,
      occupiedSpots: area.occupiedSpots || 0,
      totalSpaces: area.totalSpaces || 0
    };
  };
  
  const { freeSpots, occupiedSpots, totalSpaces } = calculateSlotCounts(currentArea);
  const { slotDetails } = currentArea;

  // Group slots by row (A, B, C, etc.) for grid layout
  const groupSlotsByRow = (slots) => {
    const rows = {};
    slots.forEach(slot => {
      const rowLetter = slot.slot_number.charAt(0);
      if (!rows[rowLetter]) {
        rows[rowLetter] = [];
      }
      rows[rowLetter].push(slot);
    });
    
    // Sort each row by slot number
    Object.keys(rows).forEach(row => {
      rows[row].sort((a, b) => {
        const numA = parseInt(a.slot_number.slice(1));
        const numB = parseInt(b.slot_number.slice(1));
        return numA - numB;
      });
    });
    
    return rows;
  };

  const slotRows = slotDetails ? groupSlotsByRow(slotDetails) : {};
  const rowLabels = Object.keys(slotRows).sort();

  return (
    <div className="search-results-modal">
      <div className="search-results-content">
        <button className="close-button" onClick={onClose}>×</button>
        <h2>Parking Search Results</h2>
        
        {selectedLocation && (
          <div className="search-header">
            <h3>Available Parking in {selectedLocation}</h3>
            <p className="location-path">{locationPath}</p>
          </div>
        )}
        
        {noResults ? (
          <div className="no-results">
            <h3>No available parking spots found</h3>
            <p>Try selecting a different location or checking back later.</p>
          </div>
        ) : noAvailableSlots ? (
          <div className="no-available-slots">
            <h3>No available slots</h3>
            <p>All parking areas in this location are currently closed or unavailable.</p>
          </div>
        ) : searchResults.length > 1 ? (
          // Multiple parking areas - show area selector
          <>
            <div className="area-selector">
              <h4>Select Parking Area:</h4>
              <div className="area-tabs">
                {searchResults.map((area, index) => (
                  <button
                    key={area.id}
                    className={`area-tab ${selectedAreaIndex === index ? 'active' : ''} ${area.status === 'closed' ? 'closed' : ''}`}
                    onClick={() => setSelectedAreaIndex(index)}
                  >
                    <div className="tab-name">{area.name}</div>
                    <div className="tab-info">
                      {area.status === 'closed' ? (
                        <span className="closed-text">Closed</span>
                      ) : (
                        <span className="available-text">{area.freeSpots} free</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
            
            {currentArea.status === 'closed' ? (
              <div className="spot-status closed">
                <span className="status-icon">🚫</span>
                <span className="status-text">Parking Area Closed</span>
                <p className="status-message">This parking area is currently unavailable. Please try another location.</p>
              </div>
            ) : (
              <>
                {/* Summary Cards */}
                <div className="parking-parking-summary-cards">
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

                <h3>Parking Layout</h3>
                <div className="parking-layout">
                  {slotDetails && slotDetails.length > 0 ? (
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
                                  onClick={() => slot.status === 'free' && onReserve && onReserve(slot)}
                                  title={slot.status === 'free' ? 'Click to reserve' : slot.status === 'occupied' ? 'Occupied' : 'Entrance'}
                                >
                                  {slot.slot_number}
                                  <div className="slot-status-text">
                                    {slot.slot_number.includes('Entrance') || slot.slot_number === 'ENT' 
                                      ? 'Entrance' 
                                      : slot.status === 'free' 
                                        ? 'Available' 
                                        : 'Occupied'
                                    }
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
                          <div className="legend-color available"></div>
                          <span>Available</span>
                        </div>
                        <div className="legend-item">
                          <div className="legend-color occupied"></div>
                          <span>Occupied</span>
                        </div>
                        
                      </div>
                    </>
                  ) : (
                    <p>No slot details available.</p>
                  )}
                </div>
              </>
            )}
          </>
        ) : searchResults.length === 1 || !searchResults.length ? (
          // Single parking area or direct parking area
          <>
            {currentArea.status === 'closed' ? (
              <div className="spot-status closed">
                <span className="status-icon">🚫</span>
                <span className="status-text">Parking Area Closed</span>
                <p className="status-message">This parking area is currently unavailable. Please try another location.</p>
              </div>
            ) : (
              <>
                {/* Summary Cards */}
                <div className="parking-parking-summary-cards">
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

                <h3>Parking Layout</h3>
                <div className="parking-layout">
                  {slotDetails && slotDetails.length > 0 ? (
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
                                  onClick={() => slot.status === 'free' && onReserve && onReserve(slot)}
                                  title={slot.status === 'free' ? 'Click to reserve' : slot.status === 'occupied' ? 'Occupied' : 'Entrance'}
                                >
                                  {slot.slot_number}
                                  <div className="slot-status-text">
                                    {slot.slot_number.includes('Entrance') || slot.slot_number === 'ENT' 
                                      ? 'Entrance' 
                                      : slot.status === 'free' 
                                        ? 'Available' 
                                        : 'Occupied'
                                    }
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
                          <div className="legend-color available"></div>
                          <span>Available</span>
                        </div>
                        <div className="legend-item">
                          <div className="legend-color occupied"></div>
                          <span>Occupied</span>
                        </div>
                       
                      </div>
                    </>
                  ) : (
                    <p>No slot details available.</p>
                  )}
                </div>
              </>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

export default SearchResults;
