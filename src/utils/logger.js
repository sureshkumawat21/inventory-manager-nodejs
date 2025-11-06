// Enhanced Production Logger for Inventory Manager Pro
// Winston-based logger with daily rotation and comprehensive support features

import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs-extra';
import archiver from 'archiver';

// Handle Electron import safely - avoid require in ES modules
let app = null;

// Function to get Electron app when needed
async function getElectronApp() {
  if (app) return app;

  try {
    // Check if we're in Electron environment
    if (typeof process !== 'undefined' && process.versions && process.versions.electron) {
      // Use dynamic import for Electron in ES module context
      const electron = await import('electron');
      app = electron.app;
      return app;
    }
  } catch (error) {
    // Running in Node.js environment, not Electron
  }

  return null;
}

// Production logging configuration
const logsDir = path.join(process.cwd(), 'logs');
fs.ensureDirSync(logsDir);

// Log retention settings
const LOG_RETENTION_DAYS = 7;
const MAX_LOG_SIZE = '10m';
const MAX_ERROR_SIZE = '5m';

// Custom format to match Python logging style
const customFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss'
  }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ level, message, timestamp, stack }) => {
    const levelUpper = level.toUpperCase().padEnd(8);
    if (stack) {
      return `${timestamp} [${levelUpper}] ${message}\n${stack}`;
    }
    return `${timestamp} [${levelUpper}] ${message}`;
  })
);

// Create enhanced logger with daily rotation
const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'development' ? 'debug' : 'info',
  format: customFormat,
  transports: [
    // Console output
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        customFormat
      )
    }),

    // Daily rotating main log
    new DailyRotateFile({
      filename: path.join(logsDir, 'app-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: MAX_LOG_SIZE,
      maxFiles: `${LOG_RETENTION_DAYS}d`,
      auditFile: path.join(logsDir, 'app-audit.json'),
      zippedArchive: true
    }),

    // Daily rotating error log
    new DailyRotateFile({
      filename: path.join(logsDir, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: MAX_ERROR_SIZE,
      maxFiles: `${LOG_RETENTION_DAYS}d`,
      auditFile: path.join(logsDir, 'error-audit.json'),
      zippedArchive: true
    }),

    // Performance log
    new DailyRotateFile({
      filename: path.join(logsDir, 'performance-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '5m',
      maxFiles: '3d',
      auditFile: path.join(logsDir, 'performance-audit.json'),
      zippedArchive: true
    })
  ],

  // Handle uncaught exceptions
  exceptionHandlers: [
    new DailyRotateFile({
      filename: path.join(logsDir, 'exceptions-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles: '7d',
      zippedArchive: true
    })
  ],

  // Handle unhandled promise rejections
  rejectionHandlers: [
    new DailyRotateFile({
      filename: path.join(logsDir, 'rejections-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles: '7d',
      zippedArchive: true
    })
  ]
});

// Store last errors for support
let lastErrors = [];
const MAX_STORED_ERRORS = 10;

// Override error method to store errors
const originalError = logger.error;
logger.error = function (message, meta = {}) {
  // Store error for support bundle
  const errorEntry = {
    timestamp: new Date().toISOString(),
    message: typeof message === 'string' ? message : JSON.stringify(message),
    meta: meta,
    stack: meta.stack || (new Error()).stack
  };

  lastErrors.unshift(errorEntry);
  if (lastErrors.length > MAX_STORED_ERRORS) {
    lastErrors = lastErrors.slice(0, MAX_STORED_ERRORS);
  }

  // Call original error method
  return originalError.call(this, message, meta);
};

// Get last error for support
logger.getLastError = () => {
  return lastErrors.length > 0 ? lastErrors[0] : null;
};

// Get all recent errors
logger.getRecentErrors = (count = 5) => {
  return lastErrors.slice(0, count);
};

// Copy last error to clipboard (for renderer process)
logger.copyLastError = () => {
  const lastError = logger.getLastError();
  if (!lastError) {
    return 'No recent errors found';
  }

  return `Error: ${lastError.message}\nTime: ${lastError.timestamp}\nStack: ${lastError.stack}`;
};

// Enhanced browser logging with categorization
logger.addBrowser = (message, level = 'info', category = 'general') => {
  const browserLogPath = path.join(logsDir, `browser-${category}.log`);
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const logEntry = `${timestamp} [BROWSER  ] [${category.toUpperCase()}] ${message}\n`;

  fs.appendFileSync(browserLogPath, logEntry);
  logger[level](`[BROWSER] [${category}] ${message}`);
};

// Enhanced task logging with performance tracking
logger.addTask = (taskName, accountId, message, level = 'info', duration = null) => {
  const taskLogPath = path.join(logsDir, 'tasks.log');
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const durationText = duration ? ` (${duration}ms)` : '';
  const logEntry = `${timestamp} [TASK     ] [${taskName}] [Account:${accountId}] ${message}${durationText}\n`;

  fs.appendFileSync(taskLogPath, logEntry);
  logger[level](`[TASK] [${taskName}] [Account:${accountId}] ${message}${durationText}`);
};

// Enhanced performance logging
logger.addPerf = (operation, duration, details = '', category = 'general') => {
  const perfMessage = `${operation}: ${duration}ms ${details}`;
  logger.info(`[PERF] [${category}] ${perfMessage}`);

  // Also log to performance transport
  logger.transports.find(t => t.filename && t.filename.includes('performance'))?.log({
    level: 'info',
    message: `[${category.toUpperCase()}] ${perfMessage}`,
    timestamp: new Date().toISOString()
  });
};

// Security logging
logger.addSecurity = (event, details = '', level = 'warn') => {
  const securityLogPath = path.join(logsDir, 'security.log');
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const logEntry = `${timestamp} [SECURITY ] ${event} ${details}\n`;

  fs.appendFileSync(securityLogPath, logEntry);
  logger[level](`[SECURITY] ${event} ${details}`);
};

// License logging
logger.addLicense = (event, details = '', level = 'info') => {
  const licenseLogPath = path.join(logsDir, 'license.log');
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const logEntry = `${timestamp} [LICENSE  ] ${event} ${details}\n`;

  fs.appendFileSync(licenseLogPath, logEntry);
  logger[level](`[LICENSE] ${event} ${details}`);
};

// Update logging
logger.addUpdate = (event, details = '', level = 'info') => {
  const updateLogPath = path.join(logsDir, 'updates.log');
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const logEntry = `${timestamp} [UPDATE   ] ${event} ${details}\n`;

  fs.appendFileSync(updateLogPath, logEntry);
  logger[level](`[UPDATE] ${event} ${details}`);
};

// Media processing logging
logger.addMedia = (event, filename = '', details = '', level = 'info') => {
  const mediaLogPath = path.join(logsDir, 'media.log');
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
  const logEntry = `${timestamp} [MEDIA    ] ${event} ${filename} ${details}\n`;

  fs.appendFileSync(mediaLogPath, logEntry);
  logger[level](`[MEDIA] ${event} ${filename} ${details}`);
};

// System information logging
logger.logSystemInfo = async () => {
  const os = await import('os');
  const electronApp = await getElectronApp();

  const systemInfo = {
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    electronVersion: process.versions.electron,
    appVersion: electronApp ? electronApp.getVersion() : 'unknown',
    totalMemory: Math.round(os.totalmem() / 1024 / 1024 / 1024) + 'GB',
    freeMemory: Math.round(os.freemem() / 1024 / 1024 / 1024) + 'GB',
    cpus: os.cpus().length,
    uptime: Math.round(os.uptime() / 3600) + 'h'
  };

  logger.info('System Information:', systemInfo);
  return systemInfo;
};

// Create support bundle
logger.createSupportBundle = async (outputPath = null) => {
  try {
    const electronApp = await getElectronApp();
    const bundlePath = outputPath || path.join(electronApp ? electronApp.getPath('downloads') : process.cwd(),
      `inventory-manager-support-${Date.now()}.zip`);

    logger.info(`📦 Creating support bundle: ${bundlePath}`);

    const output = fs.createWriteStream(bundlePath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    return new Promise((resolve, reject) => {
      output.on('close', () => {
        logger.info(`✅ Support bundle created: ${bundlePath} (${archive.pointer()} bytes)`);
        resolve(bundlePath);
      });

      archive.on('error', (err) => {
        logger.error(`❌ Support bundle creation failed: ${err.message}`);
        reject(err);
      });

      archive.pipe(output);

      // Add log files
      const logFiles = fs.readdirSync(logsDir);
      logFiles.forEach(file => {
        const filePath = path.join(logsDir, file);
        if (fs.statSync(filePath).isFile()) {
          archive.file(filePath, { name: `logs/${file}` });
        }
      });

      // Add system information
      logger.logSystemInfo().then(systemInfo => {
        archive.append(JSON.stringify(systemInfo, null, 2), { name: 'system-info.json' });
      });

      // Add recent errors
      const recentErrors = logger.getRecentErrors(10);
      archive.append(JSON.stringify(recentErrors, null, 2), { name: 'recent-errors.json' });

      // Add configuration (sanitized)
      try {
        const configPath = electronApp ? path.join(electronApp.getPath('userData'), 'config.json') : null;
        if (configPath && fs.existsSync(configPath)) {
          const config = fs.readJsonSync(configPath);
          // Remove sensitive data
          delete config.accounts;
          delete config.passwords;
          delete config.tokens;
          archive.append(JSON.stringify(config, null, 2), { name: 'config-sanitized.json' });
        }
      } catch (error) {
        logger.warn(`⚠️ Could not include config in support bundle: ${error.message}`);
      }

      // Add package.json
      try {
        const packagePath = path.join(process.cwd(), 'package.json');
        if (fs.existsSync(packagePath)) {
          archive.file(packagePath, { name: 'package.json' });
        }
      } catch (error) {
        logger.warn(`⚠️ Could not include package.json: ${error.message}`);
      }

      archive.finalize();
    });

  } catch (error) {
    logger.error(`❌ Support bundle creation failed: ${error.message}`);
    throw error;
  }
};

// Get logs directory path
logger.getLogsDirectory = () => logsDir;

// Clean old logs manually (beyond rotation)
logger.cleanOldLogs = async (daysToKeep = LOG_RETENTION_DAYS) => {
  try {
    const files = await fs.readdir(logsDir);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    let deletedCount = 0;

    for (const file of files) {
      const filePath = path.join(logsDir, file);
      const stats = await fs.stat(filePath);

      if (stats.mtime < cutoffDate) {
        await fs.remove(filePath);
        deletedCount++;
        logger.info(`🗑️ Deleted old log file: ${file}`);
      }
    }

    logger.info(`🧹 Log cleanup completed: ${deletedCount} files deleted`);
    return deletedCount;

  } catch (error) {
    logger.error(`❌ Log cleanup failed: ${error.message}`);
    throw error;
  }
};

// Set log level dynamically
logger.setLevel = (level) => {
  logger.level = level;
  logger.transports.forEach(transport => {
    if (transport.level !== 'error') { // Don't change error-only transports
      transport.level = level;
    }
  });
  logger.info(`📊 Log level changed to: ${level}`);
};

// Get current log statistics
logger.getLogStats = async () => {
  try {
    const files = await fs.readdir(logsDir);
    let totalSize = 0;
    let fileCount = 0;

    for (const file of files) {
      const filePath = path.join(logsDir, file);
      const stats = await fs.stat(filePath);
      if (stats.isFile()) {
        totalSize += stats.size;
        fileCount++;
      }
    }

    return {
      fileCount,
      totalSize,
      totalSizeMB: Math.round(totalSize / 1024 / 1024 * 100) / 100,
      directory: logsDir,
      retentionDays: LOG_RETENTION_DAYS
    };

  } catch (error) {
    logger.error(`❌ Failed to get log stats: ${error.message}`);
    return null;
  }
};

// Enhanced startup logging - initialize only when explicitly called
logger.initializeStartupLogging = async () => {
  logger.info('='.repeat(80));
  logger.info('🚀 INVENTORY MANAGER PRO v1.1.0 - PRODUCTION BUILD');
  logger.info('='.repeat(80));
  await logger.logSystemInfo();
  logger.info(`📁 Logs directory: ${logsDir}`);
  logger.info(`📊 Log retention: ${LOG_RETENTION_DAYS} days`);
  logger.info(`💾 Max log size: ${MAX_LOG_SIZE}`);
  logger.info('='.repeat(80));
};

// Export the logger
export { logger };
export default logger;