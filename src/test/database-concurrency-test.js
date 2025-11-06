// Test database concurrency and WAL mode functionality
// This test verifies that the SQLite locking issues are resolved

import { db } from '../db/db.js';
import { logger } from '../utils/logger.js';
import path from 'path';
import fs from 'fs-extra';

class DatabaseConcurrencyTest {
  constructor() {
    this.testDbPath = path.join(process.cwd(), 'test_concurrency.db');
    this.testResults = [];
  }

  async runAllTests() {
    logger.info('🧪 Starting Database Concurrency Tests');
    
    try {
      // Clean up any existing test database
      await this.cleanup();
      
      // Initialize test database
      await this.initializeTestDatabase();
      
      // Run concurrency tests
      await this.testWALMode();
      await this.testConcurrentWrites();
      await this.testConcurrentReads();
      await this.testTransactionQueue();
      await this.testDatabaseLocking();
      
      // Cleanup
      await this.cleanup();
      
      this.printResults();
      
    } catch (error) {
      logger.error(`❌ Test suite failed: ${error.message}`);
      await this.cleanup();
      throw error;
    }
  }

  async initializeTestDatabase() {
    logger.info('📋 Initializing test database');
    
    // Import the database class
    const { InventoryDatabase } = await import('../db/db.js');
    
    // Create test database instance
    const testDb = new InventoryDatabase(this.testDbPath);
    await testDb.connect();
    
    // Verify WAL mode is enabled
    const info = testDb.getConnectionInfo();
    if (info.journalMode !== 'wal') {
      throw new Error(`Expected WAL mode, got: ${info.journalMode}`);
    }
    
    logger.info(`✅ Test database initialized with WAL mode: ${this.testDbPath}`);
    testDb.close();
    
    this.addResult('Database Initialization', true, 'WAL mode enabled successfully');
  }

  async testWALMode() {
    logger.info('🔄 Testing WAL mode configuration');
    
    const { InventoryDatabase } = await import('../db/db.js');
    const testDb = new InventoryDatabase(this.testDbPath);
    await testDb.connect();
    
    const info = testDb.getConnectionInfo();
    
    const walEnabled = info.journalMode === 'wal';
    const busyTimeoutSet = info.busyTimeout >= 5000;
    
    testDb.close();
    
    this.addResult('WAL Mode Test', walEnabled && busyTimeoutSet, 
      `Journal mode: ${info.journalMode}, Busy timeout: ${info.busyTimeout}ms`);
  }

  async testConcurrentWrites() {
    logger.info('✍️ Testing concurrent write operations');
    
    const promises = [];
    const numOperations = 10;
    
    // Create multiple database connections for concurrent writes
    for (let i = 0; i < numOperations; i++) {
      promises.push(this.performWrite(i));
    }
    
    try {
      const results = await Promise.all(promises);
      const successCount = results.filter(r => r.success).length;
      
      this.addResult('Concurrent Writes', successCount === numOperations, 
        `${successCount}/${numOperations} writes succeeded`);
        
    } catch (error) {
      this.addResult('Concurrent Writes', false, `Error: ${error.message}`);
    }
  }

  async performWrite(index) {
    const { InventoryDatabase } = await import('../db/db.js');
    const testDb = new InventoryDatabase(this.testDbPath);
    
    try {
      await testDb.connect();
      
      const result = await testDb.addAccount({
        account_name: `Test Account ${index}`,
        uid: `test_uid_${index}`,
        status: 'active'
      });
      
      testDb.close();
      return result;
      
    } catch (error) {
      testDb.close();
      throw error;
    }
  }

  async testConcurrentReads() {
    logger.info('📖 Testing concurrent read operations');
    
    const promises = [];
    const numReads = 15;
    
    // Create multiple database connections for concurrent reads
    for (let i = 0; i < numReads; i++) {
      promises.push(this.performRead());
    }
    
    try {
      const results = await Promise.all(promises);
      const successCount = results.filter(r => Array.isArray(r)).length;
      
      this.addResult('Concurrent Reads', successCount === numReads, 
        `${successCount}/${numReads} reads succeeded`);
        
    } catch (error) {
      this.addResult('Concurrent Reads', false, `Error: ${error.message}`);
    }
  }

  async performRead() {
    const { InventoryDatabase } = await import('../db/db.js');
    const testDb = new InventoryDatabase(this.testDbPath);
    
    try {
      await testDb.connect();
      const accounts = await testDb.getAllAccounts();
      testDb.close();
      return accounts;
      
    } catch (error) {
      testDb.close();
      throw error;
    }
  }

  async testTransactionQueue() {
    logger.info('🔄 Testing transaction queue functionality');
    
    const { InventoryDatabase } = await import('../db/db.js');
    const testDb = new InventoryDatabase(this.testDbPath);
    await testDb.connect();
    
    try {
      // Test transaction execution
      const operations = () => {
        const stmt = testDb.db.prepare('INSERT INTO accounts (account_name, uid) VALUES (?, ?)');
        stmt.run('Transaction Test', 'tx_test_uid');
        return { success: true };
      };
      
      const result = await testDb.executeTransaction(operations);
      
      testDb.close();
      
      this.addResult('Transaction Queue', result.success, 'Transaction executed successfully');
      
    } catch (error) {
      testDb.close();
      this.addResult('Transaction Queue', false, `Error: ${error.message}`);
    }
  }

  async testDatabaseLocking() {
    logger.info('🔒 Testing database locking resistance');
    
    const promises = [];
    const numConnections = 5;
    
    // Create multiple connections that perform mixed operations
    for (let i = 0; i < numConnections; i++) {
      promises.push(this.performMixedOperations(i));
    }
    
    try {
      const results = await Promise.all(promises);
      const successCount = results.filter(r => r.success).length;
      
      this.addResult('Database Locking Resistance', successCount === numConnections, 
        `${successCount}/${numConnections} mixed operations succeeded`);
        
    } catch (error) {
      this.addResult('Database Locking Resistance', false, `Error: ${error.message}`);
    }
  }

  async performMixedOperations(index) {
    const { InventoryDatabase } = await import('../db/db.js');
    const testDb = new InventoryDatabase(this.testDbPath);
    
    try {
      await testDb.connect();
      
      // Perform a mix of read and write operations
      await testDb.getAllAccounts();
      
      const addResult = await testDb.addAccount({
        account_name: `Mixed Op Account ${index}`,
        uid: `mixed_uid_${index}`,
        status: 'pending'
      });
      
      await testDb.getAllAccounts();
      
      if (addResult.success) {
        await testDb.updateAccount(addResult.id, { status: 'active' });
      }
      
      testDb.close();
      return { success: true };
      
    } catch (error) {
      testDb.close();
      throw error;
    }
  }

  addResult(testName, success, details) {
    this.testResults.push({
      test: testName,
      success,
      details,
      timestamp: new Date().toISOString()
    });
    
    const status = success ? '✅' : '❌';
    logger.info(`${status} ${testName}: ${details}`);
  }

  printResults() {
    logger.info('\n📊 Database Concurrency Test Results:');
    logger.info('=' .repeat(60));
    
    let passedTests = 0;
    
    this.testResults.forEach(result => {
      const status = result.success ? '✅ PASS' : '❌ FAIL';
      logger.info(`${status} ${result.test}`);
      logger.info(`   Details: ${result.details}`);
      
      if (result.success) passedTests++;
    });
    
    logger.info('=' .repeat(60));
    logger.info(`📈 Summary: ${passedTests}/${this.testResults.length} tests passed`);
    
    if (passedTests === this.testResults.length) {
      logger.info('🎉 All database concurrency tests passed! SQLite locking issues resolved.');
    } else {
      logger.error('⚠️ Some tests failed. Database locking issues may still exist.');
    }
  }

  async cleanup() {
    try {
      if (await fs.pathExists(this.testDbPath)) {
        await fs.remove(this.testDbPath);
      }
      
      // Also remove WAL and SHM files
      const walFile = this.testDbPath + '-wal';
      const shmFile = this.testDbPath + '-shm';
      
      if (await fs.pathExists(walFile)) {
        await fs.remove(walFile);
      }
      
      if (await fs.pathExists(shmFile)) {
        await fs.remove(shmFile);
      }
      
      logger.info('🧹 Test database cleanup completed');
      
    } catch (error) {
      logger.warn(`⚠️ Cleanup warning: ${error.message}`);
    }
  }
}

// Run tests if called directly
async function runTests() {
  console.log('🧪 Starting Database Concurrency Tests');
  
  const test = new DatabaseConcurrencyTest();
  
  try {
    await test.runAllTests();
    console.log('✅ Database concurrency test suite completed');
    process.exit(0);
  } catch (error) {
    console.error(`❌ Test suite failed: ${error.message}`);
    console.error(error.stack);
    process.exit(1);
  }
}

// Check if this file is being run directly
const isMainModule = process.argv[1] && process.argv[1].includes('database-concurrency-test.js');
if (isMainModule) {
  runTests();
}

export { DatabaseConcurrencyTest };