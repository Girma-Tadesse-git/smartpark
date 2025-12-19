import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import authService from '../../services/authService';

/**
 * RequireAuth Component
 * Higher-order component that wraps components requiring authentication
 * Can be used as a wrapper or with render props pattern
 */
const RequireAuth = ({ 
  children, 
  requiredRole = null, 
  requiredRoles = null,
  fallback = null,
  redirectTo = '/login'
}) => {
  const location = useLocation();
  const isAuthenticated = authService.isAuthenticated();
  const userRole = authService.getUserRole();

  // Check if user is authenticated
  if (!isAuthenticated) {
    console.log('🔒 RequireAuth: User not authenticated');
    
    if (fallback) {
      return fallback;
    }
    
    // Redirect to login with the attempted location
    return <Navigate to={redirectTo} state={{ from: location }} replace />;
  }

  // Check role-based access if required
  if (requiredRole && !authService.hasRole(requiredRole)) {
    console.log(`🚫 RequireAuth: User role '${userRole}' does not match required role '${requiredRole}'`);
    
    if (fallback) {
      return fallback;
    }
    
    return <Navigate to="/unauthorized" replace />;
  }

  // Check if user has any of the required roles
  if (requiredRoles && !authService.hasAnyRole(requiredRoles)) {
    console.log(`🚫 RequireAuth: User role '${userRole}' not in required roles [${requiredRoles.join(', ')}]`);
    
    if (fallback) {
      return fallback;
    }
    
    return <Navigate to="/unauthorized" replace />;
  }

  console.log(`✅ RequireAuth: Access granted for role '${userRole}'`);
  return children;
};

/**
 * Hook version of RequireAuth for use in components
 */
export const useRequireAuth = (requiredRole = null, requiredRoles = null) => {
  const isAuthenticated = authService.isAuthenticated();
  const userRole = authService.getUserRole();

  const hasAccess = React.useMemo(() => {
    if (!isAuthenticated) {
      return false;
    }

    if (requiredRole && !authService.hasRole(requiredRole)) {
      return false;
    }

    if (requiredRoles && !authService.hasAnyRole(requiredRoles)) {
      return false;
    }

    return true;
  }, [isAuthenticated, userRole, requiredRole, requiredRoles]);

  return {
    isAuthenticated,
    userRole,
    hasAccess
  };
};

export default RequireAuth;