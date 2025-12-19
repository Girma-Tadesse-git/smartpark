import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authAPI } from '../../services/api';
import './ForgotPassword.css';
import Header from '../Header';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const response = await authAPI.forgotPassword(email);
      
      if (response.data.status === 'success') {
        setMessage(response.data.message);
        setEmailSent(true);
      } else {
        setError(response.data.message || 'Failed to send reset link');
      }
    } catch (error) {
      if (error.response?.data?.message) {
        setError(error.response.data.message);
      } else if (error.response?.data?.errors?.email) {
        setError(error.response.data.errors.email[0]);
      } else {
        setError('Failed to send reset link. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header />
      <div className="forgot-password-container">
        <div className="forgot-password-card">
          <div className="card-logo">
            <span className="parking-icon">🔒</span>
          </div>
          
          <h1>Forgot Password</h1>
          <p className="forgot-password-subtitle">
            Enter your email address and we'll send you a link to reset your password.
          </p>

          {error && <div className="error-message">{error}</div>}
          {message && console.log(message)}

          {!emailSent ? (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  required
                  disabled={loading}
                />
              </div>

              <button 
                type="submit" 
                className="forgot-password-button"
                disabled={loading}
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          ) : (
            <div className="email-sent-message">
             
              <h3>✔ Check Your Email</h3>
              <p>
                We've sent a password reset link to <strong>{email}</strong>
              </p>
              <p className="email-instructions">
                Please check your email and click the link to reset your password. 
                The link will expire in 60 minutes.
              </p>
              <div className="email-actions">
                <button 
                  onClick={() => {
                    setEmailSent(false);
                    setMessage('');
                    setEmail('');
                  }}
                  className="resend-button"
                >
                  Send to Different Email
                </button>
              </div>
            </div>
          )}

          <div className="forgot-password-footer">
            <Link to="/login" className="back-to-login">
              ← Back to Login
            </Link>
          </div>
        </div>

        <footer className="login-footer">
          <p>© 2025 Smart Parking Management System</p>
          <p>
            <strong>Note:</strong> Password reset is only available for customer accounts. 
            Admin and agent users should contact the system administrator.
          </p>
        </footer>
      </div>
    </>
  );
};

export default ForgotPassword;