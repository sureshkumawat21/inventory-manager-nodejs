/**
 * Configuration IPC Handlers
 * 
 * Handles configuration and CAPTCHA settings operations.
 */

const { validateTwoParams, validateSingleParam } = require('../validation/middleware.cjs');
const schemas = require('../validation/schemas.cjs');

/**
 * Create configuration handlers with dependencies
 * 
 * @param {Object} deps - Dependencies
 * @param {Object} deps.config - Config instance
 * @param {Object} deps.logger - Logger instance
 * @param {Object} deps.DataSanitizer - Data sanitizer utility
 * @returns {Object} Configuration handlers
 */
function createConfigHandlers(deps) {
  const { config, logger, DataSanitizer } = deps;

  return {
    /**
     * Get configuration value
     */
    'config-get': validateTwoParams(async (_, path, defaultValue) => {
      try {
        const value = config.get(path, defaultValue);
        const sanitizedValue = DataSanitizer.sanitize(value);
        const response = { success: true, data: sanitizedValue };
        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC config-get error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: null
        });
      }
    }, schemas.config.configGet.extract('path'), schemas.Joi.any().optional()),

    /**
     * Set configuration value
     */
    'config-set': validateTwoParams(async (_, path, value) => {
      try {
        config.set(path, value);
        await config.saveSettings();
        const response = { success: true };
        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC config-set error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }, schemas.config.configSet.extract('path'), schemas.Joi.any().required()),

    /**
     * Test CAPTCHA connection
     */
    'captcha-test-connection': async () => {
      try {
        const { getCaptchaSolver } = await import('../utils/captchaSolver.js');
        const solver = getCaptchaSolver();
        
        if (!solver) {
          return DataSanitizer.sanitizeIpcResponse({
            success: false,
            error: 'CAPTCHA solver not initialized. Please save API key first.'
          });
        }
        
        const result = await solver.testConnection();
        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ CAPTCHA test connection error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    },

    /**
     * Save CAPTCHA settings
     */
    'captcha-save-settings': validateSingleParam(async (_, settings) => {
      try {
        // Save CAPTCHA settings to config
        config.set('captcha.enabled', settings.enabled);
        config.set('captcha.provider', settings.provider);
        config.set('captcha.api_key', settings.apiKey);
        
        if (settings.timeout) {
          config.set('captcha.timeout', settings.timeout);
        }
        
        await config.saveSettings();
        
        // Reinitialize CAPTCHA solver with new settings
        const { initializeCaptchaSolver } = await import('../utils/captchaSolver.js');
        initializeCaptchaSolver(settings.apiKey, {
          provider: settings.provider,
          timeout: (settings.timeout || 120) * 1000
        });
        
        logger.info('✅ CAPTCHA settings saved and solver reinitialized');
        
        return DataSanitizer.sanitizeIpcResponse({
          success: true,
          message: 'CAPTCHA settings saved successfully'
        });
      } catch (error) {
        logger.error(`❌ CAPTCHA save settings error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }, schemas.Joi.object({
      enabled: schemas.Joi.boolean().required(),
      provider: schemas.Joi.string().required(),
      apiKey: schemas.Joi.string().allow('').required(),
      timeout: schemas.Joi.number().optional()
    })),

    /**
     * Get CAPTCHA settings
     */
    'captcha-get-settings': async () => {
      try {
        const settings = {
          enabled: config.get('captcha.enabled', true),
          provider: config.get('captcha.provider', '2captcha'),
          apiKey: config.get('captcha.api_key', ''),
          timeout: config.get('captcha.timeout', 120)
        };
        
        return DataSanitizer.sanitizeIpcResponse({
          success: true,
          data: settings
        });
      } catch (error) {
        logger.error(`❌ CAPTCHA get settings error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }
  };
}

module.exports = { createConfigHandlers };
