// Electron launch test - verifies the app starts correctly
// Tests the CommonJS/ES Module bridge and UI initialization

import { spawn } from 'child_process';
import { logger } from '../utils/logger.js';

class ElectronLaunchTest {
  constructor() {
    this.testResults = {
      processStart: false,
      componentInit: false,
      windowCreation: false,
      uiLoad: false,
      noErrors: false
    };
    this.electronProcess = null;
    this.testTimeout = 30000; // 30 seconds
  }

  async run() {
    try {
      logger.info('🖥️ Starting Electron launch test...');
      logger.info('=' * 60);
      
      // Start Electron process
      await this.startElectronProcess();
      
      // Monitor process output
      await this.monitorProcess();
      
      // Generate test report
      this.generateReport();
      
    } catch (error) {
      logger.error(`❌ Electron launch test failed: ${error.message}`);
      this.generateReport();
      process.exit(1);
    } finally {
      // Clean up
      await this.cleanup();
    }
  }

  async startElectronProcess() {
    return new Promise((resolve, reject) => {
      logger.info('🚀 Starting Electron process...');
      
      // Start Electron with npm start
      this.electronProcess = spawn('npm', ['start'], {
        cwd: process.cwd(),
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: true
      });

      let processStarted = false;
      let outputBuffer = '';

      // Handle stdout
      this.electronProcess.stdout.on('data', (data) => {
        const output = data.toString();
        outputBuffer += output;
        console.log(`[ELECTRON] ${output.trim()}`);
        
        if (!processStarted && output.includes('Electron main process started')) {
          processStarted = true;
          this.testResults.processStart = true;
          logger.info('✅ Electron process started');
        }
        
        if (output.includes('Component initialization failed') || output.includes('Failed to initialize')) {
          this.testResults.componentInit = false;
        } else if (output.includes('Configuration loaded') && output.includes('Database connected')) {
          this.testResults.componentInit = true;
          logger.info('✅ Components initialized');
        }
        
        if (output.includes('Main window created') || output.includes('ready-to-show')) {
          this.testResults.windowCreation = true;
          logger.info('✅ Main window created');
        }
        
        if (output.includes('Electron app initialized successfully')) {
          this.testResults.uiLoad = true;
          logger.info('✅ UI loaded successfully');
        }
      });

      // Handle stderr
      this.electronProcess.stderr.on('data', (data) => {
        const error = data.toString();
        console.error(`[ELECTRON ERROR] ${error.trim()}`);
        
        if (error.includes('ERR_REQUIRE_ESM') || error.includes('ERR_UNSUPPORTED_ESM_URL_SCHEME')) {
          logger.error('❌ ES Module compatibility error detected');
          this.testResults.noErrors = false;
        }
      });

      // Handle process exit
      this.electronProcess.on('exit', (code, signal) => {
        logger.info(`📊 Electron process exited with code: ${code}, signal: ${signal}`);
        
        if (code === 0 && this.testResults.processStart) {
          this.testResults.noErrors = true;
        }
      });

      // Handle process error
      this.electronProcess.on('error', (error) => {
        logger.error(`❌ Electron process error: ${error.message}`);
        reject(error);
      });

      // Resolve after a short delay to let process start
      setTimeout(() => {
        if (processStarted) {
          resolve();
        } else {
          reject(new Error('Electron process failed to start within timeout'));
        }
      }, 5000);
    });
  }

  async monitorProcess() {
    return new Promise((resolve) => {
      logger.info('👀 Monitoring Electron process for 10 seconds...');
      
      // Monitor for 10 seconds
      setTimeout(() => {
        logger.info('⏰ Monitoring period complete');
        resolve();
      }, 10000);
    });
  }

  async cleanup() {
    if (this.electronProcess && !this.electronProcess.killed) {
      logger.info('🧹 Cleaning up Electron process...');
      
      try {
        // Try graceful shutdown first
        this.electronProcess.kill('SIGTERM');
        
        // Wait a moment
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Force kill if still running
        if (!this.electronProcess.killed) {
          this.electronProcess.kill('SIGKILL');
        }
        
        logger.info('✅ Electron process cleaned up');
      } catch (error) {
        logger.warn(`⚠️ Cleanup warning: ${error.message}`);
      }
    }
  }

  generateReport() {
    logger.info('\n' + '=' * 60);
    logger.info('📊 ELECTRON LAUNCH TEST REPORT');
    logger.info('=' * 60);
    
    const results = [
      ['Process Start', this.testResults.processStart],
      ['Component Init', this.testResults.componentInit],
      ['Window Creation', this.testResults.windowCreation],
      ['UI Load', this.testResults.uiLoad],
      ['No Errors', this.testResults.noErrors]
    ];
    
    let passCount = 0;
    
    results.forEach(([test, passed]) => {
      const status = passed ? '✅ PASS' : '❌ FAIL';
      logger.info(`${test.padEnd(20)} ${status}`);
      if (passed) passCount++;
    });
    
    logger.info('=' * 60);
    logger.info(`Overall: ${passCount}/${results.length} tests passed`);
    
    // Determine success criteria
    const criticalTests = ['processStart', 'noErrors'];
    const criticalPassed = criticalTests.every(test => this.testResults[test]);
    
    if (criticalPassed && passCount >= 3) {
      logger.info('✅ ELECTRON LAUNCH TEST PASSED');
      logger.info('🖥️ Electron app launches successfully');
      process.exit(0);
    } else {
      logger.error('❌ ELECTRON LAUNCH TEST FAILED');
      logger.error('🔧 Electron app needs configuration fixes');
      process.exit(1);
    }
  }
}

// Run the test
const test = new ElectronLaunchTest();
test.run().catch(error => {
  logger.error(`❌ Electron launch test execution failed: ${error.message}`);
  process.exit(1);
});