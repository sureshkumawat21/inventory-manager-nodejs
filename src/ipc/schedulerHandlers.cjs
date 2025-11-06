/**
 * Scheduler IPC Handlers
 * 
 * Handles all scheduler-related IPC communication.
 */

const { validateSingleParam } = require('../validation/middleware.cjs');
const schemas = require('../validation/schemas.cjs');

/**
 * Create scheduler handlers with dependencies
 * 
 * @param {Object} deps - Dependencies
 * @param {Object} deps.postScheduler - Post scheduler instance
 * @param {Object} deps.db - Database instance
 * @param {Object} deps.logger - Logger instance
 * @param {Object} deps.DataSanitizer - Data sanitizer utility
 * @returns {Object} Scheduler handlers
 */
function createSchedulerHandlers(deps) {
  const { postScheduler, db, logger, DataSanitizer } = deps;

  return {
    /**
     * Schedule a post
     */
    'scheduler-schedule-post': validateSingleParam(async (_, scheduleData) => {
      try {
        const result = await postScheduler.schedulePost(scheduleData);
        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ IPC scheduler-schedule-post error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }, schemas.task.schedulePost),

    /**
     * Schedule multiple posts in bulk
     */
    'scheduler-bulk-schedule': async (_, bulkData) => {
      try {
        const sanitizedInput = DataSanitizer.sanitize(bulkData);
        const result = await postScheduler.scheduleBulkPosts(sanitizedInput);
        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ IPC scheduler-bulk-schedule error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    },

    /**
     * Get scheduler statistics
     */
    'scheduler-get-stats': async () => {
      try {
        const stats = await postScheduler.getStats();
        return DataSanitizer.sanitizeIpcResponse({ success: true, data: stats });
      } catch (error) {
        logger.error(`❌ IPC scheduler-get-stats error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: null
        });
      }
    },

    /**
     * Cancel a scheduled task
     */
    'scheduler-cancel-task': async (_, taskId) => {
      try {
        const sanitizedTaskId = DataSanitizer.sanitize(taskId);
        const result = await postScheduler.cancelTask(sanitizedTaskId);
        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ IPC scheduler-cancel-task error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    },

    /**
     * Get scheduled tasks
     */
    'scheduler-get-tasks': async (_, status) => {
      try {
        const sanitizedStatus = DataSanitizer.sanitize(status);
        const tasks = await db.getScheduledTasks(sanitizedStatus);
        const sanitizedTasks = DataSanitizer.sanitizeDbRows(tasks);
        return DataSanitizer.sanitizeIpcResponse({ success: true, data: sanitizedTasks });
      } catch (error) {
        logger.error(`❌ IPC scheduler-get-tasks error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: []
        });
      }
    },

    /**
     * Get task logs
     */
    'scheduler-get-logs': async (_, taskId, limit) => {
      try {
        const sanitizedTaskId = DataSanitizer.sanitize(taskId);
        const sanitizedLimit = DataSanitizer.sanitize(limit) || 100;
        const logs = await db.getTaskLogs(sanitizedTaskId, sanitizedLimit);
        const sanitizedLogs = DataSanitizer.sanitizeDbRows(logs);
        return DataSanitizer.sanitizeIpcResponse({ success: true, data: sanitizedLogs });
      } catch (error) {
        logger.error(`❌ IPC scheduler-get-logs error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: []
        });
      }
    }
  };
}

module.exports = { createSchedulerHandlers };
