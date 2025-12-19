import React, { useState, useEffect } from 'react';
import { userService } from '../../services/api';
import { toast } from 'react-toastify';
import './UserStyles.css';

const UpdateUserModal = ({ user, onSuccess, onClose }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: '',
    phone: '',
    status: ''
  });

  const [originalData, setOriginalData] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  // Initialize form with user data
  useEffect(() => {
    if (user) {
      const userData = {
        name: user.name || '',
        email: user.email || '',
        password: '', // Don't pre-fill password for security
        role: user.role || 'agent',
        phone: user.phone || '',
        status: user.status || 'active'
      };
      
      setFormData(userData);
      setOriginalData(userData);
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear validation error when field changes
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    // Only validate fields that have changed
    const changedFields = Object.keys(formData).filter(
      key => formData[key] !== originalData[key]
    );
    
    if (changedFields.length === 0) {
      toast.error('No changes to save');
      return false;
    }
    
    // Validate changed fields
    changedFields.forEach(field => {
      switch (field) {
        case 'name':
          if (formData.name && formData.name.length > 255) {
            newErrors.name = 'Name cannot exceed 255 characters';
          }
          break;
          
        case 'email':
          if (formData.email) {
            if (!/\S+@\S+\.\S+/.test(formData.email)) {
              newErrors.email = 'Email is invalid';
            } else if (formData.email.length > 255) {
              newErrors.email = 'Email cannot exceed 255 characters';
            }
          }
          break;
          
        case 'password':
          if (formData.password && formData.password.length < 8) {
            newErrors.password = 'Password must be at least 8 characters';
          }
          break;
          
        case 'role':
          if (formData.role && !['admin', 'agent'].includes(formData.role)) {
            newErrors.role = 'Role must be either admin or agent';
          }
          break;
          
        case 'phone':
          if (formData.phone && formData.phone.length > 15) {
            newErrors.phone = 'Phone number cannot exceed 15 characters';
          }
          break;
          
        case 'status':
          if (formData.status && !['active', 'inactive'].includes(formData.status)) {
            newErrors.status = 'Status must be either active or inactive';
          }
          break;
        
        default:
          break;
      }
    });
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);

    try {
      // Only send changed fields
      const updatedData = Object.keys(formData).reduce((acc, key) => {
        if (formData[key] !== originalData[key]) {
          acc[key] = formData[key];
        }
        return acc;
      }, {});

      // Remove empty password
      if (updatedData.password === '') {
        delete updatedData.password;
      }

      // The backend identifies the user by email, so we send the original email
      const payload = { ...updatedData, email: originalData.email };

      console.log('Sending update payload:', payload);

      const response = await userService.updateUser(payload);

      toast.success('User updated successfully!');

      // Pass the updated user data back to parent
      if (onSuccess) {
        const updatedUserData = { ...user, ...formData };
        onSuccess(updatedUserData);
      }

    } catch (error) {
      console.error('Error updating user:', error);
      let errorMessage = 'Failed to update user.';
      
      if (error.response && error.response.data) {
        if (error.response.data.errors) {
          setErrors(error.response.data.errors);
          errorMessage = 'Please correct the validation errors.';
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        }
      }
      
      toast.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (onClose) {
      onClose();
    }
  };

  if (loading) {
    return <div className="loading">Loading user data...</div>;
  }

  return (
    <div className="user-component modal-content">
      <div className="modal-header">
        <h2>Update User</h2>
        <p className="modal-subtitle">Editing: {user?.name} ({user?.email})</p>
      </div>
      
      <form onSubmit={handleSubmit} className="user-form modal-form">
        <div className="form-group">
          <label htmlFor="name">Full Name</label>
          <input
            type="text"
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className={errors.name ? 'error' : ''}
            placeholder="Enter full name"
          />
          {errors.name && <div className="error-message">{errors.name}</div>}
        </div>
        
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            type="email"
            id="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            className={errors.email ? 'error' : ''}
            disabled // Email is used as identifier and cannot be changed
          />
          {errors.email && <div className="error-message">{errors.email}</div>}
          <small className="helper-text">Email cannot be changed as it's used as the user identifier</small>
        </div>
        
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <div className="password-input-container">
            <input
              type={showPassword ? "text" : "password"}
              id="password"
              name="password"
              value={formData.password || ''}
              onChange={handleChange}
              className={errors.password ? 'error' : ''}
              placeholder="Leave blank to keep current password"
            />
            <button 
              type="button" 
              className="password-togglee" 
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? 
                <i className="password-eye">🙈</i> : 
                <i className="password-eye-slash">👁️</i>}
            </button>
          </div>
          {errors.password && <div className="error-message">{errors.password}</div>}
          <small className="helper-text">Must be at least 8 characters if provided</small>
        </div>
        
        <div className="form-group">
          <label htmlFor="role">Role</label>
          <select
            id="role"
            name="role"
            value={formData.role}
            onChange={handleChange}
            className={errors.role ? 'error' : ''}
          >
            <option value="agent">Agent</option>
            <option value="admin">Admin</option>
          </select>
          {errors.role && <div className="error-message">{errors.role}</div>}
        </div>
        
        <div className="form-group">
          <label htmlFor="phone">Phone Number</label>
          <input
            type="tel"
            id="phone"
            name="phone"
            value={formData.phone || ''}
            onChange={handleChange}
            className={errors.phone ? 'error' : ''}
            placeholder="Enter phone number"
          />
          {errors.phone && <div className="error-message">{errors.phone}</div>}
        </div>
        
        <div className="form-group">
          <label htmlFor="status">Status</label>
          <select
            id="status"
            name="status"
            value={formData.status}
            onChange={handleChange}
            className={errors.status ? 'error' : ''}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {errors.status && <div className="error-message">{errors.status}</div>}
        </div>
        
        <div className="modal-footer">
          <button
            type="button"
            className="cancel-btnn"
            onClick={handleCancel}
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="submit-btn update-btn"
            disabled={submitting}
          >
            {submitting ? 'Updating...' : 'Update User'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default UpdateUserModal;