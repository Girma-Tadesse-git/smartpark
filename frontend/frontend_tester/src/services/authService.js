/**
 * Authentication Service
 * Handles secure token management and authentication state
 */

class AuthService {
  constructor() {
    this.TOKEN_KEY = 'auth_token';
    this.USER_KEY = 'user_data';
    this.TOKEN_EXPIRY_KEY = 'token_expiry';
    this.REFRESH_THRESHOLD = 5 * 60 * 1000; // 5 minutes before expiry
  }

  /**
   * Store authentication data securely
   * @param {string} token - JWT token
   * @param {Object} user - User data
   * @param {number} expiresIn - Token expiration time in minutes
   */
  setAuthData(token, user, expiresIn = 525600) {
    try {
      // Calculate expiry time
      const expiryTime = Date.now() + (expiresIn * 60 * 1000);
      
      // Store token and user data
      localStorage.setItem(this.TOKEN_KEY, token);
      localStorage.setItem(this.USER_KEY, JSON.stringify(user));
      localStorage.setItem(this.TOKEN_EXPIRY_KEY, expiryTime.toString());
      
      // Store individual user properties for backward compatibility
      localStorage.setItem('UserEmail', user.email);
      localStorage.setItem('userName', user.name);
      localStorage.setItem('userRole', user.role);
      
      console.log('✅ Authentication data stored securely');
    } catch (error) {
      console.error('❌ Failed to store authentication data:', error);
      throw new Error('Failed to store authentication data');
    }
  }

  /**
   * Get stored authentication token
   * @returns {string|null} - Authentication token or null if not found/expired
   */
  getToken() {
    try {
      const token = localStorage.getItem(this.TOKEN_KEY);
      const expiry = localStorage.getItem(this.TOKEN_EXPIRY_KEY);
      
      if (!token || !expiry) {
        return null;
      }
      
      // Check if token is expired
      if (Date.now() > parseInt(expiry)) {
        console.log('🔒 Token expired, clearing authentication data');
        this.clearAuthData();
        return null;
      }
      
      return token;
    } catch (error) {
      console.error('❌ Failed to get token:', error);
      return null;
    }
  }

  /**
   * Get stored user data
   * @returns {Object|null} - User data or null if not found
   */
  getUser() {
    try {
      const userData = localStorage.getItem(this.USER_KEY);
      if (!userData) {
        return null;
      }
      return JSON.parse(userData);
    } catch (error) {
      console.error('❌ Failed to get user data:', error);
      return null;
    }
  }

  /**
   * Get current user (alias for getUser for backward compatibility)
   * @returns {Object|null} - User data or null if not found
   */
  getCurrentUser() {
    return this.getUser();
  }

  /**
   * Check if user is authenticated
   * @returns {boolean} - True if authenticated, false otherwise
   */
  isAuthenticated() {
    const token = this.getToken();
    return token !== null;
  }

  /**
   * Check if token needs refresh
   * @returns {boolean} - True if token needs refresh
   */
  needsRefresh() {
    try {
      const expiry = localStorage.getItem(this.TOKEN_EXPIRY_KEY);
      if (!expiry) {
        return false;
      }
      
      const expiryTime = parseInt(expiry);
      const timeUntilExpiry = expiryTime - Date.now();
      
      return timeUntilExpiry <= this.REFRESH_THRESHOLD;
    } catch (error) {
      console.error('❌ Failed to check refresh status:', error);
      return false;
    }
  }

  /**
   * Get user role
   * @returns {string|null} - User role or null
   */
  getUserRole() {
    const user = this.getUser();
    return user ? user.role : null;
  }

  /**
   * Check if user has specific role
   * @param {string} role - Role to check
   * @returns {boolean} - True if user has the role
   */
  hasRole(role) {
    const userRole = this.getUserRole();
    return userRole === role;
  }

  /**
   * Check if user has any of the specified roles
   * @param {string[]} roles - Array of roles to check
   * @returns {boolean} - True if user has any of the roles
   */
  hasAnyRole(roles) {
    const userRole = this.getUserRole();
    return roles.includes(userRole);
  }

  /**
   * Clear all authentication data
   */
  clearAuthData() {
    try {
      // Clear secure storage
      localStorage.removeItem(this.TOKEN_KEY);
      localStorage.removeItem(this.USER_KEY);
      localStorage.removeItem(this.TOKEN_EXPIRY_KEY);
      
      // Clear backward compatibility storage
      localStorage.removeItem('UserEmail');
      localStorage.removeItem('userName');
      localStorage.removeItem('userRole');
      
      console.log('🔒 Authentication data cleared');
    } catch (error) {
      console.error('❌ Failed to clear authentication data:', error);
    }
  }

  /**
   * Get authorization header for API requests
   * @param {boolean} includeContentType - Whether to include Content-Type header (default: true)
   * @returns {Object|null} - Authorization header or null
   */
  getAuthHeader(includeContentType = true) {
    const token = this.getToken();
    console.log('🔍 AuthService getAuthHeader - token:', token);
    
    if (!token) {
      console.log('❌ No token available for auth header');
      return null;
    }
    
    const authHeader = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json'
    };
    
    // Only include Content-Type for JSON requests, not FormData
    if (includeContentType) {
      authHeader['Content-Type'] = 'application/json';
    }
    
    console.log('✅ Auth header created:', authHeader);
    return authHeader;
  }

  /**
   * Handle logout
   */
  logout() {
    this.clearAuthData();
    // Redirect to login page
    window.location.href = '/login';
  }

  /**
   * Get time until token expiry
   * @returns {number} - Time in milliseconds until expiry
   */
  getTimeUntilExpiry() {
    try {
      const expiry = localStorage.getItem(this.TOKEN_EXPIRY_KEY);
      if (!expiry) {
        return 0;
      }
      
      const expiryTime = parseInt(expiry);
      return Math.max(0, expiryTime - Date.now());
    } catch (error) {
      console.error('❌ Failed to get time until expiry:', error);
      return 0;
    }
  }

  /**
   * Format time until expiry for display
   * @returns {string} - Formatted time string
   */
  getFormattedTimeUntilExpiry() {
    const timeMs = this.getTimeUntilExpiry();
    const minutes = Math.floor(timeMs / (1000 * 60));
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) {
      return `${days} day${days > 1 ? 's' : ''}`;
    } else if (hours > 0) {
      return `${hours} hour${hours > 1 ? 's' : ''}`;
    } else if (minutes > 0) {
      return `${minutes} minute${minutes > 1 ? 's' : ''}`;
    } else {
      return 'Less than a minute';
    }
  }

  /**
   * Extend current session by updating expiry time
   * @param {number} additionalMinutes - Additional minutes to extend session
   */
  extendSession(additionalMinutes = 60) {
    try {
      const currentExpiry = localStorage.getItem(this.TOKEN_EXPIRY_KEY);
      if (!currentExpiry) {
        console.log('⚠️ No session to extend');
        return false;
      }

      const newExpiry = Date.now() + (additionalMinutes * 60 * 1000);
      localStorage.setItem(this.TOKEN_EXPIRY_KEY, newExpiry.toString());
      
      console.log(`✅ Session extended by ${additionalMinutes} minutes`);
      return true;
    } catch (error) {
      console.error('❌ Failed to extend session:', error);
      return false;
    }
  }

  /**
   * Start automatic session extension on user activity
   */
  startActivityMonitoring() {
    const activityEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    let lastActivity = Date.now();
    const ACTIVITY_THRESHOLD = 5 * 60 * 1000; // 5 minutes
    const EXTENSION_AMOUNT = 30; // 30 minutes

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivity > ACTIVITY_THRESHOLD && this.isAuthenticated()) {
        if (this.needsRefresh()) {
          this.extendSession(EXTENSION_AMOUNT);
          console.log('🔄 Session auto-extended due to user activity');
        }
        lastActivity = now;
      }
    };

    // Add event listeners for user activity
    activityEvents.forEach(event => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    console.log('👀 Activity monitoring started');
  }

  /**
   * Stop activity monitoring
   */
  stopActivityMonitoring() {
    const activityEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    activityEvents.forEach(event => {
      document.removeEventListener(event, this.handleActivity);
    });

    console.log('🛑 Activity monitoring stopped');
  }
}

// Create and export singleton instance
const authService = new AuthService();
export default authService;