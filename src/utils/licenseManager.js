// License Manager for Inventory Manager Pro
// Handles license validation, offline grace period, and device management

import { app } from 'electron';
import jwt from 'jsonwebtoken';
import { machineId } from 'node-machine-id';
import path from 'path';
import fs from 'fs-extra';
import { logger } from './logger.js';
import { config } from './config.js';

class LicenseManager {
  constructor() {
    this.gracePeriodDays = 7;
    this.licenseFile = path.join(app.getPath('userData'), 'license.dat');
    this.deviceFile = path.join(app.getPath('userData'), 'device.dat');
    this.secretKey = 'inventory-manager-pro-license-key-2024';
    this.licenseServer = 'https://api.inventorymanager.pro/license';
    
    this.currentLicense = null;
    this.deviceId = null;
    this.isOfflineMode = false;
    this.gracePeriodStart = null;
  }

  /**
   * Initialize license manager
   */
  async initialize() {
    try {
      logger.info('🔐 Initializing License Manager...');
      
      // Get or create device ID
      this.deviceId = await this.getOrCreateDeviceId();
      
      // Load cached license
      await this.loadCachedLicense();
      
      // Validate license
      const validation = await this.validateLicense();
      
      if (validation.valid) {
        logger.info('✅ License validation successful');
      } else {
        logger.warn(`⚠️ License validation failed: ${validation.reason}`);
      }
      
      return validation;
      
    } catch (error) {
      logger.error(`❌ License Manager initialization failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get or create unique device ID
   */
  async getOrCreateDeviceId() {
    try {
      // Try to load existing device ID
      if (await fs.pathExists(this.deviceFile)) {
        const deviceData = await fs.readJson(this.deviceFile);
        if (deviceData.deviceId) {
          return deviceData.deviceId;
        }
      }
      
      // Generate new device ID based on machine ID
      const machineIdValue = await machineId();
      const deviceId = this.generateDeviceFingerprint(machineIdValue);
      
      // Save device ID
      await fs.writeJson(this.deviceFile, {
        deviceId: deviceId,
        machineId: machineIdValue,
        createdAt: new Date().toISOString(),
        platform: process.platform,
        arch: process.arch
      });
      
      logger.info(`🆔 Device ID created: ${deviceId.substring(0, 8)}...`);
      return deviceId;
      
    } catch (error) {
      logger.error(`❌ Failed to get device ID: ${error.message}`);
      // Fallback to random ID
      return this.generateDeviceFingerprint(Date.now().toString());
    }
  }

  /**
   * Generate device fingerprint
   */
  generateDeviceFingerprint(machineId) {
    const crypto = require('crypto');
    return crypto
      .createHash('sha256')
      .update(machineId + this.secretKey)
      .digest('hex');
  }

  /**
   * Load cached license from file
   */
  async loadCachedLicense() {
    try {
      if (await fs.pathExists(this.licenseFile)) {
        const licenseData = await fs.readFile(this.licenseFile, 'utf8');
        const decryptedData = this.decryptLicenseData(licenseData);
        
        if (decryptedData) {
          this.currentLicense = decryptedData;
          this.gracePeriodStart = decryptedData.gracePeriodStart ? 
            new Date(decryptedData.gracePeriodStart) : null;
          
          logger.info('📄 Cached license loaded');
          return true;
        }
      }
      
      return false;
      
    } catch (error) {
      logger.error(`❌ Failed to load cached license: ${error.message}`);
      return false;
    }
  }

  /**
   * Save license to cache
   */
  async saveLicenseCache(licenseData) {
    try {
      const encryptedData = this.encryptLicenseData(licenseData);
      await fs.writeFile(this.licenseFile, encryptedData);
      
      this.currentLicense = licenseData;
      logger.info('💾 License cached successfully');
      
    } catch (error) {
      logger.error(`❌ Failed to save license cache: ${error.message}`);
    }
  }

  /**
   * Encrypt license data for storage
   */
  encryptLicenseData(data) {
    try {
      const crypto = require('crypto');
      const cipher = crypto.createCipher('aes-256-cbc', this.secretKey);
      let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
      encrypted += cipher.final('hex');
      return encrypted;
    } catch (error) {
      logger.error(`❌ License encryption failed: ${error.message}`);
      return null;
    }
  }

  /**
   * Decrypt license data from storage
   */
  decryptLicenseData(encryptedData) {
    try {
      const crypto = require('crypto');
      const decipher = crypto.createDecipher('aes-256-cbc', this.secretKey);
      let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return JSON.parse(decrypted);
    } catch (error) {
      logger.error(`❌ License decryption failed: ${error.message}`);
      return null;
    }
  }

  /**
   * Validate license online or offline
   */
  async validateLicense() {
    try {
      // Try online validation first
      const onlineValidation = await this.validateLicenseOnline();
      
      if (onlineValidation.success) {
        this.isOfflineMode = false;
        this.gracePeriodStart = null;
        
        // Save valid license to cache
        await this.saveLicenseCache({
          ...onlineValidation.licenseData,
          lastValidation: new Date().toISOString(),
          gracePeriodStart: null
        });
        
        return {
          valid: true,
          online: true,
          licenseData: onlineValidation.licenseData
        };
      }
      
      // Online validation failed, try offline validation
      return await this.validateLicenseOffline();
      
    } catch (error) {
      logger.error(`❌ License validation error: ${error.message}`);
      return {
        valid: false,
        reason: 'validation_error',
        error: error.message
      };
    }
  }

  /**
   * Validate license online
   */
  async validateLicenseOnline() {
    try {
      // In development mode, simulate online validation
      if (process.env.NODE_ENV === 'development') {
        return this.simulateOnlineValidation();
      }
      
      // Make request to license server
      const response = await fetch(`${this.licenseServer}/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          deviceId: this.deviceId,
          version: app.getVersion(),
          platform: process.platform
        }),
        timeout: 10000 // 10 second timeout
      });
      
      if (!response.ok) {
        throw new Error(`License server error: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.valid) {
        return {
          success: true,
          licenseData: {
            deviceId: this.deviceId,
            licenseKey: data.licenseKey,
            expirationDate: data.expirationDate,
            features: data.features || {},
            lastValidation: new Date().toISOString()
          }
        };
      } else {
        return {
          success: false,
          reason: data.reason || 'invalid_license'
        };
      }
      
    } catch (error) {
      logger.warn(`⚠️ Online license validation failed: ${error.message}`);
      return {
        success: false,
        reason: 'network_error',
        error: error.message
      };
    }
  }

  /**
   * Validate license offline using cached data
   */
  async validateLicenseOffline() {
    try {
      if (!this.currentLicense) {
        return {
          valid: false,
          reason: 'no_cached_license'
        };
      }
      
      const now = new Date();
      const lastValidation = new Date(this.currentLicense.lastValidation);
      const daysSinceValidation = Math.floor((now - lastValidation) / (1000 * 60 * 60 * 24));
      
      // Check if within grace period
      if (daysSinceValidation <= this.gracePeriodDays) {
        // Start grace period if not already started
        if (!this.gracePeriodStart) {
          this.gracePeriodStart = now;
          this.currentLicense.gracePeriodStart = now.toISOString();
          await this.saveLicenseCache(this.currentLicense);
        }
        
        this.isOfflineMode = true;
        const remainingDays = this.gracePeriodDays - daysSinceValidation;
        
        logger.info(`🔒 Offline mode active: ${remainingDays} days remaining`);
        
        return {
          valid: true,
          online: false,
          offline: true,
          gracePeriod: true,
          remainingDays: remainingDays,
          licenseData: this.currentLicense
        };
      } else {
        // Grace period expired
        return {
          valid: false,
          reason: 'grace_period_expired',
          expiredDays: daysSinceValidation - this.gracePeriodDays
        };
      }
      
    } catch (error) {
      logger.error(`❌ Offline license validation failed: ${error.message}`);
      return {
        valid: false,
        reason: 'offline_validation_error',
        error: error.message
      };
    }
  }

  /**
   * Simulate online validation for development
   */
  simulateOnlineValidation() {
    logger.info('🧪 Simulating online license validation (development mode)');
    
    // Simulate network delay
    return new Promise((resolve) => {
      setTimeout(() => {
        // Randomly simulate success or failure
        const isValid = Math.random() > 0.2; // 80% success rate
        
        if (isValid) {
          resolve({
            success: true,
            licenseData: {
              deviceId: this.deviceId,
              licenseKey: 'dev-license-key',
              expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
              features: {
                mediaManager: true,
                scheduler: true,
                multiAccount: true,
                autoUpdater: true
              },
              lastValidation: new Date().toISOString()
            }
          });
        } else {
          resolve({
            success: false,
            reason: 'simulated_failure'
          });
        }
      }, 1000);
    });
  }

  /**
   * Deactivate device and clear license cache
   */
  async deactivateDevice() {
    try {
      logger.info('🚫 Deactivating device...');
      
      // Try to notify server about deactivation
      try {
        if (process.env.NODE_ENV !== 'development') {
          await fetch(`${this.licenseServer}/deactivate`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              deviceId: this.deviceId
            }),
            timeout: 5000
          });
        }
      } catch (error) {
        logger.warn(`⚠️ Failed to notify server about deactivation: ${error.message}`);
      }
      
      // Clear local license cache
      if (await fs.pathExists(this.licenseFile)) {
        await fs.remove(this.licenseFile);
      }
      
      // Clear device file
      if (await fs.pathExists(this.deviceFile)) {
        await fs.remove(this.deviceFile);
      }
      
      // Reset state
      this.currentLicense = null;
      this.isOfflineMode = false;
      this.gracePeriodStart = null;
      
      logger.info('✅ Device deactivated successfully');
      
      return { success: true };
      
    } catch (error) {
      logger.error(`❌ Device deactivation failed: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get current license status
   */
  getLicenseStatus() {
    return {
      isValid: this.currentLicense !== null,
      isOnline: !this.isOfflineMode,
      isOfflineMode: this.isOfflineMode,
      gracePeriodActive: this.gracePeriodStart !== null,
      gracePeriodStart: this.gracePeriodStart,
      remainingDays: this.getRemainingGraceDays(),
      deviceId: this.deviceId,
      features: this.currentLicense?.features || {},
      lastValidation: this.currentLicense?.lastValidation
    };
  }

  /**
   * Get remaining grace period days
   */
  getRemainingGraceDays() {
    if (!this.gracePeriodStart) return this.gracePeriodDays;
    
    const now = new Date();
    const daysSinceStart = Math.floor((now - this.gracePeriodStart) / (1000 * 60 * 60 * 24));
    return Math.max(0, this.gracePeriodDays - daysSinceStart);
  }

  /**
   * Check if feature is enabled
   */
  isFeatureEnabled(featureName) {
    if (!this.currentLicense) return false;
    return this.currentLicense.features?.[featureName] === true;
  }

  /**
   * Cleanup resources
   */
  destroy() {
    this.currentLicense = null;
    this.deviceId = null;
    logger.info('🧹 License Manager destroyed');
  }
}

// Export singleton instance
export const licenseManager = new LicenseManager();
export default licenseManager;