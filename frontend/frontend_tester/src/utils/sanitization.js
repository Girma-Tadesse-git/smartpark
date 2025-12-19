/**
 * Input Sanitization Utilities
 * Provides functions to sanitize user inputs and prevent XSS attacks
 */

/**
 * Escape HTML characters to prevent XSS
 * @param {string} str - String to escape
 * @returns {string} - Escaped string
 */
export const escapeHtml = (str) => {
  if (typeof str !== 'string') return str;
  
  const htmlEscapes = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;'
  };
  
  return str.replace(/[&<>"'/]/g, (match) => htmlEscapes[match]);
};

/**
 * Remove HTML tags from string
 * @param {string} str - String to clean
 * @returns {string} - String without HTML tags
 */
export const stripHtml = (str) => {
  if (typeof str !== 'string') return str;
  return str.replace(/<[^>]*>/g, '');
};

/**
 * Sanitize string for safe display
 * @param {string} str - String to sanitize
 * @param {Object} options - Sanitization options
 * @returns {string} - Sanitized string
 */
export const sanitizeString = (str, options = {}) => {
  if (typeof str !== 'string') return str;
  
  const {
    stripTags = true,
    escapeHtml: shouldEscape = true,
    trim = true,
    maxLength = null
  } = options;
  
  let sanitized = str;
  
  // Trim whitespace
  if (trim) {
    sanitized = sanitized.trim();
  }
  
  // Strip HTML tags
  if (stripTags) {
    sanitized = stripHtml(sanitized);
  }
  
  // Escape HTML characters
  if (shouldEscape) {
    sanitized = escapeHtml(sanitized);
  }
  
  // Limit length
  if (maxLength && sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }
  
  return sanitized;
};

/**
 * Sanitize email input
 * @param {string} email - Email to sanitize
 * @returns {string} - Sanitized email
 */
export const sanitizeEmail = (email) => {
  if (typeof email !== 'string') return '';
  
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9@._-]/g, ''); // Keep only valid email characters
};

/**
 * Sanitize phone number input
 * @param {string} phone - Phone number to sanitize
 * @returns {string} - Sanitized phone number
 */
export const sanitizePhone = (phone) => {
  if (typeof phone !== 'string') return '';
  
  return phone
    .trim()
    .replace(/[^0-9+()-\s]/g, ''); // Keep only valid phone characters
};

/**
 * Sanitize name input (for person names)
 * @param {string} name - Name to sanitize
 * @returns {string} - Sanitized name
 */
export const sanitizeName = (name) => {
  if (typeof name !== 'string') return '';
  
  return name
    .trim()
    .replace(/[^a-zA-Z\s'-]/g, '') // Keep only letters, spaces, hyphens, apostrophes
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .substring(0, 100); // Limit length
};

/**
 * Sanitize plate number input
 * @param {string} plateNumber - Plate number to sanitize
 * @returns {string} - Sanitized plate number
 */
export const sanitizePlateNumber = (plateNumber) => {
  if (typeof plateNumber !== 'string') return '';
  
  return plateNumber
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, '') // Keep only alphanumeric, spaces, and hyphens
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .substring(0, 15); // Limit length
};

/**
 * Sanitize numeric input
 * @param {string} value - Numeric value to sanitize
 * @param {Object} options - Options for sanitization
 * @returns {string} - Sanitized numeric value
 */
export const sanitizeNumeric = (value, options = {}) => {
  if (typeof value !== 'string') return '';
  
  const { allowDecimal = true, allowNegative = false } = options;
  
  let sanitized = value.trim();
  
  // Keep only numeric characters, decimal point, and minus sign
  let allowedChars = '0-9';
  if (allowDecimal) allowedChars += '.';
  if (allowNegative) allowedChars += '-';
  
  const regex = new RegExp(`[^${allowedChars}]`, 'g');
  sanitized = sanitized.replace(regex, '');
  
  // Ensure only one decimal point
  if (allowDecimal) {
    const parts = sanitized.split('.');
    if (parts.length > 2) {
      sanitized = parts[0] + '.' + parts.slice(1).join('');
    }
  }
  
  // Ensure minus sign is only at the beginning
  if (allowNegative && sanitized.includes('-')) {
    const isNegative = sanitized.charAt(0) === '-';
    sanitized = sanitized.replace(/-/g, '');
    if (isNegative) sanitized = '-' + sanitized;
  }
  
  return sanitized;
};

/**
 * Sanitize search query input
 * @param {string} query - Search query to sanitize
 * @returns {string} - Sanitized search query
 */
export const sanitizeSearchQuery = (query) => {
  if (typeof query !== 'string') return '';
  
  return query
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML brackets
    .replace(/['"]/g, '') // Remove quotes that could break queries
    .substring(0, 200); // Limit length
};

/**
 * Sanitize URL input
 * @param {string} url - URL to sanitize
 * @returns {string} - Sanitized URL
 */
export const sanitizeUrl = (url) => {
  if (typeof url !== 'string') return '';
  
  const sanitized = url.trim();
  
  // Basic URL validation - must start with http:// or https://
  if (!sanitized.match(/^https?:\/\//)) {
    return '';
  }
  
  // Remove potentially dangerous protocols
  if (sanitized.match(/^(javascript|data|vbscript):/i)) {
    return '';
  }
  
  return sanitized;
};

/**
 * Sanitize form data object
 * @param {Object} data - Form data to sanitize
 * @param {Object} fieldTypes - Field type mapping for specific sanitization
 * @returns {Object} - Sanitized form data
 */
export const sanitizeFormData = (data, fieldTypes = {}) => {
  const sanitized = {};
  
  Object.keys(data).forEach(key => {
    const value = data[key];
    const fieldType = fieldTypes[key] || 'string';
    
    switch (fieldType) {
      case 'email':
        sanitized[key] = sanitizeEmail(value);
        break;
      case 'phone':
        sanitized[key] = sanitizePhone(value);
        break;
      case 'name':
        sanitized[key] = sanitizeName(value);
        break;
      case 'plateNumber':
        sanitized[key] = sanitizePlateNumber(value);
        break;
      case 'numeric':
        sanitized[key] = sanitizeNumeric(value);
        break;
      case 'search':
        sanitized[key] = sanitizeSearchQuery(value);
        break;
      case 'url':
        sanitized[key] = sanitizeUrl(value);
        break;
      case 'string':
      default:
        sanitized[key] = sanitizeString(value);
        break;
    }
  });
  
  return sanitized;
};

/**
 * Create a sanitization middleware for form inputs
 * @param {Object} fieldTypes - Field type mapping
 * @returns {Function} - Sanitization function
 */
export const createSanitizer = (fieldTypes = {}) => {
  return (data) => sanitizeFormData(data, fieldTypes);
};

/**
 * Real-time input sanitizer for React components
 * @param {string} value - Input value
 * @param {string} type - Input type
 * @returns {string} - Sanitized value
 */
export const sanitizeInput = (value, type = 'string') => {
  switch (type) {
    case 'email':
      return sanitizeEmail(value);
    case 'phone':
      return sanitizePhone(value);
    case 'name':
      return sanitizeName(value);
    case 'plateNumber':
      return sanitizePlateNumber(value);
    case 'numeric':
      return sanitizeNumeric(value);
    case 'search':
      return sanitizeSearchQuery(value);
    case 'url':
      return sanitizeUrl(value);
    default:
      return sanitizeString(value, { maxLength: 1000 });
  }
};