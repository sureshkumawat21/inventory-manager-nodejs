// Migrated from: Python 2FA handling in login_automator.py
// TOTP (Time-based One-Time Password) generator using otplib

import { authenticator } from 'otplib';
import { logger } from './logger.js';

class TOTPHandler {
  /**
   * Generate TOTP code from secret
   * @param {string} secret - Base32 encoded 2FA secret
   * @returns {string|null} - 6-digit TOTP code or null
   */
  static generateCode(secret) {
    try {
      if (!secret || secret.length < 16) {
        logger.error('Invalid 2FA secret length');
        return null;
      }

      // Clean secret (remove spaces, dashes, convert to uppercase)
      const cleanSecret = secret.replace(/[\s-]/g, '').toUpperCase();

      // Check if near end of 30-second window
      const timeRemaining = 30 - (Math.floor(Date.now() / 1000) % 30);
      if (timeRemaining < 5) {
        logger.warn(`⚠️ TOTP code expires in ${timeRemaining}s - consider waiting for next cycle`);
      }

      // Generate TOTP code
      const code = authenticator.generate(cleanSecret);

      logger.info(`✓ Generated TOTP code: ${code}`);
      return code;
    } catch (error) {
      logger.error(`❌ TOTP generation failed: ${error.message}`);
      return null;
    }
  }

  /**
   * Verify a TOTP code
   * @param {string} secret - Base32 encoded 2FA secret
   * @param {string} code - 6-digit code to verify
   * @returns {boolean} - True if code is valid
   */
  static verifyCode(secret, code) {
    try {
      const cleanSecret = secret.replace(/[\s-]/g, '').toUpperCase();
      return authenticator.verify({ token: code, secret: cleanSecret });
    } catch (error) {
      logger.error(`❌ TOTP verification failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Get time remaining until next TOTP code
   * @returns {number} - Seconds remaining
   */
  static getTimeRemaining() {
    return 30 - (Math.floor(Date.now() / 1000) % 30);
  }

  /**
   * Wait for next TOTP cycle if current code is about to expire
   * @param {number} threshold - Minimum seconds remaining (default: 5)
   * @returns {Promise<void>}
   */
  static async waitForNextCycle(threshold = 5) {
    const remaining = this.getTimeRemaining();
    if (remaining < threshold) {
      const waitTime = remaining * 1000;
      logger.info(`⏳ Waiting ${remaining}s for next TOTP cycle...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }

  /**
   * Generate multiple codes for testing/backup
   * @param {string} secret - Base32 encoded 2FA secret
   * @param {number} count - Number of codes to generate (default: 3)
   * @returns {string[]} - Array of TOTP codes
   */
  static generateMultipleCodes(secret, count = 3) {
    const codes = [];
    const currentTime = Math.floor(Date.now() / 1000);
    
    try {
      const cleanSecret = secret.replace(/[\s-]/g, '').toUpperCase();
      
      for (let i = 0; i < count; i++) {
        const timeStep = currentTime + (i * 30);
        const code = authenticator.generate(cleanSecret, timeStep);
        codes.push(code);
      }
      
      return codes;
    } catch (error) {
      logger.error(`❌ Multiple TOTP generation failed: ${error.message}`);
      return [];
    }
  }

  /**
   * Validate secret format
   * @param {string} secret - Secret to validate
   * @returns {boolean} - True if secret appears valid
   */
  static isValidSecret(secret) {
    if (!secret || typeof secret !== 'string') {
      return false;
    }

    // Clean and check length
    const cleanSecret = secret.replace(/[\s-]/g, '').toUpperCase();
    
    // Base32 should be at least 16 characters and only contain A-Z, 2-7
    const base32Regex = /^[A-Z2-7]{16,}$/;
    return base32Regex.test(cleanSecret);
  }

  /**
   * Format secret for display (with spaces every 4 characters)
   * @param {string} secret - Secret to format
   * @returns {string} - Formatted secret
   */
  static formatSecret(secret) {
    if (!secret) return '';
    
    const cleanSecret = secret.replace(/[\s-]/g, '').toUpperCase();
    return cleanSecret.replace(/(.{4})/g, '$1 ').trim();
  }
}

export { TOTPHandler };
export default TOTPHandler;