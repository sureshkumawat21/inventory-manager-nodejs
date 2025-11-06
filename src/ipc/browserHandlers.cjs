/**
 * Browser IPC Handlers
 * 
 * Handles browser session management operations.
 */

/**
 * Create browser handlers with dependencies
 * 
 * @param {Object} deps - Dependencies
 * @param {Object} deps.browserManager - Browser manager instance
 * @param {Object} deps.logger - Logger instance
 * @param {Object} deps.DataSanitizer - Data sanitizer utility
 * @returns {Object} Browser handlers
 */
function createBrowserHandlers(deps) {
  const { browserManager, logger, DataSanitizer } = deps;

  return {
    /**
     * Get all browser sessions
     */
    'browser-get-sessions': async () => {
      try {
        const sessions = browserManager.getAllSessions();
        const sanitizedSessions = DataSanitizer.sanitize(sessions);
        const response = { success: true, data: sanitizedSessions };
        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC browser-get-sessions error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: []
        });
      }
    },

    /**
     * Close a browser session
     */
    'browser-close-session': async (_, sessionId) => {
      try {
        const sanitizedSessionId = DataSanitizer.sanitize(sessionId);
        const result = await browserManager.closeSession(sanitizedSessionId);
        const response = { success: result };
        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC browser-close-session error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }
  };
}

module.exports = { createBrowserHandlers };
