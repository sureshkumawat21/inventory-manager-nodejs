// Migrated from: utils/secure_data_manager.py, utils/key_manager.py
// Secure data encryption/decryption with AES-256-GCM

import crypto from 'crypto';
import fs from 'fs-extra';
import path from 'path';
import { logger } from './logger.js';
import { pathManager } from './pathManager.cjs';

class SecureDataManager {
  constructor() {
    this.algorithm = 'aes-256-gcm';
    this.keyLength = 32; // 256 bits
    this.ivLength = 16;  // 128 bits
    this.tagLength = 16; // 128 bits
    this.key = null;
    this.keyPath = null; // ✅ FIXED BUG-016: Will be set in initialize(), not hardcoded
  }

  async initialize() {
    try {
      // Update key path if path manager is available
      this.updateKeyPath();
      
      await this.loadOrCreateKey();
      logger.info('✅ Secure data manager initialized');
      return true;
    } catch (error) {
      logger.error(`❌ Failed to initialize secure data manager: ${error.message}`);
      throw error;
    }
  }

  /**
   * Update key path using path manager if available
   */
  updateKeyPath() {
    try {
      if (pathManager.initialized) {
        this.keyPath = pathManager.get('encryptionKey');
      }
    } catch (error) {
      // Path manager not available, use fallback path
      logger.debug('Using fallback encryption key path');
    }
  }

  async loadOrCreateKey() {
    try {
      // ✅ FIXED BUG-016: Validate keyPath exists before use
      if (!this.keyPath) {
        throw new Error('Encryption key path not set. Call initialize() first.');
      }

      // Try to load existing key
      if (await fs.pathExists(this.keyPath)) {
        logger.info(`🔑 Loading encryption key from: ${this.keyPath}`);
        const keyData = await fs.readJson(this.keyPath);
        if (keyData.key) {
          // Convert from base64 if needed
          this.key = Buffer.isBuffer(keyData.key) ? keyData.key : Buffer.from(keyData.key, 'base64');
          logger.info('✅ Loaded existing encryption key');
          return;
        } else {
          logger.warn('⚠️ Encryption key file exists but key is missing. Creating new key.');
        }
      }

      // Create new key if none exists
      logger.info('🔐 Creating new encryption key...');
      this.key = crypto.randomBytes(this.keyLength);

      // ✅ FIXED BUG-016: Ensure directory exists before writing
      const keyDir = path.dirname(this.keyPath);
      await fs.ensureDir(keyDir);

      // Save key with proper error handling
      await fs.writeJson(this.keyPath, {
        key: this.key.toString('base64'),
        algorithm: this.algorithm,
        created: new Date().toISOString()
      }, { spaces: 2 });

      // Verify the key was written correctly
      if (!await fs.pathExists(this.keyPath)) {
        throw new Error('Failed to create encryption key file');
      }

      logger.info(`✅ Created new encryption key at: ${this.keyPath}`);
    } catch (error) {
      logger.error(`❌ Key management error: ${error.message}`);
      logger.error(`❌ Key path: ${this.keyPath}`);
      throw new Error(`Failed to initialize encryption key: ${error.message}`);
    }
  }

  /**
   * Encrypt text data
   * @param {string} text - Text to encrypt
   * @returns {string} - Base64 encoded encrypted data
   */
  encrypt(text) {
    if (!text || typeof text !== 'string') {
      return null;
    }

    if (!this.key) {
      throw new Error('Encryption key not initialized');
    }

    try {
      const iv = crypto.randomBytes(this.ivLength);
      const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
      cipher.setAAD(Buffer.from('inventory-manager', 'utf8'));

      let encrypted = cipher.update(text, 'utf8');
      encrypted = Buffer.concat([encrypted, cipher.final()]);
      
      const tag = cipher.getAuthTag();

      // Combine IV + encrypted data + tag
      const combined = Buffer.concat([iv, encrypted, tag]);
      
      return combined.toString('base64');
    } catch (error) {
      logger.error(`❌ Encryption error: ${error.message}`);
      throw new Error('Encryption failed');
    }
  }

  /**
   * Decrypt text data
   * @param {string} encryptedData - Base64 encoded encrypted data
   * @returns {string} - Decrypted text
   */
  decrypt(encryptedData) {
    if (!encryptedData || typeof encryptedData !== 'string') {
      return null;
    }

    if (!this.key) {
      throw new Error('Encryption key not initialized');
    }

    try {
      // Handle different encryption formats
      if (encryptedData.startsWith('gAAAAAB')) {
        // This looks like Fernet encryption from Python
        logger.warn('⚠️ Detected Fernet encrypted data - attempting migration');
        return this.migrateFernetData(encryptedData);
      }

      const combined = Buffer.from(encryptedData, 'base64');
      
      // Check if data is long enough
      if (combined.length < (this.ivLength + this.tagLength)) {
        logger.warn('⚠️ Encrypted data too short, might be plain text');
        return encryptedData; // Return as-is if not encrypted
      }
      
      // Extract components
      const iv = combined.slice(0, this.ivLength);
      const tag = combined.slice(-this.tagLength);
      const encrypted = combined.slice(this.ivLength, -this.tagLength);

      const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
      decipher.setAAD(Buffer.from('inventory-manager', 'utf8'));
      decipher.setAuthTag(tag);

      let decrypted = decipher.update(encrypted);
      decrypted = Buffer.concat([decrypted, decipher.final()]);

      return decrypted.toString('utf8');
    } catch (error) {
      logger.error(`❌ Decryption error: ${error.message}`);
      logger.warn('⚠️ Attempting to return data as plain text');
      return encryptedData; // Return original if decryption fails
    }
  }

  /**
   * Hash text (one-way, for password verification)
   * @param {string} text - Text to hash
   * @returns {string} - Hashed text (hex)
   */
  hash(text) {
    if (!text) return null;
    
    try {
      return crypto.createHash('sha256').update(text).digest('hex');
    } catch (error) {
      logger.error(`❌ Hashing error: ${error.message}`);
      throw new Error('Hashing failed');
    }
  }

  /**
   * Migrate from Python Fernet encryption (if needed)
   * @param {string} fernetData - Fernet encrypted data
   * @returns {string} - AES-256-GCM encrypted data
   */
  migrateFernetData(fernetData) {
    // TODO: Implement Fernet decryption if needed
    // For now, return as-is and log migration needed
    logger.warn('⚠️ Fernet data migration not implemented - manual re-encryption required');
    return fernetData;
  }

  /**
   * Generate secure random string
   * @param {number} length - Length of random string
   * @returns {string} - Random string
   */
  generateRandomString(length = 32) {
    return crypto.randomBytes(length).toString('hex');
  }

  /**
   * Verify if data is encrypted by this system
   * @param {string} data - Data to check
   * @returns {boolean} - True if appears to be encrypted
   */
  isEncrypted(data) {
    if (!data || typeof data !== 'string') return false;
    
    try {
      // Try to decode as base64
      const decoded = Buffer.from(data, 'base64');
      // Should be at least IV + tag length
      return decoded.length >= (this.ivLength + this.tagLength);
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const secureData = new SecureDataManager();
export default secureData;