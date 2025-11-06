// Data sanitization utility for IPC communication
// Ensures all data sent through Electron IPC is serializable (cloneable)

import { logger } from './logger.js';

class DataSanitizer {
  /**
   * Sanitizes data to ensure it's serializable for IPC communication
   * @param {any} data - Data to sanitize
   * @returns {any} - Sanitized data
   */
  static sanitize(data) {
    try {
      // Handle circular references by using a seen objects set
      const seen = new WeakSet();
      
      const sanitizeRecursive = (obj) => {
        // Handle primitives and special types first
        if (obj === null || obj === undefined) {
          return this.replacer('', obj);
        }
        
        if (typeof obj !== 'object') {
          return this.replacer('', obj);
        }
        
        // Handle special object types before checking for circular references
        if (obj instanceof Date) {
          return this.replacer('', obj);
        }
        
        if (Buffer.isBuffer(obj)) {
          return this.replacer('', obj);
        }
        
        if (seen.has(obj)) {
          if (logger && logger.warn) {
            logger.warn(`⚠️ Circular reference detected`);
          } else {
            // Fallback to basic logging if logger not available
            if (typeof console !== 'undefined') {
              console.warn(`⚠️ Circular reference detected`);
            }
          }
          return '[Circular Reference Removed]';
        }
        
        seen.add(obj);
        
        if (Array.isArray(obj)) {
          return obj.map(item => sanitizeRecursive(item));
        }
        
        const sanitized = {};
        for (const [key, value] of Object.entries(obj)) {
          sanitized[key] = sanitizeRecursive(value);
        }
        
        return sanitized;
      };
      
      return sanitizeRecursive(data);
    } catch (error) {
      if (logger && logger.warn) {
        logger.warn(`⚠️ Data sanitization failed: ${error.message}`);
      } else {
        // Fallback to basic logging if logger not available
        if (typeof console !== 'undefined') {
          console.warn(`⚠️ Data sanitization failed: ${error.message}`);
        }
      }
      return null;
    }
  }

  /**
   * Custom replacer function for JSON.stringify
   * Handles special data types that can't be serialized
   * @param {string} key - Object key
   * @param {any} value - Object value
   * @returns {any} - Sanitized value
   */
  static replacer(key, value) {
    // Handle undefined values
    if (value === undefined) {
      return null;
    }

    // Handle Date objects
    if (value instanceof Date) {
      return value.toISOString();
    }

    // Handle Buffer objects
    if (Buffer.isBuffer(value)) {
      return value.toString('utf8');
    }

    // Handle BigInt values
    if (typeof value === 'bigint') {
      return value.toString();
    }

    // Handle functions (remove them)
    if (typeof value === 'function') {
      return null;
    }

    // Handle symbols (remove them)
    if (typeof value === 'symbol') {
      return null;
    }

    return value;
  }

  /**
   * Sanitizes database row data specifically
   * @param {Object|Array} rows - Database rows to sanitize
   * @returns {Object|Array} - Sanitized rows
   */
  static sanitizeDbRows(rows) {
    if (!rows) return null;

    try {
      if (Array.isArray(rows)) {
        return rows.map(row => this.sanitizeDbRow(row));
      } else {
        return this.sanitizeDbRow(rows);
      }
    } catch (error) {
      logger.error(`❌ Database row sanitization failed: ${error.message}`);
      return Array.isArray(rows) ? [] : null;
    }
  }

  /**
   * Sanitizes a single database row
   * @param {Object} row - Database row to sanitize
   * @returns {Object} - Sanitized row
   */
  static sanitizeDbRow(row) {
    if (!row || typeof row !== 'object') return row;

    const sanitized = {};

    for (const [key, value] of Object.entries(row)) {
      // Handle specific database field types
      if (key.includes('date') || key.includes('time')) {
        // Convert date/time fields to ISO strings if they're Date objects
        if (value instanceof Date) {
          sanitized[key] = value.toISOString();
        } else if (typeof value === 'string' || typeof value === 'number') {
          sanitized[key] = value;
        } else {
          sanitized[key] = null;
        }
      } else if (key === 'cookies' && typeof value === 'string') {
        // Ensure cookies are valid JSON strings
        try {
          JSON.parse(value);
          sanitized[key] = value;
        } catch {
          sanitized[key] = null;
        }
      } else if (Buffer.isBuffer(value)) {
        // Convert buffers to strings
        sanitized[key] = value.toString('utf8');
      } else if (value === undefined) {
        // Convert undefined to null
        sanitized[key] = null;
      } else if (typeof value === 'bigint') {
        // Convert BigInt to string
        sanitized[key] = value.toString();
      } else {
        // Keep other values as-is
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Sanitizes IPC response data
   * @param {Object} response - IPC response object
   * @returns {Object} - Sanitized response
   */
  static sanitizeIpcResponse(response) {
    if (!response || typeof response !== 'object') return response;

    try {
      const sanitized = {
        success: Boolean(response.success),
        error: response.error ? String(response.error) : null,
        data: response.data ? this.sanitize(response.data) : null
      };

      // Add any additional properties
      for (const [key, value] of Object.entries(response)) {
        if (!['success', 'error', 'data'].includes(key)) {
          sanitized[key] = this.sanitize(value);
        }
      }

      return sanitized;
    } catch (error) {
      logger.error(`❌ IPC response sanitization failed: ${error.message}`);
      return {
        success: false,
        error: 'Data sanitization failed',
        data: null
      };
    }
  }

  /**
   * Validates that data is serializable
   * @param {any} data - Data to validate
   * @returns {boolean} - True if serializable
   */
  static isSerializable(data) {
    try {
      JSON.stringify(data);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Deep clones an object safely
   * @param {any} obj - Object to clone
   * @returns {any} - Cloned object
   */
  static safeClone(obj) {
    try {
      return JSON.parse(JSON.stringify(obj, this.replacer));
    } catch (error) {
      logger.warn(`⚠️ Safe clone failed: ${error.message}`);
      return null;
    }
  }
}

export { DataSanitizer };
export default DataSanitizer;