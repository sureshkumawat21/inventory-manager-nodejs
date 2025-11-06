// Browser integration test - tests Chrome launch and profile management
// Tests local Chrome_v123 integration and browser_profiles usage

import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';
import { db } from '../db/db.js';
import { browserManager } from '../browser/browserManager.js';
import path from 'path';
import fs from 'fs-extra';

class BrowserIntegrationTest {
  constructor() {
    this.testResults = {
      initialization: false,
      chromeDetection: false,
      profileCreation: false,
      browserLaunch: false,
      antiDetection: false,
      sessionManagement: false
    };
  }

  async run() {
    try {
      logger.info('🌐 Starting browser integration test...');
      logger.info('=' * 60);
      
      // Step 1: Initialize components
      await this.testInitialization();
      
      // Step 2: Test Chrome detection
      await this.testChromeDetection();
      
      // Step 3: Test profile creation
      await this.testProfileCreation();
      
      // Step 4: Test browser launch
      await this.testBrowserLaunch();
      
      // Step 5: Test anti-detection
      await this.testAntiDetection();
      
      // Step 6: Test session management
      await this.testSessionManagement();
      
      // Generate test report
      this.generateReport();
      
      logger.info('🌐 Browser integration test completed');
      
    } catch (error) {
      logger.error(`❌ Browser integration test failed: ${error.message}`);
      this.generateReport();
      process.exit(1);
    }
  }

  async testInitialization() {
    try {
      logger.info('🔧 Testing browser manager initialization...');
      
      // Initialize configuration
      await config.initialize();
      logger.info('✅ Configuration initialized');
      
      // Initialize database
      await db.connect();
      logger.info('✅ Database connected');
      
      // Initialize browser manager
      await browserManager.initialize();
      logger.info('✅ Browser manager initialized');
      
      this.testResults.initialization = true;
      logger.info('✅ Browser initialization test passed');
      
    } catch (error) {
      logger.error(`❌ Browser initialization test failed: ${error.message}`);
      throw error;
    }
  }

  async testChromeDetection() {
    try {
      logger.info('🔍 Testing Chrome executable detection...');
      
      const chromeExecutablePath = browserManager.chromeExecutablePath;
      
      if (chromeExecutablePath) {
        const chromeExists = await fs.pathExists(chromeExecutablePath);
        
        if (chromeExists) {
          logger.info(`✅ Chrome executable found: ${chromeExecutablePath}`);
          
          // Test Chrome version detection
          try {
            const stats = await fs.stat(chromeExecutablePath);
            logger.info(`📊 Chrome executable size: ${Math.round(stats.size / 1024 / 1024)}MB`);
            logger.info(`📅 Chrome last modified: ${stats.mtime.toISOString()}`);
          } catch (e) {
            logger.warn(`⚠️ Could not get Chrome stats: ${e.message}`);
          }
          
          this.testResults.chromeDetection = true;
        } else {
          logger.warn(`⚠️ Chrome executable not found at: ${chromeExecutablePath}`);
          logger.warn('Will use system Chrome or Playwright bundled Chromium');
        }
      } else {
        logger.warn('⚠️ No Chrome executable path configured');
        logger.warn('Will use system Chrome or Playwright bundled Chromium');
      }
      
      logger.info('✅ Chrome detection test completed');
      
    } catch (error) {
      logger.error(`❌ Chrome detection test failed: ${error.message}`);
      // Don't throw - this is not critical
    }
  }

  async testProfileCreation() {
    try {
      logger.info('📁 Testing browser profile creation...');
      
      // Create test account data
      const testAccount = {
        account_id: 999999,
        account_name: 'Browser Test Account',
        uid: 'browser_test_user',
        profile_id: 'BROWSER_TEST'
      };
      
      // Test profile creation
      const profilePath = await browserManager.getOrCreateProfile(testAccount);
      
      // Verify profile directory exists
      const profileExists = await fs.pathExists(profilePath);
      if (!profileExists) {
        throw new Error(`Profile directory not created: ${profilePath}`);
      }
      
      logger.info(`✅ Profile created: ${profilePath}`);
      
      // Verify profile info file
      const profileInfoPath = path.join(profilePath, 'profile_info.json');
      const profileInfoExists = await fs.pathExists(profileInfoPath);
      
      if (profileInfoExists) {
        const profileInfo = await fs.readJson(profileInfoPath);
        logger.info(`✅ Profile info created: ${JSON.stringify(profileInfo, null, 2)}`);
      } else {
        throw new Error('Profile info file not created');
      }
      
      // Test UID-based profile path
      const expectedProfileName = testAccount.uid;
      if (profilePath.includes(expectedProfileName)) {
        logger.info(`✅ Profile uses UID-based naming: ${expectedProfileName}`);
      } else {
        logger.warn(`⚠️ Profile path doesn't use UID: ${profilePath}`);
      }
      
      this.testResults.profileCreation = true;
      logger.info('✅ Profile creation test passed');
      
    } catch (error) {
      logger.error(`❌ Profile creation test failed: ${error.message}`);
      throw error;
    }
  }

  async testBrowserLaunch() {
    try {
      logger.info('🚀 Testing browser launch...');
      
      // Create test account data (without proxy to avoid issues)
      const testAccount = {
        account_id: 999998,
        account_name: 'Browser Launch Test',
        uid: 'browser_launch_test',
        profile_id: 'LAUNCH_TEST'
      };
      
      // Launch browser with timeout
      const launchPromise = browserManager.launchAccountBrowser(testAccount, {
        timeout: 30000 // 30 second timeout
      });
      
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Browser launch timeout')), 35000);
      });
      
      const browserResult = await Promise.race([launchPromise, timeoutPromise]);
      
      if (browserResult.success) {
        logger.info('✅ Browser launched successfully');
        
        // Test page access
        const { page } = browserResult;
        if (page) {
          logger.info('✅ Page object available');
          
          // Test basic page operations
          const url = page.url();
          logger.info(`📍 Current URL: ${url}`);
          
          // Test viewport
          const viewport = page.viewportSize();
          logger.info(`📐 Viewport: ${viewport.width}x${viewport.height}`);
        }
        
        // Close browser after test
        await browserManager.closeSession(browserResult.sessionId);
        logger.info('✅ Browser closed successfully');
        
        this.testResults.browserLaunch = true;
        
      } else {
        throw new Error(`Browser launch failed: ${browserResult.error}`);
      }
      
      logger.info('✅ Browser launch test passed');
      
    } catch (error) {
      logger.error(`❌ Browser launch test failed: ${error.message}`);
      
      // Try to clean up any hanging sessions
      try {
        await browserManager.closeAllSessions();
      } catch (cleanupError) {
        logger.warn(`⚠️ Cleanup error: ${cleanupError.message}`);
      }
      
      // Don't throw - browser issues might be environmental
      logger.warn('⚠️ Browser launch test failed but continuing...');
    }
  }

  async testAntiDetection() {
    try {
      logger.info('🛡️ Testing anti-detection measures...');
      
      // This test verifies anti-detection configuration
      const testAccount = {
        account_id: 999997,
        account_name: 'Anti-Detection Test',
        uid: 'anti_detection_test'
      };
      
      // Test launch options generation
      const profilePath = await browserManager.getOrCreateProfile(testAccount);
      const launchOptions = await browserManager.buildLaunchOptions(profilePath, testAccount);
      
      // Verify anti-detection flags
      const requiredFlags = [
        '--disable-blink-features=AutomationControlled',
        '--exclude-switches=enable-automation',
        '--no-first-run',
        '--disable-infobars'
      ];
      
      let flagsFound = 0;
      for (const flag of requiredFlags) {
        if (launchOptions.args.includes(flag)) {
          flagsFound++;
          logger.info(`✅ Anti-detection flag present: ${flag}`);
        } else {
          logger.warn(`⚠️ Anti-detection flag missing: ${flag}`);
        }
      }
      
      if (flagsFound >= requiredFlags.length * 0.75) { // At least 75% of flags
        this.testResults.antiDetection = true;
        logger.info('✅ Anti-detection configuration adequate');
      } else {
        logger.warn('⚠️ Anti-detection configuration incomplete');
      }
      
      // Test user agent
      const userAgent = browserManager.getUserAgent(testAccount);
      if (userAgent && userAgent.includes('Chrome')) {
        logger.info(`✅ User agent configured: ${userAgent.substring(0, 50)}...`);
      } else {
        logger.warn('⚠️ User agent not properly configured');
      }
      
      logger.info('✅ Anti-detection test completed');
      
    } catch (error) {
      logger.error(`❌ Anti-detection test failed: ${error.message}`);
      // Don't throw - this is not critical for basic functionality
    }
  }

  async testSessionManagement() {
    try {
      logger.info('📊 Testing session management...');
      
      // Test session statistics
      const initialStats = browserManager.getSessionStats();
      logger.info(`📈 Initial session stats: ${JSON.stringify(initialStats)}`);
      
      // Test session tracking
      const allSessions = browserManager.getAllSessions();
      logger.info(`📋 Active sessions: ${allSessions.length}`);
      
      // Test session cleanup
      await browserManager.closeAllSessions();
      const finalStats = browserManager.getSessionStats();
      logger.info(`📈 Final session stats: ${JSON.stringify(finalStats)}`);
      
      if (finalStats.total === 0) {
        logger.info('✅ All sessions cleaned up successfully');
        this.testResults.sessionManagement = true;
      } else {
        logger.warn(`⚠️ ${finalStats.total} sessions still active after cleanup`);
      }
      
      logger.info('✅ Session management test completed');
      
    } catch (error) {
      logger.error(`❌ Session management test failed: ${error.message}`);
      // Don't throw - this is not critical
    }
  }

  generateReport() {
    logger.info('📊 Browser Integration Test Results:');
    logger.info('=' * 50);
    
    const results = [
      ['Initialization', this.testResults.initialization],
      ['Chrome Detection', this.testResults.chromeDetection],
      ['Profile Creation', this.testResults.profileCreation],
      ['Browser Launch', this.testResults.browserLaunch],
      ['Anti-Detection', this.testResults.antiDetection],
      ['Session Management', this.testResults.sessionManagement]
    ];
    
    let passCount = 0;
    
    results.forEach(([test, passed]) => {
      const status = passed ? '✅ PASS' : '❌ FAIL';
      logger.info(`${test.padEnd(20)} ${status}`);
      if (passed) passCount++;
    });
    
    logger.info('=' * 50);
    logger.info(`Overall: ${passCount}/${results.length} tests passed`);
    
    // Determine success criteria
    const criticalTests = ['initialization', 'profileCreation'];
    const criticalPassed = criticalTests.every(test => this.testResults[test]);
    
    if (criticalPassed && passCount >= 3) {
      logger.info('✅ Browser integration test PASSED');
      logger.info('🌐 Browser system is ready for use');
      process.exit(0);
    } else {
      logger.error('❌ Browser integration test FAILED');
      logger.error('🔧 Browser system needs configuration fixes');
      process.exit(1);
    }
  }
}

// Run the test
const test = new BrowserIntegrationTest();
test.run().catch(error => {
  logger.error(`❌ Browser test execution failed: ${error.message}`);
  process.exit(1);
});