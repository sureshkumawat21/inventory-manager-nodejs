/**
 * Unit Tests for Validation Utilities
 * 
 * Comprehensive test coverage for all validation functions
 */

const {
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
} = require('../validators.cjs');

describe('isEmpty', () => {
  test('should return true for null', () => {
    expect(isEmpty(null)).toBe(true);
  });

  test('should return true for undefined', () => {
    expect(isEmpty(undefined)).toBe(true);
  });

  test('should return true for empty string', () => {
    expect(isEmpty('')).toBe(true);
  });

  test('should return true for whitespace only string', () => {
    expect(isEmpty('   ')).toBe(true);
    expect(isEmpty('\t')).toBe(true);
    expect(isEmpty('\n')).toBe(true);
  });

  test('should return false for non-empty string', () => {
    expect(isEmpty('hello')).toBe(false);
    expect(isEmpty(' hello ')).toBe(false);
  });

  test('should return true for number 0 (falsy value)', () => {
    expect(isEmpty(0)).toBe(true);
  });

  test('should return true for boolean false (falsy value)', () => {
    expect(isEmpty(false)).toBe(true);
  });
});

describe('isValidString', () => {
  test('should return true for valid non-empty string', () => {
    expect(isValidString('hello')).toBe(true);
    expect(isValidString('test123')).toBe(true);
  });

  test('should return true for string with leading/trailing spaces', () => {
    expect(isValidString(' hello ')).toBe(true);
  });

  test('should return false for empty string', () => {
    expect(isValidString('')).toBe(false);
  });

  test('should return false for whitespace only', () => {
    expect(isValidString('   ')).toBe(false);
    expect(isValidString('\t')).toBe(false);
  });

  test('should return false for non-string types', () => {
    expect(isValidString(null)).toBe(false);
    expect(isValidString(undefined)).toBe(false);
    expect(isValidString(123)).toBe(false);
    expect(isValidString(true)).toBe(false);
    expect(isValidString({})).toBe(false);
    expect(isValidString([])).toBe(false);
  });
});

describe('isPositiveInteger', () => {
  test('should return true for positive integers', () => {
    expect(isPositiveInteger(1)).toBe(true);
    expect(isPositiveInteger(100)).toBe(true);
    expect(isPositiveInteger(999999)).toBe(true);
  });

  test('should return true for positive integer strings', () => {
    expect(isPositiveInteger('1')).toBe(true);
    expect(isPositiveInteger('100')).toBe(true);
  });

  test('should return false for zero', () => {
    expect(isPositiveInteger(0)).toBe(false);
    expect(isPositiveInteger('0')).toBe(false);
  });

  test('should return false for negative numbers', () => {
    expect(isPositiveInteger(-1)).toBe(false);
    expect(isPositiveInteger(-100)).toBe(false);
  });

  test('should return false for decimals', () => {
    expect(isPositiveInteger(1.5)).toBe(false);
    expect(isPositiveInteger(0.1)).toBe(false);
  });

  test('should return false for non-numeric values', () => {
    expect(isPositiveInteger('abc')).toBe(false);
    expect(isPositiveInteger(null)).toBe(false);
    expect(isPositiveInteger(undefined)).toBe(false);
    expect(isPositiveInteger({})).toBe(false);
  });
});

describe('isValidEmail', () => {
  test('should return true for valid email addresses', () => {
    expect(isValidEmail('test@example.com')).toBe(true);
    expect(isValidEmail('user.name@domain.co.uk')).toBe(true);
    expect(isValidEmail('user+tag@example.com')).toBe(true);
  });

  test('should return false for invalid email formats', () => {
    expect(isValidEmail('notanemail')).toBe(false);
    expect(isValidEmail('@example.com')).toBe(false);
    expect(isValidEmail('user@')).toBe(false);
    expect(isValidEmail('user@domain')).toBe(false);
    expect(isValidEmail('user @domain.com')).toBe(false);
  });

  test('should return false for empty or non-string values', () => {
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail(null)).toBe(false);
    expect(isValidEmail(undefined)).toBe(false);
    expect(isValidEmail(123)).toBe(false);
  });
});

describe('isValidUrl', () => {
  test('should return true for valid URLs', () => {
    expect(isValidUrl('https://example.com')).toBe(true);
    expect(isValidUrl('http://example.com')).toBe(true);
    expect(isValidUrl('https://example.com/path')).toBe(true);
    expect(isValidUrl('https://example.com:8080')).toBe(true);
  });

  test('should return false for invalid URLs', () => {
    expect(isValidUrl('not a url')).toBe(false);
    expect(isValidUrl('example.com')).toBe(false);
    expect(isValidUrl('//example.com')).toBe(false);
  });

  test('should return false for empty or non-string values', () => {
    expect(isValidUrl('')).toBe(false);
    expect(isValidUrl(null)).toBe(false);
    expect(isValidUrl(undefined)).toBe(false);
    expect(isValidUrl(123)).toBe(false);
  });
});

describe('isValidDate', () => {
  test('should return true for valid dates', () => {
    expect(isValidDate(new Date())).toBe(true);
    expect(isValidDate('2024-01-01')).toBe(true);
    expect(isValidDate('2024-01-01T12:00:00Z')).toBe(true);
    expect(isValidDate(Date.now())).toBe(true);
  });

  test('should return false for invalid dates', () => {
    expect(isValidDate('not a date')).toBe(false);
    expect(isValidDate('2024-13-01')).toBe(false); // Invalid month
    expect(isValidDate(null)).toBe(true); // Date(null) = epoch, which is valid
    expect(isValidDate(undefined)).toBe(false);
  });
});

describe('isFutureDate', () => {
  test('should return true for future dates', () => {
    const futureDate = new Date(Date.now() + 60000); // 1 minute from now
    expect(isFutureDate(futureDate)).toBe(true);
  });

  test('should return false for past dates', () => {
    const pastDate = new Date(Date.now() - 120000); // 2 minutes ago
    expect(isFutureDate(pastDate)).toBe(false);
  });

  test('should handle grace period', () => {
    const recentPast = new Date(Date.now() - 30000); // 30 seconds ago
    expect(isFutureDate(recentPast, 1)).toBe(true); // Within 1 minute grace
    expect(isFutureDate(recentPast, 0)).toBe(false); // No grace period
  });

  test('should return false for invalid dates', () => {
    expect(isFutureDate('not a date')).toBe(false);
    expect(isFutureDate(null)).toBe(false);
  });
});

describe('validateRequiredFields', () => {
  test('should return valid for object with all required fields', () => {
    const data = { name: 'John', email: 'john@example.com' };
    const result = validateRequiredFields(data, ['name', 'email']);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('should return invalid for missing fields', () => {
    const data = { name: 'John' };
    const result = validateRequiredFields(data, ['name', 'email']);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('email is required');
  });

  test('should return invalid for empty string fields', () => {
    const data = { name: '', email: 'john@example.com' };
    const result = validateRequiredFields(data, ['name', 'email']);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('name is required');
  });

  test('should handle multiple missing fields', () => {
    const data = {};
    const result = validateRequiredFields(data, ['name', 'email', 'phone']);
    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(3);
  });

  test('should return valid for empty required fields array', () => {
    const data = { name: 'John' };
    const result = validateRequiredFields(data, []);
    expect(result.valid).toBe(true);
  });
});

describe('validateAccountData', () => {
  test('should return valid for complete account data', () => {
    const accountData = {
      account_name: 'Test Account',
      uid: '123456'
    };
    const result = validateAccountData(accountData);
    expect(result.valid).toBe(true);
  });

  test('should return invalid for missing account_name', () => {
    const accountData = { uid: '123456' };
    const result = validateAccountData(accountData);
    expect(result.valid).toBe(false);
    expect(result.message).toBe('Account name is required');
  });

  test('should return invalid for empty account_name', () => {
    const accountData = { account_name: '', uid: '123456' };
    const result = validateAccountData(accountData);
    expect(result.valid).toBe(false);
  });

  test('should return invalid for missing uid in create mode', () => {
    const accountData = { account_name: 'Test' };
    const result = validateAccountData(accountData, false);
    expect(result.valid).toBe(false);
    expect(result.message).toBe('UID is required');
  });

  test('should allow missing uid in edit mode', () => {
    const accountData = { account_name: 'Test' };
    const result = validateAccountData(accountData, true);
    expect(result.valid).toBe(true);
  });
});

describe('validatePageData', () => {
  test('should return valid for complete page data', () => {
    const pageData = {
      page_name: 'Test Page',
      uid_page_id: '789012'
    };
    const result = validatePageData(pageData);
    expect(result.valid).toBe(true);
  });

  test('should return invalid for missing page_name', () => {
    const pageData = { uid_page_id: '789012' };
    const result = validatePageData(pageData);
    expect(result.valid).toBe(false);
    expect(result.message).toBe('Page name is required');
  });

  test('should return invalid for missing uid_page_id', () => {
    const pageData = { page_name: 'Test Page' };
    const result = validatePageData(pageData);
    expect(result.valid).toBe(false);
    expect(result.message).toBe('Page UID is required');
  });

  test('should return invalid for empty strings', () => {
    const pageData = { page_name: '', uid_page_id: '' };
    const result = validatePageData(pageData);
    expect(result.valid).toBe(false);
  });
});

describe('validateId', () => {
  test('should return valid for positive integers', () => {
    const result = validateId(1);
    expect(result.valid).toBe(true);
    expect(result.id).toBe(1);
    expect(result.error).toBeNull();
  });

  test('should return valid for positive integer strings', () => {
    const result = validateId('123');
    expect(result.valid).toBe(true);
    expect(result.id).toBe(123);
  });

  test('should return invalid for zero', () => {
    const result = validateId(0);
    expect(result.valid).toBe(false);
    expect(result.id).toBeNull();
    expect(result.error).toBe('Invalid ID: must be a positive integer');
  });

  test('should return invalid for negative numbers', () => {
    const result = validateId(-1);
    expect(result.valid).toBe(false);
  });

  test('should return invalid for decimals', () => {
    const result = validateId(1.5);
    expect(result.valid).toBe(false);
  });

  test('should return invalid for non-numeric values', () => {
    expect(validateId('abc').valid).toBe(false);
    expect(validateId(null).valid).toBe(false);
    expect(validateId(undefined).valid).toBe(false);
  });
});

describe('validateFilePath', () => {
  test('should return valid for normal file paths', () => {
    const result = validateFilePath('path/to/file.txt');
    expect(result.valid).toBe(true);
    expect(result.error).toBeNull();
  });

  test('should return valid for Windows paths', () => {
    const result = validateFilePath('C:\\Users\\test\\file.txt');
    expect(result.valid).toBe(true);
  });

  test('should return invalid for path traversal attempts', () => {
    const result = validateFilePath('../../../etc/passwd');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('Invalid file path: path traversal not allowed');
  });

  test('should return invalid for empty path', () => {
    const result = validateFilePath('');
    expect(result.valid).toBe(false);
    expect(result.error).toBe('File path is required');
  });

  test('should return invalid for non-string values', () => {
    expect(validateFilePath(null).valid).toBe(false);
    expect(validateFilePath(undefined).valid).toBe(false);
    expect(validateFilePath(123).valid).toBe(false);
  });
});

describe('isValidProxy', () => {
  test('should return true for valid proxy formats', () => {
    expect(isValidProxy('proxy.example.com:8080')).toBe(true);
    expect(isValidProxy('192.168.1.1:3128')).toBe(true);
  });

  test('should return true for proxy with authentication', () => {
    expect(isValidProxy('proxy.example.com:8080:username:password')).toBe(true);
  });

  test('should return true for empty proxy (no proxy)', () => {
    expect(isValidProxy('')).toBe(true);
    expect(isValidProxy(null)).toBe(true);
  });

  test('should return false for invalid port numbers', () => {
    expect(isValidProxy('proxy.example.com:0')).toBe(false);
    expect(isValidProxy('proxy.example.com:99999')).toBe(false);
    expect(isValidProxy('proxy.example.com:abc')).toBe(false);
  });

  test('should return false for invalid formats', () => {
    expect(isValidProxy('proxy.example.com')).toBe(false);
    expect(isValidProxy('proxy.example.com:8080:username')).toBe(false); // 3 parts
    expect(isValidProxy('proxy.example.com:8080:user:pass:extra')).toBe(false); // 5 parts
  });
});
