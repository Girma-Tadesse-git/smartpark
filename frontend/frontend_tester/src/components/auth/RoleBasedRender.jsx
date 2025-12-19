import React from 'react';
import authService from '../../services/authService';

/**
 * RoleBasedRender Component
 * Conditionally renders children based on user roles
 */
const RoleBasedRender = ({ 
  allowedRoles = [], 
  requiredRole = null,
  children, 
  fallback = null,
  requireAuth = true 
}) => {
  const isAuthenticated = authService.isAuthenticated();
  const userRole = authService.getUserRole();

  // Check authentication if required
  if (requireAuth && !isAuthenticated) {
    console.log('🔒 RoleBasedRender: User not authenticated');
    return fallback;
  }

  // Check specific role requirement
  if (requiredRole && !authService.hasRole(requiredRole)) {
    console.log(`🚫 RoleBasedRender: User role '${userRole}' does not match required role '${requiredRole}'`);
    return fallback;
  }

  // Check if user has any of the allowed roles
  if (allowedRoles.length > 0 && !authService.hasAnyRole(allowedRoles)) {
    console.log(`🚫 RoleBasedRender: User role '${userRole}' not in allowed roles [${allowedRoles.join(', ')}]`);
    return fallback;
  }

  console.log(`✅ RoleBasedRender: Rendering content for role '${userRole}'`);
  return children;
};

/**
 * AdminOnly Component - Shorthand for admin-only content
 */
export const AdminOnly = ({ children, fallback = null }) => (
  <RoleBasedRender requiredRole="admin" fallback={fallback}>
    {children}
  </RoleBasedRender>
);

/**
 * AgentOnly Component - Shorthand for agent-only content
 */
export const AgentOnly = ({ children, fallback = null }) => (
  <RoleBasedRender requiredRole="agent" fallback={fallback}>
    {children}
  </RoleBasedRender>
);

/**
 * CustomerOnly Component - Shorthand for customer-only content
 */
export const CustomerOnly = ({ children, fallback = null }) => (
  <RoleBasedRender requiredRole="customer" fallback={fallback}>
    {children}
  </RoleBasedRender>
);

/**
 * StaffOnly Component - For admin and agent roles
 */
export const StaffOnly = ({ children, fallback = null }) => (
  <RoleBasedRender allowedRoles={['admin', 'agent']} fallback={fallback}>
    {children}
  </RoleBasedRender>
);

/**
 * Hook for role-based conditional rendering
 */
export const useRoleAccess = () => {
  const isAuthenticated = authService.isAuthenticated();
  const userRole = authService.getUserRole();

  return {
    isAuthenticated,
    userRole,
    isAdmin: authService.hasRole('admin'),
    isAgent: authService.hasRole('agent'),
    isCustomer: authService.hasRole('customer'),
    isStaff: authService.hasAnyRole(['admin', 'agent']),
    hasRole: (role) => authService.hasRole(role),
    hasAnyRole: (roles) => authService.hasAnyRole(roles)
  };
};

export default RoleBasedRender;