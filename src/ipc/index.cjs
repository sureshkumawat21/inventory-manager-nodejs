/**
 * IPC Handlers Registration
 * 
 * Central registration point for all IPC handlers.
 * Combines all modular handler files and registers them with ipcMain.
 */

const { createAccountHandlers } = require('./accountHandlers.cjs');
const { createDatabaseHandlers } = require('./databaseHandlers.cjs');
const { createSchedulerHandlers } = require('./schedulerHandlers.cjs');
const { createTaskHandlers } = require('./taskHandlers.cjs');
const { createBrowserHandlers } = require('./browserHandlers.cjs');
const { createMediaHandlers } = require('./mediaHandlers.cjs');
const { createConfigHandlers } = require('./configHandlers.cjs');
const { createPageHandlers } = require('./pageHandlers.cjs');
const { registerAntiDetectionHandlers } = require('./antiDetectionHandlers.cjs');

/**
 * Register all IPC handlers
 * 
 * @param {Object} ipcMain - Electron ipcMain instance
 * @param {Object} deps - All dependencies needed by handlers
 * @param {Object} deps.db - Database instance
 * @param {Object} deps.logger - Logger instance
 * @param {Object} deps.config - Config instance
 * @param {Object} deps.DataSanitizer - Data sanitizer utility
 * @param {Object} deps.browserManager - Browser manager instance
 * @param {Object} deps.postScheduler - Post scheduler instance
 * @param {Object} deps.loginAutomator - Login automator instance
 * @param {Object} deps.pagePosterTask - Page poster task instance
 * @param {Object} deps.mediaManager - Media manager instance
 * @param {Object} deps.taskManager - Task manager instance
 * @param {Object} deps.accountService - Account service instance
 * @param {Object} deps.pageService - Page service instance
 * @param {Function} deps.createBrowserProfile - Browser profile creation function
 * @param {Function} deps.cleanupBrowserProfile - Browser profile cleanup function
 */
function registerIpcHandlers(ipcMain, deps) {
  const { logger } = deps;
  
  logger.info('🔧 Registering IPC handlers...');

  // Create all handler groups
  const accountHandlers = createAccountHandlers(deps);
  const databaseHandlers = createDatabaseHandlers(deps);
  const schedulerHandlers = createSchedulerHandlers(deps);
  const taskHandlers = createTaskHandlers(deps);
  const browserHandlers = createBrowserHandlers(deps);
  const mediaHandlers = createMediaHandlers(deps);
  const configHandlers = createConfigHandlers(deps);
  const pageHandlers = createPageHandlers(deps);

  // ✅ NEW: Register anti-detection handlers (uses direct registration with deps)
  registerAntiDetectionHandlers(deps);

  // Combine all handlers
  const allHandlers = {
    ...accountHandlers,
    ...databaseHandlers,
    ...schedulerHandlers,
    ...taskHandlers,
    ...browserHandlers,
    ...mediaHandlers,
    ...configHandlers,
    ...pageHandlers
  };

  // Register each handler
  let registeredCount = 0;
  for (const [channel, handler] of Object.entries(allHandlers)) {
    ipcMain.handle(channel, handler);
    registeredCount++;
  }

  logger.info(`✅ Registered ${registeredCount} IPC handlers successfully`);
  
  // Log handler groups for debugging
  logger.info(`📊 Handler breakdown:`);
  logger.info(`   - Account handlers: ${Object.keys(accountHandlers).length}`);
  logger.info(`   - Database handlers: ${Object.keys(databaseHandlers).length}`);
  logger.info(`   - Scheduler handlers: ${Object.keys(schedulerHandlers).length}`);
  logger.info(`   - Task handlers: ${Object.keys(taskHandlers).length}`);
  logger.info(`   - Browser handlers: ${Object.keys(browserHandlers).length}`);
  logger.info(`   - Media handlers: ${Object.keys(mediaHandlers).length}`);
  logger.info(`   - Config handlers: ${Object.keys(configHandlers).length}`);
  logger.info(`   - Page handlers: ${Object.keys(pageHandlers).length}`);
  logger.info(`   - Anti-detection handlers: 4 (registered separately)`);
}

module.exports = { registerIpcHandlers };
