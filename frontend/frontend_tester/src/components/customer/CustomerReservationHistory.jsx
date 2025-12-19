import React from 'react';

const CustomerReservationHistory = ({ reservations, formatDateTime }) => {
  return (
    <div className="reservation-history">
      <h2>Reservation History</h2>
      <div className="table-container">
        <table className="activity-table">
          <thead>
            <tr>
              <th>No.</th>
              <th>Plate Number</th>
              <th>Slot</th>
              <th>Status</th>
              <th>Reserved At</th>
              {/* <th>Expires At</th> */}
            </tr>
          </thead>
          <tbody>
            {reservations && reservations.length > 0 ? (
              reservations.map((r, index) => (
                <tr key={index}>
                  <td>{index + 1}</td>
                  <td>{r.plate_number}</td>
                  <td>{r.slot_number || '—'}</td>
                  <td>{r.status}</td>
                  <td>{formatDateTime(r.reserved_at)}</td>
                  {/* <td>{formatDateTime(r.expires_at)}</td> */}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center' }}>No reservation history found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CustomerReservationHistory;
