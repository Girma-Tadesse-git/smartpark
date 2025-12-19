import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './OwnerCarActivity.css';
import { checkInService } from '../../services/checkInService';

const OwnerCarActivity = () => {
  const navigate = useNavigate();
  const [carData, setCarData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [plateNumber, setPlateNumber] = useState('');

  const fetchActivities = async () => {
    try {
      setLoading(true);
      setError(null);
      
      if (!plateNumber) {
        setError('Please enter a plate number');
        return;
      }

      // Fetch activity records using the service
      const data = await checkInService.getCarActivity(plateNumber);
      setCarData(data);
    } catch (err) {
      console.error('Error fetching activities:', err);
      setError(err.message || 'Failed to fetch activity records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Try to fetch activities if plate number is in URL
    const urlParams = new URLSearchParams(window.location.search);
    const plateFromUrl = urlParams.get('plate_number');
    if (plateFromUrl) {
      setPlateNumber(plateFromUrl);
      fetchActivities();
    }
  }, []);

  return (
    <div className="owner-car-activity">
      <h2>Car Activity History</h2>
      
      <div className="plate-number-input">
        <input
          type="text"
          placeholder="Enter plate number"
          value={plateNumber}
          onChange={(e) => setPlateNumber(e.target.value)}
        />
        <button onClick={fetchActivities}>Fetch Activity</button>
      </div>

      {error && (
        <div className="error-message">
          {error}
          <button onClick={() => setError(null)}>Retry</button>
        </div>
      )}

      {loading && (
        <div className="loading-message">Loading activity records...</div>
      )}

      {carData && (
        <div className="activity-table">
          <div className="car-info">
            <h3>Car Information</h3>
            <p><strong>Plate Number:</strong> {carData.car.plate_number}</p>
            <p><strong>Make:</strong> {carData.car.make}</p>
            <p><strong>Model:</strong> {carData.car.model}</p>
            <p><strong>Color:</strong> {carData.car.color}</p>
          </div>

          <h3>Check-in History</h3>
          <table>
            <thead>
              <tr>
                <th>Check-in Time</th>
                <th>Check-out Time</th>
              </tr>
            </thead>
            <tbody>
              {carData.check_ins.map((checkIn) => (
                <tr key={checkIn.id}>
                  <td>{checkIn.check_in_time}</td>
                  <td>{checkIn.check_out_time || 'Not checked out'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!carData && !loading && !error && (
        <div className="no-records-message">No activity records found for this plate number.</div>
      )}
    </div>
  );
};

export default OwnerCarActivity;
