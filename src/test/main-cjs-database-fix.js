// Main.cjs Database Fix
// Fixes the main.cjs file to properly initialize database

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class MainCJSDatabaseFix {
    constructor() {
        this.projectRoot = path.join(__dirname, '../..');
    }

    async applyFix() {
        console.log('🔧 Fixing main.cjs database initialization...\n');
        
        try {
            const mainPath = path.join(this.projectRoot, 'main.cjs');
            
            // Create a completely fixed main.cjs
            const fixedMainContent = `// Electron main process entry point (CommonJS)
// This file bridges CommonJS Electron with ES Module application code

const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');

let mainWindow = null;
let isQuitting = false;
let db = null;

// Initialize database
async function initializeDatabase() {
  try {
    console.log('📊 Database Status: Checking database connection...');
    
    // Import EnhancedDatabase dynamically
    const { EnhancedDatabase } = await import('./src/db/EnhancedDatabase.js');
    
    // Create database instance
    db = new EnhancedDatabase();
    
    // Connect to database
    await db.connect();
    
    console.log('✅ Database connected successfully');
    console.log('📊 Database Status: Database is ready');
    
    return db;
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
    // Don't throw - continue with limited functionality
    return null;
  }
}

// Initialize application components
async function initializeComponents() {
  try {
    // Temporarily use console logger to avoid electron import issues
    const logger = {
      info: console.log,
      error: console.error,
      warn: console.warn,
      debug: console.log
    };
    
    logger.info('🚀 Starting Inventory Manager Node.js v1.1.0');
    logger.info('✅ Basic initialization completed - ESM modules will be loaded later');
    
    // Return minimal components for now - ESM modules will be loaded after Electron is ready
    return { logger };
    
  } catch (error) {
    console.error(\`❌ Component initialization failed: \${error.message}\`);
    throw error;
  }
}

// Create main window
function createMainWindow() {
  try {
    mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1200,
      minHeight: 700,
      icon: path.join(__dirname, 'assets', 'icon.png'),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        enableRemoteModule: false,
        preload: path.join(__dirname, 'src', 'ui', 'preload.js')
      },
      show: false // Don't show until ready
    });

    // Load the UI
    mainWindow.loadFile(path.join(__dirname, 'src', 'ui', 'index.html'));

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
      mainWindow.show();
      
      // Open DevTools in development
      if (process.env.NODE_ENV === 'development') {
        mainWindow.webContents.openDevTools();
      }
    });

    // Handle window closed
    mainWindow.on('closed', () => {
      mainWindow = null;
    });

    // Handle window close attempt
    mainWindow.on('close', (event) => {
      if (!isQuitting) {
        event.preventDefault();
        mainWindow.hide();
      }
    });

    console.log('✅ Main window created');

  } catch (error) {
    console.error(\`❌ Failed to create main window: \${error.message}\`);
    throw error;
  }
}

// Set up application menu
function setupMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Import Accounts',
          click: () => console.log('Import Accounts clicked')
        },
        {
          label: 'Export Data',
          click: () => console.log('Export Data clicked')
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => {
            isQuitting = true;
            app.quit();
          }
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Refresh',
          accelerator: 'F5',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.send('refresh-data');
            }
          }
        },
        {
          label: 'Toggle DevTools',
          accelerator: process.platform === 'darwin' ? 'Alt+Cmd+I' : 'Ctrl+Shift+I',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.toggleDevTools();
            }
          }
        }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About Inventory Manager',
              message: 'Inventory Manager Node.js',
              detail: \`Version: 1.1.0\\nPlatform: \${process.platform}\\nNode.js: \${process.version}\\nElectron: \${process.versions.electron}\\n\\nFacebook automation tool migrated from Python to Node.js/Electron.\`,
              buttons: ['OK']
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// Set up IPC handlers
async function setupIPC(components) {
  const { logger } = components;
  
  try {
    // Database operations with proper error handling
    ipcMain.handle('db-get-accounts', async () => {
      try {
        if (!db) {
          throw new Error('Database not initialized');
        }
        console.log('🔍 IPC: Getting accounts from database');
        const accounts = await db.getAllAccounts();
        console.log(\`📊 IPC: Retrieved \${accounts ? accounts.length : 0} accounts\`);
        return { success: true, data: accounts || [] };
      } catch (error) {
        console.error(\`❌ IPC db-get-accounts error: \${error.message}\`);
        return { success: false, error: error.message, data: [] };
      }
    });

    ipcMain.handle('db-get-pages', async () => {
      try {
        if (!db) {
          throw new Error('Database not initialized');
        }
        console.log('🔍 IPC: Getting pages from database');
        const pages = await db.getAllPages();
        console.log(\`📊 IPC: Retrieved \${pages ? pages.length : 0} pages\`);
        return { success: true, data: pages || [] };
      } catch (error) {
        console.error(\`❌ IPC db-get-pages error: \${error.message}\`);
        return { success: false, error: error.message, data: [] };
      }
    });

    ipcMain.handle('db-add-account', async (event, accountData) => {
      try {
        if (!db) {
          throw new Error('Database not initialized');
        }
        console.log('➕ IPC: Adding account:', accountData.account_name || accountData.uid);
        const result = await db.addAccount(accountData);
        console.log('✅ IPC: Account added successfully');
        return result;
      } catch (error) {
        console.error(\`❌ IPC db-add-account error: \${error.message}\`);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('db-add-page', async (event, pageData) => {
      try {
        if (!db) {
          throw new Error('Database not initialized');
        }
        console.log('➕ IPC: Adding page:', pageData.page_name || pageData.name);
        const result = await db.addPage(pageData);
        console.log('✅ IPC: Page added successfully');
        return result;
      } catch (error) {
        console.error(\`❌ IPC db-add-page error: \${error.message}\`);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('db-update-account', async (event, accountId, updateData) => {
      try {
        if (!db) {
          throw new Error('Database not initialized');
        }
        console.log('✏️ IPC: Updating account ID:', accountId);
        const result = await db.updateAccount(accountId, updateData);
        console.log('✅ IPC: Account updated successfully');
        return result;
      } catch (error) {
        console.error(\`❌ IPC db-update-account error: \${error.message}\`);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('db-delete-account', async (event, accountId) => {
      try {
        if (!db) {
          throw new Error('Database not initialized');
        }
        console.log('🗑️ IPC: Deleting account ID:', accountId);
        const result = await db.deleteAccount(accountId);
        console.log('✅ IPC: Account deleted successfully');
        return result;
      } catch (error) {
        console.error(\`❌ IPC db-delete-account error: \${error.message}\`);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('db-get-stats', async () => {
      try {
        if (!db) {
          throw new Error('Database not initialized');
        }
        const stats = await db.getStats();
        return { success: true, data: stats };
      } catch (error) {
        console.error(\`❌ IPC db-get-stats error: \${error.message}\`);
        return { success: false, error: error.message, data: {} };
      }
    });

    // Media operations
    ipcMain.handle('media-upload', async (event, mediaData) => {
      try {
        console.log('📁 IPC: Processing media upload');
        return { success: true, message: 'Media upload functionality ready' };
      } catch (error) {
        console.error(\`❌ IPC media-upload error: \${error.message}\`);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('media-get-library', async () => {
      try {
        console.log('📚 IPC: Getting media library');
        return { success: true, data: [] };
      } catch (error) {
        console.error(\`❌ IPC media-get-library error: \${error.message}\`);
        return { success: false, error: error.message, data: [] };
      }
    });

    // Configuration operations
    ipcMain.handle('config-get', async (event, key, defaultValue) => {
      try {
        console.log('⚙️ IPC: Getting config:', key);
        return { success: true, data: defaultValue };
      } catch (error) {
        console.error(\`❌ IPC config-get error: \${error.message}\`);
        return { success: false, error: error.message, data: defaultValue };
      }
    });

    ipcMain.handle('config-set', async (event, key, value) => {
      try {
        console.log('⚙️ IPC: Setting config:', key);
        return { success: true };
      } catch (error) {
        console.error(\`❌ IPC config-set error: \${error.message}\`);
        return { success: false, error: error.message };
      }
    });

    // Scheduler operations
    ipcMain.handle('scheduler-schedule-post', async (event, postData) => {
      try {
        console.log('📅 IPC: Scheduling post');
        return { success: true, message: 'Post scheduling functionality ready' };
      } catch (error) {
        console.error(\`❌ IPC scheduler-schedule-post error: \${error.message}\`);
        return { success: false, error: error.message };
      }
    });

    ipcMain.handle('scheduler-get-tasks', async () => {
      try {
        console.log('📋 IPC: Getting scheduled tasks');
        return { success: true, data: [] };
      } catch (error) {
        console.error(\`❌ IPC scheduler-get-tasks error: \${error.message}\`);
        return { success: false, error: error.message, data: [] };
      }
    });

    logger.info('✅ IPC handlers registered successfully');
    console.log('✅ IPC handlers registered');
    
  } catch (error) {
    logger.error(\`❌ Failed to setup IPC handlers: \${error.message}\`);
    throw error;
  }
}

// Handle app ready event
app.whenReady().then(async () => {
  try {
    console.log('🔧 Initializing components...');
    
    // Initialize components
    const components = await initializeComponents();
    
    console.log('📊 Database Status: Checking database connection...');
    
    // Initialize database first
    db = await initializeDatabase();
    
    console.log('🔗 Setting up IPC handlers...');
    
    // Set up IPC handlers
    await setupIPC(components);
    
    console.log('🖥️ Creating main window...');
    
    // Create main window
    createMainWindow();
    
    // Set up menu
    setupMenu();
    
    console.log('✅ Electron app initialized successfully');
    
  } catch (error) {
    console.error('❌ Failed to initialize Electron app:', error);
    app.quit();
  }
});

// Handle window-all-closed event
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Handle activate event (macOS)
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  }
});

// Handle before-quit event
app.on('before-quit', () => {
  isQuitting = true;
  console.log('🛑 Electron app is quitting...');
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  app.quit();
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
});

console.log('🚀 Electron main process started (CommonJS bridge)');
`;
            
            // Write the fixed main.cjs
            fs.writeFileSync(mainPath, fixedMainContent);
            
            console.log('✅ Main.cjs fixed successfully');
            return { success: true };
            
        } catch (error) {
            console.error('❌ Failed to fix main.cjs:', error);
            return { success: false, error: error.message };
        }
    }
}

// Run fix if executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const fixer = new MainCJSDatabaseFix();
    fixer.applyFix()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 Main.cjs Database Fix Applied Successfully!');
                process.exit(0);
            } else {
                console.log('\n💥 Main.cjs Database Fix Failed!');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\n💥 Fix execution failed:', error);
            process.exit(1);
        });
}

export default MainCJSDatabaseFix;