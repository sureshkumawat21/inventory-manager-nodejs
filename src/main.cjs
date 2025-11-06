// Migrated from: main.py
// Electron main process - application entry point

const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs-extra');
const { pathManager } = require('./utils/pathManager.cjs');
const { validateSingleParam, validateTwoParams } = require('./validation/middleware.cjs');
const schemas = require('./validation/schemas.cjs');

// Note: __filename and __dirname are automatically available in CommonJS

// Global module references (loaded dynamically)
let logger, config, secureData, db, taskManager, browserManager, postScheduler, DataSanitizer;
let mediaManager, loginAutomator, pagePosterTask;

/**
 * Load all ESM modules dynamically
 * This is required because package.json has "type": "module"
 * and CommonJS require() cannot load ESM files
 */
async function loadModules() {
  try {
    const loggerModule = await import('./utils/logger.js');
    logger = loggerModule.logger;

    const configModule = await import('./utils/config.js');
    config = configModule.config;

    const secureDataModule = await import('./utils/secureData.js');
    secureData = secureDataModule.secureData;

    const dbModule = await import('./db/db.js');
    db = dbModule.db;

    const taskManagerModule = await import('./tasks/taskManager.js');
    taskManager = taskManagerModule.taskManager;

    const browserManagerModule = await import('./browser/browserManager.js');
    browserManager = browserManagerModule.browserManager;

    const schedulerModule = await import('./tasks/scheduler.js');
    postScheduler = schedulerModule.postScheduler;

    const dataSanitizerModule = await import('./utils/dataSanitizer.js');
    DataSanitizer = dataSanitizerModule.DataSanitizer;

    const mediaManagerModule = await import('./utils/mediaManager.js');
    mediaManager = mediaManagerModule.mediaManager;

    const loginModule = await import('./browser/login.js');
    loginAutomator = loginModule.loginAutomator;

    const pagePosterModule = await import('./tasks/pagePoster.js');
    pagePosterTask = pagePosterModule.pagePosterTask;

    logger.info('✅ All ESM modules loaded successfully');
  } catch (error) {
    logger.error(`❌ Failed to load ESM modules: ${error.message}`);
    throw error;
  }
}

class InventoryManagerApp {
  constructor() {
    this.mainWindow = null;
    this.isQuitting = false;
  }

  async initialize() {
    try {
      logger.info('🚀 Starting Inventory Manager Node.js v1.1.0');

      // Wait for Electron app to be ready, then initialize everything sequentially
      await this.waitForAppReadyAndInitialize();

      logger.info('✅ Application initialized successfully');

    } catch (error) {
      logger.error(`❌ Application initialization failed: ${error.message}`);

      // Show error dialog to user if possible
      try {
        const { dialog } = require('electron');
        dialog.showErrorBox(
          'Startup Error',
          `Failed to initialize Inventory Manager:\n\n${error.message}\n\nThe application will now exit.`
        );
      } catch (dialogError) {
        // If we can't show dialog, just log the error
        logger.error(`❌ Could not show error dialog: ${dialogError.message}`);
      }

      // Exit application
      app.quit();
      throw error;
    }
  }

  async initializeComponents() {
    try {
      // Initialize path manager first (must be after app.whenReady())
      await pathManager.initialize();
      logger.info('✅ Path manager initialized');

      // Initialize configuration
      await config.initialize();
      logger.info('✅ Configuration loaded');

      // Initialize secure data manager
      await secureData.initialize();
      logger.info('✅ Secure data manager initialized');

      // Initialize database
      await db.connect();
      logger.info('✅ Database connected');

      // Initialize task manager
      await taskManager.initialize();
      logger.info('✅ Task manager initialized');

      // Initialize media manager
      await mediaManager.initialize();
      logger.info('✅ Media manager initialized');

      // Initialize browser manager
      await browserManager.initialize();
      logger.info('✅ Browser manager initialized');

      // Initialize post scheduler
      await postScheduler.initialize();
      logger.info('✅ Post scheduler initialized');

    } catch (error) {
      logger.error(`❌ Component initialization failed: ${error.message}`);
      throw error;
    }
  }

  async waitForAppReadyAndInitialize() {
    // Set app properties first
    app.setName('Inventory Manager');
    app.setVersion('1.1.0');

    // Set up global app event handlers before waiting for ready
    this.setupGlobalAppHandlers();

    // Wait for Electron app to be ready
    await app.whenReady();

    // Now perform sequential initialization in a try-catch block
    try {
      logger.info('🚀 Electron app ready - starting sequential initialization...');

      // ✅ STEP 1: Initialize Path Manager (required by all other components)
      logger.info('📁 Step 1: Initializing Path Manager...');
      await pathManager.initialize();
      logger.info('✅ Step 1 Complete: Path Manager initialized');

      // ✅ STEP 2: Initialize Configuration (required by database and other components)
      logger.info('⚙️ Step 2: Initializing Configuration...');
      await config.initialize();
      logger.info('✅ Step 2 Complete: Configuration loaded');

      // ✅ STEP 2.5: Initialize CAPTCHA Solver (depends on configuration)
      logger.info('🔐 Step 2.5: Initializing CAPTCHA Solver...');
      try {
        const { initializeCaptchaSolver } = await import('./utils/captchaSolver.js');
        const captchaApiKey = config.get('captcha.api_key', '');
        const captchaProvider = config.get('captcha.provider', '2captcha');
        const captchaTimeout = config.get('captcha.timeout', 120);

        if (captchaApiKey && captchaApiKey !== 'YOUR_API_KEY_HERE') {
          initializeCaptchaSolver(captchaApiKey, {
            provider: captchaProvider,
            timeout: captchaTimeout * 1000
          });
          logger.info('✅ Step 2.5 Complete: CAPTCHA solver initialized');
        } else {
          logger.info('ℹ️ Step 2.5: CAPTCHA solver not initialized (no API key configured)');
        }
      } catch (captchaError) {
        logger.warn(`⚠️ CAPTCHA solver initialization failed: ${captchaError.message}`);
      }

      // ✅ STEP 3: Initialize Secure Data Manager (required by database)
      logger.info('🔐 Step 3: Initializing Secure Data Manager...');
      await secureData.initialize();
      logger.info('✅ Step 3 Complete: Secure data manager initialized');

      // ✅ STEP 4: Initialize Database (required by IPC handlers and other components)
      logger.info('🗄️ Step 4: Initializing Database...');
      await db.connect();
      logger.info('✅ Step 4 Complete: Database connected and ready');

      // ✅ STEP 5: Initialize Task Manager (depends on database)
      logger.info('📋 Step 5: Initializing Task Manager...');
      await taskManager.initialize();
      logger.info('✅ Step 5 Complete: Task manager initialized');

      // ✅ STEP 6: Initialize Media Manager (depends on database and paths)
      logger.info('🎬 Step 6: Initializing Media Manager...');
      await mediaManager.initialize();
      logger.info('✅ Step 6 Complete: Media manager initialized');

      // ✅ STEP 7: Initialize Browser Manager (depends on paths and config)
      logger.info('🌐 Step 7: Initializing Browser Manager...');
      await browserManager.initialize();
      logger.info('✅ Step 7 Complete: Browser manager initialized');

      // ✅ STEP 8: Initialize Post Scheduler (depends on database and task manager)
      logger.info('📅 Step 8: Initializing Post Scheduler...');
      await postScheduler.initialize();
      logger.info('✅ Step 8 Complete: Post scheduler initialized');

      // ✅ STEP 9: Setup IPC Handlers (depends on all components being ready)
      logger.info('🔗 Step 9: Setting up IPC Handlers...');
      this.setupIPC();
      logger.info('✅ Step 9 Complete: IPC handlers registered');

      // ✅ STEP 10: Setup Application Menu (can be done anytime)
      logger.info('📋 Step 10: Setting up Application Menu...');
      this.setupMenu();
      logger.info('✅ Step 10 Complete: Application menu created');

      // ✅ STEP 11: Create Main Window (FINAL STEP - everything is ready)
      logger.info('🪟 Step 11: Creating Main Window...');
      this.createMainWindow();
      logger.info('✅ Step 11 Complete: Main window created and ready');

      logger.info('🎉 Sequential initialization completed successfully - application is ready!');

      // Set up post-initialization app event handlers
      this.setupPostInitializationHandlers();

    } catch (error) {
      logger.error(`❌ Sequential initialization failed: ${error.message}`);

      // Attempt graceful shutdown
      try {
        await this.shutdown();
      } catch (shutdownError) {
        logger.error(`❌ Shutdown error: ${shutdownError.message}`);
      }

      // Re-throw the error to be handled by the caller
      throw error;
    }
  }

  setupGlobalAppHandlers() {
    // Set up global app event handlers that should be active before initialization
    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        this.shutdown();
      }
    });

    app.on('before-quit', () => {
      this.isQuitting = true;
    });
  }

  setupPostInitializationHandlers() {
    // Set up app event handlers that should only be active after successful initialization
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createMainWindow();
      }
    });
  }

  createMainWindow() {
    try {
      this.mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1200,
        minHeight: 700,
        icon: path.join(__dirname, '..', 'assets', 'icon.png'),
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          enableRemoteModule: false,
          preload: path.join(__dirname, 'ui', 'preload.cjs')
        },
        show: false // Don't show until ready
      });

      // Load the UI
      this.mainWindow.loadFile(path.join(__dirname, 'ui', 'index.html'));

      // Show window when ready
      this.mainWindow.once('ready-to-show', () => {
        this.mainWindow.show();

        // Clear cache and reload to ensure fresh content
        this.mainWindow.webContents.session.clearCache();

        // Open DevTools for debugging
        this.mainWindow.webContents.openDevTools();
      });

      // Handle window closed
      this.mainWindow.on('closed', () => {
        this.mainWindow = null;
      });

      // Handle window close attempt
      this.mainWindow.on('close', (event) => {
        if (!this.isQuitting) {
          event.preventDefault();
          this.mainWindow.hide();
        }
      });

      logger.info('✅ Main window created');

    } catch (error) {
      logger.error(`❌ Failed to create main window: ${error.message}`);
      throw error;
    }
  }

  setupMenu() {
    const template = [
      {
        label: 'File',
        submenu: [
          {
            label: 'Import Accounts',
            click: () => this.handleImportAccounts()
          },
          {
            label: 'Export Data',
            click: () => this.handleExportData()
          },
          { type: 'separator' },
          {
            label: 'Manual Backup',
            click: () => this.handleManualBackup()
          },
          {
            label: 'Restore from Backup',
            click: () => this.handleRestoreBackup()
          },
          { type: 'separator' },
          {
            label: 'Exit',
            accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
            click: () => {
              this.isQuitting = true;
              app.quit();
            }
          }
        ]
      },
      {
        label: 'Edit',
        submenu: [
          {
            label: 'Add Account',
            accelerator: 'Ctrl+N',
            click: () => this.sendToRenderer('show-add-account-dialog')
          },
          {
            label: 'Add Page',
            accelerator: 'Ctrl+Shift+N',
            click: () => this.sendToRenderer('show-add-page-dialog')
          },
          { type: 'separator' },
          {
            label: 'Edit Selected',
            accelerator: 'Ctrl+E',
            click: () => this.sendToRenderer('edit-selected')
          },
          {
            label: 'Delete Selected',
            accelerator: 'Delete',
            click: () => this.sendToRenderer('delete-selected')
          }
        ]
      },
      {
        label: 'View',
        submenu: [
          {
            label: 'Refresh',
            accelerator: 'F5',
            click: () => this.sendToRenderer('refresh-data')
          },
          {
            label: 'Clear Filters',
            click: () => this.sendToRenderer('clear-filters')
          },
          { type: 'separator' },
          {
            label: 'Toggle DevTools',
            accelerator: process.platform === 'darwin' ? 'Alt+Cmd+I' : 'Ctrl+Shift+I',
            click: () => {
              if (this.mainWindow) {
                this.mainWindow.webContents.toggleDevTools();
              }
            }
          }
        ]
      },
      {
        label: 'Tasks',
        submenu: [
          {
            label: 'Run New Task',
            click: () => this.sendToRenderer('show-task-dialog')
          },
          {
            label: 'View Task History',
            click: () => this.sendToRenderer('show-task-history')
          }
        ]
      },
      {
        label: 'Help',
        submenu: [
          {
            label: 'About',
            click: () => this.showAboutDialog()
          }
        ]
      }
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
  }

  setupIPC() {
    logger.info('🔧 Setting up IPC handlers...');

    // ✅ REFACTORED: Use modular handler registration
    const { registerIpcHandlers } = require('./ipc/index.cjs');

    // Prepare all dependencies for handlers
    const handlerDependencies = {
      db,
      logger,
      config,
      DataSanitizer,
      browserManager,
      postScheduler,
      loginAutomator,
      pagePosterTask,
      mediaManager,
      taskManager,
      accountService: null, // Will be passed from pageHandlers if needed
      pageService: null,    // Will be passed from pageHandlers if needed
      createBrowserProfile: this.createBrowserProfile.bind(this),
      cleanupBrowserProfile: this.cleanupBrowserProfile.bind(this)
    };

    // Register all IPC handlers
    registerIpcHandlers(ipcMain, handlerDependencies);

    logger.info('✅ IPC handlers registered');
  }

  async createBrowserProfile(uid) {
    try {
      const profilesPath = pathManager.get('browserProfiles');
      const profilePath = path.join(profilesPath, uid);

      // Ensure profiles directory exists
      await fs.ensureDir(profilesPath);

      // Create account-specific profile folder
      await fs.ensureDir(profilePath);

      logger.info(`📁 Browser profile created: ${profilePath}`);
    } catch (error) {
      logger.error(`❌ Failed to create browser profile: ${error.message}`);
    }
  }

  /**
   * Clean up browser profile folder for deleted account
   * @param {string} uid - Account UID or name
   */
  async cleanupBrowserProfile(uid) {
    try {
      const profilesPath = pathManager.get('browserProfiles');
      const profilePath = path.join(profilesPath, uid);

      // Check if profile folder exists
      if (await fs.pathExists(profilePath)) {
        await fs.remove(profilePath);
        logger.info(`🗑️ Browser profile deleted: ${profilePath}`);
      }
    } catch (error) {
      logger.error(`❌ Failed to cleanup browser profile: ${error.message}`);
    }
  }

  sendToRenderer(channel, ...args) {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send(channel, ...args);
    }
  }

  async handleImportAccounts() {
    try {
      const result = await dialog.showOpenDialog(this.mainWindow, {
        title: 'Import Accounts',
        filters: [
          { name: 'CSV Files', extensions: ['csv'] },
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile']
      });

      if (!result.canceled && result.filePaths.length > 0) {
        this.sendToRenderer('import-accounts-file', result.filePaths[0]);
      }
    } catch (error) {
      logger.error(`❌ Import accounts error: ${error.message}`);
    }
  }

  async handleExportData() {
    try {
      const result = await dialog.showSaveDialog(this.mainWindow, {
        title: 'Export Data',
        defaultPath: `inventory_export_${new Date().toISOString().split('T')[0]}.json`,
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'CSV Files', extensions: ['csv'] }
        ]
      });

      if (!result.canceled) {
        this.sendToRenderer('export-data-file', result.filePath);
      }
    } catch (error) {
      logger.error(`❌ Export data error: ${error.message}`);
    }
  }

  async handleManualBackup() {
    this.sendToRenderer('manual-backup');
  }

  async handleRestoreBackup() {
    try {
      const result = await dialog.showOpenDialog(this.mainWindow, {
        title: 'Restore from Backup',
        filters: [
          { name: 'JSON Files', extensions: ['json'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile']
      });

      if (!result.canceled && result.filePaths.length > 0) {
        this.sendToRenderer('restore-backup-file', result.filePaths[0]);
      }
    } catch (error) {
      logger.error(`❌ Restore backup error: ${error.message}`);
    }
  }

  showAboutDialog() {
    dialog.showMessageBox(this.mainWindow, {
      type: 'info',
      title: 'About Inventory Manager',
      message: 'Inventory Manager Node.js',
      detail: `Version: 1.1.0
Platform: ${process.platform}
Node.js: ${process.version}
Electron: ${process.versions.electron}

Facebook automation tool with anti-detection browser capabilities.
Migrated from Python to Node.js/Electron.`,
      buttons: ['OK']
    });
  }

  async shutdown() {
    try {
      logger.info('🛑 Shutting down application...');

      // Close all browser sessions
      await browserManager.closeAllSessions();

      // Shutdown task manager
      await taskManager.shutdown();

      // Shutdown post scheduler
      await postScheduler.shutdown();

      // Close database
      db.close();

      logger.info('✅ Application shutdown complete');

      app.quit();
    } catch (error) {
      logger.error(`❌ Shutdown error: ${error.message}`);
      app.quit();
    }
  }
}

// Main entry point - load modules then initialize
async function main() {
  let inventoryApp = null;

  try {
    // Load all ESM modules first
    await loadModules();

    // Create app instance
    inventoryApp = new InventoryManagerApp();

    // Handle uncaught exceptions with graceful shutdown
    process.on('uncaughtException', async (error) => {
      logger.error(`❌ Uncaught Exception: ${error.message}`, error);

      if (inventoryApp) {
        try {
          await inventoryApp.shutdown();
        } catch (shutdownError) {
          logger.error(`❌ Shutdown error during uncaught exception: ${shutdownError.message}`);
        }
      }

      process.exit(1);
    });

    process.on('unhandledRejection', async (reason, promise) => {
      logger.error(`❌ Unhandled Rejection at: ${promise}, reason: ${reason}`);

      // Don't exit on unhandled rejection, just log it
      // The app should continue running unless it's a critical error
    });

    // Initialize the app with sequential startup
    await inventoryApp.initialize();

    logger.info('🎉 Inventory Manager started successfully!');

    // Export for module usage
    module.exports = inventoryApp;

  } catch (error) {
    logger.error(`❌ Failed to start application: ${error.message}`, error);

    // Attempt graceful shutdown if app was created
    if (inventoryApp) {
      try {
        await inventoryApp.shutdown();
      } catch (shutdownError) {
        logger.error(`❌ Shutdown error during startup failure: ${shutdownError.message}`);
      }
    }

    // Exit with error code
    process.exit(1);
  }
}

// Auto-initialize when run directly
if (require.main === module) {
  main();
}
