/**
 * mainWindow.js - Electron Main Window
 * Migrated from: ui/main_window.py
 *
 * Purpose: Electron window for desktop UI (simplified version)
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const logger = require('../utils/logger');
const db = require('../db/db');

class MainWindowManager {
  constructor() {
    this.mainWindow = null;
  }

  /**
   * Create main window
   */
  createWindow() {
    this.mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      title: 'Inventory Manager - Node.js Edition',
      autoHideMenuBar: true,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        preload: path.join(__dirname, 'preload.js')
      },
      icon: path.join(__dirname, '..', '..', 'icons', 'app.ico')
    });

    // Load HTML
    this.mainWindow.loadFile(path.join(__dirname, 'index.html'));

    // Open DevTools in development
    if (process.env.NODE_ENV === 'development') {
      this.mainWindow.webContents.openDevTools();
    }

    this.mainWindow.on('closed', () => {
      this.mainWindow = null;
    });

    logger.info('✓ Main window created');
  }

  /**
   * Send message to renderer
   * @param {string} channel - IPC channel
   * @param {*} data - Data to send
   */
  send(channel, data) {
    if (this.mainWindow) {
      this.mainWindow.webContents.send(channel, data);
    }
  }

  /**
   * Get window instance
   * @returns {BrowserWindow|null}
   */
  getWindow() {
    return this.mainWindow;
  }
}

// Singleton instance
const mainWindowManager = new MainWindowManager();

// Initialize Electron app
function initializeElectronApp() {
  app.whenReady().then(() => {
    mainWindowManager.createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindowManager.createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  // IPC handlers
  ipcMain.handle('get-accounts', async () => {
    const db = require('../db/db');
    return db.getAllAccounts();
  });

  ipcMain.handle('get-pages', async () => {
    const db = require('../db/db');
    return db.getAllPages();
  });

  ipcMain.handle('get-stats', async () => {
    const db = require('../db/db');
    return db.getStats();
  });
}

module.exports = { mainWindowManager, initializeElectronApp };
