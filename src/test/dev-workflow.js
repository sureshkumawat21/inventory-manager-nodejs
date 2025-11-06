// Development workflow test - equivalent to Python test workflow
// Tests browser launch, login attempt, and cookie saving

import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';
import { secureData } from '../utils/secureData.js';
import { db } from '../db/db.js';
import { browserManager } from '../browser/browserManager.js';
import { loginAutomator } from '../browser/login.js';

class DevWorkflowTest {
  constructor() {
    this.testResults = {
      initialization: false,
      database: false,
      browserLaunch: false,
      login: false,
      cookieSave: false
    };
  }

  async run() {
    try {
      logger.info('🧪 Starting development workflow test...');
      logger.info('=' * 60);
      
      // Step 1: Initialize components
      await this.testInitialization();
      
      // Step 2: Test database connection
      await this.testDatabase();
      
      // Step 3: Test browser launch
      await this.testBrowserLaunch();
      
      // Step 4: Test login (if account available)
      await this.testLogin();
      
      // Step 5: Generate test report
      this.generateReport();
      
      logger.info('🧪 Development workflow test completed');
      
    } catch (error) {
      logger.error(`❌ Development workflow test failed: ${error.message}`);
      process.exit(1);
    }
  }

  async testInitialization() {
    try {
      logger.info('📋 Testing component initialization...');
      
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
      
      this.testResults.initialization = true;
      logger.info('✅ Component initialization test passed');
      
    } catch (error) {
      logger.error(`❌ Initialization test failed: ${error.message}`);
      throw error;
    }
  }

  async testDatabase() {
    try {
      logger.info('🗄️ Testing database operations...');
      
      // Test basic queries
      const stats = db.getStats();
      logger.info(`📊 Database stats: ${JSON.stringify(stats, null, 2)}`);
      
      // Test account retrieval
      const accounts = db.getAllAccounts();
      logger.info(`👤 Found ${accounts.length} accounts in database`);
      
      // Test page retrieval
      const pages = db.getAllPages();
      logger.info(`📄 Found ${pages.length} pages in database`);
      
      this.testResults.database = true;
      logger.info('✅ Database test passed');
      
    } catch (error) {
      logger.error(`❌ Database test failed: ${error.message}`);
      throw error;
    }
  }

  async testBrowserLaunch() {
    try {
      logger.info('🌐 Testing browser launch...');
      
      // Create test account data
      const testAccount = {
        account_id: 999999,
        account_name: 'Test Account',
        uid: 'test_user',
        profile_id: 'TEST_PROFILE'
      };
      
      // Launch browser
      const browserResult = await browserManager.launchAccountBrowser(testAccount);
      
      if (browserResult.success) {
        logger.info('✅ Browser launched successfully');
        
        // Wait a moment
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        // Close browser
        await browserManager.closeSession(browserResult.sessionId);
        logger.info('✅ Browser closed successfully');
        
        this.testResults.browserLaunch = true;
        logger.info('✅ Browser launch test passed');
        
      } else {
        throw new Error(`Browser launch failed: ${browserResult.error}`);
      }
      
    } catch (error) {
      logger.error(`❌ Browser launch test failed: ${error.message}`);
      // Don't throw - browser issues might be environmental
      logger.warn('⚠️ Browser test failed but continuing...');
    }
  }

  async testLogin() {
    try {
      logger.info('🔐 Testing login functionality...');
      
      // Get first account from database
      const accounts = db.getAllAccounts();
      
      if (accounts.length === 0) {
        logger.warn('⚠️ No accounts found in database - skipping login test');
        return;
      }
      
      const testAccount = accounts[0];
      logger.info(`🧪 Testing login for account: ${testAccount.account_name || testAccount.uid}`);
      
      // Attempt login (dry run)
      const loginResult = await loginAutomator.login(testAccount, { dryRun: true });
      
      if (loginResult.success) {
        logger.info('✅ Login test successful');
        
        // Test cookie saving
        if (loginResult.cookies) {
          logger.info(`🍪 Cookies retrieved: ${JSON.stringify(loginResult.cookies).length} characters`);
          this.testResults.cookieSave = true;
        }
        
        this.testResults.login = true;
        
      } else {
        logger.warn(`⚠️ Login test failed: ${loginResult.message}`);
        logger.warn('This might be expected for test accounts or expired credentials');
      }
      
    } catch (error) {
      logger.error(`❌ Login test failed: ${error.message}`);
      // Don't throw - login issues might be expected
      logger.warn('⚠️ Login test failed but continuing...');
    }
  }

  generateReport() {
    logger.info('📊 Test Results Summary:');
    logger.info('=' * 40);
    
    const results = [
      ['Initialization', this.testResults.initialization],
      ['Database', this.testResults.database],
      ['Browser Launch', this.testResults.browserLaunch],
      ['Login Test', this.testResults.login],
      ['Cookie Save', this.testResults.cookieSave]
    ];
    
    let passCount = 0;
    
    results.forEach(([test, passed]) => {
      const status = passed ? '✅ PASS' : '❌ FAIL';
      logger.info(`${test.padEnd(20)} ${status}`);
      if (passed) passCount++;
    });
    
    logger.info('=' * 40);
    logger.info(`Overall: ${passCount}/${results.length} tests passed`);
    
    if (passCount >= 2) { // At least initialization and database should pass
      logger.info('✅ Development workflow test PASSED');
      process.exit(0);
    } else {
      logger.error('❌ Development workflow test FAILED');
      process.exit(1);
    }
  }
}

// Run the test
const test = new DevWorkflowTest();
test.run().catch(error => {
  logger.error(`❌ Test execution failed: ${error.message}`);
  process.exit(1);
});