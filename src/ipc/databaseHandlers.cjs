/**
 * Database IPC Handlers
 * 
 * Handles general database operations like pages and stats.
 */

const { validateSingleParam } = require('../validation/middleware.cjs');
const schemas = require('../validation/schemas.cjs');

/**
 * Create database handlers with dependencies
 * 
 * @param {Object} deps - Dependencies
 * @param {Object} deps.db - Database instance
 * @param {Object} deps.logger - Logger instance
 * @param {Object} deps.DataSanitizer - Data sanitizer utility
 * @returns {Object} Database handlers
 */
function createDatabaseHandlers(deps) {
  const { db, logger, DataSanitizer } = deps;

  return {
    /**
     * Get all pages with pagination
     */
    'db-get-pages': validateSingleParam(async (_, options = {}) => {
      try {
        logger.info('🔍 IPC: Getting pages from database with options:', options);
        const result = db.getAllPages(options);
        logger.info(`📊 IPC: Retrieved ${result.data ? result.data.length : 0} pages (page ${result.page}/${result.totalPages})`);

        // Sanitize the paginated data
        const sanitizedData = DataSanitizer.sanitizeDbRows(result.data);
        const response = { 
          success: true, 
          data: sanitizedData,
          pagination: {
            totalCount: result.totalCount,
            page: result.page,
            totalPages: result.totalPages,
            limit: result.limit,
            offset: result.offset,
            hasNextPage: result.hasNextPage,
            hasPrevPage: result.hasPrevPage
          }
        };

        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC db-get-pages error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: [],
          pagination: null
        });
      }
    }, schemas.general.pagesPagination),

    /**
     * Add new page
     */
    'db-add-page': validateSingleParam(async (_, pageData) => {
      try {
        logger.info('➕ IPC: Adding new page', pageData.page_name);
        const result = db.addPage(pageData);
        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ IPC db-add-page error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }, schemas.page.addPage),

    /**
     * Get database statistics
     */
    'db-get-stats': async () => {
      try {
        const stats = db.getStats();
        const sanitizedStats = DataSanitizer.sanitize(stats);
        const response = { success: true, data: sanitizedStats };
        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC db-get-stats error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: null
        });
      }
    }
  };
}

module.exports = { createDatabaseHandlers };
