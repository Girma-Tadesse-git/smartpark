import React, { useEffect, useState } from 'react';
import './TodayRevenue.css';
import apiClient from '../services/api.js';

const TodayRevenue = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Helper to determine trend CSS class
  const getTrendClass = (trendValue) => {
    const num = parseFloat(trendValue);
    if (num > 0) return 'trend positive';
    if (num < 0) return 'trend negative';
    return 'trend'; // neutral
  };

  useEffect(() => {
    const fetchRevenue = async () => {
      try {
        const email = localStorage.getItem('UserEmail');
        if (!email) {
          setError('User email not found in localStorage.');
          setLoading(false);
          return;
        }

        const response = await apiClient.post('/payments/today/revenue', {
          email
        });

        setData(response.data);
      } catch (err) {
        console.error('Error fetching revenue data:', err);
        setError(err.response?.data?.message || err.message || 'Failed to fetch revenue data.');
      } finally {
        setLoading(false);
      }
    };

    fetchRevenue();
  }, []);

  if (loading) {
    return <div className="revenue-container">Loading revenue data...</div>;
  }

  if (error) {
    return (
      <div className="revenue-container">
        <h3>Today's Revenue</h3>
        <div className="revenue-cards">
          <div className="revenue-card total">
            <div className="icon">💰</div>
            <div>
              <span>Total Revenue</span>
              <h2>N/A</h2>
            </div>
          </div>
          <div className="revenue-card checkin">
            <div className="icon">🅿️</div>
            <div>
              <span>From Check-ins</span>
              <h2>N/A</h2>
            </div>
          </div>
          <div className="revenue-card reservation">
            <div className="icon">📅</div>
            <div>
              <span>From Reservations</span>
              <h2>N/A</h2>
            </div>
          </div>
        </div>
        <p className="date-text error-text">Unable to load revenue data</p>
      </div>
    );
  }

  return (
    <div className="revenue-container">
      <h3>Today's Revenue</h3>
      <div className="revenue-cards">
        {/* Total Revenue */}
        <div className="revenue-card total">
          {/* <div className={getTrendClass(data.total_trend)}>{data.total_trend}</div> */}
          <div className="icon">💰</div>
          <div>
            <span>Total Revenue</span>
            <h2>ETB {data.grand_total}</h2>
          </div>
        </div>

        {/* From Check-ins */}
        <div className="revenue-card checkin">
          {/* <div className={getTrendClass(data.checkin_trend)}>{data.checkin_trend}</div> */}
          <div className="icon">🅿️</div>
          <div>
            <span>From Check-ins</span>
            <h2>ETB {data.total_check_in}</h2>
          </div>
        </div>

        {/* From Reservations */}
        <div className="revenue-card reservation">
          {/* <div className={getTrendClass(data.reservation_trend)}>{data.reservation_trend}</div> */}
          <div className="icon">📅</div>
          <div>
            <span>From Reservations</span>
            <h2>ETB {data.total_reservation}</h2>
          </div>
        </div>
      </div>
      <p className="date-text">
        As of {new Date(data.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
      </p>
    </div>
  );
};

export default TodayRevenue;
