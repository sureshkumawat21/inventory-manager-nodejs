// Simple Database Enhancement Test
// Basic test without complex dependencies

import { EnhancedDatabase } from '../db/EnhancedDatabase.js';
import path from 'path';
import fs from 'fs-extra';

// Simple logger for testing
const testLogger = {
  info: (msg) => console.log(`ℹ️ ${msg}`),
  warn: (msg) => console.log(`⚠️ ${msg}`),
  error: (msg) => console.log(`❌ ${msg}`)
};

class SimpleDbTest {
  constructor() {
    this.testDbPath = path.join(process.cwd(), 'test_simple_enhanced.db');
    this.db = new EnhancedDatabase(this.testDbPath);
    this.results = [];
  }

  async runTests() {
    try {
      testLogger.info('Starting simple database enhancement tests...');
      
      // Clean up
      await this.cleanup();
      
      // Test 1: Connection and table creation
      await this.testConnection();
      
      // Test 2: Basic enhanced operations
      await this.testBasicOperations();
      
      // Generate report
      const passed = this.results.filter(r => r.status === 'PASS').length;
      const failed = this.results.filter(r => r.status === 'FAIL').length;
      
      testLogger.info(`\n📊 Test Results: ${passed} passed, ${failed} failed`);
      
      if (failed === 0) {
        testLogger.info('✅ All tests passed!');
      } else {
        testLogger.error('❌ Some tests failed:');
        this.results.filter(r => r.status === 'FAIL').forEach(r => {
          testLogger.error(`  - ${r.test}: ${r.message}`);
        });
      }
      
      return { passed, failed, total: this.results.length };
      
    } catch (error) {
      testLogger.error(`Test execution failed: ${error.message}`);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  async testConnection() {
    try {
      testLogger.info('Testing database connection...');
      
      // Connect to database
      await this.db.connect();
      
      // Check if enhanced tables exist
      const tables = ['recycle_bin', 'app_settings', 'column_configs', 'import_export_history'];
      
      for (const table of tables) {
        const exists = this.db.db.prepare(`
          SELECT name FROM sqlite_master WHERE type='table' AND name=?
        `).get(table);
        
        if (exists) {
          this.addResult(`Table ${table}`, 'PASS', 'Table exists');
        } else {
          this.addResult(`Table ${table}`, 'FAIL', 'Table not found');
        }
      }
      
      // Test WAL mode
      const journalMode = this.db.db.pragma('journal_mode', { simple: true });
      if (journalMode === 'wal') {
        this.addResult('WAL Mode', 'PASS', 'WAL mode enabled');
      } else {
        this.addResult('WAL Mode', 'FAIL', `Journal mode: ${journalMode}`);
      }
      
    } catch (error) {
      this.addResult('Connection', 'FAIL', error.message);
    }
  }

  async testBasicOperations() {
    try {
      testLogger.info('Testing basic enhanced operations...');
      
      // Test settings
      await this.db.setSetting('test_key', 'test_value', 'string', 'test');
      const value = await this.db.getSetting('test_key');
      
      if (value === 'test_value') {
        this.addResult('Settings', 'PASS', 'Setting saved and retrieved');
      } else {
        this.addResult('Settings', 'FAIL', `Expected 'test_value', got '${value}'`);
      }
      
      // Test performance metrics
      const metricResult = await this.db.recordPerformanceMetric('test_metric', 42.5, 'ms', 'test');
      
      if (metricResult.success) {
        this.addResult('Performance Metrics', 'PASS', 'Metric recorded');
      } else {
        this.addResult('Performance Metrics', 'FAIL', metricResult.error);
      }
      
      // Test statistics
      const stats = await this.db.getDatabaseStatistics();
      
      if (stats.tables && typeof stats.total_records === 'number') {
        this.addResult('Statistics', 'PASS', `${stats.total_records} total records`);
      } else {
        this.addResult('Statistics', 'FAIL', 'Invalid statistics structure');
      }
      
    } catch (error) {
      this.addResult('Basic Operations', 'FAIL', error.message);
    }
  }

  addResult(test, status, message) {
    this.results.push({ test, status, message });
    const icon = status === 'PASS' ? '✅' : '❌';
    testLogger.info(`${icon} ${test}: ${message}`);
  }

  async cleanup() {
    try {
      if (this.db && this.db.isConnected) {
        this.db.close();
      }
      
      const files = [this.testDbPath, this.testDbPath + '-wal', this.testDbPath + '-shm'];
      
      for (const file of files) {
        if (await fs.pathExists(file)) {
          await fs.remove(file);
        }
      }
      
    } catch (error) {
      testLogger.warn(`Cleanup warning: ${error.message}`);
    }
  }
}

// Run test
const test = new SimpleDbTest();
test.runTests()
  .then(results => {
    process.exit(results.failed > 0 ? 1 : 0);
  })
  .catch(error => {
    console.error('❌ Test failed:', error);
    process.exit(1);
  });