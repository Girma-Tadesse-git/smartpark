import { io } from 'socket.io-client';
import axios from 'axios';

class WebSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 3; // Reduced for free tiers
    this.reconnectDelay = 2000; // Increased delay
    this.listeners = new Map();
    this.pollingInterval = null;
    this.usePolling = false;
    this.pollingConfig = null;
    this.lastPollTime = null;
    this.apiBaseUrl = process.env.REACT_APP_API_URL || 'http://localhost:8000/api';
  }

  /**
   * Initialize WebSocket with improved free hosting support
   */
  async init() {
    try {
      // First check if WebSocket is available on this platform
      const wsAvailable = await this.checkWebSocketAvailability();
      
      if (!wsAvailable) {
        console.log('🔄 WebSocket not available, using polling fallback');
        await this.initPolling();
        return null;
      }

      // Production-ready WebSocket configuration for FREE hosting
      const wsUrl = process.env.REACT_APP_WS_URL || 
        (process.env.REACT_APP_ENVIRONMENT === 'production' 
          ? 'https://your-backend.railway.app' 
          : 'http://127.0.0.1:6001');

      console.log('🔌 WebSocket Configuration:', {
        url: wsUrl,
        environment: process.env.REACT_APP_ENVIRONMENT || 'development'
      });

      // Try WebSocket connection with shorter timeout for free tiers
      this.socket = io(wsUrl, {
        transports: ['websocket', 'polling'],
        timeout: 3000, // Reduced timeout
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: this.reconnectDelay,
        forceNew: true,
        withCredentials: true
      });

      // Set up connection event listeners
      this.setupConnectionListeners();

      console.log('WebSocket service initialized successfully');
      return this.socket;
    } catch (error) {
      console.error('Failed to initialize WebSocket service:', error);
      // Fallback to HTTP polling
      await this.initPolling();
      return null;
    }
  }

  /**
   * Check WebSocket availability via API
   */
  async checkWebSocketAvailability() {
    try {
      const response = await axios.get(`${this.apiBaseUrl}/websocket/check`, {
        timeout: 5000
      });
      
      return response.data.websocket_available || false;
    } catch (error) {
      console.log('WebSocket availability check failed, assuming not available');
      return false;
    }
  }

  /**
   * Get polling configuration from backend
   */
  async getPollingConfig() {
    try {
      const response = await axios.get(`${this.apiBaseUrl}/websocket/config`, {
        timeout: 5000
      });
      
      this.pollingConfig = response.data.config;
      return this.pollingConfig;
    } catch (error) {
      console.error('Failed to get polling config:', error);
      // Return default config
      return {
        enabled: true,
        interval: 5000,
        max_retries: 3,
        timeout: 10000,
        endpoints: {
          reservations: '/updates/reservations',
          slots: '/updates/slots',
          notifications: '/updates/notifications'
        }
      };
    }
  }

  /**
   * Initialize HTTP polling as fallback with backend configuration
   */
  async initPolling() {
    console.log('Initializing HTTP polling for real-time updates');
    this.usePolling = true;
    this.isConnected = true;
    
    // Get polling configuration from backend
    const config = await this.getPollingConfig();
    const interval = config.interval || 5000;
    
    // Start polling for updates
    this.pollingInterval = setInterval(() => {
      this.pollForUpdates();
    }, interval);
    
    console.log(`🔄 Polling initialized with ${interval}ms interval`);
  }

  /**
   * Poll for updates via HTTP with improved efficiency
   */
  async pollForUpdates() {
    try {
      const params = {};
      if (this.lastPollTime) {
        params.since = this.lastPollTime;
      }
      
      // Use the combined endpoint for efficiency
      const response = await axios.get(`${this.apiBaseUrl}/updates/all`, {
        params,
        timeout: 10000,
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token') || ''}`,
        }
      });

      if (response.data.success) {
        this.lastPollTime = response.data.timestamp;
        
        // Process updates
        const updates = response.data.updates;
        
        // Handle reservation updates
        if (updates.reservations && updates.reservations.length > 0) {
          updates.reservations.forEach(update => {
            this.handlePollingUpdate('reservations', update);
          });
        }
        
        // Handle slot updates
        if (updates.slots && updates.slots.length > 0) {
          updates.slots.forEach(update => {
            this.handlePollingUpdate('slots', update);
          });
        }
        
        // Handle notification updates
        if (updates.notifications && updates.notifications.length > 0) {
          updates.notifications.forEach(update => {
            this.handlePollingUpdate('notifications', update);
          });
        }
      }
    } catch (error) {
      console.error('Polling error:', error);
      // Don't spam console with polling errors
    }
  }

  /**
   * Handle updates from polling with channel support
   */
  handlePollingUpdate(channel, update) {
    // Trigger the same callback as WebSocket would
    const listenerKey = `${channel}_updates`;
    if (this.listeners.has(listenerKey)) {
      const listener = this.listeners.get(listenerKey);
      if (listener.callback) {
        listener.callback(update.data || update);
      }
    }
    
    // Also trigger general listeners
    if (this.listeners.has(channel)) {
      const listener = this.listeners.get(channel);
      if (listener.callback) {
        listener.callback(update.data || update);
      }
    }
  }

  /**
   * Set up connection event listeners
   */
  setupConnectionListeners() {
    if (!this.socket) return;

    // Connection established
    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000;
      this.usePolling = false;
      
      // Stop polling if it was active
      if (this.pollingInterval) {
        clearInterval(this.pollingInterval);
        this.pollingInterval = null;
      }
    });

    // Connection lost
    this.socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      this.isConnected = false;
      this.handleReconnection();
    });

    // Connection error
    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      this.isConnected = false;
      this.handleReconnection();
    });

    // Handle Pusher-like events
    this.socket.on('pusher:connection_established', (data) => {
      console.log('Pusher connection established:', data);
    });

    this.socket.on('pusher:subscription_succeeded', (data) => {
      console.log('Subscription succeeded:', data);
    });
  }

  /**
   * Handle reconnection logic
   */
  handleReconnection() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached, falling back to polling');
      this.initPolling();
      return;
    }

    this.reconnectAttempts++;
    console.log(`Attempting to reconnect... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

    // Exponential backoff
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000);
  }

  /**
   * Listen to reservation status updates
   */
  listenToReservationUpdates(callback) {
    if (this.usePolling) {
      // Store callback for polling
      this.listeners.set('reservations', { callback });
      console.log('Using HTTP polling for reservation updates');
      return true;
    }

    if (!this.socket) {
      console.error('WebSocket not initialized');
      return null;
    }

    try {
      // Subscribe to the reservations channel
      this.socket.emit('pusher:subscribe', { channel: 'reservations' });
      
      // Listen for reservation status changes
      this.socket.on('reservation.status.changed', (data) => {
        console.log('Received reservation status update:', data);
        if (callback && typeof callback === 'function') {
          callback(data);
        }
      });

      // Store listener for cleanup
      this.listeners.set('reservations', { callback });

      console.log('Listening to reservation updates on channel: reservations');
      return true;
    } catch (error) {
      console.error('Failed to listen to reservation updates:', error);
      return null;
    }
  }

  /**
   * Listen to agent-specific updates
   */
  listenToAgentUpdates(agentId, callback) {
    if (!this.socket || !agentId) {
      console.error('WebSocket not initialized or agent ID missing');
      return null;
    }

    try {
      const channelName = `agent.${agentId}`;
      
      // Subscribe to the agent channel
      this.socket.emit('pusher:subscribe', { channel: channelName });
      
      // Listen for agent-specific updates
      this.socket.on(`${channelName}.reservation.status.changed`, (data) => {
        console.log('Received agent-specific reservation update:', data);
        if (callback && typeof callback === 'function') {
          callback(data);
        }
      });

      // Store listener for cleanup
      this.listeners.set(channelName, { callback });

      console.log(`Listening to agent updates on channel: ${channelName}`);
      return true;
    } catch (error) {
      console.error('Failed to listen to agent updates:', error);
      return null;
    }
  }

  /**
   * Stop listening to a specific channel
   */
  stopListening(channelName) {
    if (this.listeners.has(channelName)) {
      if (this.socket && !this.usePolling) {
        this.socket.emit('pusher:unsubscribe', { channel: channelName });
        this.socket.off(`${channelName}.reservation.status.changed`);
      }
      this.listeners.delete(channelName);
      console.log(`Stopped listening to channel: ${channelName}`);
    }
  }

  /**
   * Get connection status
   */
  isConnectedToWebSocket() {
    return this.isConnected && (this.socket?.connected || this.usePolling);
  }

  /**
   * Get current connection state
   */
  getConnectionState() {
    if (this.usePolling) return 'polling';
    if (!this.socket) return 'not_initialized';
    return this.socket.connected ? 'connected' : 'disconnected';
  }

  /**
   * Manually reconnect
   */
  reconnect() {
    if (this.socket && !this.usePolling) {
      this.socket.connect();
    } else if (this.usePolling && !this.pollingInterval) {
      this.initPolling();
    }
  }

  /**
   * Disconnect and cleanup
   */
  disconnect() {
    // Stop all listeners
    this.listeners.forEach((_, channelName) => {
      this.stopListening(channelName);
    });

    // Stop polling
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }

    // Disconnect socket
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }

    this.isConnected = false;
    this.usePolling = false;
    console.log('WebSocket service disconnected');
  }

  /**
   * Get Socket instance (for advanced usage)
   */
  getSocket() {
    return this.socket;
  }
}

// Export singleton instance
const websocketService = new WebSocketService();
export default websocketService;