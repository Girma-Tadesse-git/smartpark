import React from 'react';
import { useNavigate } from 'react-router-dom';
import './NotFound.css';

const NotFound = () => {
  const navigate = useNavigate();

  const handleGoHome = () => {
    navigate('/');
  };

  const handleGoBack = () => {
    navigate(-1);
  };

  return (
    <div className="notfound-container">
      {/* Floating Bubbles */}
      <div className="bubble bubble-1"></div>
      <div className="bubble bubble-2"></div>
      <div className="bubble bubble-3"></div>
      <div className="bubble bubble-4"></div>
      <div className="bubble bubble-5"></div>
      <div className="bubble bubble-6"></div>
      <div className="bubble bubble-7"></div>
      <div className="bubble bubble-8"></div>
      
      <div className="notfound-content">
        <div className="notfound-main-card">
          {/* 404 Number */}
          <div className="notfound-number">
            <span className="notfound-digit">4</span>
            <span className="notfound-digit notfound-digit-zero">0</span>
            <span className="notfound-digit">4</span>
          </div>
          
          {/* Error Message */}
          <h1 className="notfound-title">Page Not Found</h1>
          <p className="notfound-description">
            The page you're looking for doesn't exist or has been moved. 
            Let's get you back on track.
          </p>
          
          {/* Simple Car Icon */}
          <div className="notfound-icon">
            <svg viewBox="0 0 100 100" className="notfound-car-icon">
              <rect x="20" y="40" width="60" height="30" rx="8" fill="currentColor" />
              <circle cx="30" cy="75" r="8" fill="currentColor" />
              <circle cx="70" cy="75" r="8" fill="currentColor" />
              <rect x="25" y="45" width="15" height="12" rx="3" fill="rgba(255,255,255,0.3)" />
              <rect x="45" y="45" width="15" height="12" rx="3" fill="rgba(255,255,255,0.3)" />
              <rect x="65" y="45" width="10" height="12" rx="3" fill="rgba(255,255,255,0.3)" />
            </svg>
          </div>
          
          {/* Action Buttons */}
          <div className="notfound-actions">
            <button 
              className="notfound-btn notfound-btn-primary" 
              onClick={handleGoHome}
            >
              <i className="bi bi-house-door me-2"></i>
              Go Home
            </button>
            <button 
              className="notfound-btn notfound-btn-secondary" 
              onClick={handleGoBack}
            >
              <i className="bi bi-arrow-left me-2"></i>
              Go Back
            </button>
          </div>
          
          {/* Additional Info */}
          <div className="notfound-info">
            <p>Need help finding what you're looking for?</p>
            <div className="notfound-suggestions">
              <h3>Try these options:</h3>
              <ul>
                <li>Check the URL for typos</li>
                <li>Use the navigation menu</li>
                <li>Go back to the previous page</li>
                <li>Visit our homepage</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;