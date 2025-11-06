// Build Validation Test Suite for Inventory Manager Pro
// Comprehensive testing of packaging, installation, and production features

import { logger } from '../utils/logger.js';
import { autoUpdaterService } from '../utils/autoUpdater.js';
import { licenseManager } from '../utils/licenseManager.js';
import path from 'path';
import fs from 'fs-extra';
import { execSync } from 'child_process';

class BuildValidator {
  constructor() {
    this.testResults = [];
    this.buildDir = path.join(process.cwd(), 'dist');
    this.testStartTime = Date.now();
  }

  /**
   * Run complete build validation suite
   */
  async runAllTests() {
    try {
      logger.info('🧪 Starting Build Validation Test Suite...');
      
      // Test 1: Package.json validation
      await this.testPackageConfiguration();
      
      // Test 2: Build configuration validation
      await this.testBuildConfiguration();
      
      // Test 3: Asset validation
      await this.testAssetFiles();
      
      // Test 4: Auto-updater functionality
      await this.testAutoUpdater();
      
      // Test 5: License manager functionality
      await this.testLicenseManager();
      
      // Test 6: Logging system validation
      await this.testLoggingSystem();
      
      // Test 7: Build artifacts validation
      await this.testBuildArtifacts();
      
      // Test 8: Installation simulation
      await this.testInstallationProcess();
      
      // Generate comprehensive report
      const report = this.generateTestReport();
      
      logger.info('✅ Build validation completed');
      return report;
      
    } catch (error) {
      logger.error(`❌ Build validation failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Test package.json configuration
   */
  async testPackageConfiguration() {
    try {
      logger.info('📦 Testing package.json configuration...');
      
      const packagePath = path.join(process.cwd(), 'package.json');
      const packageData = await fs.readJson(packagePath);
      
      // Test required fields
      const requiredFields = ['name', 'version', 'description', 'main', 'author'];
      const missingFields = requiredFields.filter(field => !packageData[field]);
      
      if (missingFields.length > 0) {
        this.addTestResult('Package Configuration', 'FAIL', `Missing fields: ${missingFields.join(', ')}`);
        return;
      }
      
      // Test build configuration
      if (!packageData.build) {
        this.addTestResult('Package Configuration', 'FAIL', 'Missing build configuration');
        return;
      }
      
      // Test scripts
      const requiredScripts = ['start', 'build', 'build:prod'];
      const missingScripts = requiredScripts.filter(script => !packageData.scripts[script]);
      
      if (missingScripts.length > 0) {
        this.addTestResult('Package Configuration', 'FAIL', `Missing scripts: ${missingScripts.join(', ')}`);
        return;
      }
      
      // Test version format
      const versionRegex = /^\d+\.\d+\.\d+$/;
      if (!versionRegex.test(packageData.version)) {
        this.addTestResult('Package Configuration', 'FAIL', `Invalid version format: ${packageData.version}`);
        return;
      }
      
      this.addTestResult('Package Configuration', 'PASS', `Version ${packageData.version} with all required fields`);
      
    } catch (error) {
      this.addTestResult('Package Configuration', 'FAIL', error.message);
    }
  }

  /**
   * Test build configuration files
   */
  async testBuildConfiguration() {
    try {
      logger.info('🔧 Testing build configuration...');
      
      const configFiles = [
        'forge.config.js',
        'electron-builder.yml',
        'build/installer.nsh'
      ];
      
      const missingFiles = [];
      
      for (const file of configFiles) {
        const filePath = path.join(process.cwd(), file);
        if (!await fs.pathExists(filePath)) {
          missingFiles.push(file);
        }
      }
      
      if (missingFiles.length > 0) {
        this.addTestResult('Build Configuration', 'FAIL', `Missing files: ${missingFiles.join(', ')}`);
        return;
      }
      
      // Test forge.config.js
      try {
        const forgeConfig = await import(path.join(process.cwd(), 'forge.config.js'));
        if (!forgeConfig.default || !forgeConfig.default.packagerConfig) {
          this.addTestResult('Build Configuration', 'FAIL', 'Invalid forge.config.js structure');
          return;
        }
      } catch (error) {
        this.addTestResult('Build Configuration', 'FAIL', `forge.config.js error: ${error.message}`);
        return;
      }
      
      this.addTestResult('Build Configuration', 'PASS', 'All configuration files present and valid');
      
    } catch (error) {
      this.addTestResult('Build Configuration', 'FAIL', error.message);
    }
  }

  /**
   * Test asset files
   */
  async testAssetFiles() {
    try {
      logger.info('🎨 Testing asset files...');
      
      const assetFiles = [
        'assets/icon.ico',
        'assets/loading.gif',
        'LICENSE',
        'README.txt'
      ];
      
      const missingAssets = [];
      
      for (const asset of assetFiles) {
        const assetPath = path.join(process.cwd(), asset);
        if (!await fs.pathExists(assetPath)) {
          missingAssets.push(asset);
        }
      }
      
      if (missingAssets.length > 0) {
        this.addTestResult('Asset Files', 'FAIL', `Missing assets: ${missingAssets.join(', ')}`);
        return;
      }
      
      // Test icon file (should be actual ICO format in production)
      const iconPath = path.join(process.cwd(), 'assets/icon.ico');
      const iconStats = await fs.stat(iconPath);
      
      if (iconStats.size < 1000) {
        this.addTestResult('Asset Files', 'WARN', 'Icon file appears to be placeholder (size < 1KB)');
      } else {
        this.addTestResult('Asset Files', 'PASS', 'All asset files present');
      }
      
    } catch (error) {
      this.addTestResult('Asset Files', 'FAIL', error.message);
    }
  }

  /**
   * Test auto-updater functionality
   */
  async testAutoUpdater() {
    try {
      logger.info('🔄 Testing auto-updater functionality...');
      
      // Test auto-updater initialization
      const updateStatus = autoUpdaterService.getUpdateStatus();
      
      if (!updateStatus.currentVersion) {
        this.addTestResult('Auto-Updater', 'FAIL', 'Auto-updater not properly initialized');
        return;
      }
      
      // Test update check (development mode)
      const updateCheck = await autoUpdaterService.checkForUpdates();
      
      if (!updateCheck.success && updateCheck.error) {
        this.addTestResult('Auto-Updater', 'FAIL', `Update check failed: ${updateCheck.error}`);
        return;
      }
      
      // Test version.json file
      const versionPath = path.join(process.cwd(), 'version.json');
      if (await fs.pathExists(versionPath)) {
        const versionData = await fs.readJson(versionPath);
        
        if (!versionData.version || !versionData.changelog) {
          this.addTestResult('Auto-Updater', 'FAIL', 'Invalid version.json structure');
          return;
        }
      }
      
      this.addTestResult('Auto-Updater', 'PASS', `Update system functional (v${updateStatus.currentVersion})`);
      
    } catch (error) {
      this.addTestResult('Auto-Updater', 'FAIL', error.message);
    }
  }

  /**
   * Test license manager functionality
   */
  async testLicenseManager() {
    try {
      logger.info('🔐 Testing license manager functionality...');
      
      // Test license manager initialization
      const licenseStatus = licenseManager.getLicenseStatus();
      
      if (!licenseStatus.deviceId) {
        this.addTestResult('License Manager', 'FAIL', 'Device ID not generated');
        return;
      }
      
      // Test license validation (development mode)
      const validation = await licenseManager.validateLicense();
      
      if (!validation) {
        this.addTestResult('License Manager', 'FAIL', 'License validation failed');
        return;
      }
      
      // Test grace period calculation
      const remainingDays = licenseManager.getRemainingGraceDays();
      
      if (typeof remainingDays !== 'number') {
        this.addTestResult('License Manager', 'FAIL', 'Grace period calculation failed');
        return;
      }
      
      this.addTestResult('License Manager', 'PASS', `License system functional (${remainingDays} days grace)`);
      
    } catch (error) {
      this.addTestResult('License Manager', 'FAIL', error.message);
    }
  }

  /**
   * Test logging system
   */
  async testLoggingSystem() {
    try {
      logger.info('📝 Testing logging system...');
      
      // Test log directory creation
      const logsDir = logger.getLogsDirectory();
      
      if (!await fs.pathExists(logsDir)) {
        this.addTestResult('Logging System', 'FAIL', 'Logs directory not created');
        return;
      }
      
      // Test log writing
      logger.info('Test log entry for validation');
      logger.error('Test error entry for validation');
      
      // Wait a moment for logs to be written
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Check if log files exist
      const logFiles = await fs.readdir(logsDir);
      const hasAppLog = logFiles.some(file => file.includes('app'));
      const hasErrorLog = logFiles.some(file => file.includes('error'));
      
      if (!hasAppLog || !hasErrorLog) {
        this.addTestResult('Logging System', 'FAIL', 'Log files not created properly');
        return;
      }
      
      // Test support bundle creation
      try {
        const bundlePath = await logger.createSupportBundle();
        
        if (await fs.pathExists(bundlePath)) {
          const bundleStats = await fs.stat(bundlePath);
          this.addTestResult('Logging System', 'PASS', `Logging functional, support bundle: ${Math.round(bundleStats.size / 1024)}KB`);
          
          // Clean up test bundle
          await fs.remove(bundlePath);
        } else {
          this.addTestResult('Logging System', 'FAIL', 'Support bundle creation failed');
        }
      } catch (bundleError) {
        this.addTestResult('Logging System', 'WARN', `Logging works, bundle creation failed: ${bundleError.message}`);
      }
      
    } catch (error) {
      this.addTestResult('Logging System', 'FAIL', error.message);
    }
  }

  /**
   * Test build artifacts
   */
  async testBuildArtifacts() {
    try {
      logger.info('📦 Testing build artifacts...');
      
      if (!await fs.pathExists(this.buildDir)) {
        this.addTestResult('Build Artifacts', 'SKIP', 'No build directory found (run npm run build first)');
        return;
      }
      
      const files = await fs.readdir(this.buildDir);
      const exeFiles = files.filter(f => f.endsWith('.exe'));
      
      if (exeFiles.length === 0) {
        this.addTestResult('Build Artifacts', 'SKIP', 'No EXE files found in build directory');
        return;
      }
      
      // Check for expected files
      const hasSetup = exeFiles.some(f => f.includes('Setup'));
      const hasPortable = exeFiles.some(f => f.includes('portable'));
      
      let artifactInfo = `${exeFiles.length} EXE files`;
      if (hasSetup) artifactInfo += ', Setup installer';
      if (hasPortable) artifactInfo += ', Portable version';
      
      // Calculate total size
      let totalSize = 0;
      for (const file of exeFiles) {
        const filePath = path.join(this.buildDir, file);
        const stats = await fs.stat(filePath);
        totalSize += stats.size;
      }
      
      const totalSizeMB = Math.round(totalSize / 1024 / 1024);
      
      this.addTestResult('Build Artifacts', 'PASS', `${artifactInfo} (${totalSizeMB}MB total)`);
      
    } catch (error) {
      this.addTestResult('Build Artifacts', 'FAIL', error.message);
    }
  }

  /**
   * Test installation process simulation
   */
  async testInstallationProcess() {
    try {
      logger.info('💿 Testing installation process...');
      
      // This is a simulation - in real testing, you would install on a clean VM
      
      // Check if NSIS script exists
      const nsisScript = path.join(process.cwd(), 'build/installer.nsh');
      
      if (!await fs.pathExists(nsisScript)) {
        this.addTestResult('Installation Process', 'FAIL', 'NSIS installer script not found');
        return;
      }
      
      // Validate NSIS script content
      const nsisContent = await fs.readFile(nsisScript, 'utf8');
      
      const requiredSections = [
        'PRODUCT_NAME',
        'PRODUCT_VERSION',
        'PRODUCT_PUBLISHER',
        'MUI_PAGE_WELCOME',
        'MUI_PAGE_LICENSE',
        'MUI_PAGE_DIRECTORY'
      ];
      
      const missingSections = requiredSections.filter(section => !nsisContent.includes(section));
      
      if (missingSections.length > 0) {
        this.addTestResult('Installation Process', 'FAIL', `NSIS script missing: ${missingSections.join(', ')}`);
        return;
      }
      
      // Check for proper branding
      if (!nsisContent.includes('Inventory Manager Pro') || !nsisContent.includes('Raghu Kumawat')) {
        this.addTestResult('Installation Process', 'FAIL', 'NSIS script missing proper branding');
        return;
      }
      
      this.addTestResult('Installation Process', 'PASS', 'NSIS installer script properly configured');
      
    } catch (error) {
      this.addTestResult('Installation Process', 'FAIL', error.message);
    }
  }

  /**
   * Add test result
   */
  addTestResult(testName, status, message) {
    const result = {
      test: testName,
      status: status,
      message: message,
      timestamp: new Date().toISOString()
    };
    
    this.testResults.push(result);
    
    const statusIcon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : status === 'WARN' ? '⚠️' : '⏭️';
    logger.info(`${statusIcon} ${testName}: ${message}`);
  }

  /**
   * Generate comprehensive test report
   */
  generateTestReport() {
    const endTime = Date.now();
    const duration = endTime - this.testStartTime;
    
    const passed = this.testResults.filter(r => r.status === 'PASS').length;
    const failed = this.testResults.filter(r => r.status === 'FAIL').length;
    const warnings = this.testResults.filter(r => r.status === 'WARN').length;
    const skipped = this.testResults.filter(r => r.status === 'SKIP').length;
    const total = this.testResults.length;
    
    const report = {
      summary: {
        total: total,
        passed: passed,
        failed: failed,
        warnings: warnings,
        skipped: skipped,
        duration: duration,
        successRate: total > 0 ? Math.round((passed / (total - skipped)) * 100) : 0
      },
      results: this.testResults,
      timestamp: new Date().toISOString(),
      buildInfo: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch
      }
    };
    
    // Log summary
    logger.info('📊 Build Validation Report:');
    logger.info(`   Duration: ${Math.round(duration / 1000)}s`);
    logger.info(`   Total Tests: ${total}`);
    logger.info(`   ✅ Passed: ${passed}`);
    logger.info(`   ❌ Failed: ${failed}`);
    logger.info(`   ⚠️ Warnings: ${warnings}`);
    logger.info(`   ⏭️ Skipped: ${skipped}`);
    logger.info(`   Success Rate: ${report.summary.successRate}%`);
    
    // Detailed results
    this.testResults.forEach(result => {
      const statusIcon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : 
                        result.status === 'WARN' ? '⚠️' : '⏭️';
      logger.info(`   ${statusIcon} ${result.test}: ${result.message}`);
    });
    
    return report;
  }

  /**
   * Save report to file
   */
  async saveReport(report, filePath = null) {
    try {
      const reportPath = filePath || path.join(process.cwd(), 'build-validation-report.json');
      await fs.writeJson(reportPath, report, { spaces: 2 });
      logger.info(`📄 Build validation report saved: ${reportPath}`);
      return reportPath;
    } catch (error) {
      logger.error(`❌ Failed to save report: ${error.message}`);
      throw error;
    }
  }
}

// Export for use in other test files
export { BuildValidator };

// Run tests if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const validator = new BuildValidator();
  
  validator.runAllTests()
    .then(report => validator.saveReport(report))
    .then(() => {
      const failedTests = validator.testResults.filter(r => r.status === 'FAIL');
      if (failedTests.length > 0) {
        logger.error(`💥 Build validation failed with ${failedTests.length} failures`);
        process.exit(1);
      } else {
        logger.info('🎉 Build validation completed successfully');
        process.exit(0);
      }
    })
    .catch((error) => {
      logger.error(`💥 Build validation crashed: ${error.message}`);
      process.exit(1);
    });
}