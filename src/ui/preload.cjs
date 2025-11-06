
// Fixed Preload Script
const { contextBridge, ipcRenderer } = require('electron');

// Use console for logging in CommonJS preload script
const logger = {
  info: console.log,
  error: console.error,
  warn: console.warn,
  debug: console.log
};

logger.info('✅ Preload script loaded successfully');

// Expose safe API to renderer
contextBridge.exposeInMainWorld('electronAPI', {
    // Database operations
    getAccounts: () => ipcRenderer.invoke('db-get-accounts'),
    addAccount: (account) => ipcRenderer.invoke('db-add-account', account),
    updateAccount: (id, account) => ipcRenderer.invoke('db-update-account', id, account),
    deleteAccount: (id) => ipcRenderer.invoke('db-delete-account', id),
    
    getPages: () => ipcRenderer.invoke('db-get-pages'),
    addPage: (page) => ipcRenderer.invoke('db-add-page', page),
    updatePage: (id, page) => ipcRenderer.invoke('db-update-page', id, page),
    deletePage: (id) => ipcRenderer.invoke('db-delete-page', id),
    
    // Stats operations
    getStats: () => ipcRenderer.invoke('db-get-stats'),
    
    // Media operations
    uploadMedia: (files) => ipcRenderer.invoke('media-upload', files),
    getMediaLibrary: () => ipcRenderer.invoke('media-get-library'),
    
    // Scheduler operations
    schedulePost: (post) => ipcRenderer.invoke('scheduler-schedule-post', post),
    getTasks: () => ipcRenderer.invoke('scheduler-get-tasks'),

    // ✅ NEW: Page extraction operations
    extractPages: ({ accountId }) => ipcRenderer.invoke('extract-pages', { accountId }),
    extractPagesBulk: ({ accountIds }) => ipcRenderer.invoke('extract-pages-bulk', { accountIds }),

    // ✅ NEW: Page extraction progress listener
    onPageExtractionProgress: (callback) => {
        ipcRenderer.on('page-extraction-progress', (event, data) => callback(data));
    },

    // Configuration
    getConfig: (key) => ipcRenderer.invoke('config-get', key),
    setConfig: (key, value) => ipcRenderer.invoke('config-set', key, value),

    // ✅ NEW: CAPTCHA operations
    getCaptchaSettings: () => ipcRenderer.invoke('captcha-get-settings'),
    saveCaptchaSettings: (settings) => ipcRenderer.invoke('captcha-save-settings', settings),
    testCaptchaConnection: () => ipcRenderer.invoke('captcha-test-connection'),

    // ✅ NEW: Anti-Detection operations
    getAntiDetectionConfig: () => ipcRenderer.invoke('get-anti-detection-config'),
    updateAntiDetectionConfig: (config) => ipcRenderer.invoke('update-anti-detection-config', config),
    testAntiDetectionFeatures: () => ipcRenderer.invoke('test-anti-detection-features'),
    getAntiDetectionStatus: () => ipcRenderer.invoke('get-anti-detection-status'),

    // Utility
    showMessageBox: (options) => ipcRenderer.invoke('show-message-box', options),
    openExternal: (url) => ipcRenderer.invoke('open-external', url)
});

// Log successful preload
window.addEventListener('DOMContentLoaded', () => {
    logger.info('✅ Preload script: DOM loaded, electronAPI available');
});
