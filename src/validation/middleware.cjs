// Validation middleware for IPC handlers
// Fixes BUG-005: Missing Input Validation

const { validate, createErrorMessage } = require('./schemas.cjs');

// Use console for logging in CommonJS validation files
// Logger will be available through main process
const logger = {
  info: console.log,
  error: console.error,
  warn: console.warn,
  debug: console.log
};

/**
 * Create a validation wrapper for IPC handlers
 * @param {Function} handler - The original IPC handler function
 * @param {Object} schema - Joi validation schema
 * @param {Object} options - Validation options
 * @returns {Function} - Wrapped handler with validation
 */
function createValidatedHandler(handler, schema, options = {}) {
  return async (event, ...args) => {
    try {
      // Determine what data to validate based on number of arguments
      let dataToValidate;
      
      if (args.length === 1) {
        // Single argument (e.g., account data for add-account)
        dataToValidate = args[0];
      } else if (args.length === 2) {
        // Two arguments (e.g., account ID and update data for update-account)
        dataToValidate = {
          [getFirstParamName(schema)]: args[0],
          [getSecondParamName(schema)]: args[1]
        };
      } else if (args.length > 2) {
        // Multiple arguments - create object with indexed keys
        dataToValidate = {};
        const schemaKeys = Object.keys(schema.describe().keys || {});
        args.forEach((arg, index) => {
          const key = schemaKeys[index] || `param${index}`;
          dataToValidate[key] = arg;
        });
      } else {
        // No arguments
        dataToValidate = {};
      }

      // Validate the data
      const validationResult = validate(dataToValidate, schema, options);
      
      if (validationResult.error) {
        const errorMessage = createErrorMessage(validationResult.error);
        
        // Log validation failure for security monitoring
        logger.error(`🚨 IPC Validation Failed:`, {
          channel: event.sender?.getURL?.() || 'unknown',
          error: errorMessage,
          data: sanitizeForLogging(dataToValidate)
        });
        
        // Return standardized error response
        return {
          success: false,
          error: errorMessage,
          code: 'VALIDATION_ERROR',
          details: validationResult.error.details?.map(d => ({
            field: d.path.join('.'),
            message: d.message,
            value: d.context?.value
          }))
        };
      }

      // Extract validated and sanitized data
      const validatedData = validationResult.value;
      
      // Call original handler with validated data
      if (args.length === 1) {
        return await handler(event, validatedData);
      } else if (args.length === 2) {
        const keys = Object.keys(validatedData);
        return await handler(event, validatedData[keys[0]], validatedData[keys[1]]);
      } else {
        // Reconstruct arguments array from validated data
        const validatedArgs = Object.values(validatedData);
        return await handler(event, ...validatedArgs);
      }
      
    } catch (error) {
      // Log unexpected validation errors
      logger.error(`❌ Validation middleware error:`, error);
      
      return {
        success: false,
        error: 'Internal validation error',
        code: 'VALIDATION_MIDDLEWARE_ERROR'
      };
    }
  };
}

/**
 * Create a simple validation wrapper for single-parameter handlers
 * @param {Function} handler - The original IPC handler function
 * @param {Object} schema - Joi validation schema
 * @param {Object} options - Validation options
 * @returns {Function} - Wrapped handler with validation
 */
function validateSingleParam(handler, schema, options = {}) {
  return async (event, data) => {
    try {
      const validationResult = validate(data, schema, options);
      
      if (validationResult.error) {
        const errorMessage = createErrorMessage(validationResult.error);
        
        logger.error(`🚨 IPC Validation Failed:`, {
          error: errorMessage,
          data: sanitizeForLogging(data)
        });
        
        return {
          success: false,
          error: errorMessage,
          code: 'VALIDATION_ERROR'
        };
      }

      return await handler(event, validationResult.value);
      
    } catch (error) {
      logger.error(`❌ Validation error:`, error);
      return {
        success: false,
        error: 'Validation failed',
        code: 'VALIDATION_ERROR'
      };
    }
  };
}

/**
 * Create a validation wrapper for two-parameter handlers
 * @param {Function} handler - The original IPC handler function
 * @param {Object} firstSchema - Schema for first parameter
 * @param {Object} secondSchema - Schema for second parameter
 * @param {Object} options - Validation options
 * @returns {Function} - Wrapped handler with validation
 */
function validateTwoParams(handler, firstSchema, secondSchema, options = {}) {
  return async (event, firstParam, secondParam) => {
    try {
      // Validate first parameter
      const firstValidation = validate(firstParam, firstSchema, options);
      if (firstValidation.error) {
        const errorMessage = createErrorMessage(firstValidation.error);
        logger.error(`🚨 IPC Validation Failed (first param):`, errorMessage);
        return {
          success: false,
          error: `First parameter validation failed: ${errorMessage}`,
          code: 'VALIDATION_ERROR'
        };
      }

      // Validate second parameter
      const secondValidation = validate(secondParam, secondSchema, options);
      if (secondValidation.error) {
        const errorMessage = createErrorMessage(secondValidation.error);
        logger.error(`🚨 IPC Validation Failed (second param):`, errorMessage);
        return {
          success: false,
          error: `Second parameter validation failed: ${errorMessage}`,
          code: 'VALIDATION_ERROR'
        };
      }

      return await handler(event, firstValidation.value, secondValidation.value);
      
    } catch (error) {
      logger.error(`❌ Validation error:`, error);
      return {
        success: false,
        error: 'Validation failed',
        code: 'VALIDATION_ERROR'
      };
    }
  };
}

/**
 * Sanitize data for logging (remove sensitive information)
 * @param {any} data - Data to sanitize
 * @returns {any} - Sanitized data
 */
function sanitizeForLogging(data) {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const sensitiveFields = [
    'password', 'two_fa_secret', 'access_token', 'cookies',
    'proxy', 'user_agent', 'session_id', 'api_key'
  ];

  const sanitized = { ...data };
  
  for (const field of sensitiveFields) {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  }

  // Recursively sanitize nested objects
  for (const key in sanitized) {
    if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeForLogging(sanitized[key]);
    }
  }

  return sanitized;
}

/**
 * Get the first parameter name from schema
 * @param {Object} schema - Joi schema
 * @returns {string} - Parameter name
 */
function getFirstParamName(schema) {
  const keys = Object.keys(schema.describe().keys || {});
  return keys[0] || 'param1';
}

/**
 * Get the second parameter name from schema
 * @param {Object} schema - Joi schema
 * @returns {string} - Parameter name
 */
function getSecondParamName(schema) {
  const keys = Object.keys(schema.describe().keys || {});
  return keys[1] || 'param2';
}

/**
 * Rate limiting for IPC calls (basic implementation)
 */
class IPCRateLimiter {
  constructor() {
    this.requests = new Map(); // webContentsId -> { count, resetTime }
    this.maxRequests = 100; // Max requests per window
    this.windowMs = 60000; // 1 minute window
  }

  isAllowed(webContentsId) {
    const now = Date.now();
    const clientData = this.requests.get(webContentsId);

    if (!clientData || now > clientData.resetTime) {
      // New client or window expired
      this.requests.set(webContentsId, {
        count: 1,
        resetTime: now + this.windowMs
      });
      return true;
    }

    if (clientData.count >= this.maxRequests) {
      return false; // Rate limit exceeded
    }

    clientData.count++;
    return true;
  }

  cleanup() {
    const now = Date.now();
    for (const [webContentsId, data] of this.requests) {
      if (now > data.resetTime) {
        this.requests.delete(webContentsId);
      }
    }
  }
}

// Create global rate limiter instance
const rateLimiter = new IPCRateLimiter();

// Cleanup expired rate limit entries every 5 minutes
setInterval(() => rateLimiter.cleanup(), 5 * 60 * 1000);

/**
 * Create a rate-limited validation wrapper
 * @param {Function} handler - The original IPC handler function
 * @param {Object} schema - Joi validation schema
 * @param {Object} options - Options including rate limit settings
 * @returns {Function} - Wrapped handler with rate limiting and validation
 */
function createRateLimitedHandler(handler, schema, options = {}) {
  const validatedHandler = createValidatedHandler(handler, schema, options);
  
  return async (event, ...args) => {
    const webContentsId = event.sender?.id;
    
    if (webContentsId && !rateLimiter.isAllowed(webContentsId)) {
      logger.warn(`🚨 Rate limit exceeded for webContents ${webContentsId}`);
      return {
        success: false,
        error: 'Rate limit exceeded. Please slow down your requests.',
        code: 'RATE_LIMIT_EXCEEDED'
      };
    }

    return await validatedHandler(event, ...args);
  };
}

/**
 * Validation decorator for easy application to handlers
 * @param {Object} schema - Joi validation schema
 * @param {Object} options - Validation options
 * @returns {Function} - Decorator function
 */
function withValidation(schema, options = {}) {
  return function(target, propertyKey, descriptor) {
    const originalMethod = descriptor.value;
    descriptor.value = createValidatedHandler(originalMethod, schema, options);
    return descriptor;
  };
}

module.exports = {
  createValidatedHandler,
  validateSingleParam,
  validateTwoParams,
  createRateLimitedHandler,
  withValidation,
  sanitizeForLogging,
  IPCRateLimiter
};