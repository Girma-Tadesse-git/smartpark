import React, { useState } from 'react';
import './AgentSlotsRow.css';

const AgentSlotsRow = ({ slot, onStatusUpdate }) => {
  const [isUpdating, setIsUpdating] = useState(false);

  const handleStatusChange = async (newStatus) => {
    if (isUpdating || newStatus === slot.status) return;
    
    setIsUpdating(true);
    try {
      await onStatusUpdate(slot.id, newStatus, slot.slot_number);
    } catch (error) {
      console.error('Error updating slot status:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const getStatusClass = (status) => {
    switch (status?.toLowerCase()) {
      case 'free':
        return 'agent-slot-status-free';
      case 'occupied':
        return 'agent-slot-status-occupied';
      case 'maintenance':
        return 'agent-slot-status-maintenance';
      default:
        return 'agent-slot-status-unknown';
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case 'free':
        return 'fas fa-check-circle';
      case 'occupied':
        return 'fas fa-car';
      case 'maintenance':
        return 'fas fa-tools';
      default:
        return 'fas fa-question-circle';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  return (
    <div className={`agent-slot-row ${getStatusClass(slot.status)}`}>
      <div className="agent-slot-main-info">
        <div className="agent-slot-number-section">
          <div className="agent-slot-number">
            <i className="fas fa-parking"></i>
            <span className="agent-slot-number-text">#{slot.slot_number}</span>
          </div>
          <div className="agent-slot-id">
            <span>ID: {slot.id}</span>
          </div>
        </div>

        <div className="agent-slot-status-section">
          <div className={`agent-slot-status-badge ${getStatusClass(slot.status)}`}>
            <i className={getStatusIcon(slot.status)}></i>
            <span className="agent-slot-status-text">
              {slot.status ? slot.status.charAt(0).toUpperCase() + slot.status.slice(1) : 'Unknown'}
            </span>
          </div>
        </div>

        <div className="agent-slot-meta">
          <div className="agent-slot-parking-area">
            <i className="fas fa-map-marker-alt"></i>
            <span>Area ID: {slot.parking_slot_id}</span>
          </div>
          <div className="agent-slot-agent">
            <i className="fas fa-user"></i>
            <span>Agent ID: {slot.agent_id}</span>
          </div>
        </div>

        <div className="agent-slot-timestamps">
          {slot.created_at && (
            <div className="agent-slot-created">
              <i className="fas fa-calendar-plus"></i>
              <span>Created: {formatDate(slot.created_at)}</span>
            </div>
          )}
          {slot.updated_at && (
            <div className="agent-slot-updated">
              <i className="fas fa-calendar-check"></i>
              <span>Updated: {formatDate(slot.updated_at)}</span>
            </div>
          )}
        </div>
      </div>

      <div className="agent-slot-actions">
        <div className="agent-slot-status-controls">
          <h5>Update Status:</h5>
          <div className="agent-slot-status-buttons">
            <button
              className={`agent-slot-status-btn agent-slot-btn-free ${
                slot.status === 'free' ? 'active' : ''
              }`}
              onClick={() => handleStatusChange('free')}
              disabled={isUpdating || slot.status === 'free'}
              title="Mark as Free"
            >
              <i className="fas fa-check-circle"></i>
              <span>Free</span>
            </button>

            <button
              className={`agent-slot-status-btn agent-slot-btn-occupied ${
                slot.status === 'occupied' ? 'active' : ''
              }`}
              onClick={() => handleStatusChange('occupied')}
              disabled={isUpdating || slot.status === 'occupied'}
              title="Mark as Occupied"
            >
              <i className="fas fa-car"></i>
              <span>Occupied</span>
            </button>

            <button
              className={`agent-slot-status-btn agent-slot-btn-maintenance ${
                slot.status === 'maintenance' ? 'active' : ''
              }`}
              onClick={() => handleStatusChange('maintenance')}
              disabled={isUpdating || slot.status === 'maintenance'}
              title="Mark as Under Maintenance"
            >
              <i className="fas fa-tools"></i>
              <span>Maintenance</span>
            </button>
          </div>
        </div>

        {isUpdating && (
          <div className="agent-slot-updating">
            <div className="agent-slot-updating-spinner"></div>
            <span>Updating...</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default AgentSlotsRow;