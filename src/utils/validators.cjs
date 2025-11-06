/**
 * Common Validation Utilities
 * 
 * Centralized validation functions to reduce code duplication across the application.
 * These utilities provide consistent validation logic for common data types and formats.
 */

/**
 * Check if a string is empty or contains only whitespace
 * 
 * @param {*} value - Value to check
 * @returns {boolean} True if empty or whitespace only
 */
function isEmpty(value) {
  return !value || (typeof value === 'string' && value.trim() === '');
}

/**
 * Check if a value is a valid non-empty string
 * 
 * @param {*} value - Value to check
 * @returns {boolean} True if valid non-empty string
 */
function isValidString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

/**
 * Check if a value is a valid positive integer
 * 
 * @param {*} value - Value to check
 * @returns {boolean} True if valid positive integer
 */
function isPositiveInteger(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0;
}

/**
 * Check if a value is a valid email address
 * 
 * @param {string} email - Email to validate
 * @returns {boolean} True if valid email format
 */
function isValidEmail(email) {
  if (!isValidString(email)) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Check if a value is a valid URL
 * 
 * @param {string} url - URL to validate
 * @returns {boolean} True if valid URL format
 */
function isValidUrl(url) {
  if (!isValidString(url)) return false;
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if a value is a valid date
 * 
 * @param {*} date - Date to validate
 * @returns {boolean} True if valid date
 */
function isValidDate(date) {
  const d = new Date(date);
  return d instanceof Date && !isNaN(d.getTime());
}

/**
 * Check if a date is in the future
 * 
 * @param {*} date - Date to check
 * @param {number} graceMinutes - Grace period in minutes (default: 1)
 * @returns {boolean} True if date is in the future
 */
function isFutureDate(date, graceMinutes = 1) {
  if (!isValidDate(date)) return false;
  const targetDate = new Date(date);
  const now = new Date();
  const graceMs = graceMinutes * 60 * 1000;
  return targetDate.getTime() > (now.getTime() - graceMs);
}

/**
 * Validate required fields in an object
 * 
 * @param {Object} data - Data object to validate
 * @param {string[]} requiredFields - Array of required field names
 * @returns {Object} Validation result { valid: boolean, errors: string[] }
 */
function validateRequiredFields(data, requiredFields) {
  const errors = [];
  
  for (const field of requiredFields) {
    if (isEmpty(data[field])) {
      errors.push(`${field} is required`);
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validate account data
 * 
 * @param {Object} accountData - Account data to validate
 * @param {boolean} isEdit - Whether this is an edit operation
 * @returns {Object} Validation result { valid: boolean, message: string }
 */
function validateAccountData(accountData, isEdit = false) {
  if (isEmpty(accountData.account_name)) {
    return { valid: false, message: 'Account name is required' };
  }
  
  if (!isEdit && isEmpty(accountData.uid)) {
    return { valid: false, message: 'UID is required' };
  }
  
  return { valid: true };
}

/**
 * Validate page data
 * 
 * @param {Object} pageData - Page data to validate
 * @returns {Object} Validation result { valid: boolean, message: string }
 */
function validatePageData(pageData) {
  if (isEmpty(pageData.page_name)) {
    return { valid: false, message: 'Page name is required' };
  }
  
  if (isEmpty(pageData.uid_page_id)) {
    return { valid: false, message: 'Page UID is required' };
  }
  
  return { valid: true };
}

/**
 * Sanitize and validate ID parameter
 * 
 * @param {*} id - ID to validate
 * @returns {Object} Result { valid: boolean, id: number|null, error: string|null }
 */
function validateId(id) {
  const numId = Number(id);
  
  if (!Number.isInteger(numId) || numId <= 0) {
    return {
      valid: false,
      id: null,
      error: 'Invalid ID: must be a positive integer'
    };
  }
  
  return {
    valid: true,
    id: numId,
    error: null
  };
}

/**
 * Validate file path
 * 
 * @param {string} filePath - File path to validate
 * @returns {Object} Validation result { valid: boolean, error: string|null }
 */
function validateFilePath(filePath) {
  if (!isValidString(filePath)) {
    return { valid: false, error: 'File path is required' };
  }
  
  // Check for path traversal attempts
  if (filePath.includes('..')) {
    return { valid: false, error: 'Invalid file path: path traversal not allowed' };
  }
  
  return { valid: true, error: null };
}

/**
 * Validate proxy format
 * 
 * @param {string} proxy - Proxy string to validate
 * @returns {boolean} True if valid proxy format
 */
function isValidProxy(proxy) {
  if (isEmpty(proxy)) return true; // Empty proxy is valid (no proxy)
  
  // Format: host:port or host:port:username:password
  const parts = proxy.split(':');
  if (parts.length !== 2 && parts.length !== 4) return false;
  
  // Validate port is a number
  const port = Number(parts[1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return false;
  
  return true;
}

module.exports = {
  isEmpty,
  isValidString,
  isPositiveInteger,
  isValidEmail,
  isValidUrl,
  isValidDate,
  isFutureDate,
  validateRequiredFields,
  validateAccountData,
  validatePageData,
  validateId,
  validateFilePath,
  isValidProxy
};
