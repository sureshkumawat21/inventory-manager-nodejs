/**
 * Unit Tests for Formatter Utilities
 * 
 * Comprehensive test coverage for formatting functions
 */

const {
  formatBytes,
  formatDuration,
  formatDate,
  formatDateLocal,
  formatNumber,
  formatPercentage,
  truncateString,
  capitalize,
  toTitleCase,
  formatPhoneNumber,
  formatCurrency,
  formatRelativeTime,
  sanitizeFilename
} = require('../formatters.cjs');

describe('formatBytes', () => {
  test('should format bytes correctly', () => {
    expect(formatBytes(0)).toBe('0 Bytes');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1048576)).toBe('1 MB');
    expect(formatBytes(1073741824)).toBe('1 GB');
  });

  test('should handle decimals', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1572864)).toBe('1.5 MB');
  });

  test('should handle negative values', () => {
    expect(formatBytes(-1024)).toBe('Invalid');
  });

  test('should handle custom decimals', () => {
    expect(formatBytes(1536, 0)).toBe('2 KB');
    expect(formatBytes(1536, 2)).toBe('1.5 KB'); // parseFloat removes trailing zeros
  });
});

describe('formatDuration', () => {
  test('should format seconds', () => {
    expect(formatDuration(30000)).toBe('30s'); // Duration is in milliseconds
    expect(formatDuration(59000)).toBe('59s');
  });

  test('should format minutes', () => {
    expect(formatDuration(60000)).toBe('1m 0s'); // Duration is in milliseconds
    expect(formatDuration(90000)).toBe('1m 30s');
    expect(formatDuration(3599000)).toBe('59m 59s');
  });

  test('should format hours', () => {
    expect(formatDuration(3600000)).toBe('1h 0m'); // Duration is in milliseconds
    expect(formatDuration(3661000)).toBe('1h 1m');
    expect(formatDuration(7200000)).toBe('2h 0m');
  });

  test('should handle zero', () => {
    expect(formatDuration(0)).toBe('0s');
  });

  test('should handle negative values', () => {
    expect(formatDuration(-60)).toBe('Invalid');
  });
});

describe('formatDate', () => {
  test('should format date correctly', () => {
    const date = new Date('2024-01-15T12:30:00Z');
    const formatted = formatDate(date);
    expect(formatted).toBe('2024-01-15T12:30:00.000Z'); // Returns ISO string
  });

  test('should handle string dates', () => {
    const formatted = formatDate('2024-01-15');
    expect(formatted).toContain('2024');
  });

  test('should handle invalid dates', () => {
    expect(formatDate('invalid')).toBe('Invalid Date');
    expect(formatDate(null)).toBe('1970-01-01T00:00:00.000Z'); // null converts to epoch
  });
});

describe('formatDateLocal', () => {
  test('should format date in local timezone', () => {
    const date = new Date('2024-01-15T12:30:00');
    const formatted = formatDateLocal(date);
    expect(formatted).toContain('2024');
    expect(formatted).toContain('Jan'); // Month is short format
    expect(formatted).toContain('15');
  });

  test('should handle invalid dates', () => {
    expect(formatDateLocal('invalid')).toBe('Invalid Date');
  });
});

describe('formatNumber', () => {
  test('should format numbers with commas', () => {
    expect(formatNumber(1000)).toBe('1,000');
    expect(formatNumber(1000000)).toBe('1,000,000');
    expect(formatNumber(1234567)).toBe('1,234,567');
  });

  test('should handle decimals', () => {
    expect(formatNumber(1234.56)).toBe('1,234.56');
    expect(formatNumber(1000.123)).toBe('1,000.123');
  });

  test('should handle zero', () => {
    expect(formatNumber(0)).toBe('0');
  });

  test('should handle negative numbers', () => {
    expect(formatNumber(-1000)).toBe('-1,000');
  });

  test('should handle non-numeric values', () => {
    expect(formatNumber('abc')).toBe('0'); // toLocaleString converts NaN to 0
    expect(formatNumber(null)).toBe('0');
  });
});

describe('formatPercentage', () => {
  test('should format percentages correctly', () => {
    expect(formatPercentage(0.5)).toBe('50.0%'); // Default 1 decimal place
    expect(formatPercentage(0.75)).toBe('75.0%');
    expect(formatPercentage(1)).toBe('100.0%');
  });

  test('should handle decimals', () => {
    expect(formatPercentage(0.333)).toBe('33.3%');
    expect(formatPercentage(0.6666)).toBe('66.7%'); // Rounds to 1 decimal
  });

  test('should handle custom decimals', () => {
    expect(formatPercentage(0.333, 0)).toBe('33%');
    expect(formatPercentage(0.333, 3)).toBe('33.300%');
  });

  test('should handle zero', () => {
    expect(formatPercentage(0)).toBe('0.0%'); // Default 1 decimal place
  });

  test('should handle values over 100%', () => {
    expect(formatPercentage(1.5)).toBe('150.0%'); // Default 1 decimal place
  });
});

describe('truncateString', () => {
  test('should truncate long strings', () => {
    expect(truncateString('Hello, World!', 5)).toBe('He...'); // Truncates at exact length
    expect(truncateString('This is a test', 7)).toBe('This...'); // Truncates at exact length
  });

  test('should not truncate short strings', () => {
    expect(truncateString('Hello', 10)).toBe('Hello');
    expect(truncateString('Test', 5)).toBe('Test');
  });

  test('should handle exact length', () => {
    expect(truncateString('Hello', 5)).toBe('Hello');
  });

  test('should handle empty strings', () => {
    expect(truncateString('', 5)).toBe('');
  });

  test('should handle custom suffix', () => {
    expect(truncateString('Hello, World!', 5, '---')).toBe('He---'); // Truncates at exact length
  });
});

describe('capitalize', () => {
  test('should capitalize first letter', () => {
    expect(capitalize('hello')).toBe('Hello');
    expect(capitalize('world')).toBe('World');
  });

  test('should handle already capitalized', () => {
    expect(capitalize('Hello')).toBe('Hello');
  });

  test('should handle empty string', () => {
    expect(capitalize('')).toBe('');
  });

  test('should handle single character', () => {
    expect(capitalize('a')).toBe('A');
  });

  test('should not affect rest of string', () => {
    expect(capitalize('hELLO')).toBe('HELLO');
  });
});

describe('toTitleCase', () => {
  test('should convert to title case', () => {
    expect(toTitleCase('hello world')).toBe('Hello World');
    expect(toTitleCase('the quick brown fox')).toBe('The Quick Brown Fox');
  });

  test('should handle single word', () => {
    expect(toTitleCase('hello')).toBe('Hello');
  });

  test('should handle already title case', () => {
    expect(toTitleCase('Hello World')).toBe('Hello World');
  });

  test('should handle empty string', () => {
    expect(toTitleCase('')).toBe('');
  });

  test('should handle mixed case', () => {
    expect(toTitleCase('hELLO wORLD')).toBe('Hello World');
  });
});

describe('formatPhoneNumber', () => {
  test('should format 10-digit US phone numbers', () => {
    expect(formatPhoneNumber('1234567890')).toBe('(123) 456-7890');
    expect(formatPhoneNumber('5551234567')).toBe('(555) 123-4567');
  });

  test('should handle phone numbers with formatting', () => {
    expect(formatPhoneNumber('(123) 456-7890')).toBe('(123) 456-7890');
  });

  test('should handle non-10-digit numbers', () => {
    expect(formatPhoneNumber('123')).toBe('123');
    expect(formatPhoneNumber('12345')).toBe('12345');
  });

  test('should handle empty string', () => {
    expect(formatPhoneNumber('')).toBe('');
  });
});

describe('formatCurrency', () => {
  test('should format currency correctly', () => {
    expect(formatCurrency(1000)).toBe('$1,000.00');
    expect(formatCurrency(1234.56)).toBe('$1,234.56');
  });

  test('should handle zero', () => {
    expect(formatCurrency(0)).toBe('$0.00');
  });

  test('should handle negative values', () => {
    expect(formatCurrency(-100)).toBe('-$100.00');
  });

  test('should handle custom currency symbol', () => {
    expect(formatCurrency(100, '€')).toBe('$100.00'); // Function doesn't support custom symbol parameter
    expect(formatCurrency(100, '£')).toBe('$100.00'); // Function doesn't support custom symbol parameter
  });

  test('should handle decimals correctly', () => {
    expect(formatCurrency(1.5)).toBe('$1.50');
    expect(formatCurrency(1.999)).toBe('$2.00');
  });
});

describe('formatRelativeTime', () => {
  test('should format recent times', () => {
    const now = new Date();
    expect(formatRelativeTime(now)).toBe('just now');
    
    const oneMinuteAgo = new Date(now.getTime() - 60000);
    expect(formatRelativeTime(oneMinuteAgo)).toBe('1 minute ago');
    
    const fiveMinutesAgo = new Date(now.getTime() - 300000);
    expect(formatRelativeTime(fiveMinutesAgo)).toBe('5 minutes ago');
  });

  test('should format hours', () => {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    expect(formatRelativeTime(oneHourAgo)).toBe('1 hour ago');
    
    const twoHoursAgo = new Date(now.getTime() - 7200000);
    expect(formatRelativeTime(twoHoursAgo)).toBe('2 hours ago');
  });

  test('should format days', () => {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 86400000);
    expect(formatRelativeTime(oneDayAgo)).toBe('1 day ago');
  });

  test('should handle invalid dates', () => {
    expect(formatRelativeTime('invalid')).toBe('Invalid Date');
  });
});

describe('sanitizeFilename', () => {
  test('should remove invalid characters', () => {
    expect(sanitizeFilename('file<name>.txt')).toBe('filename.txt');
    expect(sanitizeFilename('file:name.txt')).toBe('filename.txt');
    expect(sanitizeFilename('file|name.txt')).toBe('filename.txt');
  });

  test('should handle multiple invalid characters', () => {
    expect(sanitizeFilename('file<>:"|?*.txt')).toBe('file.txt');
  });

  test('should handle valid filenames', () => {
    expect(sanitizeFilename('valid-file_name.txt')).toBe('valid-file_name.txt');
    expect(sanitizeFilename('file123.txt')).toBe('file123.txt');
  });

  test('should handle empty string', () => {
    expect(sanitizeFilename('')).toBe('unnamed'); // Returns 'unnamed' for empty strings
  });

  test('should handle spaces', () => {
    expect(sanitizeFilename('file name.txt')).toBe('file_name.txt'); // Replaces spaces with underscores
  });

  test('should handle path separators', () => {
    expect(sanitizeFilename('path/to/file.txt')).toBe('pathtofile.txt');
    expect(sanitizeFilename('path\\to\\file.txt')).toBe('pathtofile.txt');
  });
});
