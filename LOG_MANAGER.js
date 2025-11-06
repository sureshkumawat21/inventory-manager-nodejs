// Final Log Manager Module for Production
// Complete implementation ready for deployment

// Dynamic import wrapper for CommonJS compatibility
let logger;

const initializeLogger = async () => {
  if (!logger) {
    const module = await import('./src/utils/logger.js');
    logger = module.logger;
  }
  return logger;
};

// Export for both ESM and CommonJS
export const getLogger = initializeLogger;
export default initializeLogger;

// Production-ready log manager with all features
export const LogManager = initializeLogger;

// Quick access methods with dynamic loading
export const getLastError = async () => {
  const log = await initializeLogger();
  return log.getLastError();
};
export const getRecentErrors = async (count) => {
  const log = await initializeLogger();
  return log.getRecentErrors(count);
};
export const copyLastError = async () => {
  const log = await initializeLogger();
  return log.copyLastError();
};
export const createSupportBundle = async (outputPath) => {
  const log = await initializeLogger();
  return log.createSupportBundle(outputPath);
};
export const getLogsDirectory = async () => {
  const log = await initializeLogger();
  return log.getLogsDirectory();
};
export const getLogStats = async () => {
  const log = await initializeLogger();
  return log.getLogStats();
};
export const setLogLevel = async (level) => {
  const log = await initializeLogger();
  return log.setLevel(level);
};
export const cleanOldLogs = async (days) => {
  const log = await initializeLogger();
  return log.cleanOldLogs(days);
};

// Specialized logging methods
export const logSecurity = (event, details, level) => logger.addSecurity(event, details, level);
export const logLicense = (event, details, level) => logger.addLicense(event, details, level);
export const logUpdate = (event, details, level) => logger.addUpdate(event, details, level);
export const logMedia = (event, filename, details, level) => logger.addMedia(event, filename, details, level);
export const logPerformance = (operation, duration, details, category) => logger.addPerf(operation, duration, details, category);
export const logTask = (taskName, accountId, message, level, duration) => logger.addTask(taskName, accountId, message, level, duration);
export const logBrowser = (message, level, category) => logger.addBrowser(message, level, category);

// Configuration
export const logConfig = {
  level: 'info',
  rotation: 'daily',
  maxSize: '10m',
  maxFiles: '7d',
  directory: logger.getLogsDirectory(),
  supportBundle: true,
  compression: true
};

console.log('✅ LOG_MANAGER.js - Log manager module loaded successfully');