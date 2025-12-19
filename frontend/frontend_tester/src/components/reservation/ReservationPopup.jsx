import React from 'react';
import './ReservationPopup.css';

const ReservationPopup = ({ children, onClose, show = true, title = "Popup" }) => {
  if (!show) return null;
  
  return (
    <div className="reservation-popup-overlay" onClick={onClose}>
      <div className="reservation-popup-container" onClick={(e) => e.stopPropagation()}>
        <div className="reservation-popup-header" >
          <h3 style={{ color: 'white' }}>{title}</h3>
          <button className="reservation-popup-close" onClick={onClose}>×</button>
        </div>
        <div className="reservation-popup-content">
          {children}
        </div>
      </div>
    </div>
  );
};

export default ReservationPopup;