/**
 * Task IPC Handlers
 * 
 * Handles task execution operations (login, posting, etc.).
 */

const { validateSingleParam } = require('../validation/middleware.cjs');
const schemas = require('../validation/schemas.cjs');

/**
 * Create task handlers with dependencies
 * 
 * @param {Object} deps - Dependencies
 * @param {Object} deps.loginAutomator - Login automator instance
 * @param {Object} deps.pagePosterTask - Page poster task instance
 * @param {Object} deps.logger - Logger instance
 * @param {Object} deps.DataSanitizer - Data sanitizer utility
 * @returns {Object} Task handlers
 */
function createTaskHandlers(deps) {
  const { loginAutomator, pagePosterTask, logger, DataSanitizer } = deps;

  return {
    /**
     * Run login task
     */
    'task-run-login': validateSingleParam(async (_, accountData) => {
      try {
        const result = await loginAutomator.login(accountData);
        const sanitizedResult = DataSanitizer.sanitize(result);
        const response = { success: true, data: sanitizedResult };
        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC task-run-login error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: null
        });
      }
    }, schemas.task.loginTask),

    /**
     * Run posting task
     */
    'task-run-post': async (_, taskData) => {
      try {
        const sanitizedInput = DataSanitizer.sanitize(taskData);
        const result = await pagePosterTask.run(sanitizedInput);
        const sanitizedResult = DataSanitizer.sanitize(result);
        const response = { success: true, data: sanitizedResult };
        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC task-run-post error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: null
        });
      }
    }
  };
}

module.exports = { createTaskHandlers };
