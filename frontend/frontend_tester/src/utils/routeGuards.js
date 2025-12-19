/**
 * Route Guards Utility
 * Provides functions to check route access permissions
 */

import authService from '../services/authService';

/**
 * Check if user can access a route
 * @param {string} route - Route path
 * @param {string|null} userRole - User role (optional, will get from authService if not provided)
 * @returns {Object} - Access result with allowed status and redirect info
 */
export const checkRouteAccess = (route, userRole = null) => {
  const isAuthenticated = authService.isAuthenticated();
  const currentRole = userRole || authService.getUserRole();

  // Define route permissions
  const routePermissions = {
    // Public routes (no authentication required)
    '/': { public: true },
    '/login': { public: true },
    '/register': { public: true },
    '/forgot-password': { public: true },
    '/reset-password': { public: true },
    '/about': { public: true },
    '/contact': { public: true },

    // Admin routes
    '/admin-dashboard': { roles: ['admin'] },
    '/admin': { roles: ['admin'] },
    '/users': { roles: ['admin'] },
    '/user-management': { roles: ['admin'] },
    '/system-settings': { roles: ['admin'] },
    '/reports': { roles: ['admin'] },

    // Agent routes
    '/agent-dashboard': { roles: ['agent'] },
    '/agent': { roles: ['agent'] },
    '/parking-slots': { roles: ['agent', 'admin'] },
    '/check-ins': { roles: ['agent', 'admin'] },
    '/check-outs': { roles: ['agent', 'admin'] },

    // Customer routes
    '/customer-dashboard': { roles: ['customer'] },
    '/customer': { roles: ['customer'] },
    '/my-bookings': { roles: ['customer'] },
    '/profile': { roles: ['customer', 'agent', 'admin'] },

    // Staff routes (admin + agent)
    '/staff': { roles: ['admin', 'agent'] },
    '/management': { roles: ['admin', 'agent'] },
  };

  // Get route permission config
  const routeConfig = routePermissions[route] || { roles: [] };

  // Check if route is public
  if (routeConfig.public) {
    return { allowed: true, redirect: null };
  }

  // Check authentication
  if (!isAuthenticated) {
    return { 
      allowed: false, 
      redirect: '/login',
      reason: 'Authentication required'
    };
  }

  // Check role permissions
  if (routeConfig.roles && routeConfig.roles.length > 0) {
    if (!authService.hasAnyRole(routeConfig.roles)) {
      return { 
        allowed: false, 
        redirect: '/unauthorized',
        reason: `Role '${currentRole}' not authorized for this route`
      };
    }
  }

  return { allowed: true, redirect: null };
};

/**
 * Get default dashboard route for user role
 * @param {string} role - User role
 * @returns {string} - Dashboard route
 */
export const getDefaultDashboard = (role) => {
  const dashboards = {
    admin: '/admin-dashboard',
    agent: '/agent-dashboard',
    customer: '/customer-dashboard'
  };

  return dashboards[role] || '/';
};

/**
 * Check if user should be redirected from current route
 * @param {string} currentRoute - Current route path
 * @returns {Object} - Redirect info
 */
export const checkRedirectNeeded = (currentRoute) => {
  const isAuthenticated = authService.isAuthenticated();
  const userRole = authService.getUserRole();

  // If user is authenticated and on login page, redirect to dashboard
  if (isAuthenticated && currentRoute === '/login') {
    return {
      shouldRedirect: true,
      redirectTo: getDefaultDashboard(userRole),
      reason: 'User already authenticated'
    };
  }

  // If user is authenticated and on register page, redirect to dashboard
  if (isAuthenticated && currentRoute === '/register') {
    return {
      shouldRedirect: true,
      redirectTo: getDefaultDashboard(userRole),
      reason: 'User already authenticated'
    };
  }

  return { shouldRedirect: false };
};

/**
 * Get navigation items based on user role
 * @param {string} role - User role
 * @returns {Array} - Array of navigation items
 */
export const getNavigationItems = (role) => {
  const navigationMap = {
    admin: [
      { path: '/admin-dashboard', label: 'Dashboard', icon: 'dashboard' },
      { path: '/users', label: 'User Management', icon: 'people' },
      { path: '/parking-slots', label: 'Parking Slots', icon: 'local_parking' },
      { path: '/reports', label: 'Reports', icon: 'assessment' },
      { path: '/system-settings', label: 'Settings', icon: 'settings' }
    ],
    agent: [
      { path: '/agent-dashboard', label: 'Dashboard', icon: 'dashboard' },
      { path: '/parking-slots', label: 'Parking Slots', icon: 'local_parking' },
      { path: '/check-ins', label: 'Check-ins', icon: 'login' },
      { path: '/check-outs', label: 'Check-outs', icon: 'logout' },
      { path: '/profile', label: 'Profile', icon: 'person' }
    ],
    customer: [
      { path: '/customer-dashboard', label: 'Dashboard', icon: 'dashboard' },
      { path: '/my-bookings', label: 'My Bookings', icon: 'book_online' },
      { path: '/profile', label: 'Profile', icon: 'person' }
    ]
  };

  return navigationMap[role] || [];
};

/**
 * Filter navigation items based on current user permissions
 * @param {Array} items - Navigation items
 * @returns {Array} - Filtered navigation items
 */
export const filterNavigationByPermissions = (items) => {
  const userRole = authService.getUserRole();
  
  return items.filter(item => {
    const accessCheck = checkRouteAccess(item.path);
    return accessCheck.allowed;
  });
};