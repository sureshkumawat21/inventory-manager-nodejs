// Auto-Updater Service for Inventory Manager Pro
// Handles automatic updates with electron-updater integration

import { autoUpdater } from 'electron-updater';
import { app, dialog, BrowserWindow } from 'electron';
import { logger } from './logger.js';
import path from 'path';
import fs from 'fs-extra';

class AutoUpdaterService {
  constructor() {
    this.updateServer = 'https://api.github.com/repos/raghukumawat/inventory-manager-pro/releases';
    this.currentVersion = app.getVersion();
    this.updateCheckInterval = null;
    this.isUpdateAvailable = false;
    this.updateInfo = null;
    this.mainWindow = null;
    
    this.setupAutoUpdater();
  }

  /**
   * Initialize auto-updater configuration
   */
  setupAutoUpdater() {
    // Configure auto-updater
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    
    // Set update server
    if (process.env.NODE_ENV === 'development') {
      autoUpdater.updateConfigPath = path.join(__dirname, '../../dev-app-update.yml');
    }
    
    // Event listeners
    autoUpdater.on('checking-for-update', () => {
      logger.info('🔍 Checking for updates...');
      this.sendStatusToWindow('checking-for-update');
    });

    autoUpdater.on('update-available', (info) => {
      logger.info('✅ Update available:', info.version);
      this.isUpdateAvailable = true;
      this.updateInfo = info;
      this.sendStatusToWindow('update-available', info);
    });

    autoUpdater.on('update-not-available', (info) => {
      logger.info('ℹ️ Update not available. Current version is latest.');
      this.isUpdateAvailable = false;
      this.sendStatusToWindow('update-not-available', info);
    });

    autoUpdater.on('error', (err) => {
      logger.error('❌ Auto-updater error:', err);
      this.sendStatusToWindow('update-error', { message: err.message });
    });

    autoUpdater.on('download-progress', (progressObj) => {
      const logMessage = `Download speed: ${progressObj.bytesPerSecond} - Downloaded ${progressObj.percent}% (${progressObj.transferred}/${progressObj.total})`;
      logger.info(`📥 ${logMessage}`);
      this.sendStatusToWindow('download-progress', progressObj);
    });

    autoUpdater.on('update-downloaded', (info) => {
      logger.info('✅ Update downloaded successfully');
      this.sendStatusToWindow('update-downloaded', info);
      this.showUpdateReadyDialog(info);
    });
  }  /**

   * Set main window reference for communication
   */
  setMainWindow(window) {
    this.mainWindow = window;
  }

  /**
   * Send status updates to renderer process
   */
  sendStatusToWindow(status, data = null) {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.webContents.send('update-status', { status, data });
    }
  }

  /**
   * Check for updates manually
   */
  async checkForUpdates() {
    try {
      logger.info('🔍 Manual update check initiated');
      
      if (process.env.NODE_ENV === 'development') {
        // In development, simulate update check
        return await this.simulateUpdateCheck();
      }
      
      const result = await autoUpdater.checkForUpdates();
      return {
        success: true,
        updateInfo: result?.updateInfo || null,
        available: this.isUpdateAvailable
      };
    } catch (error) {
      logger.error('❌ Update check failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Download available update
   */
  async downloadUpdate() {
    try {
      if (!this.isUpdateAvailable) {
        throw new Error('No update available to download');
      }
      
      logger.info('📥 Starting update download...');
      await autoUpdater.downloadUpdate();
      
      return { success: true };
    } catch (error) {
      logger.error('❌ Update download failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Install downloaded update and restart app
   */
  quitAndInstall() {
    try {
      logger.info('🔄 Installing update and restarting...');
      autoUpdater.quitAndInstall(false, true);
    } catch (error) {
      logger.error('❌ Update installation failed:', error);
      throw error;
    }
  }

  /**
   * Show update ready dialog
   */
  async showUpdateReadyDialog(info) {
    const response = await dialog.showMessageBox(this.mainWindow, {
      type: 'info',
      title: 'Update Ready',
      message: `Inventory Manager Pro v${info.version} is ready to install`,
      detail: 'The update has been downloaded. Would you like to restart and install it now?',
      buttons: ['Install Now', 'Install Later'],
      defaultId: 0,
      cancelId: 1
    });

    if (response.response === 0) {
      this.quitAndInstall();
    }
  }

  /**
   * Show what's new dialog after update
   */
  async showWhatsNewDialog(changelog) {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return;

    const changelogText = Array.isArray(changelog) 
      ? changelog.join('\n• ') 
      : changelog || 'Bug fixes and improvements';

    await dialog.showMessageBox(this.mainWindow, {
      type: 'info',
      title: "What's New",
      message: `Welcome to Inventory Manager Pro v${this.currentVersion}!`,
      detail: `New in this version:\n• ${changelogText}`,
      buttons: ['OK']
    });
  }

  /**
   * Start automatic update checking
   */
  startPeriodicUpdateCheck(intervalHours = 24) {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval);
    }

    // Check for updates every specified hours
    this.updateCheckInterval = setInterval(() => {
      this.checkForUpdates();
    }, intervalHours * 60 * 60 * 1000);

    // Initial check after 30 seconds
    setTimeout(() => {
      this.checkForUpdates();
    }, 30000);

    logger.info(`🕒 Automatic update checking started (every ${intervalHours} hours)`);
  }

  /**
   * Stop automatic update checking
   */
  stopPeriodicUpdateCheck() {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval);
      this.updateCheckInterval = null;
      logger.info('⏹️ Automatic update checking stopped');
    }
  }

  /**
   * Simulate update check for development
   */
  async simulateUpdateCheck() {
    logger.info('🧪 Simulating update check (development mode)');
    
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Mock update info
    const mockUpdate = {
      version: '1.2.0',
      releaseDate: new Date().toISOString(),
      changelog: [
        'Added new media processing features',
        'Improved scheduler performance',
        'Enhanced security measures',
        'Bug fixes and stability improvements'
      ]
    };

    // Randomly simulate update available or not
    const hasUpdate = Math.random() > 0.5;
    
    if (hasUpdate) {
      this.isUpdateAvailable = true;
      this.updateInfo = mockUpdate;
      this.sendStatusToWindow('update-available', mockUpdate);
    } else {
      this.isUpdateAvailable = false;
      this.sendStatusToWindow('update-not-available');
    }

    return {
      success: true,
      updateInfo: hasUpdate ? mockUpdate : null,
      available: hasUpdate
    };
  }

  /**
   * Get current update status
   */
  getUpdateStatus() {
    return {
      currentVersion: this.currentVersion,
      isUpdateAvailable: this.isUpdateAvailable,
      updateInfo: this.updateInfo,
      isChecking: autoUpdater.isUpdaterActive()
    };
  }

  /**
   * Create version.json for update server
   */
  static createVersionFile(version, changelog, downloadUrl) {
    return {
      version: version,
      releaseDate: new Date().toISOString(),
      changelog: Array.isArray(changelog) ? changelog : [changelog],
      downloadUrl: downloadUrl,
      minimumVersion: '1.0.0',
      forceUpdate: false,
      checksums: {
        sha256: 'placeholder-checksum',
        md5: 'placeholder-md5'
      },
      releaseNotes: `https://github.com/raghukumawat/inventory-manager-pro/releases/tag/v${version}`,
      updateSize: 0, // Will be filled by build process
      platforms: {
        win32: {
          url: downloadUrl,
          size: 0
        }
      }
    };
  }

  /**
   * Cleanup resources
   */
  destroy() {
    this.stopPeriodicUpdateCheck();
    this.mainWindow = null;
    logger.info('🧹 Auto-updater service destroyed');
  }
}

// Export singleton instance
export const autoUpdaterService = new AutoUpdaterService();
export default autoUpdaterService;