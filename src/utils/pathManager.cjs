// Path Manager - Centralized dynamic path management for Electron app
// Fixes BUG-003: Hardcoded Paths Will Break in Production

const { app } = require('electron');
const path = require('path');
const fs = require('fs-extra');

// Use console for logging in CommonJS files
// Logger will be available through main process
const logger = {
  info: console.log,
  error: console.error,
  warn: console.warn,
  debug: console.log
};

class PathManager {
    constructor() {
        this.initialized = false;
        this.paths = {};
    }

    /**
     * Initialize all dynamic paths
     * Must be called after app.whenReady()
     */
    async initialize() {
        if (this.initialized) {
            return this.paths;
        }

        try {
            // Get base directories from Electron
            const userDataPath = app.getPath('userData');
            const appPath = app.getAppPath();
            const isPackaged = app.isPackaged;

            logger.info(`📁 PathManager: User data path: ${userDataPath}`);
            logger.info(`📁 PathManager: App path: ${appPath}`);
            logger.info(`📁 PathManager: Is packaged: ${isPackaged}`);

            // Define all dynamic paths
            this.paths = {
                // User data paths (writable locations)
                userData: userDataPath,
                database: path.join(userDataPath, 'data', 'inventory.db'),
                browserProfiles: path.join(userDataPath, 'browser_profiles'),
                mediaLibrary: path.join(userDataPath, 'media'),
                backups: path.join(userDataPath, 'backups'),
                logs: path.join(userDataPath, 'logs'),

                // Configuration paths
                encryptionKey: path.join(userDataPath, 'config', 'encryption_key.json'),
                settings: path.join(userDataPath, 'config', 'settings.json'),
                browserConfig: path.join(userDataPath, 'config', 'browser_config.json'),

                // Bundled resource paths (read-only)
                chrome: this.getChromeExecutablePath(isPackaged, appPath),
                chromeDriver: this.getChromeDriverPath(isPackaged, appPath),
                extensions: this.getExtensionsPath(isPackaged, appPath),

                // Development fallback paths (for compatibility)
                pythonProject: this.getPythonProjectPath(),

                // App paths
                app: appPath,
                resources: isPackaged ? process.resourcesPath : appPath
            };

            // Ensure all writable directories exist
            await this.ensureDirectoriesExist();

            // Copy initial configuration files if they don't exist
            await this.initializeConfigFiles();

            this.initialized = true;
            logger.info('✅ PathManager: All paths initialized successfully');

            return this.paths;

        } catch (error) {
            logger.error(`❌ PathManager initialization failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Get Chrome executable path based on environment
     */
    getChromeExecutablePath(isPackaged, appPath) {
        if (isPackaged) {
            // In production, Chrome should be bundled in resources
            return path.join(process.resourcesPath, 'Chrome_v123', 'chrome.exe');
        } else {
            // In development, try multiple possible locations
            const devPaths = [
                // Current project structure
                path.join(appPath, '..', 'Chrome_v123', 'chrome.exe'),
                path.join(appPath, 'Chrome_v123', 'chrome.exe'),
                // Python project fallback
                path.join(process.cwd(), '..', 'InventoryManager_python', 'Chrome_v123', 'chrome.exe'),
                // Relative to main.cjs
                path.join(__dirname, '..', '..', 'Chrome_v123', 'chrome.exe')
            ];

            for (const chromePath of devPaths) {
                if (fs.existsSync(chromePath)) {
                    logger.info(`✅ PathManager: Found Chrome at: ${chromePath}`);
                    return chromePath;
                }
            }

            // Fallback to system Chrome if bundled not found
            logger.warn('⚠️ PathManager: Bundled Chrome not found, will attempt system Chrome');
            return 'chrome'; // Let system find Chrome
        }
    }

    /**
     * Get ChromeDriver path based on environment
     */
    getChromeDriverPath(isPackaged, appPath) {
        if (isPackaged) {
            return path.join(process.resourcesPath, 'Chrome_v123', 'chromedriver.exe');
        } else {
            const devPaths = [
                path.join(appPath, '..', 'Chrome_v123', 'chromedriver.exe'),
                path.join(appPath, 'Chrome_v123', 'chromedriver.exe'),
                path.join(process.cwd(), '..', 'InventoryManager_python', 'Chrome_v123', 'chromedriver.exe'),
                path.join(__dirname, '..', '..', 'Chrome_v123', 'chromedriver.exe')
            ];

            for (const driverPath of devPaths) {
                if (fs.existsSync(driverPath)) {
                    return driverPath;
                }
            }

            return null; // ChromeDriver not found
        }
    }

    /**
     * Get Chrome extensions path
     */
    getExtensionsPath(isPackaged, appPath) {
        if (isPackaged) {
            return path.join(process.resourcesPath, 'extensions');
        } else {
            const devPaths = [
                path.join(appPath, '..', 'extension'),
                path.join(process.cwd(), '..', 'InventoryManager_python', 'extension'),
                path.join(__dirname, '..', '..', 'extension')
            ];

            for (const extPath of devPaths) {
                if (fs.existsSync(extPath)) {
                    return extPath;
                }
            }

            return null; // Extensions not found
        }
    }

    /**
     * Get Python project path for development compatibility
     */
    getPythonProjectPath() {
        const possiblePaths = [
            path.join(process.cwd(), '..', 'InventoryManager_python'),
            path.join(__dirname, '..', '..', '..', 'InventoryManager_python'),
            path.join(process.cwd(), 'InventoryManager_python')
        ];

        for (const pythonPath of possiblePaths) {
            if (fs.existsSync(pythonPath)) {
                return pythonPath;
            }
        }

        return null; // Python project not found
    }

    /**
     * Ensure all writable directories exist
     */
    async ensureDirectoriesExist() {
        const dirsToCreate = [
            path.dirname(this.paths.database),
            this.paths.browserProfiles,
            this.paths.mediaLibrary,
            this.paths.backups,
            this.paths.logs,
            path.dirname(this.paths.encryptionKey)
        ];

        for (const dir of dirsToCreate) {
            try {
                await fs.ensureDir(dir);
                logger.info(`📁 PathManager: Ensured directory exists: ${dir}`);
            } catch (error) {
                logger.error(`❌ PathManager: Failed to create directory ${dir}: ${error.message}`);
            }
        }
    }

    /**
     * Initialize configuration files from Python project if available
     */
    async initializeConfigFiles() {
        const pythonProject = this.paths.pythonProject;

        if (!pythonProject) {
            logger.info('📝 PathManager: No Python project found, skipping config migration');
            return;
        }

        const configMigrations = [
            {
                source: path.join(pythonProject, 'settings.json'),
                target: this.paths.settings,
                name: 'settings'
            },
            {
                source: path.join(pythonProject, 'browser_config.json'),
                target: this.paths.browserConfig,
                name: 'browser config'
            },
            {
                source: path.join(pythonProject, '.kiro', 'encryption_key.json'),
                target: this.paths.encryptionKey,
                name: 'encryption key'
            }
        ];

        for (const migration of configMigrations) {
            try {
                // Only copy if source exists and target doesn't
                if (await fs.pathExists(migration.source) && !await fs.pathExists(migration.target)) {
                    await fs.copy(migration.source, migration.target);
                    logger.info(`✅ PathManager: Migrated ${migration.name} from Python project`);
                }
            } catch (error) {
                logger.warn(`⚠️ PathManager: Failed to migrate ${migration.name}: ${error.message}`);
            }
        }
    }

    /**
     * Get a specific path
     */
    get(pathName) {
        if (!this.initialized) {
            throw new Error('PathManager not initialized. Call initialize() first.');
        }

        if (!this.paths[pathName]) {
            throw new Error(`Unknown path: ${pathName}`);
        }

        return this.paths[pathName];
    }

    /**
     * Get all paths
     */
    getAll() {
        if (!this.initialized) {
            throw new Error('PathManager not initialized. Call initialize() first.');
        }

        return { ...this.paths };
    }

    /**
     * Check if a path exists
     */
    async exists(pathName) {
        const pathValue = this.get(pathName);
        return await fs.pathExists(pathValue);
    }

    /**
     * Create a subdirectory in user data
     */
    async createUserDataSubdir(subdirName) {
        const subdirPath = path.join(this.paths.userData, subdirName);
        await fs.ensureDir(subdirPath);
        return subdirPath;
    }

    /**
     * Get legacy Python project paths for migration
     */
    getLegacyPaths() {
        const pythonProject = this.paths.pythonProject;

        if (!pythonProject) {
            return null;
        }

        return {
            database: path.join(pythonProject, 'inventory.db'),
            browserProfiles: path.join(pythonProject, 'browser_profiles'),
            settings: path.join(pythonProject, 'settings.json'),
            browserConfig: path.join(pythonProject, 'browser_config.json'),
            encryptionKey: path.join(pythonProject, '.kiro', 'encryption_key.json'),
            chrome: path.join(pythonProject, 'Chrome_v123', 'chrome.exe'),
            extensions: path.join(pythonProject, 'extension')
        };
    }

    /**
     * Migrate data from Python project to new locations
     */
    async migrateFromPython() {
        const legacyPaths = this.getLegacyPaths();

        if (!legacyPaths) {
            logger.info('📝 PathManager: No Python project found for migration');
            return { migrated: 0, errors: 0 };
        }

        let migrated = 0;
        let errors = 0;

        const migrations = [
            {
                source: legacyPaths.database,
                target: this.paths.database,
                name: 'database'
            },
            {
                source: legacyPaths.browserProfiles,
                target: this.paths.browserProfiles,
                name: 'browser profiles'
            }
        ];

        for (const migration of migrations) {
            try {
                if (await fs.pathExists(migration.source) && !await fs.pathExists(migration.target)) {
                    await fs.copy(migration.source, migration.target);
                    logger.info(`✅ PathManager: Migrated ${migration.name}`);
                    migrated++;
                }
            } catch (error) {
                logger.error(`❌ PathManager: Failed to migrate ${migration.name}: ${error.message}`);
                errors++;
            }
        }

        return { migrated, errors };
    }

    /**
     * Log all paths for debugging
     */
    logAllPaths() {
        if (!this.initialized) {
            logger.error('❌ PathManager not initialized');
            return;
        }

        logger.info('📁 PathManager - All Paths:');
        logger.info('================================');

        Object.entries(this.paths).forEach(([key, value]) => {
            const exists = fs.existsSync(value) ? '✅' : '❌';
            logger.info(`${exists} ${key}: ${value}`);
        });

        logger.info('================================');
    }
}

// Create singleton instance
const pathManager = new PathManager();

module.exports = {
    pathManager,
    PathManager
};