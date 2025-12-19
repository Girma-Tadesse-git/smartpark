import React, { useState } from 'react';
import Modal from '../Modal';
import './OverallCustomerActivity.css';
import '../users/UserStyles.css';
import authService from '../../services/authService';

const OverallCustomerActivityPage = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activityType, setActivityType] = useState('checkin');
  const [dateRange, setDateRange] = useState({
    startDate: '',
    endDate: ''
  });
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [error, setError] = useState('');

  const handleDateChange = (field, value) => {
    setDateRange(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleTypeChange = (type) => {
    setActivityType(type);
    setStatus(''); // Reset status when changing type
    setData([]); // Clear previous data
    setError('');
  };

  const fetchCheckinActivity = async () => {
    try {
      setLoading(true);
      setError('');

      const headers = authService.getAuthHeader();
      if (!headers) {
        throw new Error('Authentication token not found');
      }

      const response = await fetch('http://localhost:8000/api/admin/customer-checkin-activity', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          start_date: dateRange.startDate,
          end_date: dateRange.endDate
        })
      });

      if (!response.ok) {
        throw new Error('Failed to fetch checkin activity');
      }

      const result = await response.json();
      setData(result.customers || []);
    } catch (err) {
      setError(err.message);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchReservationActivity = async () => {
    try {
      setLoading(true);
      setError('');

      const headers = authService.getAuthHeader();
      if (!headers) {
        throw new Error('Authentication token not found');
      }

      const response = await fetch('http://localhost:8000/api/admin/customer-reservation-activity', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          start_date: dateRange.startDate,
          end_date: dateRange.endDate,
          status: status
        })
      });

      if (!response.ok) {
        throw new Error('Failed to fetch reservation activity');
      }

      const result = await response.json();
      setData(result.customers || []);
    } catch (err) {
      setError(err.message);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!dateRange.startDate || !dateRange.endDate) {
      setError('Please select both start and end dates');
      return;
    }

    if (activityType === 'reservation' && !status) {
      setError('Please select a status for reservation activity');
      return;
    }

    if (activityType === 'checkin') {
      fetchCheckinActivity();
    } else {
      fetchReservationActivity();
    }
  };

  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  const renderActivityData = () => {
    if (loading) {
      return (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Loading customer activity...</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="error-container">
          <div className="error-icon">⚠️</div>
          <p>{error}</p>
        </div>
      );
    }

    if (data.length === 0) {
      return (
        <div className="no-data-container">
          <p>No customer activity found for the selected criteria.</p>
        </div>
      );
    }

    return (
      <div className="activity-results">
        <h3>Customer Activity Results</h3>
        <div className="results-summary">
          <p>Found {data.length} customers with activity in the selected period</p>
          <p>Date Range: {dateRange.startDate} to {dateRange.endDate}</p>
          <p>Type: {activityType === 'checkin' ? 'Check-in' : 'Reservation'}</p>
          {activityType === 'reservation' && <p>Status: {status}</p>}
        </div>
        
        <div className="activity-table-container">
          <table className="activity-table">
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Phone Number</th>
                <th>Plate Numbers</th>
                <th>Total {activityType === 'checkin' ? 'Check-ins' : 'Reservations'}</th>
                {/* <th>Details</th> */}
              </tr>
            </thead>
            <tbody>
              {data.map((customer, index) => (
                <tr key={index}>
                  <td>{customer.customer_name || 'N/A'}</td>
                  <td>{customer.customer_phone || 'N/A'}</td>
                  <td>
                    <div className="plate-numbers">
                      {customer.cars?.map((car, carIndex) => (
                        <span key={carIndex} className="plate-number">
                          {car.plate_number}
                        </span>
                      )) || 'N/A'}
                    </div>
                  </td>
                  <td className="count-cell">
                    {customer.total_count || customer.total_checkins || customer.total_reservations || 0}
                  </td>
                  {/* <td>
                    <div className="car-detailso">
                      {customer.cars?.map((car, carIndex) => (
                        <div key={carIndex} className="car-detail">
                          <strong>{car.plate_number}:</strong> {car.count || car.checkin_count || car.reservation_count} times
                        </div>
                      )) || 'No details available'}
                    </div>
                  </td> */}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        <div>
         
        </div>
      </div>
    );
  };

  return (
    <div className="user-component">
      <h2>Overall Customer Activity Report</h2>
      <p className="component-description">Analyze customer check-in and reservation patterns</p>
      
      <form onSubmit={handleSubmit} className="activity-form">
        <div className="form-section">
          <h3>Activity Type</h3>
          <div className="type-selector">
            <label className={`type-option ${activityType === 'checkin' ? 'active' : ''}`}>
              <input
                type="radio"
                name="activityType"
                value="checkin"
                checked={activityType === 'checkin'}
                onChange={(e) => handleTypeChange(e.target.value)}
              />
              <span className="type-label">Check-in Activity</span>
              <small>Count how many times customers have checked in</small>
            </label>
            
            <label className={`type-option ${activityType === 'reservation' ? 'active' : ''}`}>
              <input
                type="radio"
                name="activityType"
                value="reservation"
                checked={activityType === 'reservation'}
                onChange={(e) => handleTypeChange(e.target.value)}
              />
              <span className="type-label">Reservation Activity</span>
              <small>Count customer reservations by status</small>
            </label>
          </div>
        </div>

        <div className="form-section">
          <h3>Date Range</h3>
          <div className="date-inputs">
            <div className="date-field">
              <label htmlFor="startDate">Start Date:</label>
              <input
                type="date"
                id="startDate"
                value={dateRange.startDate}
                onChange={(e) => handleDateChange('startDate', e.target.value)}
                required
              />
            </div>
            
            <div className="date-field">
              <label htmlFor="endDate">End Date:</label>
              <input
                type="date"
                id="endDate"
                value={dateRange.endDate}
                onChange={(e) => handleDateChange('endDate', e.target.value)}
                min={dateRange.startDate}
                required
              />
            </div>
          </div>
        </div>

        {activityType === 'reservation' && (
          <div className="form-section">
            <h3>Reservation Status</h3>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              required
              className="status-select"
            >
              <option value="">Select Status</option>
              <option value="active">Active</option>
              <option value="checked_in">Checked In</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>
            </select>
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? 'Loading...' : 'Generate Report'}
          </button>
        </div>
      </form>

      <div className="activity-results-container">
        {renderActivityData()}
      </div>

      <Modal show={isModalOpen} onClose={closeModal}>
        <div className="detailed-report-modal">
          <h2>Detailed Customer Activity Report</h2>
          <div className="modal-contentt">
            {renderActivityData()}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default OverallCustomerActivityPage;