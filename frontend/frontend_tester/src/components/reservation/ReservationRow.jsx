import React, { memo, useCallback, useMemo } from 'react';
import PropTypes from 'prop-types';

/**
 * Optimized ReservationRow component that only re-renders when its specific reservation data changes
 * Uses React.memo with custom comparison function for optimal performance
 * Matches the exact CSS structure of the original ViewReservation inline rows
 */
const ReservationRow = memo(({ reservation, onAction, getStatusClass }) => {
  // Memoize formatted dates to avoid recalculation on every render
  const formattedDates = useMemo(() => {
    const reservedAt = new Date(reservation.reserved_at);
    const expiresAt = new Date(reservation.expires_at);
    
    return {
      reservedAt: reservedAt.toLocaleString(),
      expiresAt: expiresAt.toLocaleString(),
      expiredReceivedAt: reservation.expired_received_at || null
    };
  }, [reservation.reserved_at, reservation.expires_at, reservation.expired_received_at]);

  // Memoize status class to avoid recalculation
  const statusClass = useMemo(() => {
    return getStatusClass(reservation.status);
  }, [reservation.status, getStatusClass]);

  // Check if this reservation just expired (has expired_received_at timestamp)
  const isRecentlyExpired = useMemo(() => {
    return reservation.status === 'expired' && reservation.expired_received_at;
  }, [reservation.status, reservation.expired_received_at]);

  // Memoize action handlers to prevent unnecessary re-renders of child components
  const handleCheckIn = useCallback(() => {
    onAction(reservation.id, 'checkin');
  }, [reservation.id, onAction]);

  const handleCancel = useCallback(() => {
    onAction(reservation.id, 'cancel');
  }, [reservation.id, onAction]);

  // Memoize the status display text
  const statusDisplay = useMemo(() => {
    return reservation.status.replace('_', ' ');
  }, [reservation.status]);

  // Render exactly the same structure as the original ViewReservation inline rows
  return (
    <tr
      key={reservation.id}
      style={{
        backgroundColor: isRecentlyExpired ? '#fff3cd' : 'inherit',
        transition: 'background-color 0.5s ease',
        border: isRecentlyExpired ? '2px solid #ffc107' : 'inherit'
      }}
    >
      <td>{reservation.location}</td>
      <td>{reservation.customer_name}</td>
      <td>{reservation.phone_no}</td>
      <td>
        <div>
          {reservation.plate_no}
          {isRecentlyExpired && (
            <div style={{ fontSize: '10px', color: '#856404', marginTop: '2px' }}>
              🕒 Just Expired
            </div>
          )}
        </div>
      </td>
      <td>{reservation.slot_no}</td>
      <td>
        <span className={`status-badge ${statusClass}`}>
          {statusDisplay}
          {isRecentlyExpired && ' 🔴'}
        </span>
      </td>
      <td>{formattedDates.reservedAt}</td>
      <td>
        <div>
          {formattedDates.expiresAt}
          {formattedDates.expiredReceivedAt && (
            <div style={{ fontSize: '10px', color: '#6c757d', marginTop: '2px' }}>
              Received: {formattedDates.expiredReceivedAt}
            </div>
          )}
        </div>
      </td>
      <td>
        {reservation.status === 'active' ? (
          <div className="action-buttonsc">
            <button
              className="action-btn checkin-btn"
              onClick={handleCheckIn}
            >
              Check In
            </button>
            <button
              className="action-btn cancell-btn"
              onClick={handleCancel}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div style={{ fontSize: '12px', color: '#6c757d' }}>
            {reservation.status === 'expired' ? '⏰ Expired' : 'No action available'}
          </div>
        )}
      </td>
    </tr>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for React.memo
  // Only re-render if the reservation data actually changed
  const prevReservation = prevProps.reservation;
  const nextReservation = nextProps.reservation;
  
  // Check if any relevant reservation properties changed
  const reservationChanged = (
    prevReservation.id !== nextReservation.id ||
    prevReservation.status !== nextReservation.status ||
    prevReservation.location !== nextReservation.location ||
    prevReservation.customer_name !== nextReservation.customer_name ||
    prevReservation.phone_no !== nextReservation.phone_no ||
    prevReservation.plate_no !== nextReservation.plate_no ||
    prevReservation.slot_no !== nextReservation.slot_no ||
    prevReservation.reserved_at !== nextReservation.reserved_at ||
    prevReservation.expires_at !== nextReservation.expires_at ||
    prevReservation.expired_received_at !== nextReservation.expired_received_at
  );
  
  // Check if callback functions changed (they shouldn't if properly memoized in parent)
  const callbacksChanged = (
    prevProps.onAction !== nextProps.onAction ||
    prevProps.getStatusClass !== nextProps.getStatusClass
  );
  
  // Return true if props are equal (no re-render needed), false if different (re-render needed)
  return !reservationChanged && !callbacksChanged;
});

// Add display name for debugging
ReservationRow.displayName = 'ReservationRow';

// PropTypes for development
ReservationRow.propTypes = {
  reservation: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    location: PropTypes.string.isRequired,
    customer_name: PropTypes.string.isRequired,
    phone_no: PropTypes.string.isRequired,
    plate_no: PropTypes.string.isRequired,
    slot_no: PropTypes.string.isRequired,
    status: PropTypes.oneOf(['active', 'expired', 'cancelled', 'checked_in']).isRequired,
    reserved_at: PropTypes.string.isRequired,
    expires_at: PropTypes.string.isRequired,
  }).isRequired,
  onAction: PropTypes.func.isRequired,
  getStatusClass: PropTypes.func.isRequired,
};

export default ReservationRow;