import React from 'react';
import './PopularAreas.css';

const PopularAreas = ({ areas, loading, error, onAreaClick, onRetry }) => {
  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <span>Loading popular locations...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-message">
        <p>{error}</p>
        <button 
          className="retry-button" 
          onClick={onRetry}
          aria-label="Retry loading popular locations"
        >
          <i className="fas fa-sync-alt"></i> Try Again
        </button>
      </div>
    );
  }

  if (!areas || areas.length === 0) {
    return (
      <div className="no-results">
        <h3>No Popular Locations Found</h3>
        <p>Check back later for popular parking areas in your city.</p>
        <button 
          className="retry-button" 
          onClick={onRetry}
          style={{ marginTop: '15px' }}
        >
          <i className="fas fa-sync-alt"></i> Refresh
        </button>
      </div>
    );
  }

  return (
    <div className="popular-areas-grid">
      {areas.map((area) => {
        const locationName = area.location_name || 'Unnamed Location';
        const address = [area.city, area.sub_city, area.woreda]
          .filter(Boolean)
          .join(', ');
        
        // Create image URL from image_path if available. Use the proxied
        // API endpoint so the backend can send permissive CORS/CORP headers
        // for public images (prevents browser NotSameOrigin blocking).
        const imageUrl = area.image_path
          ? `http://localhost:8000/api/storage/parking-slots/${encodeURIComponent(area.image_path.split('/').pop())}`
          : null;
          
        return (
          <div 
            key={area.parking_area_id}
            className="popular-area-card"
            onClick={() => onAreaClick(area)}
            onKeyDown={(e) => e.key === 'Enter' && onAreaClick(area)}
            tabIndex={0}
            role="button"
            aria-label={`Select ${locationName} parking area at ${address}`}
          >
            <div className="area-image-container">
              {imageUrl ? (
                <img 
                  src={imageUrl} 
                  alt={locationName}
                  className="area-image"
                  onError={(e) => {
                    e.target.style.display = 'none';
                    e.target.nextSibling.style.display = 'flex';
                  }}
                />
              ) : null}
              <div 
                className="area-image-placeholder"
                style={{ 
                  display: imageUrl ? 'none' : 'flex',
                  background: 'linear-gradient(135deg, #4a90e2 0%, #4e54c8 100%)'
                }}
              >
                <div className="placeholder-content">
                  <i className="fas fa-parking"></i>
                  <span>{locationName}</span>
                </div>
              </div>
              
              {/* Popularity Badge */}
              <div className="popularity-badge">
                <i className="fas fa-fire"></i>
                <span>{area.total_checkins} visits</span>
              </div>
            </div>
            
            <div className="area-info">
              <h3 className="area-name">{locationName}</h3>
              <p className="area-address">
                <i className="fas fa-map-marker-alt"></i>
                {address || 'Location address not available'}
              </p>
              
              <div className="pricing-section">
                <div className="price-item">
                  <div className="price-icon">
                    <i className="fas fa-clock"></i>
                  </div>
                  <div className="price-details">
                    <span className="price-label">Per Hour</span>
                    <span className="price-value">
                      {area.price_per_hour 
                        ? `${parseFloat(area.price_per_hour).toFixed(2)} ETB` 
                        : 'N/A'
                      }
                    </span>
                  </div>
                </div>
                
                <div className="price-item">
                  <div className="price-icon">
                    <i className="fas fa-calendar-check"></i>
                  </div>
                  <div className="price-details">
                    <span className="price-label">Reservation</span>
                    <span className="price-value">
                      {area.reservation_price 
                        ? `${parseFloat(area.reservation_price).toFixed(2)} ETB` 
                        : 'N/A'
                      }
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="area-statss">
                <div className="stat-item">
                  <i className="fas fa-car"></i>
                  <span className="stat-valuee">
                    {area.free_slots !== null ? area.free_slots : 'N/A'}
                  </span>
                  <span className="stat-labels">Available</span>
                </div>
                
                <div className="stat-item">
                  <i className="fas fa-parking"></i>
                  <span className="stat-valuee">
                    {area.total_slots !== null ? area.total_slots : 'N/A'}
                  </span>
                  <span className="stat-labels">Total</span>
                </div>
              </div>
              
              <button className="select-area-btn">
                <i className="fas fa-arrow-right"></i>
                Select Area
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default PopularAreas;