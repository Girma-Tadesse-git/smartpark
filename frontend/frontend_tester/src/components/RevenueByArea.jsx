import React, { useState } from 'react';
import { parkingSlotService } from '../services/api';
import { toast } from 'react-toastify';
import './RevenueByArea.css';

const RevenueByArea = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [revenueData, setRevenueData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);


  const fetchRevenueData = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setRevenueData(null);

    try {
      const response = await parkingSlotService.getRevenueByArea(startDate, endDate);
      
      if (response && response.data) {
        setRevenueData(response.data);
        toast.success('Revenue data fetched successfully!');
      }
    } catch (err) {
      console.error('Error fetching revenue data:', err);
      setError('Failed to load revenue data. Please try again later.');
      
      toast.error('Error loading revenue data. Please try again.');
    } finally {
      setLoading(false);
      

    }
  };

  return (
    <div className="revenue-component">
      <h2>Revenue By Area Report</h2>
      

      
      <form className="revenue-form" onSubmit={fetchRevenueData}>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="startDate">Start Date</label>
            <input
              type="date"
              id="startDate"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="endDate">End Date</label>
            <input
              type="date"
              id="endDate"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              min={startDate}
              required
            />
          </div>
          
          <button 
            type="submit" 
            className="submit-btn"
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Generate Report'}
          </button>
        </div>
      </form>
      
      {loading && <div className="loading">Loading revenue data...</div>}
      
      {error && <div className="error-message">{error}</div>}
      
      {revenueData && (
        <div className="revenue-results">
          <div className="revenue-summaryy">
            <div className="summary-card">
              <div className="summary-icon">💰</div>
              <div className="summary-content">
                <h3>Grand Total Revenue</h3>
                <div className="summary-number">ETB{revenueData.grand_total_revenue}</div>
                <div className="summary-description"> 
                  {revenueData.start_date} to {revenueData.end_date}
                </div>
              </div>
            </div>
            
            <div className="summary-card">
              <div className="summary-icon check-in-icon">🚗</div>
              <div className="summary-content">
                <h3>Check-in Revenue</h3>
                <div className="summary-number">ETB{revenueData.checkin_revenue_total}</div>
                <div className="summary-description">
                  {Math.round((revenueData.checkin_revenue_total / revenueData.grand_total_revenue) * 100)}% of total revenue
                </div>
              </div>
            </div>
            
            <div className="summary-card">
              <div className="summary-icon reservation-icon">📅</div>
              <div className="summary-content">
                <h3>Reservation Revenue</h3>
                <div className="summary-number">ETB{revenueData.reservation_revenue_total}</div>
                <div className="summary-description">
                  {Math.round((revenueData.reservation_revenue_total / revenueData.grand_total_revenue) * 100)}% of total revenue
                </div>
              </div>
            </div>
          </div>
          
          <h3>Revenue by Parking Area</h3>
          
          {revenueData.parking_areas && revenueData.parking_areas.length > 0 ? (
            <div className="table-container">
              <table className="revenue-table">
                <thead>
                  <tr>
                    <th>Location</th>
                    <th>City</th>
                    <th>Sub-City</th>
                    <th>Woreda</th>
                    <th>Check-in Revenue</th>
                    <th>Reservation Revenue</th>
                    <th>Total Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {revenueData.parking_areas.map((area, index) => (
                    <tr key={index}>
                      <td>{area.location_name}</td>
                      <td>{area.city}</td>
                      <td>{area.sub_city}</td>
                      <td>{area.woreda}</td>
                      <td>ETB{area.check_in_revenue}</td>
                      <td>ETB{area.reservation_revenue}</td>
                      <td>ETB{area.total_revenue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-message">No parking areas found for the selected date range.</div>
          )}
        </div>
      )}
    </div>
  );
};

export default RevenueByArea;