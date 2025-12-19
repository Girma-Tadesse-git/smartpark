import React, { useEffect, useState } from 'react';
import notificationManager from '../../services/notificationManager.js';
import './SmartNotificationSystem.css';

/**
 * Smart Notification System Component
 * Integrates with the notification manager for advanced spam prevention
 */
const SmartNotificationSystem = () => {
  const [notifications, setNotifications] = useState([]);
  const [stats, setStats] = useState(null);
  const [showStats, setShowStats] = useState(false);

  useEffect(() => {
    // Override the notification manager's display method to use React state
    const originalDisplayNotification = notificationManager.displayNotification;
    
    notificationManager.displayNotification = (message, status) => {
      const id = Date.now() + Math.random();
      const notification = {
        id,
        message,
        status,
        timestamp: new Date(),
        isVisible: true,
      };

      setNotifications(prev => [...prev, notification]);

      // Auto-remove after 5 seconds
      setTimeout(() => {
        setNotifications(prev => 
          prev.map(n => n.id === id ? { ...n, isVisible: false } : n)
        );
        
        // Remove from array after animation
        setTimeout(() => {
          setNotifications(prev => prev.filter(n => n.id !== id));
        }, 300);
      }, 5000);
    };

    // Update stats periodically
    const statsInterval = setInterval(() => {
      setStats(notificationManager.getStats());
    }, 5000);

    return () => {
      // Restore original method
      notificationManager.displayNotification = originalDisplayNotification;
      clearInterval(statsInterval);
    };
  }, []);

  const removeNotification = (id) => {
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, isVisible: false } : n)
    );
    
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 300);
  };

  const getStatusIcon = (status) => {
    const icons = {
      'active': '🟢',
      'expired': '🟡',
      'cancelled': '🔴',
      'checked_in': '🔵',
    };
    return icons[status] || 'ℹ️';
  };

  const getStatusColor = (status) => {
    const colors = {
      'active': '#28a745',
      'expired': '#ffc107',
      'cancelled': '#dc3545',
      'checked_in': '#17a2b8',
    };
    return colors[status] || '#007bff';
  };

  return (
    <>
      {/* Notification Container */}
      <div className="smart-notification-container">
        {notifications.map(notification => (
          <div
            key={notification.id}
            className={`smart-notification ${notification.isVisible ? 'visible' : 'hidden'}`}
            style={{ borderLeftColor: getStatusColor(notification.status) }}
          >
            <div className="notification-content">
              <span className="notification-icon">
                {getStatusIcon(notification.status)}
              </span>
              <div className="notification-text">
                <div className="notification-message">
                  {notification.message}
                </div>
                <div className="notification-time">
                  {notification.timestamp.toLocaleTimeString()}
                </div>
              </div>
              <button
                className="notification-close"
                onClick={() => removeNotification(notification.id)}
                aria-label="Close notification"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Debug Stats Panel (for development) */}
      {import.meta.env.DEV && (
        <div className="notification-debug-panel">
          <button
            className="stats-toggle"
            onClick={() => setShowStats(!showStats)}
            title="Toggle notification stats"
          >
            📊
          </button>
          
          {showStats && stats && (
            <div className="stats-panel">
              <h4>🔔 Notification Manager Stats</h4>
              <div className="stats-grid">
                <div className="stat-item">
                  <span className="stat-label">Tracked Plates:</span>
                  <span className="stat-value">{stats.trackedPlates}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Queued:</span>
                  <span className="stat-value">{stats.queuedNotifications}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Cooldowns:</span>
                  <span className="stat-value">{stats.activeCooldowns}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Debounces:</span>
                  <span className="stat-value">{stats.activeDebounces}</span>
                </div>
                <div className="stat-item">
                  <span className="stat-label">Connection:</span>
                  <span className={`stat-value ${stats.connectionHealth.isHealthy ? 'healthy' : 'unhealthy'}`}>
                    {stats.connectionHealth.isHealthy ? '✅ Healthy' : '❌ Unhealthy'}
                  </span>
                </div>
              </div>
              
              <div className="stats-actions">
                <button
                  onClick={() => notificationManager.reset()}
                  className="reset-button"
                  title="Reset notification manager"
                >
                  🔄 Reset
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};

export default SmartNotificationSystem;