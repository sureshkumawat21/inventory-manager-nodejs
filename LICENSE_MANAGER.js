// Final License Manager Module for Production
// Complete implementation ready for deployment

// Dynamic import wrapper for CommonJS compatibility
let licenseManager;

const initializeLicense = async () => {
  if (!licenseManager) {
    const module = await import('./src/utils/licenseManager.js');
    licenseManager = module.licenseManager;
  }
  return licenseManager;
};

// Export for both ESM and CommonJS
export const getLicenseManager = initializeLicense;
export default initializeLicense;

// Production-ready license manager with all features
export const LicenseManager = initializeLicense;

// Quick access methods with dynamic loading
export const validateLicense = async () => {
  const license = await initializeLicense();
  return license.validateLicense();
};
export const getLicenseStatus = async () => {
  const license = await initializeLicense();
  return license.getLicenseStatus();
};
export const deactivateDevice = async () => {
  const license = await initializeLicense();
  return license.deactivateDevice();
};
export const isFeatureEnabled = async (feature) => {
  const license = await initializeLicense();
  return license.isFeatureEnabled(feature);
};
export const getRemainingGraceDays = async () => {
  const license = await initializeLicense();
  return license.getRemainingGraceDays();
};

// Configuration
export const licenseConfig = {
  server: 'https://api.inventorymanager.pro/license',
  gracePeriodDays: 7,
  offlineMode: true,
  deviceActivation: true,
  encryptionEnabled: true
};

console.log('✅ LICENSE_MANAGER.js - License manager module loaded successfully');