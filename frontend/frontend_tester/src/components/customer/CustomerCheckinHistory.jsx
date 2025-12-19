import React from 'react';

const CustomerCheckinHistory = ({ checkIns, formatDateTime }) => {
  if (!checkIns || checkIns.length === 0) {
    return (
      <div className="no-history">
        <p>No check-in history found for your vehicle.</p>
      </div>
    );
  }

  return (
    <div className="activity-history">
      <h2>Check-in History</h2>
      <div className="table-container">
        <table className="activity-table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Slot</th>
              <th>Check-in Time</th>
              <th>Check-out Time</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {checkIns.map((activity, index) => (
              <tr key={index}>
                <td>{index + 1}</td>
                <td>{activity.slot_number || '—'}</td>
                <td>{formatDateTime(activity.check_in_time)}</td>
                <td>{formatDateTime(activity.check_out_time)}</td>
                <td>
                  <span className={`status-badge ${activity.check_out_time ? 'completed' : 'active'}`}>
                    {activity.check_out_time ? 'Completed' : 'Active'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CustomerCheckinHistory;
