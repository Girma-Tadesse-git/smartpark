import { useState } from 'react'
import { carService } from '../../services/api'
import { toast } from 'react-toastify'
import './UpdateCar.css'

function UpdateCar({ onCarUpdated, onClose }) {
  const [formData, setFormData] = useState({
    plate_number: '',
    make: '',
    model: '',
    color: '',
    unique_number: ''
  })
  
  const [customerData, setCustomerData] = useState({
    full_name: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    password_confirmation: ''
  })
  
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState('search') // 'search' or 'update'
  const [carFound, setCarFound] = useState(null)
  const [transferOwnership, setTransferOwnership] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  
  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData({ ...formData, [name]: value })
  }

  const handleCustomerChange = (e) => {
    const { name, value } = e.target
    setCustomerData({ ...customerData, [name]: value })
  }
  
  const handleSearch = async (e) => {
    e.preventDefault()
    
    if (!formData.plate_number.trim()) {
      toast.error('Please enter a plate number')
      return
    }
    
    setLoading(true)
    
    try {
      const response = await carService.searchCar(formData.plate_number)
      setCarFound(response.data)
      // Pre-fill the form with current car data
      setFormData({
        plate_number: response.data.plate_number,
        make: response.data.make || '',
        model: response.data.model || '',
        color: response.data.color || '',
        unique_number: response.data.unique_number || ''
      })
      setStep('update')
      toast.success('Car found successfully!')
    } catch (err) {
      const errorMessage = err.response?.status === 404 
        ? 'Car not found' 
        : err.response?.data?.message || 'Error searching for car'
      toast.error(errorMessage)
      console.error('Search error:', err)
    } finally {
      setLoading(false)
    }
  }
  
  const handleUpdate = async (e) => {
    e.preventDefault()
    setLoading(true)
    
    try {
      // Prepare update data - only include fields that have values
      const updateData = {}
      
      if (formData.make?.trim()) updateData.make = formData.make.trim()
      if (formData.model?.trim()) updateData.model = formData.model.trim()
      if (formData.color?.trim()) updateData.color = formData.color.trim()
      if (formData.unique_number?.trim()) updateData.unique_number = formData.unique_number.trim()

      // Add customer transfer data if requested
      if (transferOwnership) {
        // Validate customer data
        if (!customerData.full_name?.trim() || !customerData.email?.trim() || !customerData.phone?.trim() || 
            !customerData.address?.trim() || !customerData.password) {
          toast.error('Please fill in all customer information fields')
          return
        }

        if (customerData.password !== customerData.password_confirmation) {
          toast.error('Passwords do not match')
          return
        }

        updateData.transfer_ownership = true
        updateData.new_customer = {
          full_name: customerData.full_name.trim(),
          email: customerData.email.trim(),
          phone: customerData.phone.trim(),
          address: customerData.address.trim(),
          password: customerData.password,
          password_confirmation: customerData.password_confirmation
        }
      }
      
      console.log('Sending update data:', updateData)
      const response = await carService.updateCar(formData.plate_number, updateData)
      
      // Handle successful response
      const message = response.data.message || 'Car updated successfully!'
      if (response.data.ownership_transferred && response.data.new_unique_number) {
        toast.success(`${message} New unique number: ${response.data.new_unique_number}`, {
          autoClose: 8000, // Show longer to read the unique number
          position: "top-center"
        })
        
        // Update the form with the new unique number
        setFormData(prev => ({
          ...prev,
          unique_number: response.data.new_unique_number
        }))
      } else {
        toast.success(message)
      }
      
      // Update the car found data with the new information
      setCarFound(response.data.car)
      
      // Call the callback if provided
      if (onCarUpdated) {
        onCarUpdated(response.data.car)
      }
      
      // Reset transfer ownership form
      if (transferOwnership) {
        setTransferOwnership(false)
        setCustomerData({
          full_name: '',
          email: '',
          phone: '',
          address: '',
          password: '',
          password_confirmation: ''
        })
      }
      
    } catch (err) {
      console.error('Update error:', err)
      
      if (err.response?.status === 422) {
        // Validation errors
        const errors = err.response.data.errors
        if (errors) {
          Object.keys(errors).forEach(key => {
            errors[key].forEach(error => {
              toast.error(`${key}: ${error}`)
            })
          })
        } else {
          toast.error(err.response.data.message || 'Validation failed')
        }
      } else {
        toast.error(err.response?.data?.message || 'Error updating car information')
      }
    } finally {
      setLoading(false)
    }
  }
  
  const resetForm = () => {
    setFormData({
      plate_number: '',
      make: '',
      model: '',
      color: '',
      unique_number: ''
    })
    setCustomerData({
      full_name: '',
      email: '',
      phone: '',
      address: '',
      password: '',
      password_confirmation: ''
    })
    setCarFound(null)
    setStep('search')
    setTransferOwnership(false)
  }
  
  return (
    <div className="update-car-container">
      <div className="update-car-header">
        <h2>Update Car Information</h2>
        {onClose && (
          <button className="close-btn" onClick={onClose} type="button">
            ×
          </button>
        )}
      </div>
      
      {step === 'search' ? (
        <form onSubmit={handleSearch} className="search-form">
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
              placeholder="Enter plate number to search"
            />
          </div>
          
          <button type="submit" disabled={loading} className="search-btn">
            {loading ? 'Searching...' : 'Find Car'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleUpdate} className="update-form">
          {/* Current Car Information */}
          <div className="car-info-section">
            <h3>Car Information</h3>
            
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="plate_number">Plate Number</label>
                <input
                  type="text"
                  id="plate_number"
                  name="plate_number"
                  value={formData.plate_number}
                  readOnly
                  className="readonly-input"
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="unique_number">Unique Number</label>
                <input
                  type="text"
                  id="unique_number"
                  name="unique_number"
                  value={formData.unique_number}
                  onChange={handleChange}
                  maxLength={6}
                  readOnly={transferOwnership}
                  className={transferOwnership ? 'readonly-input' : ''}
                  placeholder={transferOwnership ? 'New unique number will be generated automatically' : 'Enter unique number'}
                />
                {transferOwnership && (
                  <small className="helper-text">
                    ℹ️ A new unique number will be generated automatically when ownership is transferred
                  </small>
                )}
              </div>
            </div>
            
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="make">Make</label>
                <input
                  type="text"
                  id="make"
                  name="make"
                  value={formData.make}
                  onChange={handleChange}
                  maxLength={50}
                  placeholder="e.g., Toyota, BMW"
                />
              </div>
              
              <div className="form-group">
                <label htmlFor="model">Model</label>
                <input
                  type="text"
                  id="model"
                  name="model"
                  value={formData.model}
                  onChange={handleChange}
                  maxLength={50}
                  placeholder="e.g., Camry, X5"
                />
              </div>
            </div>
            
            <div className="form-group">
              <label htmlFor="color">Color</label>
              <input
                type="text"
                id="color"
                name="color"
                value={formData.color}
                onChange={handleChange}
                maxLength={20}
                placeholder="e.g., Red, Blue, White"
              />
            </div>
          </div>

          {/* Current Owner Information */}
          {carFound?.customer && (
            <div className="current-owner-section">
              <h3>Current Owner</h3>
              <div className="owner-info">
                <p><strong>Name:</strong> {carFound.customer.full_name}</p>
                <p><strong>Phone:</strong> {carFound.customer.phone}</p>
                <p><strong>Email:</strong> {carFound.customer.email}</p>
              </div>
            </div>
          )}

          {/* Transfer Ownership Section */}
          <div className="transfer-section">
            <div className="transfer-checkbox">
              <input
                type="checkbox"
                id="transfer_ownership"
                checked={transferOwnership}
                onChange={(e) => setTransferOwnership(e.target.checked)}
              />
              <label htmlFor="transfer_ownership">
                Transfer ownership to a new customer
              </label>
            </div>

            {transferOwnership && (
              <div className="new-customer-section">
                <h3>New Owner Information</h3>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="customer_full_name">Full Name*</label>
                    <input
                      type="text"
                      id="customer_full_name"
                      name="full_name"
                      value={customerData.full_name}
                      onChange={handleCustomerChange}
                      required={transferOwnership}
                      maxLength={255}
                      placeholder="Enter full name"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="customer_phone">Phone*</label>
                    <input
                      type="tel"
                      id="customer_phone"
                      name="phone"
                      value={customerData.phone}
                      onChange={handleCustomerChange}
                      required={transferOwnership}
                      maxLength={20}
                      placeholder="Enter phone number"
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label htmlFor="customer_email">Email*</label>
                  <input
                    type="email"
                    id="customer_email"
                    name="email"
                    value={customerData.email}
                    onChange={handleCustomerChange}
                    required={transferOwnership}
                    maxLength={255}
                    placeholder="Enter email address"
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="customer_address">Address*</label>
                  <textarea
                    id="customer_address"
                    name="address"
                    value={customerData.address}
                    onChange={handleCustomerChange}
                    required={transferOwnership}
                    maxLength={255}
                    placeholder="Enter full address"
                    rows={3}
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="customer_password">Password*</label>
                    <div className="password-input-container">
                      <input
                        type={showPassword ? "text" : "password"}
                        id="customer_password"
                        name="password"
                        value={customerData.password}
                        onChange={handleCustomerChange}
                        required={transferOwnership}
                        minLength={8}
                        placeholder="Enter password (min 8 characters)"
                      />
                      <button 
                        type="button" 
                        className="password-toggle-btn" 
                        onClick={() => setShowPassword(!showPassword)}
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
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="customer_password_confirmation">Confirm Password*</label>
                    <div className="password-input-container">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        id="customer_password_confirmation"
                        name="password_confirmation"
                        value={customerData.password_confirmation}
                        onChange={handleCustomerChange}
                        required={transferOwnership}
                        minLength={8}
                        placeholder="Confirm password"
                      />
                      <button 
                        type="button" 
                        className="password-toggle-btn" 
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                      >
                        {showConfirmPassword ? (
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
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <div className="button-group">
            <button type="button" onClick={resetForm} className="secondary-btn">
              Search Another Car
            </button>
            <button type="submit" disabled={loading} className="primary-btn">
              {loading ? 'Updating...' : transferOwnership ? 'Update Car & Transfer Ownership' : 'Update Car'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

export default UpdateCar