import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authAPI } from '../services/api';
import authService from '../services/authService';
import { validateEmail, validateRequired } from '../utils/validation';
import { sanitizeEmail, sanitizeString } from '../utils/sanitization';
import './Login.css';
import Header from './Header';
import CustomerRegistration from './customer/CustomerRegistration';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showRegistration, setShowRegistration] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const navigate = useNavigate();
  
  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  // Validate individual field
  const validateField = (field, value) => {
    let validation = { isValid: true, message: '' };
    
    switch (field) {
      case 'email':
        validation = validateEmail(value);
        if (validation.isValid && !value) {
          validation = validateRequired(value, 'Email');
        }
        break;
      case 'password':
        validation = validateRequired(value, 'Password');
        break;
      default:
        break;
    }
    
    return validation;
  };

  // Handle email input change with sanitization and validation
  const handleEmailChange = (e) => {
    const rawValue = e.target.value;
    const sanitizedValue = sanitizeEmail(rawValue);
    setEmail(sanitizedValue);
    
    // Clear previous validation error for this field
    if (validationErrors.email) {
      setValidationErrors(prev => ({ ...prev, email: '' }));
    }
  };

  // Handle password input change with sanitization
  const handlePasswordChange = (e) => {
    const rawValue = e.target.value;
    const sanitizedValue = sanitizeString(rawValue, { stripTags: true, escapeHtml: false });
    setPassword(sanitizedValue);
    
    // Clear previous validation error for this field
    if (validationErrors.password) {
      setValidationErrors(prev => ({ ...prev, password: '' }));
    }
  };

  // Validate form before submission
  const validateForm = () => {
    const errors = {};
    
    const emailValidation = validateField('email', email);
    if (!emailValidation.isValid) {
      errors.email = emailValidation.message;
    }
    
    const passwordValidation = validateField('password', password);
    if (!passwordValidation.isValid) {
      errors.password = passwordValidation.message;
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Reset error state
    setError('');
    setValidationErrors({});
    
    // Validate form
    if (!validateForm()) {
      console.log('❌ Form validation failed');
      return;
    }
    
    setLoading(true);
    console.log('✅ Form validation passed, attempting login');

    try {
      const response = await authAPI.login(email, password);
      
      console.log('🔍 Login response:', response.data);
      
      // Check response status
      if (response.data.status === 'success') {
        // Check if it's a customer login
        if (response.data.type === 'customer') {
          const customerData = response.data.data;
          const token = response.data.token;
          const expiresIn = response.data.expires_in || 525600; // Default 1 year
          
          console.log('🔍 Customer data:', customerData);
          console.log('🔍 Token:', token);
          
          // Store customer authentication data securely
          authService.setAuthData(token, {
            id: customerData.id,
            name: customerData.name, // Backend returns "name" (which is full_name)
            email: customerData.email,
            role: 'customer',
            phone: customerData.phone
          }, expiresIn);
          
          console.log('✅ Customer login successful');
          // Start activity monitoring for session extension
          authService.startActivityMonitoring();
          navigate('/customer-dashboard');
        } else {
          // Regular user login (admin/agent)
          const userData = response.data.user;
          const token = response.data.token;
          const expiresIn = response.data.expires_in || 525600; // Default 1 year
          
          // Store user authentication data securely
          authService.setAuthData(token, {
            id: userData.id,
            name: userData.name,
            email: userData.email,
            role: userData.role,
            phone: userData.phone,
            user_code: userData.user_code,
            status: userData.status
          }, expiresIn);
          
          console.log('✅ User login successful, role:', userData.role);
          
          // Start activity monitoring for session extension
          authService.startActivityMonitoring();
          
          // Redirect based on role
          if (userData.role === 'admin') {
            navigate('/admin-dashboard');
          } else if (userData.role === 'agent') {
            navigate('/agent-dashboard');
          } else {
            setError('Unknown user role: ' + userData.role);
          }
        }
      } else {
        // Handle unexpected success response format
        setError('Login failed: Unexpected response format');
      }
    } catch (error) {
      if (error.response && error.response.data && error.response.data.message) {
        setError(error.response.data.message);
       console.log(error.response.data.message);
       //setError('DataServer Not Responding');
      } else {
        setError('Login failed. Please check your credentials and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (<>
  <Header/>
    <div className="login-container">
     
      <div className="login-card">
        <div className="card-logo">
          <span className="parking-icon">P</span>
        </div>
        <h1>Welcome to Smart Parking</h1>
        <h2>Login to your account</h2>
        
        {error && <div className="error-message">{error}</div>}
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={handleEmailChange}
              placeholder="Enter your email"
              className={validationErrors.email ? 'error' : ''}
              required
            />
            {validationErrors.email && (
              <div className="field-error">{validationErrors.email}</div>
            )}
          </div>
          
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="password-input-container">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                value={password}
                onChange={handlePasswordChange}
                placeholder="Enter your password"
                className={validationErrors.password ? 'error' : ''}
                required
              />
              <button 
                type="button" 
                className="password-toggle-btn" 
                onClick={togglePasswordVisibility}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg className="eye-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2.5 12C2.5 12 6.5 4 12 4s9.5 8 9.5 8-4.5 8-9.5 8-9.5-8-9.5-8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M3 3l18 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                ) : (
                  <svg className="eye-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M2.5 12C2.5 12 6.5 4 12 4s9.5 8 9.5 8-4.5 8-9.5 8-9.5-8-9.5-8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </button>
            </div>
            {validationErrors.password && (
              <div className="field-error">{validationErrors.password}</div>
            )}
          </div>
          
          <button 
            type="submit" 
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
          
          <div className="login-options">
            <Link to="/forgot-password" className="forgot-password-link">Forgot your password?</Link>
            
            {/* <div className="register-option">
              Don't have an account? <button type="button" onClick={() => setShowRegistration(true)} className="register-link-text">Register here</button>
            </div> */}
          </div>
        </form>
      </div>
      
      <footer className="login-footer">
        <p>© 2025 Smart Parking Management System</p>
      </footer>
    </div>
    
    {showRegistration && (
      <CustomerRegistration 
        isOpen={showRegistration} 
        onClose={() => setShowRegistration(false)} 
      />
    )}
    </>
  );
}

export default Login;
