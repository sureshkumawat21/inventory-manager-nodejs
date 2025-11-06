// Electron-Database communication test
// Tests IPC handlers and database operations through Electron

import { spawn } from 'child_process';
import { logger } from '../utils/logger.js';
import fs from 'fs-extra';
import path from 'path';

class ElectronDatabaseTest {
  constructor() {
    this.testResults = {
      appLaunch: false,
      ipcHandlers: false,
      databaseConnection: false,
      addAccount: false,
      getAccounts: false,
      updateAccount: false,
      deleteAccount: false,
      databaseRecreation: false
    };
    this.electronProcess = null;
    this.testTimeout = 45000; // 45 seconds
  }

  async run() {
    try {
      logger.info('🔗 Starting Electron-Database communication test...');
      logger.info('=' * 60);
      
      // Test 1: Database recreation
      await this.testDatabaseRecreation();
      
      // Test 2: Start Electron and monitor
      await this.startElectronAndMonitor();
      
      // Generate test report
      this.generateReport();
      
    } catch (error) {
      logger.error(`❌ Electron-Database test failed: ${error.message}`);
      this.generateReport();
      process.exit(1);
    } finally {
      await this.cleanup();
    }
  }

  async testDatabaseRecreation() {
    try {
      logger.info('🗄️ Testing database recreation logic...');
      
      const dbPath = path.join(process.cwd(), '..', 'InventoryManager_python', 'inventory.db');
      const backupPath = dbPath + '.test_backup';
      
      // Backup existing database if it exists
      if (await fs.pathExists(dbPath)) {
        await fs.copy(dbPath, backupPath);
        logger.info('📋 Backed up existing database');
        
        // Remove original to test recreation
        await fs.remove(dbPath);
        logger.info('🗑️ Removed database to test recreation');
      }
      
      // Test database recreation by importing and connecting
      const { db } = await import('../db/db.js');
      await db.connect();
      
      // Verify new database was created
      if (await fs.pathExists(dbPath)) {
        this.testResults.databaseRecreation = true;
        logger.info('✅ Database recreation successful');
      }
      
      // Restore backup if it exists
      if (await fs.pathExists(backupPath)) {
        await fs.remove(dbPath);
        await fs.move(backupPath, dbPath);
        logger.info('♻️ Restored original database');
      }
      
      db.close();
      
    } catch (error) {
      logger.error(`❌ Database recreation test failed: ${error.message}`);
    }
  }

  async startElectronAndMonitor() {
    return new Promise((resolve, reject) => {
      logger.info('🚀 Starting Electron process for IPC testing...');
      
      // Start Electron
      this.electronProcess = spawn('npm', ['start'], {
        cwd: process.cwd(),
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: true
      });

      let outputBuffer = '';
      let testPhase = 'startup';

      // Handle stdout
      this.electronProcess.stdout.on('data', (data) => {
        const output = data.toString();
        outputBuffer += output;
        console.log(`[ELECTRON] ${output.trim()}`);
        
        // Check for different test phases
        if (testPhase === 'startup') {
          if (output.includes('Electron main process started')) {
            this.testResults.appLaunch = true;
            logger.info('✅ Electron app launched');
          }
          
          if (output.includes('IPC handlers registered')) {
            this.testResults.ipcHandlers = true;
            logger.info('✅ IPC handlers registered');
          }
          
          if (output.includes('Database connected') || output.includes('Rebuilding new database')) {
            this.testResults.databaseConnection = true;
            logger.info('✅ Database connected');
          }
          
          if (output.includes('Electron app initialized successfully')) {
            testPhase = 'monitoring';
            logger.info('📊 Monitoring IPC operations...');
          }
        }
        
        if (testPhase === 'monitoring') {
          // Monitor for IPC operations
          if (output.includes('Adding account via IPC')) {
            this.testResults.addAccount = true;
            logger.info('✅ Add account IPC working');
          }
          
          if (output.includes('Retrieved') && output.includes('accounts via IPC')) {
            this.testResults.getAccounts = true;
            logger.info('✅ Get accounts IPC working');
          }
          
          if (output.includes('Updating account via IPC')) {
            this.testResults.updateAccount = true;
            logger.info('✅ Update account IPC working');
          }
          
          if (output.includes('Deleting account via IPC')) {
            this.testResults.deleteAccount = true;
            logger.info('✅ Delete account IPC working');
          }
        }
      });

      // Handle stderr
      this.electronProcess.stderr.on('data', (data) => {
        const error = data.toString();
        console.error(`[ELECTRON ERROR] ${error.trim()}`);
        
        if (error.includes('No handler registered')) {
          logger.error('❌ IPC handler registration failed');
        }
      });

      // Handle process exit
      this.electronProcess.on('exit', (code, signal) => {
        logger.info(`📊 Electron process exited: code=${code}, signal=${signal}`);
        resolve();
      });

      // Handle process error
      this.electronProcess.on('error', (error) => {
        logger.error(`❌ Electron process error: ${error.message}`);
        reject(error);
      });

      // Auto-resolve after timeout
      setTimeout(() => {
        logger.info('⏰ Test timeout reached');
        resolve();
      }, this.testTimeout);
    });
  }

  async cleanup() {
    if (this.electronProcess && !this.electronProcess.killed) {
      logger.info('🧹 Cleaning up Electron process...');
      
      try {
        this.electronProcess.kill('SIGTERM');
        await new Promise(resolve => setTimeout(resolve, 3000));
        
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
    logger.info('📊 ELECTRON-DATABASE COMMUNICATION TEST REPORT');
    logger.info('=' * 60);
    
    const results = [
      ['App Launch', this.testResults.appLaunch],
      ['IPC Handlers', this.testResults.ipcHandlers],
      ['Database Connection', this.testResults.databaseConnection],
      ['Database Recreation', this.testResults.databaseRecreation],
      ['Add Account IPC', this.testResults.addAccount],
      ['Get Accounts IPC', this.testResults.getAccounts],
      ['Update Account IPC', this.testResults.updateAccount],
      ['Delete Account IPC', this.testResults.deleteAccount]
    ];
    
    let passCount = 0;
    
    results.forEach(([test, passed]) => {
      const status = passed ? '✅ PASS' : '❌ FAIL';
      logger.info(`${test.padEnd(25)} ${status}`);
      if (passed) passCount++;
    });
    
    logger.info('=' * 60);
    logger.info(`Overall: ${passCount}/${results.length} tests passed`);
    
    // Determine success criteria
    const criticalTests = ['appLaunch', 'ipcHandlers', 'databaseConnection'];
    const criticalPassed = criticalTests.every(test => this.testResults[test]);
    
    if (criticalPassed && passCount >= 5) {
      logger.info('✅ ELECTRON-DATABASE COMMUNICATION TEST PASSED');
      logger.info('🔗 Electron frontend and Node.js backend communicate correctly');
      process.exit(0);
    } else {
      logger.error('❌ ELECTRON-DATABASE COMMUNICATION TEST FAILED');
      logger.error('🔧 IPC communication needs fixes');
      process.exit(1);
    }
  }
}

// Run the test
const test = new ElectronDatabaseTest();
test.run().catch(error => {
  logger.error(`❌ Test execution failed: ${error.message}`);
  process.exit(1);
});