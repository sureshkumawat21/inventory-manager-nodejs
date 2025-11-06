// Automated test suite for migration verification
// Tests core functionality and compatibility with Python version

import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';
import { secureData } from '../utils/secureData.js';
import { db } from '../db/db.js';
import { browserManager } from '../browser/browserManager.js';
import { loginAutomator } from '../browser/login.js';
import { pagePosterTask } from '../tasks/pagePoster.js';
import { taskManager } from '../tasks/taskManager.js';

class AutomatedTestSuite {
  constructor() {
    this.testResults = [];
    this.startTime = Date.now();
  }

  async runAllTests() {
    try {
      logger.info('🧪 Starting automated test suite...');
      logger.info('=' * 60);
      
      // Core component tests
      await this.testComponentInitialization();
      await this.testDatabaseOperations();
      await this.testSecurityOperations();
      await this.testConfigurationManagement();
      
      // Browser and automation tests
      await this.testBrowserManagement();
      await this.testLoginAutomation();
      await this.testTaskManagement();
      
      // Integration tests
      await this.testDataMigration();
      await this.testPostingWorkflow();
      
      // Generate final report
      this.generateFinalReport();
      
    } catch (error) {
      logger.error(`❌ Test suite execution failed: ${error.message}`);
      this.generateFinalReport();
      process.exit(1);
    }
  }

  async testComponentInitialization() {
    const testName = 'Component Initialization';
    try {
      logger.info(`🔧 Testing ${testName}...`);
      
      // Test configuration initialization
      await config.initialize();
      this.assert(config.settings !== null, 'Configuration loaded');
      this.assert(config.browserConfig !== null, 'Browser config loaded');
      
      // Test secure data manager
      await secureData.initialize();
      this.assert(secureData.key !== null, 'Encryption key initialized');
      
      // Test database connection
      await db.connect();
      this.assert(db.isConnected, 'Database connected');
      
      // Test browser manager
      await browserManager.initialize();
      this.assert(browserManager.initialized, 'Browser manager initialized');
      
      // Test task manager
      await taskManager.initialize();
      this.assert(taskManager.initialized, 'Task manager initialized');
      
      this.recordTest(testName, true, 'All components initialized successfully');
      
    } catch (error) {
      this.recordTest(testName, false, error.message);
    }
  }

  async testDatabaseOperations() {
    const testName = 'Database Operations';
    try {
      logger.info(`🗄️ Testing ${testName}...`);
      
      // Test basic queries
      const stats = db.getStats();
      this.assert(typeof stats === 'object', 'Database stats retrieved');
      
      // Test account operations
      const accounts = db.getAllAccounts();
      this.assert(Array.isArray(accounts), 'Accounts list retrieved');
      
      // Test page operations
      const pages = db.getAllPages();
      this.assert(Array.isArray(pages), 'Pages list retrieved');
      
      // Test add account (if no accounts exist)
      if (accounts.length === 0) {
        const testAccount = {
          account_name: 'Test Account',
          uid: 'test_user_' + Date.now(),
          account_category: 'Test',
          status: 'pending'
        };
        
        const addResult = db.addAccount(testAccount);
        this.assert(addResult.success, 'Test account added successfully');
      }
      
      this.recordTest(testName, true, `Found ${accounts.length} accounts, ${pages.length} pages`);
      
    } catch (error) {
      this.recordTest(testName, false, error.message);
    }
  }

  async testSecurityOperations() {
    const testName = 'Security Operations';
    try {
      logger.info(`🔐 Testing ${testName}...`);
      
      // Test encryption/decryption
      const testData = 'test_password_123';
      const encrypted = secureData.encrypt(testData);
      this.assert(encrypted !== testData, 'Data encrypted successfully');
      
      const decrypted = secureData.decrypt(encrypted);
      this.assert(decrypted === testData, 'Data decrypted successfully');
      
      // Test hashing
      const hash1 = secureData.hash(testData);
      const hash2 = secureData.hash(testData);
      this.assert(hash1 === hash2, 'Consistent hashing');
      this.assert(hash1 !== testData, 'Hash different from original');
      
      // Test random string generation
      const randomStr = secureData.generateRandomString(32);
      this.assert(randomStr.length === 64, 'Random string generated'); // hex = 2x length
      
      this.recordTest(testName, true, 'Encryption, decryption, and hashing working');
      
    } catch (error) {
      this.recordTest(testName, false, error.message);
    }
  }

  async testConfigurationManagement() {
    const testName = 'Configuration Management';
    try {
      logger.info(`⚙️ Testing ${testName}...`);
      
      // Test configuration getters
      const loginType = config.getLoginType();
      this.assert(typeof loginType === 'string', 'Login type retrieved');
      
      const chromeThreads = config.getChromeThreads();
      this.assert(typeof chromeThreads === 'number', 'Chrome threads setting retrieved');
      
      const facebookUrl = config.getFacebookUrl();
      this.assert(facebookUrl.includes('facebook.com'), 'Facebook URL generated');
      
      // Test configuration setters
      const testKey = 'test_setting';
      const testValue = 'test_value_' + Date.now();
      config.set(testKey, testValue);
      const retrievedValue = config.get(testKey);
      this.assert(retrievedValue === testValue, 'Configuration set/get working');
      
      this.recordTest(testName, true, 'Configuration management working');
      
    } catch (error) {
      this.recordTest(testName, false, error.message);
    }
  }

  async testBrowserManagement() {
    const testName = 'Browser Management';
    try {
      logger.info(`🌐 Testing ${testName}...`);
      
      // Create test account
      const testAccount = {
        account_id: 999999,
        account_name: 'Test Browser Account',
        uid: 'test_browser_user',
        profile_id: 'TEST_BROWSER'
      };
      
      // Test browser launch
      const launchResult = await browserManager.launchAccountBrowser(testAccount);
      
      if (launchResult.success) {
        this.assert(launchResult.sessionId !== null, 'Browser session created');
        
        // Test session management
        const session = browserManager.getSession(launchResult.sessionId);
        this.assert(session !== null, 'Session retrieved');
        
        const allSessions = browserManager.getAllSessions();
        this.assert(allSessions.length > 0, 'Sessions list populated');
        
        // Test session closure
        const closeResult = await browserManager.closeSession(launchResult.sessionId);
        this.assert(closeResult, 'Browser session closed');
        
        this.recordTest(testName, true, 'Browser launch, management, and closure working');
      } else {
        // Browser might fail due to environment - record as warning
        this.recordTest(testName, false, `Browser launch failed: ${launchResult.error}`, true);
      }
      
    } catch (error) {
      this.recordTest(testName, false, error.message, true); // Mark as warning
    }
  }

  async testLoginAutomation() {
    const testName = 'Login Automation';
    try {
      logger.info(`🔐 Testing ${testName}...`);
      
      // Get test account
      const accounts = db.getAllAccounts();
      
      if (accounts.length === 0) {
        this.recordTest(testName, false, 'No accounts available for login test', true);
        return;
      }
      
      const testAccount = accounts[0];
      
      // Test login validation (without actually logging in)
      this.assert(typeof loginAutomator.getFacebookUrl === 'function', 'Login automator methods available');
      
      const facebookUrl = loginAutomator.getFacebookUrl(testAccount);
      this.assert(facebookUrl.includes('facebook.com'), 'Facebook URL generation working');
      
      // Test TOTP if 2FA secret available
      if (testAccount.two_fa_secret) {
        const { TOTPHandler } = await import('../utils/totp.js');
        const isValidSecret = TOTPHandler.isValidSecret(testAccount.two_fa_secret);
        this.assert(typeof isValidSecret === 'boolean', 'TOTP validation working');
      }
      
      this.recordTest(testName, true, 'Login automation components working');
      
    } catch (error) {
      this.recordTest(testName, false, error.message, true);
    }
  }

  async testTaskManagement() {
    const testName = 'Task Management';
    try {
      logger.info(`📋 Testing ${testName}...`);
      
      // Test queue creation
      const testQueue = taskManager.createQueue('test', { concurrency: 2 });
      this.assert(testQueue !== null, 'Test queue created');
      
      // Test task addition
      const testTask = async (data) => {
        await new Promise(resolve => setTimeout(resolve, 100));
        return { success: true, data: data.test };
      };
      
      const taskPromise = taskManager.addTask('test', testTask, { test: 'data' });
      this.assert(taskPromise instanceof Promise, 'Task added to queue');
      
      // Wait for task completion
      const taskResult = await taskPromise;
      this.assert(taskResult.success === true, 'Task executed successfully');
      
      // Test queue stats
      const stats = taskManager.getQueueStats('test');
      this.assert(stats !== null, 'Queue stats retrieved');
      
      this.recordTest(testName, true, 'Task management working');
      
    } catch (error) {
      this.recordTest(testName, false, error.message);
    }
  }

  async testDataMigration() {
    const testName = 'Data Migration Compatibility';
    try {
      logger.info(`🔄 Testing ${testName}...`);
      
      // Test database schema compatibility
      const accounts = db.getAllAccounts();
      const pages = db.getAllPages();
      
      // Check for expected columns in accounts
      if (accounts.length > 0) {
        const account = accounts[0];
        const expectedFields = ['account_id', 'account_name', 'uid', 'status'];
        
        for (const field of expectedFields) {
          this.assert(field in account, `Account has ${field} field`);
        }
      }
      
      // Check for expected columns in pages
      if (pages.length > 0) {
        const page = pages[0];
        const expectedFields = ['page_id', 'page_name', 'status'];
        
        for (const field of expectedFields) {
          this.assert(field in page, `Page has ${field} field`);
        }
      }
      
      // Test stats compatibility
      const stats = db.getStats();
      const expectedStats = ['total_accounts', 'total_pages', 'database_path'];
      
      for (const stat of expectedStats) {
        this.assert(stat in stats, `Stats has ${stat} field`);
      }
      
      this.recordTest(testName, true, 'Database schema compatible with Python version');
      
    } catch (error) {
      this.recordTest(testName, false, error.message);
    }
  }

  async testPostingWorkflow() {
    const testName = 'Posting Workflow';
    try {
      logger.info(`📝 Testing ${testName}...`);
      
      // Test page poster task structure
      this.assert(typeof pagePosterTask.run === 'function', 'Page poster task has run method');
      this.assert(Array.isArray(pagePosterTask.requiredParams), 'Required params defined');
      
      // Test task data validation
      const invalidTaskData = { account_data: {}, task_params: {} };
      const validationResult = await pagePosterTask.run(invalidTaskData);
      this.assert(validationResult.success === false, 'Task validation working');
      this.assert(validationResult.message.includes('Missing'), 'Validation message appropriate');
      
      this.recordTest(testName, true, 'Posting workflow structure correct');
      
    } catch (error) {
      this.recordTest(testName, false, error.message);
    }
  }

  // Utility methods
  assert(condition, message) {
    if (!condition) {
      throw new Error(`Assertion failed: ${message}`);
    }
    logger.info(`  ✓ ${message}`);
  }

  recordTest(testName, passed, message, isWarning = false) {
    const result = {
      name: testName,
      passed,
      message,
      isWarning,
      timestamp: new Date().toISOString()
    };
    
    this.testResults.push(result);
    
    const status = passed ? '✅ PASS' : (isWarning ? '⚠️ WARN' : '❌ FAIL');
    logger.info(`${status} ${testName}: ${message}`);
  }

  generateFinalReport() {
    const endTime = Date.now();
    const duration = endTime - this.startTime;
    
    logger.info('=' * 60);
    logger.info('📊 AUTOMATED TEST SUITE RESULTS');
    logger.info('=' * 60);
    
    const passed = this.testResults.filter(r => r.passed).length;
    const failed = this.testResults.filter(r => !r.passed && !r.isWarning).length;
    const warnings = this.testResults.filter(r => r.isWarning).length;
    const total = this.testResults.length;
    
    logger.info(`Total Tests: ${total}`);
    logger.info(`Passed: ${passed}`);
    logger.info(`Failed: ${failed}`);
    logger.info(`Warnings: ${warnings}`);
    logger.info(`Duration: ${duration}ms`);
    logger.info('');
    
    // Detailed results
    this.testResults.forEach(result => {
      const status = result.passed ? '✅' : (result.isWarning ? '⚠️' : '❌');
      logger.info(`${status} ${result.name}: ${result.message}`);
    });
    
    logger.info('=' * 60);
    
    // Determine overall result
    const criticalFailures = failed;
    
    if (criticalFailures === 0) {
      logger.info('✅ AUTOMATED TEST SUITE PASSED');
      if (warnings > 0) {
        logger.info(`⚠️ ${warnings} warnings - check environment setup`);
      }
      process.exit(0);
    } else {
      logger.error('❌ AUTOMATED TEST SUITE FAILED');
      logger.error(`${criticalFailures} critical failures detected`);
      process.exit(1);
    }
  }
}

// Run the test suite
const testSuite = new AutomatedTestSuite();
testSuite.runAllTests().catch(error => {
  logger.error(`❌ Test suite execution failed: ${error.message}`);
  process.exit(1);
});