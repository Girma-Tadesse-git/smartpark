import { useState, useEffect } from 'react'
import { carService } from '../../services/api'
import { toast } from 'react-toastify'
import authService from '../../services/authService'
import './RegisterCar.css'

function RegisterCar({ onRegistered }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    // Car fields
    plate_number: '',
    make: '',
    model: '',
    color: '',
    unique_number: '',
    // Customer fields
    full_name: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    password_confirmation: ''
  })
  
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [authError, setAuthError] = useState(false);
  
  // Check authentication on component mount
  useEffect(() => {
    const checkAuth = () => {
      const isAuthenticated = authService.isAuthenticated();
      const user = authService.getCurrentUser();
      const userRole = user?.role || localStorage.getItem('userRole');
      const token = authService.getToken();
      
      console.log('🔍 RegisterCar Auth Check:', { 
        isAuthenticated, 
        user, 
        userRole, 
        token: token ? 'Present' : 'Missing'
      });
      
      if (!isAuthenticated) {
        setAuthError(true);
        toast.error('Authentication required. Please log in to access this page.');
        return;
      }
      
      if (userRole !== 'agent') {
        setAuthError(true);
        toast.error('Access denied. This page is only accessible to agents.');
        return;
      }
      setAuthError(false);
    };
    
    checkAuth();
  }, []);

  // Generate unique 6-digit number or leave empty for backend generation
  const [generateUniqueNumberAutomatically, setGenerateUniqueNumberAutomatically] = useState(true);
  
  useEffect(() => {
    if (!generateUniqueNumberAutomatically && !formData.unique_number) {
      const generateUniqueNumber = () => {
        let number = Math.floor(100000 + Math.random() * 900000).toString()
        return number
      }
      setFormData(prev => ({ ...prev, unique_number: generateUniqueNumber() }))
    }
  }, [formData.unique_number, generateUniqueNumberAutomatically])
  
  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
  }
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setMessage('')
    setError('')
    
    try {
      // Check authentication before proceeding
      if (!authService.isAuthenticated()) {
        toast.error('Authentication required. Please log in again.');
        setAuthError(true);
        return;
      }

      // Validate required fields
      const requiredFields = ['plate_number', 'make', 'model', 'color', 'full_name', 'email', 'phone', 'address', 'password'];
      const missingFields = requiredFields.filter(field => !formData[field]);
      
      if (missingFields.length > 0) {
        toast.error(`Please fill in all required fields: ${missingFields.join(', ')}`);
        return;
      }

      // Validate password confirmation
      if (formData.password !== formData.password_confirmation) {
        toast.error('Password and confirmation do not match');
        return;
      }

      // Ensure we have all required fields (unique_number is optional - backend will generate if empty)
      const data = {
        // Car fields
        plate_number: formData.plate_number,
        make: formData.make,
        model: formData.model,
        color: formData.color,
        unique_number: generateUniqueNumberAutomatically ? '' : formData.unique_number, // Send empty for auto-generation
        // Customer fields
        full_name: formData.full_name,
        email: formData.email,
        phone: formData.phone,
        address: formData.address,
        password: formData.password,
        password_confirmation: formData.password_confirmation
      }
      
      const response = await carService.registerCar(data)
      
      // Handle success message with unique number info
      let successMessage = 'Car and customer registered successfully!';
      if (response.data.unique_number_generated) {
        successMessage += ` Generated unique number: ${response.data.unique_number}`;
      }

      // Inform agent if email delivery failed
      const emailSent = response.data.email_sent === true;
      if (!emailSent) {
        successMessage += ' (⚠️ Email delivery failed — the customer may not receive credentials)';
      }

      setMessage(successMessage);
      toast.success(successMessage, {
        position: "top-center",
        autoClose: 8000, // slightly longer to allow reading email warning
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });

      if (!emailSent) {
        toast.warn('Email could not be sent to the customer. Check mail configuration or retry manually.', { position: 'top-right', autoClose: 7000 });
      }
      
      // Create new car object for parent component
      const newCar = {
        plate_number: formData.plate_number,
        make: formData.make,
        model: formData.model,
        color: formData.color,
        unique_number: response.data.unique_number, // Use the unique number from response
        customer_name: formData.full_name,
        customer_phone: formData.phone,
        customer: {
          full_name: formData.full_name,
          phone: formData.phone,
          email: formData.email,
          address: formData.address
        }
      };
      
      // Reset form for next registration
      setFormData({
        plate_number: '',
        make: '',
        model: '',
        color: '',
        unique_number: generateUniqueNumberAutomatically ? '' : Math.floor(100000 + Math.random() * 900000).toString(),
        full_name: '',
        email: '',
        phone: '',
        address: '',
        password: '',
        password_confirmation: ''
      })
      
      // Reset to step 1
      setStep(1);
      
      // Notify parent with new car data
      if (onRegistered) onRegistered(newCar);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Error registering car. Please try again.';
      setError(errorMessage);
      toast.error(errorMessage, {
        position: "top-right",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      console.error('Registration error:', err)
    } finally {
      setLoading(false)
    }
  }
  
  // Handle next step
  const nextStep = () => {
    setStep(step + 1);
  };

  // Handle previous step
  const prevStep = () => {
    setStep(step - 1);
  };

  // Render step 1 - Car Information
  const renderStep1 = () => (
    <>
      <h2>Car Information</h2>
      <div className="form-group">
        <label htmlFor="unique_number">Unique Number*</label>
        <div className="unique-number-container">
          <input
            type="text"
            id="unique_number"
            name="unique_number"
            value={generateUniqueNumberAutomatically ? 'Auto-generated on registration' : formData.unique_number}
            onChange={handleChange}
            readOnly={generateUniqueNumberAutomatically}
            required={!generateUniqueNumberAutomatically}
            maxLength={6}
            className={generateUniqueNumberAutomatically ? 'readonly-input' : ''}
            placeholder={generateUniqueNumberAutomatically ? 'Will be generated automatically' : 'Enter 6-character unique number'}
          />
          <div className="unique-number-toggle">
            <input
              type="checkbox"
              id="auto_generate_unique"
              checked={generateUniqueNumberAutomatically}
              onChange={(e) => {
                setGenerateUniqueNumberAutomatically(e.target.checked);
                if (!e.target.checked && !formData.unique_number) {
                  // Generate a random one for manual editing
                  const randomUnique = Math.floor(100000 + Math.random() * 900000).toString();
                  setFormData(prev => ({ ...prev, unique_number: randomUnique }));
                }
              }}
            />
            <label htmlFor="auto_generate_unique" className="checkbox-label">
              Auto-generate unique number
            </label>
          </div>
        </div>
        <small className="helper-text">
          {generateUniqueNumberAutomatically ? 
            '✨ A unique 6-character code will be generated automatically for security' : 
            '⚠️ You can manually enter a 6-character unique number'
          }
        </small>
      </div>
      
      <div className="form-group">
        <label htmlFor="plate_number">Plate Number*</label>
        <input
          type="text"
          id="plate_number"
          name="plate_number"
          value={formData.plate_number}
          onChange={handleChange}
          required
          maxLength={20}
        />
      </div>
      
      <div className="form-group">
        <label htmlFor="make">Make*</label>
        <input
          type="text"
          id="make"
          name="make"
          value={formData.make}
          onChange={handleChange}
          required
          maxLength={50}
        />
      </div>
      
      <div className="form-group">
        <label htmlFor="model">Model*</label>
        <input
          type="text"
          id="model"
          name="model"
          value={formData.model}
          onChange={handleChange}
          required
          maxLength={50}
        />
      </div>
      
      <div className="form-group">
        <label htmlFor="color">Color*</label>
        <input
          type="text"
          id="color"
          name="color"
          value={formData.color}
          onChange={handleChange}
          required
          maxLength={20}
        />
      </div>
      
      <div className="form-actions">
        <button type="button" className="btn-next" onClick={nextStep}>
          Next: Customer Information →
        </button>
      </div>
    </>
  );

  // Render step 2 - Customer Information
  const renderStep2 = () => (
    <>
      <h2>Customer Information</h2>
      <div className="form-group">
        <label htmlFor="full_name">Full Name*</label>
        <input
          type="text"
          id="full_name"
          name="full_name"
          value={formData.full_name}
          onChange={handleChange}
          required
          maxLength={255}
        />
      </div>
      
      <div className="form-group">
        <label htmlFor="email">Email*</label>
        <input
          type="email"
          id="email"
          name="email"
          value={formData.email}
          onChange={handleChange}
          required
          maxLength={255}
        />
      </div>
      
      <div className="form-group">
        <label htmlFor="phone">Phone Number*</label>
        <input
          type="tel"
          id="phone"
          name="phone"
          value={formData.phone}
          onChange={handleChange}
          required
          maxLength={20}
        />
      </div>
      
      <div className="form-group">
        <label htmlFor="address">Address*</label>
        <textarea
          id="address"
          name="address"
          value={formData.address}
          onChange={handleChange}
          required
          maxLength={255}
          rows="3"
        />
      </div>
      
      <div className="form-group password-field">
        <label htmlFor="password">Password*</label>
        <div className="password-input-container">
          <input
            type={showPassword ? "text" : "password"}
            id="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            required
            minLength={8}
            className="password-input"
          />
          <button 
            type="button" 
            className="toggle-passwordd"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <i className="fas fa-eye-slash"></i>
            ) : (
              <i className="fas fa-eye"></i>
            )}
          </button>
        </div>
      </div>
      
      <div className="form-group password-field">
        <label htmlFor="password_confirmation">Confirm Password*</label>
        <div className="password-input-container">
          <input
            type={showConfirmPassword ? "text" : "password"}
            id="password_confirmation"
            name="password_confirmation"
            value={formData.password_confirmation}
            onChange={handleChange}
            required
            minLength={8}
            className="password-input"
          />
          <button 
            type="button" 
            className="toggle-passwordd"
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            aria-label={showConfirmPassword ? "Hide password" : "Show password"}
          >
            {showConfirmPassword ? (
              <i className="fas fa-eye-slash"></i>
            ) : (
              <i className="fas fa-eye"></i>
            )}
          </button>
        </div>
      </div>
      
      <div className="form-actions">
        <button type="button" className="btn-prev" onClick={prevStep}>
          ← Back
        </button>
        <button type="submit" className="btn-submit" disabled={loading}>
          {loading ? 'Registering...' : 'Register'}
        </button>
      </div>
    </>
  );

  // Show authentication error if not authenticated
  if (authError) {
    return (
      <div className="register-car-container">
        <div className="error-message">
          <h3>Authentication Required</h3>
          <p>You need to be logged in as an agent to access this page.</p>
          <p>Please log in and try again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="register-car-container">
      {message && <div className="success-message">{message}</div>}
      {error && <div className="error-message">{error}</div>}
      
      <form onSubmit={handleSubmit}>
        {step === 1 ? renderStep1() : renderStep2()}
      </form>
    </div>
  )
}

export default RegisterCar
