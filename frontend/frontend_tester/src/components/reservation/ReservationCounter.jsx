import React, { useState } from 'react';
import reservationService from '../../services/reservationService';
import './ReservationCounter.css';

const ReservationCounter = ({ onClose }) => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState('expired');
  const [minCount, setMinCount] = useState(1);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!startDate || !endDate) {
      setError('Please select both start and end dates');
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      setError('Start date must be before end date');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      const userEmail = localStorage.getItem('UserEmail');
      if (!userEmail) {
        throw new Error('User not found. Please log in again.');
      }

      const response = await reservationService.getCustomerReservationActivity(
        userEmail,
        startDate,
        endDate,
        status,
        minCount
      );
      
      setResults(response);
    } catch (error) {
      console.error('Error fetching customer activity:', error);
      setError(error.response?.data?.message || 'Failed to fetch customer activity');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    setStatus('expired');
    setMinCount(1);
    setResults(null);
    setError(null);
  };

  return (
    <div className="reservation-counter">
      <form onSubmit={handleSubmit} className="counter-form">
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="start-date">Start Date:</label>
            <input
              type="date"
              id="start-date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="form-input"
              required
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="end-date">End Date:</label>
            <input
              type="date"
              id="end-date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="form-input"
              required
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="status">Status:</label>
            <select
              id="status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="form-select"
            >
              <option value="active">Active</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>
              <option value="checked_in">Checked In</option>
            </select>
          </div>
          
          <div className="form-group">
            <label htmlFor="min-count">Minimum Count:</label>
            <input
              type="number"
              id="min-count"
              value={minCount}
              onChange={(e) => setMinCount(parseInt(e.target.value) || 1)}
              min="1"
              className="form-input"
              required
            />
          </div>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <div className="form-actions">
          <button type="button" onClick={handleReset} className="btn btn-secondary">
            Reset
          </button>
          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </form>

      {results && (
        <div className="results-section">
          <div className="results-header">
            <h4>Customer Activity Results</h4>
            <div className="results-summary">
              <p><strong>Date Range:</strong> {results.criteria.start_date} to {results.criteria.end_date}</p>
              <p><strong>Status:</strong> {results.criteria.status}</p>
              <p><strong>Minimum Count:</strong> {results.criteria.min_count}</p>
              <p><strong>Customers Found:</strong> {results.total_customers_found}</p>
            </div>
          </div>

          {results.customers.length > 0 ? (
            <div className="results-table-container">
              <table className="results-table">
                <thead>
                  <tr>
                    <th>Customer Name</th>
                    <th>Phone Number</th>
                    <th>Car Count</th>
                    <th>Total {results.criteria.status} Reservations</th>
                    <th>Car Details</th>
                  </tr>
                </thead>
                <tbody>
                  {results.customers.map((customer, index) => (
                    <tr key={index}>
                      <td>{customer.customer_name}</td>
                      <td>{customer.customer_phone}</td>
                      <td>{customer.car_count}</td>
                      <td className="count-cell">{customer.total_reservations}</td>
                      <td>
                        <div className="car-detailsk">
                          {customer.cars.map((car, carIndex) => (
                            <div key={carIndex} className="car-item">
                              <span className="plate-number">{car.plate_number}</span>
                              <span className="car-count">({car.reservation_count})</span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="no-results">
              <p>No customers found matching the specified criteria.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ReservationCounter;