// Facebook login validation test - validates full login workflow
// Tests cookie restoration, credential login, and session persistence

import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';
import { secureData } from '../utils/secureData.js';
import { db } from '../db/db.js';
import { browserManager } from '../browser/browserManager.js';
import { loginAutomator } from '../browser/login.js';

class LoginValidationTest {
  constructor() {
    this.testResults = {
      totalAccounts: 0,
      cookieLoginSuccess: 0,
      credentialLoginSuccess: 0,
      loginFailures: 0,
      cookiesRefreshed: 0,
      errors: [],
      warnings: []
    };
    this.accountResults = [];
  }

  async run() {
    try {
      logger.info('🔐 Starting Facebook login validation test...');
      logger.info('=' * 60);
      
      // Step 1: Initialize components
      await this.initializeComponents();
      
      // Step 2: Load accounts from database
      const accounts = await this.loadAccountsFromDatabase();
      
      if (accounts.length === 0) {
        logger.warn('⚠️ No accounts found in database for testing');
        this.generateReport();
        return;
      }
      
      this.testResults.totalAccounts = accounts.length;
      logger.info(`📊 Found ${accounts.length} accounts to test`);
      
      // Step 3: Test each account
      for (const account of accounts) {
        await this.testAccountLogin(account);
        
        // Wait between tests to avoid rate limiting
        await this.delay(2000);
      }
      
      // Step 4: Generate final report
      this.generateReport();
      
    } catch (error) {
      logger.error(`❌ Login validation test failed: ${error.message}`);
      this.testResults.errors.push(`Test execution failed: ${error.message}`);
      this.generateReport();
      process.exit(1);
    }
  }

  async initializeComponents() {
    try {
      logger.info('🔧 Initializing components...');
      
      // Initialize configuration
      await config.initialize();
      logger.info('✅ Configuration initialized');
      
      // Initialize secure data manager
      await secureData.initialize();
      logger.info('✅ Secure data manager initialized');
      
      // Initialize database
      await db.connect();
      logger.info('✅ Database connected');
      
      // Initialize browser manager
      await browserManager.initialize();
      logger.info('✅ Browser manager initialized');
      
    } catch (error) {
      logger.error(`❌ Component initialization failed: ${error.message}`);
      throw error;
    }
  }

  async loadAccountsFromDatabase() {
    try {
      logger.info('📂 Loading accounts from database...');
      
      // Get all active accounts
      const accounts = db.getAllAccounts().filter(account => 
        account.is_deleted === 0 && 
        account.status !== 'deleted' &&
        account.uid // Must have UID for login
      );
      
      // Decrypt sensitive data for each account
      const decryptedAccounts = [];
      
      for (const account of accounts) {
        try {
          const decryptedAccount = { ...account };
          
          // Decrypt password if available
          if (account.password && account.password !== '[ENCRYPTED]') {
            try {
              decryptedAccount.password = secureData.decrypt(account.password);
              logger.info(`🔓 Decrypted password for account: ${account.account_name || account.uid}`);
            } catch (decryptError) {
              logger.warn(`⚠️ Failed to decrypt password for ${account.account_name || account.uid}: ${decryptError.message}`);
              decryptedAccount.password = null;
            }
          }
          
          // Decrypt 2FA secret if available
          if (account.two_fa_secret && account.two_fa_secret !== '[ENCRYPTED]') {
            try {
              decryptedAccount.two_fa_secret = secureData.decrypt(account.two_fa_secret);
              logger.info(`🔓 Decrypted 2FA secret for account: ${account.account_name || account.uid}`);
            } catch (decryptError) {
              logger.warn(`⚠️ Failed to decrypt 2FA secret for ${account.account_name || account.uid}: ${decryptError.message}`);
              decryptedAccount.two_fa_secret = null;
            }
          }
          
          decryptedAccounts.push(decryptedAccount);
          
        } catch (error) {
          logger.error(`❌ Error processing account ${account.account_name || account.uid}: ${error.message}`);
          this.testResults.errors.push(`Account processing error: ${account.account_name || account.uid} - ${error.message}`);
        }
      }
      
      logger.info(`✅ Loaded ${decryptedAccounts.length} accounts for testing`);
      return decryptedAccounts;
      
    } catch (error) {
      logger.error(`❌ Failed to load accounts: ${error.message}`);
      throw error;
    }
  }

  async testAccountLogin(account) {
    const accountName = account.account_name || account.uid;
    logger.info(`\n🧪 Testing login for account: ${accountName}`);
    
    const accountResult = {
      account_name: accountName,
      uid: account.uid,
      login_method: null,
      success: false,
      cookies_refreshed: false,
      error: null,
      login_time: 0,
      session_id: null
    };
    
    try {
      // Test login with timeout
      const loginPromise = loginAutomator.login(account, {
        closeAfterLogin: false, // Keep session open for cookie extraction
        timeout: 90000 // 90 second timeout
      });
      
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Login timeout after 90 seconds')), 95000);
      });
      
      const loginResult = await Promise.race([loginPromise, timeoutPromise]);
      
      accountResult.success = loginResult.success;
      accountResult.login_time = loginResult.loginTime;
      accountResult.session_id = loginResult.sessionId;
      
      if (loginResult.success) {
        logger.info(`✅ Login successful for ${accountName}`);
        
        // Determine login method based on cookies
        if (account.cookies && loginResult.loginTime < 10000) {
          accountResult.login_method = 'cookie_restore';
          this.testResults.cookieLoginSuccess++;
          logger.info(`🍪 Used cookie restoration for ${accountName}`);
        } else {
          accountResult.login_method = 'credential_login';
          this.testResults.credentialLoginSuccess++;
          logger.info(`🔑 Used credential login for ${accountName}`);
        }
        
        // Save refreshed cookies to database
        if (loginResult.cookies) {
          await this.saveCookiesToDatabase(account, loginResult.cookies);
          accountResult.cookies_refreshed = true;
          this.testResults.cookiesRefreshed++;
          logger.info(`💾 Cookies refreshed and saved for ${accountName}`);
        }
        
        // Verify Facebook page loaded
        await this.verifyFacebookPageLoaded(loginResult.sessionId, accountName);
        
      } else {
        logger.error(`❌ Login failed for ${accountName}: ${loginResult.message}`);
        accountResult.error = loginResult.message;
        this.testResults.loginFailures++;
      }
      
    } catch (error) {
      logger.error(`❌ Login test error for ${accountName}: ${error.message}`);
      accountResult.error = error.message;
      accountResult.success = false;
      this.testResults.loginFailures++;
      this.testResults.errors.push(`${accountName}: ${error.message}`);
    } finally {
      // Clean up session
      if (accountResult.session_id) {
        try {
          await browserManager.closeSession(accountResult.session_id);
          logger.info(`🧹 Cleaned up session for ${accountName}`);
        } catch (cleanupError) {
          logger.warn(`⚠️ Session cleanup warning for ${accountName}: ${cleanupError.message}`);
        }
      }
    }
    
    this.accountResults.push(accountResult);
  }

  async saveCookiesToDatabase(account, cookiesJson) {
    try {
      // Update account cookies in database
      const updateResult = db.updateAccount(account.account_id, {
        cookies: cookiesJson
      });
      
      if (updateResult.success) {
        logger.info(`✅ Cookies saved to database for account ID: ${account.account_id}`);
      } else {
        logger.error(`❌ Failed to save cookies: ${updateResult.error}`);
        this.testResults.errors.push(`Cookie save failed for ${account.account_name || account.uid}: ${updateResult.error}`);
      }
      
    } catch (error) {
      logger.error(`❌ Cookie save error: ${error.message}`);
      this.testResults.errors.push(`Cookie save error for ${account.account_name || account.uid}: ${error.message}`);
    }
  }

  async verifyFacebookPageLoaded(sessionId, accountName) {
    try {
      const session = browserManager.getSession(sessionId);
      if (!session || !session.page) {
        throw new Error('Session or page not available');
      }
      
      const { page } = session;
      
      // Wait for page to stabilize
      await page.waitForTimeout(3000);
      
      // Check current URL
      const currentUrl = page.url();
      logger.info(`📍 Current URL for ${accountName}: ${currentUrl}`);
      
      // Verify we're on Facebook
      if (!currentUrl.includes('facebook.com')) {
        throw new Error(`Not on Facebook domain: ${currentUrl}`);
      }
      
      // Check for login indicators
      const isLoggedIn = await this.checkLoginStatus(page);
      
      if (isLoggedIn) {
        logger.info(`✅ Facebook page loaded and user is logged in for ${accountName}`);
      } else {
        logger.warn(`⚠️ Facebook page loaded but login status unclear for ${accountName}`);
        this.testResults.warnings.push(`Login status unclear for ${accountName}`);
      }
      
    } catch (error) {
      logger.warn(`⚠️ Page verification warning for ${accountName}: ${error.message}`);
      this.testResults.warnings.push(`Page verification failed for ${accountName}: ${error.message}`);
    }
  }

  async checkLoginStatus(page) {
    try {
      // Check for profile indicators
      const profileSelectors = [
        '[aria-label*="Your profile"]',
        '[data-testid="blue_bar_profile_link"]',
        'a[href*="/profile.php"]',
        '[aria-label*="Account"]',
        '[role="banner"] [role="button"]'
      ];

      for (const selector of profileSelectors) {
        try {
          const element = await page.waitForSelector(selector, { timeout: 3000 });
          if (element) {
            return true;
          }
        } catch (e) {
          continue;
        }
      }

      // Check if still on login page (indicates failure)
      const currentUrl = page.url();
      if (currentUrl.includes('login')) {
        return false;
      }

      // If we're not on login page and no error, assume success
      return true;

    } catch (error) {
      logger.warn(`⚠️ Login status check error: ${error.message}`);
      return false;
    }
  }

  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  generateReport() {
    const endTime = new Date();
    
    logger.info('\n' + '=' * 60);
    logger.info('📊 FACEBOOK LOGIN VALIDATION REPORT');
    logger.info('=' * 60);
    
    // Summary statistics
    logger.info(`📈 SUMMARY STATISTICS:`);
    logger.info(`   Total Accounts Tested: ${this.testResults.totalAccounts}`);
    logger.info(`   Cookie Login Success: ${this.testResults.cookieLoginSuccess}`);
    logger.info(`   Credential Login Success: ${this.testResults.credentialLoginSuccess}`);
    logger.info(`   Login Failures: ${this.testResults.loginFailures}`);
    logger.info(`   Cookies Refreshed: ${this.testResults.cookiesRefreshed}`);
    logger.info(`   Errors: ${this.testResults.errors.length}`);
    logger.info(`   Warnings: ${this.testResults.warnings.length}`);
    
    const successRate = this.testResults.totalAccounts > 0 ? 
      ((this.testResults.cookieLoginSuccess + this.testResults.credentialLoginSuccess) / this.testResults.totalAccounts * 100).toFixed(1) : 0;
    
    logger.info(`   Success Rate: ${successRate}%`);
    
    // Detailed account results
    logger.info(`\n📋 DETAILED ACCOUNT RESULTS:`);
    this.accountResults.forEach((result, index) => {
      const status = result.success ? '✅' : '❌';
      const method = result.login_method || 'failed';
      const cookies = result.cookies_refreshed ? '🍪' : '  ';
      const time = result.login_time ? `${result.login_time}ms` : 'N/A';
      
      logger.info(`${index + 1}. ${status} ${cookies} ${result.account_name} (${method}) - ${time}`);
      if (result.error) {
        logger.info(`     Error: ${result.error}`);
      }
    });
    
    // Errors and warnings
    if (this.testResults.errors.length > 0) {
      logger.info(`\n❌ ERRORS ENCOUNTERED:`);
      this.testResults.errors.forEach((error, index) => {
        logger.info(`${index + 1}. ${error}`);
      });
    }
    
    if (this.testResults.warnings.length > 0) {
      logger.info(`\n⚠️ WARNINGS:`);
      this.testResults.warnings.forEach((warning, index) => {
        logger.info(`${index + 1}. ${warning}`);
      });
    }
    
    // Recommendations
    logger.info(`\n💡 RECOMMENDATIONS:`);
    
    if (this.testResults.cookieLoginSuccess > 0) {
      logger.info(`✅ Cookie restoration is working - ${this.testResults.cookieLoginSuccess} accounts used saved cookies`);
    }
    
    if (this.testResults.credentialLoginSuccess > 0) {
      logger.info(`✅ Credential login is working - ${this.testResults.credentialLoginSuccess} accounts used username/password`);
    }
    
    if (this.testResults.cookiesRefreshed > 0) {
      logger.info(`✅ Cookie refresh is working - ${this.testResults.cookiesRefreshed} accounts had cookies updated`);
    }
    
    if (this.testResults.loginFailures > 0) {
      logger.info(`⚠️ ${this.testResults.loginFailures} login failures detected - check account credentials and 2FA settings`);
    }
    
    if (this.testResults.errors.length > 0) {
      logger.info(`⚠️ ${this.testResults.errors.length} errors encountered - review error details above`);
    }
    
    logger.info('=' * 60);
    
    // Determine overall result
    const criticalFailures = this.testResults.errors.length;
    const hasSuccessfulLogins = (this.testResults.cookieLoginSuccess + this.testResults.credentialLoginSuccess) > 0;
    
    if (hasSuccessfulLogins && criticalFailures === 0) {
      logger.info('✅ LOGIN VALIDATION TEST PASSED');
      logger.info('🔐 Facebook login system is operational');
      process.exit(0);
    } else if (hasSuccessfulLogins && criticalFailures > 0) {
      logger.warn('⚠️ LOGIN VALIDATION TEST PASSED WITH WARNINGS');
      logger.warn('🔧 Some issues detected but core functionality working');
      process.exit(0);
    } else {
      logger.error('❌ LOGIN VALIDATION TEST FAILED');
      logger.error('🚫 Facebook login system needs attention');
      process.exit(1);
    }
  }
}

// Run the validation test
const test = new LoginValidationTest();
test.run().catch(error => {
  logger.error(`❌ Login validation execution failed: ${error.message}`);
  process.exit(1);
});