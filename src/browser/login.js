// Migrated from: automation/login_automator.py, automation/auto_login_manager.py
// Facebook login automation with cookie restoration and 2FA support

import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';
import { TOTPHandler } from '../utils/totp.js';
import { browserManager } from './browserManager.js';
import { getCaptchaSolver } from '../utils/captchaSolver.js';

class LoginAutomator {
  constructor() {
    this.facebookUrls = {
      'www': 'https://www.facebook.com',
      'm.fb': 'https://m.facebook.com',
      'mbasic': 'https://mbasic.facebook.com'
    };
  }

  /**
   * Execute complete login flow for account
   * @param {Object} accountData - Account information
   * @param {Object} options - Login options
   * @returns {Object} - Login result
   */
  async login(accountData, options = {}) {
    const startTime = Date.now();
    let browserSession = null;
    
    try {
      logger.info(`🔐 Starting login for account: ${accountData.account_name || accountData.uid}`);
      
      // Launch browser with extended timeout for login
      const browserOptions = {
        timeout: 60000, // 60 second timeout for login
        ...options
      };
      
      browserSession = await browserManager.launchAccountBrowser(accountData, browserOptions);
      if (!browserSession.success) {
        return {
          success: false,
          message: `Browser launch failed: ${browserSession.error}`,
          cookies: null,
          loginTime: Date.now() - startTime
        };
      }

      const { page } = browserSession;
      
      // Determine login method
      const loginType = config.getLoginType();
      let loginResult = null;

      if (loginType === 'cookies_then_credentials') {
        // Try cookies first, fall back to credentials
        loginResult = await this.attemptCookieLogin(page, accountData);
        
        if (!loginResult.success) {
          logger.info('Cookie login failed, trying credentials...');
          loginResult = await this.attemptCredentialLogin(page, accountData);
          if (loginResult.success) {
            loginResult.method = 'credentials';
          }
        } else {
          loginResult.method = 'cookies';
        }
      } else if (loginType === 'uid_pass') {
        // Only use credentials
        loginResult = await this.attemptCredentialLogin(page, accountData);
        if (loginResult.success) {
          loginResult.method = 'credentials';
        }
      } else {
        // Default to cookie login
        loginResult = await this.attemptCookieLogin(page, accountData);
        if (loginResult.success) {
          loginResult.method = 'cookies';
        }
      }

      // Verify login success
      const isLoggedIn = await this.verifyLoginSuccess(page);
      
      if (isLoggedIn) {
        // Save cookies if auto-retrieve is enabled
        let finalCookies = null;
        if (config.get('general_config.login.auto_retrieve_cookies', true)) {
          finalCookies = await browserManager.saveCookies(page);
          
          // ✅ FIXED BUG-014: Update last interaction time with proper async handling
          if (finalCookies) {
            try {
              const { db } = await import('../db/db.js');
              const updateResult = await db.updateAccountCookies(accountData.account_id, finalCookies);
              if (updateResult.success) {
                logger.info(`💾 Cookies saved to database for ${accountData.account_name || accountData.uid}`);
              } else {
                logger.warn(`⚠️ Failed to save cookies to database: ${updateResult.error}`);
              }
            } catch (dbError) {
              logger.warn(`⚠️ Database update error: ${dbError.message}`);
            }
          }
        }

        const loginTime = Date.now() - startTime;
        logger.info(`✅ Login successful for ${accountData.account_name || accountData.uid} (${loginTime}ms)`);
        
        return {
          success: true,
          message: 'Login successful',
          cookies: finalCookies,
          loginTime,
          sessionId: browserSession.sessionId,
          loginMethod: loginResult.method || 'unknown'
        };
      } else {
        return {
          success: false,
          message: loginResult.message || 'Login verification failed',
          cookies: null,
          loginTime: Date.now() - startTime
        };
      }

    } catch (error) {
      logger.error(`❌ Login error for ${accountData.account_name || accountData.uid}: ${error.message}`);
      
      return {
        success: false,
        message: `Login error: ${error.message}`,
        cookies: null,
        loginTime: Date.now() - startTime
      };
    } finally {
      // Close browser if configured to do so
      if (browserSession && config.get('general_config.login.close_after_login', true)) {
        await browserManager.closeSession(browserSession.sessionId);
      }
    }
  }

  /**
   * Attempt login using saved cookies
   * @param {Object} page - Playwright page
   * @param {Object} accountData - Account data
   * @returns {Object} - Login attempt result
   */
  async attemptCookieLogin(page, accountData) {
    try {
      if (!accountData.cookies) {
        return { success: false, message: 'No cookies available' };
      }

      logger.info('🍪 Attempting cookie login...');
      
      // Cookies should already be loaded by browserManager
      // Navigate to Facebook and check if logged in
      const facebookUrl = this.getFacebookUrl(accountData);
      await page.goto(facebookUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
      
      // Wait a moment for page to load
      await page.waitForTimeout(3000);
      
      // Check if we're logged in by looking for profile elements
      const isLoggedIn = await this.checkLoginStatus(page);
      
      if (isLoggedIn) {
        logger.info('✅ Cookie login successful');
        return { success: true, message: 'Cookie login successful' };
      } else {
        logger.info('❌ Cookie login failed - cookies may be expired');
        return { success: false, message: 'Cookie login failed' };
      }

    } catch (error) {
      logger.error(`❌ Cookie login error: ${error.message}`);
      return { success: false, message: `Cookie login error: ${error.message}` };
    }
  }

  /**
   * Attempt login using UID and password
   * @param {Object} page - Playwright page
   * @param {Object} accountData - Account data
   * @returns {Object} - Login attempt result
   */
  async attemptCredentialLogin(page, accountData) {
    try {
      if (!accountData.uid || !accountData.password) {
        return { success: false, message: 'Missing UID or password' };
      }

      logger.info('🔑 Attempting credential login...');
      
      // Navigate to login page
      const loginUrl = `${this.getFacebookUrl(accountData)}/login`;
      await page.goto(loginUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
      
      // Wait for login form
      await page.waitForSelector('#email', { timeout: 10000 });
      
      // Enter credentials with human-like typing
      await this.humanType(page, '#email', accountData.uid);
      await page.waitForTimeout(500);
      
      await this.humanType(page, '#pass', accountData.password);
      await page.waitForTimeout(500);
      
      // Check for CAPTCHA before clicking login
      const preCaptchaResult = await this.handleCaptchaIfPresent(page);
      if (preCaptchaResult.detected && !preCaptchaResult.solved) {
        logger.warn('🔐 CAPTCHA detected but not solved - manual intervention required');
        return { success: false, message: preCaptchaResult.message || 'CAPTCHA detected - manual intervention required' };
      }
      
      // Click login button
      await page.click('button[name="login"], button[type="submit"]');
      
      // Wait for navigation or 2FA prompt
      await page.waitForTimeout(5000);
      
      // Check for 2FA prompt
      const needs2FA = await this.detect2FAPrompt(page);
      if (needs2FA) {
        const twoFAResult = await this.handle2FA(page, accountData);
        if (!twoFAResult.success) {
          return twoFAResult;
        }
      }
      
      // Check for post-login CAPTCHA
      const postCaptchaResult = await this.handleCaptchaIfPresent(page);
      if (postCaptchaResult.detected && !postCaptchaResult.solved) {
        logger.warn('🔐 Post-login CAPTCHA detected but not solved');
        return { success: false, message: postCaptchaResult.message || 'Post-login CAPTCHA detected' };
      }
      
      logger.info('✅ Credential login completed');
      return { success: true, message: 'Credential login successful' };

    } catch (error) {
      logger.error(`❌ Credential login error: ${error.message}`);
      return { success: false, message: `Credential login error: ${error.message}` };
    }
  }

  /**
   * Handle 2FA authentication
   * @param {Object} page - Playwright page
   * @param {Object} accountData - Account data
   * @returns {Object} - 2FA handling result
   */
  async handle2FA(page, accountData) {
    try {
      logger.info('🔐 Handling 2FA authentication...');
      
      if (!accountData.two_fa_secret) {
        return { success: false, message: '2FA required but no secret available' };
      }

      // Generate TOTP code
      const totpCode = TOTPHandler.generateCode(accountData.two_fa_secret);
      if (!totpCode) {
        return { success: false, message: 'Failed to generate 2FA code' };
      }

      // Find 2FA input field (try multiple selectors)
      const twoFASelectors = [
        'input[name="approvals_code"]',
        'input[placeholder*="code"]',
        'input[aria-label*="code"]',
        '#approvals_code'
      ];

      let twoFAInput = null;
      for (const selector of twoFASelectors) {
        try {
          twoFAInput = await page.waitForSelector(selector, { timeout: 3000 });
          if (twoFAInput) break;
        } catch (e) {
          continue;
        }
      }

      if (!twoFAInput) {
        return { success: false, message: '2FA input field not found' };
      }

      // Enter 2FA code
      await this.humanType(page, twoFAInput, totpCode);
      await page.waitForTimeout(1000);

      // Click submit button
      const submitSelectors = [
        'button[type="submit"]',
        'button[name="submit[Submit Code]"]',
        '#checkpointSubmitButton'
      ];

      for (const selector of submitSelectors) {
        try {
          await page.click(selector);
          break;
        } catch (e) {
          continue;
        }
      }

      // Wait for 2FA processing
      await page.waitForTimeout(5000);

      logger.info('✅ 2FA code submitted');
      return { success: true, message: '2FA authentication successful' };

    } catch (error) {
      logger.error(`❌ 2FA handling error: ${error.message}`);
      return { success: false, message: `2FA error: ${error.message}` };
    }
  }

  /**
   * Verify if login was successful
   * @param {Object} page - Playwright page
   * @returns {boolean} - True if logged in
   */
  async verifyLoginSuccess(page) {
    try {
      // Wait a moment for page to stabilize
      await page.waitForTimeout(3000);
      
      return await this.checkLoginStatus(page);
    } catch (error) {
      logger.error(`❌ Login verification error: ${error.message}`);
      return false;
    }
  }

  /**
   * Check if user is currently logged in
   * @param {Object} page - Playwright page
   * @returns {boolean} - True if logged in
   */
  async checkLoginStatus(page) {
    try {
      // Check for profile indicators
      const profileSelectors = [
        '[aria-label*="Your profile"]',
        '[data-testid="blue_bar_profile_link"]',
        'a[href*="/profile.php"]',
        '[aria-label*="Account"]',
        '[role="banner"] [role="button"]' // Top navigation profile button
      ];

      for (const selector of profileSelectors) {
        try {
          const element = await page.waitForSelector(selector, { timeout: 2000 });
          if (element) {
            logger.info('✅ Login verified - profile element found');
            return true;
          }
        } catch (e) {
          continue;
        }
      }

      // Check if still on login page (indicates failure)
      const currentUrl = page.url();
      if (currentUrl.includes('login')) {
        logger.info('❌ Still on login page - login failed');
        return false;
      }

      // If we're not on login page and no error, assume success
      logger.info('✅ Login appears successful');
      return true;

    } catch (error) {
      logger.error(`❌ Login status check error: ${error.message}`);
      return false;
    }
  }

  /**
   * Handle CAPTCHA if present on page
   * Uses CaptchaSolver to automatically solve CAPTCHA challenges
   * 
   * @param {Object} page - Playwright page
   * @returns {Object} - CAPTCHA handling result
   * @returns {boolean} return.detected - Whether CAPTCHA was detected
   * @returns {boolean} return.solved - Whether CAPTCHA was solved
   * @returns {string} return.message - Status message
   */
  async handleCaptchaIfPresent(page) {
    try {
      // Get CAPTCHA solver instance
      const captchaSolver = getCaptchaSolver();
      
      // If no solver configured, fall back to basic detection
      if (!captchaSolver) {
        const hasBasicCaptcha = await this.detectCaptcha(page);
        if (hasBasicCaptcha) {
          return {
            detected: true,
            solved: false,
            message: 'CAPTCHA detected but solver not configured. Please add 2Captcha API key in settings.'
          };
        }
        return { detected: false, solved: false };
      }
      
      // Detect CAPTCHA using advanced solver
      const captchaInfo = await captchaSolver.detectCaptcha(page);
      
      if (!captchaInfo) {
        // No CAPTCHA detected
        return { detected: false, solved: false };
      }
      
      logger.info(`🔐 CAPTCHA detected: ${captchaInfo.type}`);
      
      // Check if CAPTCHA solving is enabled in config
      const captchaEnabled = config.get('captcha.enabled', true);
      if (!captchaEnabled) {
        return {
          detected: true,
          solved: false,
          message: 'CAPTCHA detected but automatic solving is disabled in settings'
        };
      }
      
      // Attempt to solve CAPTCHA
      try {
        logger.info('🔄 Attempting to solve CAPTCHA...');
        const solution = await captchaSolver.solve(captchaInfo);
        
        // Inject solution into page
        await captchaSolver.inject(page, captchaInfo, solution);
        
        logger.info('✅ CAPTCHA solved and injected successfully');
        
        return {
          detected: true,
          solved: true,
          message: 'CAPTCHA solved successfully'
        };
        
      } catch (solveError) {
        logger.error(`❌ CAPTCHA solving failed: ${solveError.message}`);
        
        return {
          detected: true,
          solved: false,
          message: `CAPTCHA solving failed: ${solveError.message}`
        };
      }
      
    } catch (error) {
      logger.error(`❌ CAPTCHA handling error: ${error.message}`);
      return {
        detected: false,
        solved: false,
        message: `CAPTCHA handling error: ${error.message}`
      };
    }
  }

  /**
   * Detect CAPTCHA on page (basic detection)
   * @param {Object} page - Playwright page
   * @returns {boolean} - True if CAPTCHA detected
   */
  async detectCaptcha(page) {
    try {
      const captchaSelectors = [
        'iframe[src*="recaptcha"]',
        'iframe[src*="hcaptcha"]',
        '.g-recaptcha',
        '.h-captcha',
        '#recaptcha-anchor',
        '[data-testid="captcha"]'
      ];

      for (const selector of captchaSelectors) {
        try {
          const element = await page.waitForSelector(selector, { timeout: 1000 });
          if (element) {
            logger.warn('🔐 CAPTCHA detected');
            return true;
          }
        } catch (e) {
          continue;
        }
      }

      return false;
    } catch (error) {
      logger.error(`❌ CAPTCHA detection error: ${error.message}`);
      return false;
    }
  }

  /**
   * Detect 2FA prompt
   * @param {Object} page - Playwright page
   * @returns {boolean} - True if 2FA prompt detected
   */
  async detect2FAPrompt(page) {
    try {
      const twoFASelectors = [
        'input[name="approvals_code"]',
        'input[placeholder*="code"]',
        'text=Enter the 6-digit code',
        'text=Two-factor authentication'
      ];

      for (const selector of twoFASelectors) {
        try {
          const element = await page.waitForSelector(selector, { timeout: 2000 });
          if (element) {
            logger.info('🔐 2FA prompt detected');
            return true;
          }
        } catch (e) {
          continue;
        }
      }

      return false;
    } catch (error) {
      logger.error(`❌ 2FA detection error: ${error.message}`);
      return false;
    }
  }

  /**
   * Type text with human-like behavior
   * @param {Object} page - Playwright page
   * @param {string} selector - Element selector
   * @param {string} text - Text to type
   */
  async humanType(page, selector, text) {
    try {
      const element = typeof selector === 'string' ? await page.locator(selector) : selector;
      
      // Clear field first
      await element.clear();
      await page.waitForTimeout(200);
      
      // Type with delays between characters
      const typingSpeed = config.get('general_config.browser.typing_speed', 'normal');
      const delays = {
        'slow': 200,
        'normal': 100,
        'fast': 50
      };
      const delay = delays[typingSpeed] || 100;
      
      for (const char of text) {
        await element.type(char);
        await page.waitForTimeout(delay + Math.random() * 50); // Add randomness
      }
      
    } catch (error) {
      logger.error(`❌ Human typing error: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get Facebook URL based on configuration
   * @param {Object} accountData - Account data
   * @returns {string} - Facebook URL
   */
  getFacebookUrl(accountData) {
    const webLogin = config.getWebLogin();
    return this.facebookUrls[webLogin] || this.facebookUrls['www'];
  }
}

// Export singleton instance
export const loginAutomator = new LoginAutomator();
export default loginAutomator;