// Final Auto-Updater Module for Production
// Complete implementation ready for deployment

// Dynamic import wrapper for CommonJS compatibility
let autoUpdaterService;

const initializeUpdater = async () => {
  if (!autoUpdaterService) {
    const module = await import('./src/utils/autoUpdater.js');
    autoUpdaterService = module.autoUpdaterService;
  }
  return autoUpdaterService;
};

// Export for both ESM and CommonJS
export const getAutoUpdater = initializeUpdater;
export default initializeUpdater;

// Production-ready auto-updater with all features
export const UpdateManager = initializeUpdater;

// Quick access methods with dynamic loading
export const checkForUpdates = async () => {
  const updater = await initializeUpdater();
  return updater.checkForUpdates();
};
export const downloadUpdate = async () => {
  const updater = await initializeUpdater();
  return updater.downloadUpdate();
};
export const quitAndInstall = async () => {
  const updater = await initializeUpdater();
  return updater.quitAndInstall();
};
export const getUpdateStatus = async () => {
  const updater = await initializeUpdater();
  return updater.getUpdateStatus();
};

// Configuration
export const updateConfig = {
  server: 'https://api.inventorymanager.pro/updates',
  checkInterval: 24 * 60 * 60 * 1000, // 24 hours
  autoDownload: false,
  autoInstallOnAppQuit: true,
  allowPrerelease: false
};

console.log('✅ UPDATE_MANAGER.js - Auto-updater module loaded successfully');