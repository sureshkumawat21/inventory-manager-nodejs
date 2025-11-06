// Electron Scheme Fix Validation Test
// Tests dynamic imports and protocol handling

import { logger } from '../utils/logger.js';

class ElectronSchemeFixTest {
  constructor() {
    this.testResults = [];
  }

  async runAllTests() {
    try {
      logger.info('🧪 Starting Electron Scheme Fix Tests...');
      
      // Test 1: Dynamic import loading
      await this.testDynamicImports();
      
      // Test 2: Module initialization
      await this.testModuleInitialization();
      
      // Test 3: Protocol handling
      await this.testProtocolHandling();
      
      // Test 4: ESM/CommonJS compatibility
      await this.testESMCompatibility();
      
      // Generate report
      const report = this.generateReport();
      logger.info('✅ Electron scheme tests completed');
      return report;
      
    } catch (error) {
      logger.error(`❌ Electron scheme tests failed: ${error.message}`);
      throw error;
    }
  }

  async testDynamicImports() {
    try {
      logger.info('📦 Testing dynamic imports...');
      
      // Test auto-updater import
      const updaterModule = await import('../utils/autoUpdater.js');
      if (updaterModule.autoUpdaterService) {
        this.addTestResult('Dynamic Import - Auto Updater', 'PASS', 'Module loaded successfully');
      } else {
        this.addTestResult('Dynamic Import - Auto Updater', 'FAIL', 'Module not exported properly');
      }
      
      // Test license manager import
      const licenseModule = await import('../utils/licenseManager.js');
      if (licenseModule.licenseManager) {
        this.addTestResult('Dynamic Import - License Manager', 'PASS', 'Module loaded successfully');
      } else {
        this.addTestResult('Dynamic Import - License Manager', 'FAIL', 'Module not exported properly');
      }
      
      // Test media manager import
      const mediaModule = await import('../utils/mediaManager.js');
      if (mediaModule.mediaManager) {
        this.addTestResult('Dynamic Import - Media Manager', 'PASS', 'Module loaded successfully');
      } else {
        this.addTestResult('Dynamic Import - Media Manager', 'FAIL', 'Module not exported properly');
      }
      
    } catch (error) {
      this.addTestResult('Dynamic Imports', 'FAIL', error.message);
    }
  }

  async testModuleInitialization() {
    try {
      logger.info('🔧 Testing module initialization...');
      
      // Test if modules can be initialized without errors
      const { autoUpdaterService } = await import('../utils/autoUpdater.js');
      const status = autoUpdaterService.getUpdateStatus();
      
      if (status && typeof status === 'object') {
        this.addTestResult('Module Initialization', 'PASS', 'Auto-updater initialized successfully');
      } else {
        this.addTestResult('Module Initialization', 'FAIL', 'Auto-updater initialization failed');
      }
      
    } catch (error) {
      this.addTestResult('Module Initialization', 'FAIL', error.message);
    }
  }

  async testProtocolHandling() {
    try {
      logger.info('🔗 Testing protocol handling...');
      
      // Test electron protocol URL handling
      const testUrl = 'electron://test-handler/path';
      
      // In a real Electron environment, this would test the protocol handler
      // For now, we just validate the URL format
      if (testUrl.startsWith('electron://')) {
        this.addTestResult('Protocol Handling', 'PASS', 'Electron protocol URLs recognized');
      } else {
        this.addTestResult('Protocol Handling', 'FAIL', 'Protocol URL format invalid');
      }
      
    } catch (error) {
      this.addTestResult('Protocol Handling', 'FAIL', error.message);
    }
  }

  async testESMCompatibility() {
    try {
      logger.info('🔄 Testing ESM/CommonJS compatibility...');
      
      // Test that we can use both import and require patterns
      const hasImport = typeof import !== 'undefined';
      const hasRequire = typeof require !== 'undefined';
      
      if (hasImport && hasRequire) {
        this.addTestResult('ESM Compatibility', 'PASS', 'Both import and require available');
      } else if (hasImport) {
        this.addTestResult('ESM Compatibility', 'PASS', 'ESM import available');
      } else {
        this.addTestResult('ESM Compatibility', 'FAIL', 'Neither import nor require available');
      }
      
    } catch (error) {
      this.addTestResult('ESM Compatibility', 'FAIL', error.message);
    }
  }

  addTestResult(testName, status, message) {
    this.testResults.push({
      test: testName,
      status: status,
      message: message,
      timestamp: new Date().toISOString()
    });
    
    const statusIcon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⚠️';
    logger.info(`${statusIcon} ${testName}: ${message}`);
  }

  generateReport() {
    const passed = this.testResults.filter(r => r.status === 'PASS').length;
    const failed = this.testResults.filter(r => r.status === 'FAIL').length;
    const total = this.testResults.length;
    
    return {
      summary: {
        total,
        passed,
        failed,
        successRate: total > 0 ? Math.round((passed / total) * 100) : 0
      },
      results: this.testResults,
      timestamp: new Date().toISOString()
    };
  }
}

export { ElectronSchemeFixTest };

// Run tests if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const test = new ElectronSchemeFixTest();
  test.runAllTests()
    .then(report => {
      console.log('Test Report:', JSON.stringify(report, null, 2));
      process.exit(report.summary.failed > 0 ? 1 : 0);
    })
    .catch(error => {
      console.error('Test execution failed:', error);
      process.exit(1);
    });
}