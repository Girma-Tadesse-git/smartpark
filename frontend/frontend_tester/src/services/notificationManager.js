/**
 * Advanced Notification Management System
 * Prevents spam, implements rate limiting, deduplication, and queue management
 */

class NotificationManager {
  constructor() {
    // Notification tracking and rate limiting
    this.notificationHistory = new Map(); // plateNumber -> notification data
    this.notificationQueue = new Map(); // plateNumber -> queue of pending notifications
    this.cooldownTimers = new Map(); // plateNumber -> timer reference
    this.lastNotificationTime = new Map(); // plateNumber -> timestamp
    
    // Configuration
    this.config = {
      // Rate limiting
      cooldownPeriod: 30000, // 30 seconds between notifications for same plate
      maxNotificationsPerPlate: 3, // Max notifications in queue per plate
      debounceDelay: 2000, // 2 seconds debounce for rapid updates
      
      // Cleanup
      historyRetentionTime: 300000, // 5 minutes
      cleanupInterval: 60000, // Clean up every minute
      
      // Connection health
      maxRetries: 3,
      retryDelay: 5000,
    };
    
    // Debounce timers
    this.debounceTimers = new Map();
    
    // Connection health monitoring
    this.connectionHealth = {
      isHealthy: true,
      lastSuccessfulUpdate: Date.now(),
      retryCount: 0,
    };
    
    // Start cleanup interval
    this.startCleanupInterval();
    
    console.log('🔔 Advanced Notification Manager initialized');
    console.log('📋 Configuration:', this.config);
  }

  /**
   * Process a reservation update with smart filtering
   */
  processReservationUpdate(updateData) {
    try {
      // Validate update data
      if (!this.validateUpdateData(updateData)) {
        console.warn('❌ Invalid update data received:', updateData);
        return false;
      }

      const plateNumber = updateData.reservation?.plate_number;
      const status = updateData.reservation?.status;
      const updateId = this.generateUpdateId(updateData);

      console.log(`📨 Processing update for plate ${plateNumber}: ${status}`);

      // Special handling for expired reservations (scheduler-driven)
      if (status === 'expired') {
        console.log(`⏰ Scheduler expiration detected for ${plateNumber} - bypassing rate limits`);
        
        // Check for duplicates but bypass rate limiting for expired reservations
        if (this.isDuplicateNotification(plateNumber, updateId)) {
          console.log(`🔄 Duplicate expiration blocked for ${plateNumber}`);
          return false;
        }
        
        // Show expired reservations immediately (bypass debouncing and rate limiting)
        this.showNotification(plateNumber, updateData);
        return true;
      }

      // Normal processing for non-expired reservations
      // Check for duplicate notifications
      if (this.isDuplicateNotification(plateNumber, updateId)) {
        console.log(`🔄 Duplicate notification blocked for ${plateNumber}`);
        return false;
      }

      // Check rate limiting
      if (this.isRateLimited(plateNumber)) {
        console.log(`⏰ Rate limited notification for ${plateNumber}`);
        this.queueNotification(plateNumber, updateData);
        return false;
      }

      // Apply debouncing
      this.debounceNotification(plateNumber, updateData);
      return true;

    } catch (error) {
      console.error('❌ Error processing reservation update:', error);
      this.updateConnectionHealth(false);
      return false;
    }
  }

  /**
   * Validate incoming update data
   */
  validateUpdateData(updateData) {
    if (!updateData || typeof updateData !== 'object') {
      return false;
    }

    const reservation = updateData.reservation;
    if (!reservation || !reservation.plate_number || !reservation.status) {
      return false;
    }

    // Check if status is valid
    const validStatuses = ['active', 'expired', 'cancelled', 'checked_in'];
    if (!validStatuses.includes(reservation.status)) {
      return false;
    }

    return true;
  }

  /**
   * Generate unique ID for update to detect duplicates
   */
  generateUpdateId(updateData) {
    const reservation = updateData.reservation;
    return `${reservation.plate_number}-${reservation.status}-${reservation.updated_at}`;
  }

  /**
   * Check if notification is duplicate
   */
  isDuplicateNotification(plateNumber, updateId) {
    const history = this.notificationHistory.get(plateNumber);
    if (!history) {
      return false;
    }

    return history.recentUpdateIds.includes(updateId);
  }

  /**
   * Check if plate number is rate limited
   */
  isRateLimited(plateNumber) {
    const lastTime = this.lastNotificationTime.get(plateNumber);
    if (!lastTime) {
      return false;
    }

    const timeSinceLastNotification = Date.now() - lastTime;
    return timeSinceLastNotification < this.config.cooldownPeriod;
  }

  /**
   * Queue notification for later processing
   */
  queueNotification(plateNumber, updateData) {
    let queue = this.notificationQueue.get(plateNumber) || [];
    
    // Limit queue size per plate
    if (queue.length >= this.config.maxNotificationsPerPlate) {
      console.log(`📦 Queue full for ${plateNumber}, removing oldest notification`);
      queue.shift(); // Remove oldest
    }

    queue.push({
      updateData,
      queuedAt: Date.now(),
    });

    this.notificationQueue.set(plateNumber, queue);
    console.log(`📦 Queued notification for ${plateNumber} (queue size: ${queue.length})`);
  }

  /**
   * Apply debouncing to prevent rapid-fire notifications
   */
  debounceNotification(plateNumber, updateData) {
    // Clear existing debounce timer
    const existingTimer = this.debounceTimers.get(plateNumber);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    // Set new debounce timer
    const timer = setTimeout(() => {
      this.showNotification(plateNumber, updateData);
      this.debounceTimers.delete(plateNumber);
    }, this.config.debounceDelay);

    this.debounceTimers.set(plateNumber, timer);
    console.log(`⏱️ Debouncing notification for ${plateNumber}`);
  }

  /**
   * Show the actual notification
   */
  showNotification(plateNumber, updateData) {
    try {
      const reservation = updateData.reservation;
      const message = this.formatNotificationMessage(reservation);
      
      // Update tracking data
      this.updateNotificationHistory(plateNumber, updateData);
      this.lastNotificationTime.set(plateNumber, Date.now());
      
      // Show notification (you can customize this based on your UI framework)
      this.displayNotification(message, reservation.status);
      
      // Schedule cooldown cleanup
      this.scheduleCooldownCleanup(plateNumber);
      
      // Update connection health
      this.updateConnectionHealth(true);
      
      console.log(`✅ Notification shown for ${plateNumber}: ${message}`);

    } catch (error) {
      console.error('❌ Error showing notification:', error);
    }
  }

  /**
   * Format notification message dynamically
   */
  formatNotificationMessage(reservation) {
    const plateNumber = reservation.plate_number;
    const status = reservation.status;
    
    const messages = {
      'active': `Reservation for ${plateNumber} is now active`,
      'expired': `Reservation for ${plateNumber} has expired`,
      'cancelled': `Reservation for ${plateNumber} has been cancelled`,
      'checked_in': `Car ${plateNumber} has been checked in`,
    };

    return messages[status] || `Reservation for ${plateNumber} status: ${status}`;
  }

  /**
   * Display notification (customize based on your notification system)
   */
  displayNotification(message, status) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${status}`;
    notification.innerHTML = `
      <div class="notification-content">
        <span class="notification-icon">ℹ️</span>
        <span class="notification-message">${message}</span>
        <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
      </div>
    `;

    // Add to page
    let container = document.querySelector('.notification-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'notification-container';
      container.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        max-width: 400px;
      `;
      document.body.appendChild(container);
    }

    container.appendChild(notification);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (notification.parentElement) {
        notification.remove();
      }
    }, 5000);

    // Add CSS if not exists
    this.addNotificationStyles();
  }

  /**
   * Add notification styles
   */
  addNotificationStyles() {
    if (document.querySelector('#notification-styles')) {
      return;
    }

    const styles = document.createElement('style');
    styles.id = 'notification-styles';
    styles.textContent = `
      .notification {
        background: #fff;
        border-left: 4px solid #007bff;
        border-radius: 4px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        margin-bottom: 10px;
        padding: 0;
        animation: slideIn 0.3s ease-out;
      }
      .notification-active { border-left-color: #28a745; }
      .notification-expired { border-left-color: #ffc107; }
      .notification-cancelled { border-left-color: #dc3545; }
      .notification-checked_in { border-left-color: #17a2b8; }
      
      .notification-content {
        display: flex;
        align-items: center;
        padding: 12px 16px;
      }
      
      .notification-icon {
        margin-right: 8px;
        font-size: 16px;
      }
      
      .notification-message {
        flex: 1;
        font-size: 14px;
        color: #333;
      }
      
      .notification-close {
        background: none;
        border: none;
        font-size: 18px;
        cursor: pointer;
        color: #999;
        margin-left: 8px;
      }
      
      .notification-close:hover {
        color: #333;
      }
      
      @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
    `;
    document.head.appendChild(styles);
  }

  /**
   * Update notification history for duplicate detection
   */
  updateNotificationHistory(plateNumber, updateData) {
    const updateId = this.generateUpdateId(updateData);
    let history = this.notificationHistory.get(plateNumber) || {
      recentUpdateIds: [],
      lastNotificationTime: 0,
      notificationCount: 0,
    };

    // Add to recent updates (keep last 10)
    history.recentUpdateIds.push(updateId);
    if (history.recentUpdateIds.length > 10) {
      history.recentUpdateIds.shift();
    }

    history.lastNotificationTime = Date.now();
    history.notificationCount++;

    this.notificationHistory.set(plateNumber, history);
  }

  /**
   * Schedule cooldown cleanup
   */
  scheduleCooldownCleanup(plateNumber) {
    // Clear existing timer
    const existingTimer = this.cooldownTimers.get(plateNumber);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    // Set new cleanup timer
    const timer = setTimeout(() => {
      this.processQueuedNotifications(plateNumber);
      this.cooldownTimers.delete(plateNumber);
    }, this.config.cooldownPeriod);

    this.cooldownTimers.set(plateNumber, timer);
  }

  /**
   * Process queued notifications after cooldown
   */
  processQueuedNotifications(plateNumber) {
    const queue = this.notificationQueue.get(plateNumber);
    if (!queue || queue.length === 0) {
      return;
    }

    console.log(`📦 Processing ${queue.length} queued notifications for ${plateNumber}`);

    // Process the most recent notification from queue
    const queuedItem = queue.pop(); // Get most recent
    this.notificationQueue.set(plateNumber, queue);

    // Show the notification
    this.showNotification(plateNumber, queuedItem.updateData);
  }

  /**
   * Update connection health status
   */
  updateConnectionHealth(success) {
    if (success) {
      this.connectionHealth.isHealthy = true;
      this.connectionHealth.lastSuccessfulUpdate = Date.now();
      this.connectionHealth.retryCount = 0;
    } else {
      this.connectionHealth.retryCount++;
      if (this.connectionHealth.retryCount >= this.config.maxRetries) {
        this.connectionHealth.isHealthy = false;
      }
    }
  }

  /**
   * Get connection health status
   */
  getConnectionHealth() {
    return {
      ...this.connectionHealth,
      timeSinceLastSuccess: Date.now() - this.connectionHealth.lastSuccessfulUpdate,
    };
  }

  /**
   * Start cleanup interval for old data
   */
  startCleanupInterval() {
    setInterval(() => {
      this.cleanupOldData();
    }, this.config.cleanupInterval);
  }

  /**
   * Clean up old notification data
   */
  cleanupOldData() {
    const now = Date.now();
    let cleanedCount = 0;

    // Clean up notification history
    for (const [plateNumber, history] of this.notificationHistory.entries()) {
      if (now - history.lastNotificationTime > this.config.historyRetentionTime) {
        this.notificationHistory.delete(plateNumber);
        cleanedCount++;
      }
    }

    // Clean up old queued notifications
    for (const [plateNumber, queue] of this.notificationQueue.entries()) {
      const filteredQueue = queue.filter(item => 
        now - item.queuedAt < this.config.historyRetentionTime
      );
      
      if (filteredQueue.length !== queue.length) {
        if (filteredQueue.length === 0) {
          this.notificationQueue.delete(plateNumber);
        } else {
          this.notificationQueue.set(plateNumber, filteredQueue);
        }
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      console.log(`🧹 Cleaned up ${cleanedCount} old notification records`);
    }
  }

  /**
   * Get statistics for debugging
   */
  getStats() {
    return {
      trackedPlates: this.notificationHistory.size,
      queuedNotifications: Array.from(this.notificationQueue.values())
        .reduce((total, queue) => total + queue.length, 0),
      activeCooldowns: this.cooldownTimers.size,
      activeDebounces: this.debounceTimers.size,
      connectionHealth: this.getConnectionHealth(),
    };
  }

  /**
   * Clear all data (for testing/reset)
   */
  reset() {
    // Clear all timers
    for (const timer of this.cooldownTimers.values()) {
      clearTimeout(timer);
    }
    for (const timer of this.debounceTimers.values()) {
      clearTimeout(timer);
    }

    // Clear all data
    this.notificationHistory.clear();
    this.notificationQueue.clear();
    this.cooldownTimers.clear();
    this.debounceTimers.clear();
    this.lastNotificationTime.clear();

    console.log('🔄 Notification manager reset');
  }
}

// Create singleton instance
const notificationManager = new NotificationManager();

export default notificationManager;