import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRoleAccess } from './RoleBasedRender';
import './Unauthorized.css';

/**
 * Unauthorized Component
 * Displayed when user doesn't have permission to access a resource
 */
const Unauthorized = () => {
  const navigate = useNavigate();
  const { isAuthenticated, userRole } = useRoleAccess();

  const handleGoBack = () => {
    navigate(-1);
  };

  const getDashboardLink = () => {
    switch (userRole) {
      case 'admin':
        return '/admin-dashboard';
      case 'agent':
        return '/agent-dashboard';
      case 'customer':
        return '/customer-dashboard';
      default:
        return '/';
    }
  };

  return (
    <div className="unauthorized-container">
      <div className="unauthorized-content">
        <div className="unauthorized-icon">
          <span className="material-icons">block</span>
        </div>
        
        <h1 className="unauthorized-title">Access Denied</h1>
        
        <div className="unauthorized-message">
          <p>
            Sorry, you don't have permission to access this page.
          </p>
          
          {isAuthenticated ? (
            <p className="user-info">
              You are currently logged in as: <strong>{userRole}</strong>
            </p>
          ) : (
            <p className="auth-info">
              Please log in to access this resource.
            </p>
          )}
        </div>

        <div className="unauthorized-actions">
          {isAuthenticated ? (
            <>
              <Link to={getDashboardLink()} className="btn btn-primary">
                Go to Dashboard
              </Link>
              <button onClick={handleGoBack} className="btn btn-secondary">
                Go Back
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-primary">
                Login
              </Link>
              <Link to="/" className="btn btn-secondary">
                Home
              </Link>
            </>
          )}
        </div>

        <div className="help-text">
          <p>
            If you believe this is an error, please contact your administrator.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Unauthorized;