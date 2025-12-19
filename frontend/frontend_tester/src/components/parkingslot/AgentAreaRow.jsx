import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { slotService, parkingSlotService } from '../../services/api';
import AgentSlotsRow from './AgentSlotsRow';
import CoordinateEditor from './CoordinateEditor';
import './AgentAreaRow.css';

const AgentAreaRow = ({ 
  area, 
  agentEmail, 
  isExpanded, 
  onToggleExpand,
  onSlotUpdate,
  onAreaUpdate // Add prop for area updates
}) => {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [slotsLoaded, setSlotsLoaded] = useState(false);
  const [showCoordinateEditor, setShowCoordinateEditor] = useState(false);
  const [coordinateLoading, setCoordinateLoading] = useState(false);

  // Load slots when area is expanded
  useEffect(() => {
    if (isExpanded && !slotsLoaded) {
      loadSlots();
    }
  }, [isExpanded, slotsLoaded]);

  const loadSlots = async () => {
    if (!agentEmail || !area.id) return;
    
    setLoading(true);
    try {
      const response = await slotService.getAgentSlots(agentEmail, area.id);
      
      if (response.data && response.data.slots) {
        setSlots(response.data.slots);
        setSlotsLoaded(true);
      } else {
        setSlots([]);
      }
    } catch (error) {
      console.error('Error loading slots:', error);
      toast.error('Failed to load slots for this area');
      setSlots([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSlotStatusUpdate = async (slotId, newStatus, slotNumber) => {
    try {
      const response = await slotService.updateSlotStatus(slotId, newStatus, agentEmail);
      
      if (response.data) {
        // Update local slots state
        setSlots(prevSlots => 
          prevSlots.map(slot => 
            slot.id === slotId 
              ? { ...slot, status: newStatus }
              : slot
          )
        );
        
        // Show success toast with slot number
        toast.success(`Slot ${slotNumber} status updated to ${newStatus}`, {
          position: "top-right",
          autoClose: 3000,
          hideProgressBar: false,
          closeOnClick: true,
          pauseOnHover: true,
          draggable: true,
        });
        
        // Notify parent component
        if (onSlotUpdate) {
          onSlotUpdate(slotId, newStatus);
        }
      }
    } catch (error) {
      console.error('Error updating slot status:', error);
      toast.error(`Failed to update slot ${slotNumber} status`);
    }
  };

  const handleToggleExpand = () => {
    onToggleExpand(area.id);
  };

  // Coordinate editing handlers
  const handleCoordinateClick = (e) => {
    e.stopPropagation(); // Prevent row expansion
    setShowCoordinateEditor(true);
  };

  const handleCoordinateEditorClose = () => {
    setShowCoordinateEditor(false);
  };

  const handleCoordinateSave = async (coordinates) => {
    try {
      const currentUserEmail = localStorage.getItem('UserEmail');
      if (!currentUserEmail) {
        toast.error('User email not found. Please log in again.');
        return;
      }

      setCoordinateLoading(true);
      
      // Prepare the update payload with all required fields plus coordinates
      const updateData = {
        agent_email: currentUserEmail,
        city: area.city,
        sub_city: area.sub_city,
        woreda: area.woreda,
        location_name: area.location_name,
        status: area.status,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude
      };
      
      const response = await parkingSlotService.updateParkingSlot(
        area.id,
        updateData
      );

      if (response.data) {
        // Update the area data with new coordinates
        const updatedArea = {
          ...area,
          latitude: coordinates.latitude,
          longitude: coordinates.longitude
        };
        
        if (onAreaUpdate) {
          onAreaUpdate(updatedArea);
        }
        
        setShowCoordinateEditor(false);
        toast.success('📍 Coordinates updated successfully!');
      }
    } catch (error) {
      console.error('Error updating coordinates:', error);
      const errorMessage = error.response?.data?.message || 'Failed to update coordinates. Please try again.';
      toast.error(errorMessage);
    } finally {
      setCoordinateLoading(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status?.toLowerCase()) {
      case 'active':
        return 'agent-area-status-active';
      case 'inactive':
        return 'agent-area-status-inactive';
      default:
        return 'agent-area-status-unknown';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  return (
    <div className="agent-area-row">
      {/* Area Header */}
      <div className="agent-area-header" onClick={handleToggleExpand}>
        <div className="agent-area-main-info">
          <div className="agent-area-title-section">
            <h3 className="agent-area-title">
              <i className="fas fa-map-marker-alt agent-area-icon"></i>
              {area.location_name || 'Unnamed Location'}
            </h3>
            <div className="agent-area-location">
              <span className="agent-area-city">{area.city}</span>
              {area.sub_city && (
                <>
                  <i className="fas fa-chevron-right agent-area-separator"></i>
                  <span className="agent-area-subcity">{area.sub_city}</span>
                </>
              )}
              {area.woreda && (
                <>
                  <i className="fas fa-chevron-right agent-area-separator"></i>
                  <span className="agent-area-woreda">Woreda {area.woreda}</span>
                </>
              )}
            </div>
            
            {/* Coordinates Display - Clickable */}
            {area.latitude && area.longitude ? (
              <div 
                className="agent-area-coordinates clickable-coordinates"
                onClick={handleCoordinateClick}
                title="Click to edit coordinates"
              >
                <i className="fas fa-map-pin agent-coord-icon"></i>
                <span className="agent-coord-text">
                  {parseFloat(area.latitude).toFixed(4)}, {parseFloat(area.longitude).toFixed(4)}
                  
                </span>
                <span className="agent-coord-badge agent-coord-available">
                  GPS Available
                </span>
              </div>
            ) : (
              <div 
                className="agent-area-coordinates clickable-coordinates"
                onClick={handleCoordinateClick}
                title="Click to set coordinates"
              >
                <i className="fas fa-map-pin agent-coord-icon agent-coord-missing"></i>
                <span className="agent-coord-text agent-coord-missing">
                  No GPS coordinates
                </span>
                <span className="agent-coord-badge agent-coord-missing">
                  📍 Not Set
                </span>
              </div>
            )}
          </div>
          
          <div className="agent-area-meta">
            <div className="agent-area-status">
              <span className={`agent-area-status-badge ${getStatusBadgeClass(area.status)}`}>
                {area.status || 'Unknown'}
              </span>
            </div>
            <div className="agent-area-date">
              <i className="fas fa-calendar-alt"></i>
              <span>Created: {formatDate(area.created_at)}</span>
            </div>
          </div>
        </div>

        <div className="agent-area-actions">
          <div className="agent-area-stats">
            {slotsLoaded && (
              <div className="agent-area-slot-counts">
                <span className="agent-area-total-slots">
                  <i className="fas fa-parking"></i>
                  {slots.length} slots
                </span>
                <span className="agent-area-free-slots">
                  <i className="fas fa-circle agent-status-free"></i>
                  {slots.filter(slot => slot.status === 'free').length} free
                </span>
                <span className="agent-area-occupied-slots">
                  <i className="fas fa-circle agent-status-occupied"></i>
                  {slots.filter(slot => slot.status === 'occupied').length} occupied
                </span>
              </div>
            )}
          </div>
          
          <button 
            className={`agent-area-expand-btn ${isExpanded ? 'expanded' : ''}`}
            type="button"
          >
            <i className={`fas fa-chevron-${isExpanded ? 'up' : 'down'}`}></i>
          </button>
        </div>
      </div>

      {/* Slots Section */}
      {isExpanded && (
        <div className="agent-area-slots-section">
          {loading ? (
            <div className="agent-area-loading">
              <div className="agent-area-loading-spinner"></div>
              <p>Loading slots...</p>
            </div>
          ) : slots.length > 0 ? (
            <div className="agent-area-slots-container">
              <div className="agent-area-slots-header">
                <h4>
                  <i className="fas fa-list"></i>
                  Slots in this area ({slots.length})
                </h4>
              </div>
              <div className="agent-area-slots-list">
                {slots.map((slot) => (
                  <AgentSlotsRow
                    key={slot.id}
                    slot={slot}
                    onStatusUpdate={handleSlotStatusUpdate}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="agent-area-no-slots">
              <div className="agent-area-no-slots-icon">
                <i className="fas fa-parking"></i>
              </div>
              <h4>No slots found</h4>
              <p>This parking area doesn't have any slots assigned to you yet.</p>
            </div>
          )}
        </div>
      )}
      
      {/* Coordinate Editor Modal */}
      {showCoordinateEditor && (
        <CoordinateEditor
          isOpen={showCoordinateEditor}
          onClose={handleCoordinateEditorClose}
          parkingArea={area}
          onSave={handleCoordinateSave}
          mode={area.latitude && area.longitude ? 'edit' : 'add'}
        />
      )}
    </div>
  );
};

export default AgentAreaRow;