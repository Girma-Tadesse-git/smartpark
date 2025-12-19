import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import authService from '../../services/authService';

/**
 * PrivateRoute Component
 * Protects routes that require authentication
 * Redirects to login if user is not authenticated
 */
const PrivateRoute = ({ children, requiredRole = null, requiredRoles = null }) => {
  const location = useLocation();
  const isAuthenticated = authService.isAuthenticated();
  const userRole = authService.getUserRole();

  // Check if user is authenticated
  if (!isAuthenticated) {
    console.log('🔒 Access denied: User not authenticated');
    // Redirect to login with the attempted location
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Check role-based access if required
  if (requiredRole && !authService.hasRole(requiredRole)) {
    console.log(`🚫 Access denied: User role '${userRole}' does not match required role '${requiredRole}'`);
    return <Navigate to="/unauthorized" replace />;
  }

  // Check if user has any of the required roles
  if (requiredRoles && !authService.hasAnyRole(requiredRoles)) {
    console.log(`🚫 Access denied: User role '${userRole}' not in required roles [${requiredRoles.join(', ')}]`);
    return <Navigate to="/unauthorized" replace />;
  }

  console.log(`✅ Access granted: User authenticated with role '${userRole}'`);
  return children;
};

export default PrivateRoute;