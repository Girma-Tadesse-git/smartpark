/**
 * Input Validation Utilities
 * Provides comprehensive validation functions for form inputs
 */

/**
 * Email validation
 * @param {string} email - Email to validate
 * @returns {Object} - Validation result
 */
export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const isValid = emailRegex.test(email);
  
  return {
    isValid,
    message: isValid ? '' : 'Please enter a valid email address'
  };
};

/**
 * Password strength validation
 * @param {string} password - Password to validate
 * @returns {Object} - Validation result with strength score
 */
export const validatePassword = (password) => {
  const minLength = 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  
  const checks = [
    { test: password.length >= minLength, message: `At least ${minLength} characters` },
    { test: hasUpperCase, message: 'At least one uppercase letter' },
    { test: hasLowerCase, message: 'At least one lowercase letter' },
    { test: hasNumbers, message: 'At least one number' },
    { test: hasSpecialChar, message: 'At least one special character' }
  ];
  
  const passedChecks = checks.filter(check => check.test).length;
  const failedChecks = checks.filter(check => !check.test);
  
  let strength = 'weak';
  if (passedChecks >= 5) strength = 'strong';
  else if (passedChecks >= 3) strength = 'medium';
  
  return {
    isValid: passedChecks >= 3, // Minimum 3 criteria for valid password
    strength,
    score: passedChecks,
    maxScore: checks.length,
    failedChecks: failedChecks.map(check => check.message),
    message: passedChecks >= 3 ? '' : 'Password must meet at least 3 criteria'
  };
};

/**
 * Phone number validation
 * @param {string} phone - Phone number to validate
 * @returns {Object} - Validation result
 */
export const validatePhone = (phone) => {
  // Remove all non-digit characters for validation
  const cleanPhone = phone.replace(/\D/g, '');
  const phoneRegex = /^(\+251|0)?[79]\d{8}$/; // Ethiopian phone format
  const isValid = phoneRegex.test(phone) || cleanPhone.length >= 10;
  
  return {
    isValid,
    message: isValid ? '' : 'Please enter a valid phone number'
  };
};

/**
 * Required field validation
 * @param {string} value - Value to validate
 * @param {string} fieldName - Name of the field
 * @returns {Object} - Validation result
 */
export const validateRequired = (value, fieldName = 'This field') => {
  const isValid = value && value.toString().trim().length > 0;
  
  return {
    isValid,
    message: isValid ? '' : `${fieldName} is required`
  };
};

/**
 * Minimum length validation
 * @param {string} value - Value to validate
 * @param {number} minLength - Minimum length required
 * @param {string} fieldName - Name of the field
 * @returns {Object} - Validation result
 */
export const validateMinLength = (value, minLength, fieldName = 'This field') => {
  const isValid = value && value.toString().length >= minLength;
  
  return {
    isValid,
    message: isValid ? '' : `${fieldName} must be at least ${minLength} characters long`
  };
};

/**
 * Maximum length validation
 * @param {string} value - Value to validate
 * @param {number} maxLength - Maximum length allowed
 * @param {string} fieldName - Name of the field
 * @returns {Object} - Validation result
 */
export const validateMaxLength = (value, maxLength, fieldName = 'This field') => {
  const isValid = !value || value.toString().length <= maxLength;
  
  return {
    isValid,
    message: isValid ? '' : `${fieldName} must not exceed ${maxLength} characters`
  };
};

/**
 * Plate number validation (Ethiopian format)
 * @param {string} plateNumber - Plate number to validate
 * @returns {Object} - Validation result
 */
export const validatePlateNumber = (plateNumber) => {
  // Ethiopian plate format: 3 digits + 3 letters or similar variations
  const plateRegex = /^[A-Z0-9]{6,8}$/i;
  const isValid = plateRegex.test(plateNumber.replace(/\s/g, ''));
  
  return {
    isValid,
    message: isValid ? '' : 'Please enter a valid plate number'
  };
};

/**
 * Numeric validation
 * @param {string} value - Value to validate
 * @param {string} fieldName - Name of the field
 * @returns {Object} - Validation result
 */
export const validateNumeric = (value, fieldName = 'This field') => {
  const isValid = !isNaN(value) && !isNaN(parseFloat(value));
  
  return {
    isValid,
    message: isValid ? '' : `${fieldName} must be a valid number`
  };
};

/**
 * Range validation
 * @param {number} value - Value to validate
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @param {string} fieldName - Name of the field
 * @returns {Object} - Validation result
 */
export const validateRange = (value, min, max, fieldName = 'This field') => {
  const numValue = parseFloat(value);
  const isValid = !isNaN(numValue) && numValue >= min && numValue <= max;
  
  return {
    isValid,
    message: isValid ? '' : `${fieldName} must be between ${min} and ${max}`
  };
};

/**
 * Confirm password validation
 * @param {string} password - Original password
 * @param {string} confirmPassword - Confirmation password
 * @returns {Object} - Validation result
 */
export const validatePasswordConfirmation = (password, confirmPassword) => {
  const isValid = password === confirmPassword;
  
  return {
    isValid,
    message: isValid ? '' : 'Passwords do not match'
  };
};

/**
 * Validate form data against rules
 * @param {Object} data - Form data to validate
 * @param {Object} rules - Validation rules
 * @returns {Object} - Validation results
 */
export const validateForm = (data, rules) => {
  const errors = {};
  let isValid = true;
  
  Object.keys(rules).forEach(field => {
    const fieldRules = rules[field];
    const value = data[field];
    
    fieldRules.forEach(rule => {
      if (errors[field]) return; // Skip if field already has error
      
      let result;
      
      switch (rule.type) {
        case 'required':
          result = validateRequired(value, rule.fieldName || field);
          break;
        case 'email':
          result = validateEmail(value);
          break;
        case 'password':
          result = validatePassword(value);
          break;
        case 'phone':
          result = validatePhone(value);
          break;
        case 'minLength':
          result = validateMinLength(value, rule.value, rule.fieldName || field);
          break;
        case 'maxLength':
          result = validateMaxLength(value, rule.value, rule.fieldName || field);
          break;
        case 'plateNumber':
          result = validatePlateNumber(value);
          break;
        case 'numeric':
          result = validateNumeric(value, rule.fieldName || field);
          break;
        case 'range':
          result = validateRange(value, rule.min, rule.max, rule.fieldName || field);
          break;
        case 'passwordConfirmation':
          result = validatePasswordConfirmation(data[rule.passwordField], value);
          break;
        default:
          result = { isValid: true, message: '' };
      }
      
      if (!result.isValid) {
        errors[field] = result.message;
        isValid = false;
      }
    });
  });
  
  return { isValid, errors };
};

/**
 * Real-time validation hook for React components
 * @param {Object} initialData - Initial form data
 * @param {Object} validationRules - Validation rules
 * @returns {Object} - Validation state and functions
 */
export const useFormValidation = (initialData, validationRules) => {
  const [data, setData] = React.useState(initialData);
  const [errors, setErrors] = React.useState({});
  const [touched, setTouched] = React.useState({});
  
  const validateField = (field, value) => {
    const fieldRules = validationRules[field] || [];
    const tempData = { ...data, [field]: value };
    const result = validateForm(tempData, { [field]: fieldRules });
    
    return result.errors[field] || '';
  };
  
  const handleChange = (field, value) => {
    setData(prev => ({ ...prev, [field]: value }));
    
    // Validate field if it has been touched
    if (touched[field]) {
      const error = validateField(field, value);
      setErrors(prev => ({ ...prev, [field]: error }));
    }
  };
  
  const handleBlur = (field) => {
    setTouched(prev => ({ ...prev, [field]: true }));
    const error = validateField(field, data[field]);
    setErrors(prev => ({ ...prev, [field]: error }));
  };
  
  const validateAll = () => {
    const result = validateForm(data, validationRules);
    setErrors(result.errors);
    setTouched(Object.keys(validationRules).reduce((acc, key) => {
      acc[key] = true;
      return acc;
    }, {}));
    return result.isValid;
  };
  
  const reset = () => {
    setData(initialData);
    setErrors({});
    setTouched({});
  };
  
  return {
    data,
    errors,
    touched,
    handleChange,
    handleBlur,
    validateAll,
    reset,
    isValid: Object.keys(errors).length === 0
  };
};