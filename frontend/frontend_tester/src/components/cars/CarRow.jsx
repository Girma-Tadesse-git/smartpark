import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { createPopper } from '@popperjs/core';
import { carService } from '../../services/api';
import { toast } from 'react-toastify';
import './CarRow.css';

function CarRow({ car, onUpdate }) {
  const [editFormData, setEditFormData] = useState({
    plate_number: car.plate_number,
    make: car.make,
    model: car.model,
    color: car.color,
    unique_number: car.unique_number
  });
  const [customerData, setCustomerData] = useState({
    full_name: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    password_confirmation: ''
  });
  const [loading, setLoading] = useState(false);
  const [editMode, setEditMode] = useState(null); // null, 'car', or 'transfer'
  const [showPopup, setShowPopup] = useState(false);
  const [showPassword, setShowPassword] = useState('password');
  const [showConfirmPassword, setShowConfirmPassword] = useState('password');
  const popupRef = useRef(null);
  const manageButtonRef = useRef(null);
  const popperInstanceRef = useRef(null);
  const passwordToggle = () => {
    setShowPassword(prev => (prev === 'password' ? 'text' : 'password'));
  };
  const confirmPasswordToggle = () => {
    setShowConfirmPassword(prev => (prev === 'password' ? 'text' : 'password'));
  };
  const handleEditFormChange = (e) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleCustomerChange = (e) => {
    const { name, value } = e.target;
    setCustomerData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle Popper.js initialization and cleanup
  useEffect(() => {
    if (showPopup && manageButtonRef.current && popupRef.current) {
      // Create Popper instance
      popperInstanceRef.current = createPopper(manageButtonRef.current, popupRef.current, {
        placement: 'bottom-end',
        modifiers: [
          {
            name: 'flip',
            options: {
              fallbackPlacements: ['top-end', 'bottom-start', 'top-start'],
            },
          },
          {
            name: 'preventOverflow',
            options: {
              boundary: 'viewport',
              padding: 8,
            },
          },
          {
            name: 'offset',
            options: {
              offset: [0, 12],
            },
          },
          {
            name: 'arrow',
            options: {
              element: '.popup-arrow',
              padding: 8,
            },
          },
        ],
      });
    }

    // Cleanup function
    return () => {
      if (popperInstanceRef.current) {
        popperInstanceRef.current.destroy();
        popperInstanceRef.current = null;
      }
    };
  }, [showPopup]);

  // Close popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showPopup && popupRef.current && !popupRef.current.contains(event.target) && 
          !manageButtonRef.current.contains(event.target)) {
        setShowPopup(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showPopup]);

  const handleManageClick = () => {
    setShowPopup(!showPopup);
  };

  const handleEditCarClick = () => {
    setEditMode('car');
    setShowPopup(false);
  };

  const handleTransferOwnerClick = () => {
    setEditMode('transfer');
    setShowPopup(false);
  };

  const handleSaveClick = async () => {
    setLoading(true);
    
    try {
      let updateData = {};
      
      if (editMode === 'car') {
        // Car editing mode
        if (!editFormData.make || !editFormData.model || !editFormData.color) {
          toast.error('Please fill in all required car fields');
          setLoading(false);
          return;
        }

        // Prepare update data - only send changed fields
        if (editFormData.make !== car.make) updateData.make = editFormData.make;
        if (editFormData.model !== car.model) updateData.model = editFormData.model;
        if (editFormData.color !== car.color) updateData.color = editFormData.color;
        if (editFormData.unique_number !== car.unique_number) updateData.unique_number = editFormData.unique_number;

        // If no changes, just cancel edit
        if (Object.keys(updateData).length === 0) {
          toast.info('No changes detected');
          handleCancelClick();
          setLoading(false);
          return;
        }
      } else if (editMode === 'transfer') {
        // Transfer ownership mode
        if (!customerData.full_name?.trim() || !customerData.email?.trim() || 
            !customerData.phone?.trim() || !customerData.address?.trim() || 
            !customerData.password) {
          toast.error('Please fill in all customer information fields');
          setLoading(false);
          return;
        }

        if (customerData.password !== customerData.password_confirmation) {
          toast.error('Passwords do not match');
          setLoading(false);
          return;
        }

        // Include car updates if any
        if (editFormData.make !== car.make) updateData.make = editFormData.make;
        if (editFormData.model !== car.model) updateData.model = editFormData.model;
        if (editFormData.color !== car.color) updateData.color = editFormData.color;
        if (editFormData.unique_number !== car.unique_number) updateData.unique_number = editFormData.unique_number;

        // Add customer transfer data
        updateData.transfer_ownership = true;
        updateData.new_customer = {
          full_name: customerData.full_name.trim(),
          email: customerData.email.trim(),
          phone: customerData.phone.trim(),
          address: customerData.address.trim(),
          password: customerData.password,
          password_confirmation: customerData.password_confirmation
        };
      }

      const response = await carService.updateCar(car.plate_number, updateData);
      
      if (response.status === 200) {
        // Update the car data with the response
        const updatedCar = response.data.car || {
          ...car,
          ...editFormData
        };
        
        onUpdate(updatedCar);
        handleCancelClick();
        
        const successMessage = editMode === 'transfer' 
          ? 'Car updated and ownership transferred successfully!' 
          : 'Car updated successfully!';
          
        toast.success(response.data.message || successMessage, {
          position: "top-right",
          autoClose: 4000,
          hideProgressBar: false,
          closeOnClick: true,
          pauseOnHover: true,
          draggable: true,
        });
      }
    } catch (err) {
      console.error('Update error:', err);
      
      if (err.response?.status === 422) {
        // Validation errors
        const errors = err.response.data.errors;
        if (errors) {
          Object.keys(errors).forEach(key => {
            errors[key].forEach(error => {
              toast.error(`${key.replace('new_customer.', '')}: ${error}`, {
                position: "top-right",
                autoClose: 5000,
              });
            });
          });
        } else {
          toast.error(err.response.data.message || 'Validation failed');
        }
      } else {
        const errorMessage = err.response?.data?.message || 'Error updating car';
        toast.error(errorMessage, {
          position: "top-right",
          autoClose: 5000,
          hideProgressBar: false,
          closeOnClick: true,
          pauseOnHover: true,
          draggable: true,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCancelClick = () => {
    setEditFormData({
      plate_number: car.plate_number,
      make: car.make,
      model: car.model,
      color: car.color,
      unique_number: car.unique_number
    });
    setCustomerData({
      full_name: '',
      email: '',
      phone: '',
      address: '',
      password: '',
      password_confirmation: ''
    });
    setEditMode(null);
  };

  return (
    <>
      <tr className={`car-row ${editMode ? 'editing' : ''}`}>
        <td>
          {editMode ? (
            <input
              type="text"
              name="plate_number"
              value={editFormData.plate_number}
              onChange={handleEditFormChange}
              disabled // Plate number shouldn't be editable
              className="edit-input disabled"
            />
          ) : (
            <span className="plate-number">{car.plate_number}</span>
          )}
        </td>
        <td>
          {editMode ? (
            <input
              type="text"
              name="make"
              value={editFormData.make}
              onChange={handleEditFormChange}
              className="edit-input"
              placeholder="Enter make"
            />
          ) : (
            <span className="car-make">{car.make}</span>
          )}
        </td>
        <td>
          {editMode ? (
            <input
              type="text"
              name="model"
              value={editFormData.model}
              onChange={handleEditFormChange}
              className="edit-input"
              placeholder="Enter model"
            />
          ) : (
            <span className="car-model">{car.model}</span>
          )}
        </td>
        <td>
          {editMode ? (
            <input
              type="text"
              name="color"
              value={editFormData.color}
              onChange={handleEditFormChange}
              className="edit-input"
              placeholder="Enter color"
            />
          ) : (
            <span className="car-color">{car.color}</span>
          )}
        </td>
        <td>
          {editMode ? (
            <input
              type="text"
              name="unique_number"
              value={editFormData.unique_number}
              onChange={handleEditFormChange}
              disabled // Unique number shouldn't be editable
              className="edit-input disabled"
            />
          ) : (
            <span className="unique-number">{car.unique_number}</span>
          )}
        </td>
        <td>
          <span className="customer-name">
            {car.customer?.full_name || car.customer_name || 'N/A'}
          </span>
        </td>
        <td>
          <span className="customer-phone">
            {car.customer?.phone || car.customer_phone || 'N/A'}
          </span>
        </td>
        <td className="actions-cell">
          {editMode ? (
            <div className="edit-actions">
              <button 
                onClick={handleSaveClick} 
                className={`save-btn ${editMode === 'transfer' ? 'transfer-save' : ''}`}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <i className="fas fa-spinner fa-spin"></i>
                    Saving...
                  </>
                ) : (
                  <>
                    <i className="fas fa-check"></i>
                    {editMode === 'transfer' ? 'Save & Transfer' : 'Save'}
                  </>
                )}
              </button>
              <button 
                onClick={handleCancelClick} 
                className="cancel-btn"
                disabled={loading}
              >
                <i className="fas fa-times"></i>
                Cancel
              </button>
            </div>
          ) : (
            <div className="manage-container">
              <button 
                ref={manageButtonRef}
                onClick={handleManageClick}
                className="manage-btn"
              >
                <i className="fas fa-cog"></i>
                Manage
              </button>
              

            </div>
          )}
        </td>
      </tr>
      
      {/* Customer Transfer Form Row */}
      {editMode === 'transfer' && (
        <tr className="customer-transfer-row">
          <td colSpan="8">
            <div className="customer-transfer-form">
              <h4>New Customer Information</h4>
              <div className="customer-form-grid">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    name="full_name"
                    value={customerData.full_name}
                    onChange={handleCustomerChange}
                    className="customer-input"
                    placeholder="Enter full name"
                  />
                </div>
                <div className="form-group">
                  <label>Phone *</label>
                  <input
                    type="tel"
                    name="phone"
                    value={customerData.phone}
                    onChange={handleCustomerChange}
                    className="customer-input"
                    placeholder="Enter phone number"
                  />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={customerData.email}
                    onChange={handleCustomerChange}
                    className="customer-input"
                    placeholder="Enter email address"
                  />
                </div>
                <div className="form-group">
                  <label>Address *</label>
                  <input
                    type="text"
                    name="address"
                    value={customerData.address}
                    onChange={handleCustomerChange}
                    className="customer-input"
                    placeholder="Enter address"
                  />
                </div>
                <div className="form-group">
                  <label>Password *</label>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showPassword}
                      name="password"
                      value={customerData.password}
                      onChange={handleCustomerChange}
                      className="customer-input"
                      placeholder="Enter password (min 8 characters)"
                      style={{ flex: 1 }}
                    />
                    <button type="button" onClick={passwordToggle} className="car-password-toggle">
                      {showPassword === 'password' ? (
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
                  <label>Confirm Password *</label>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showConfirmPassword}
                      name="password_confirmation"
                      value={customerData.password_confirmation}
                      onChange={handleCustomerChange}
                      className="customer-input"
                      placeholder="Confirm password"
                      style={{ flex: 1 }}
                    />
                    <button type="button" onClick={confirmPasswordToggle} className="car-password-toggle">
                      {showConfirmPassword === 'password' ? (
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
          </td>
        </tr>
      )}
      
      {/* Popup Portal */}
      {showPopup && createPortal(
        <div ref={popupRef} className="action-popup">
          <div className="popup-arrow"></div>
        
          <div className="popup-content">
            <button 
              onClick={() => setShowPopup(false)}
              className="popup-close-btnn"
              title="Close"
            >
              <i className="fas fa-times"></i>
            </button>
            <button 
              onClick={handleEditCarClick}
              className="popup-btn edit-option"
            >
              <i className="fas fa-edit"></i>
              <span>Edit Car</span>
            </button>
            <button 
              onClick={handleTransferOwnerClick}
              className="popup-btn transfer-option"
            >
              <i className="fas fa-exchange-alt"></i>
              <span>Transfer Ownership</span>
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export default CarRow;