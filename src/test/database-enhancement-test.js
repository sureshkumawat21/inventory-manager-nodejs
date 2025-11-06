// Database Enhancement Test Suite
// Tests all new enhanced database functionality

import { EnhancedDatabase } from '../db/EnhancedDatabase.js';
import { logger } from '../utils/logger.js';
import path from 'path';
import fs from 'fs-extra';

class DatabaseEnhancementTest {
  constructor() {
    this.testDbPath = path.join(process.cwd(), 'test_enhanced_inventory.db');
    this.db = new EnhancedDatabase(this.testDbPath);
    this.testResults = [];
  }

  async runAllTests() {
    try {
      logger.info('🧪 Starting Database Enhancement Tests...');
      
      // Clean up any existing test database
      await this.cleanup();
      
      // Test 1: Database connection and table creation
      await this.testDatabaseConnection();
      
      // Test 2: Migration system
      await this.testMigrationSystem();
      
      // Test 3: Recycle bin operations
      await this.testRecycleBinOperations();
      
      // Test 4: Settings management
      await this.testSettingsManagement();
      
      // Test 5: Column configuration
      await this.testColumnConfiguration();
      
      // Test 6: Import/Export history
      await this.testImportExportHistory();
      
      // Test 7: Performance metrics
      await this.testPerformanceMetrics();
      
      // Test 8: Audit logging
      await this.testAuditLogging();
      
      // Test 9: Statistics and analytics
      await this.testStatisticsAndAnalytics();
      
      // Test 10: Batch operations
      await this.testBatchOperations();
      
      // Test 11: Database maintenance
      await this.testDatabaseMaintenance();
      
      // Generate report
      const report = this.generateReport();
      logger.info('✅ Database enhancement tests completed');
      
      return report;
    } catch (error) {
      logger.error(`❌ Database enhancement tests failed: ${error.message}`);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  async testDatabaseConnection() {
    try {
      logger.info('📊 Testing database connection and enhanced tables...');
      
      // Connect to database
      await this.db.connect();
      
      // Verify enhanced tables exist
      const tables = [
        'recycle_bin', 'app_settings', 'column_configs', 
        'import_export_history', 'database_migrations', 
        'performance_metrics', 'audit_log'
      ];
      
      for (const table of tables) {
        const tableExists = this.db.db.prepare(`
          SELECT name FROM sqlite_master 
          WHERE type='table' AND name=?
        `).get(table);
        
        if (tableExists) {
          this.addTestResult('Database Connection', `Table ${table}`, 'PASS', 'Table created successfully');
        } else {
          this.addTestResult('Database Connection', `Table ${table}`, 'FAIL', 'Table not found');
        }
      }
      
      // Test WAL mode
      const journalMode = this.db.db.pragma('journal_mode', { simple: true });
      if (journalMode === 'wal') {
        this.addTestResult('Database Connection', 'WAL Mode', 'PASS', 'WAL mode enabled');
      } else {
        this.addTestResult('Database Connection', 'WAL Mode', 'FAIL', `Journal mode: ${journalMode}`);
      }
      
    } catch (error) {
      this.addTestResult('Database Connection', 'Overall', 'FAIL', error.message);
    }
  }

  async testMigrationSystem() {
    try {
      logger.info('🔄 Testing migration system...');
      
      // Test migration tracking
      const migrations = this.db.db.prepare(`
        SELECT * FROM database_migrations ORDER BY applied_date
      `).all();
      
      if (migrations.length > 0) {
        this.addTestResult('Migration System', 'Migration Tracking', 'PASS', `${migrations.length} migrations recorded`);
      } else {
        this.addTestResult('Migration System', 'Migration Tracking', 'FAIL', 'No migrations found');
      }
      
      // Test that columns were added by migrations
      const accountsSchema = this.db.db.prepare(`
        PRAGMA table_info(accounts)
      `).all();
      
      const hasLastInteraction = accountsSchema.some(col => col.name === 'last_interaction');
      const hasCreatedDate = accountsSchema.some(col => col.name === 'created_date');
      
      if (hasLastInteraction && hasCreatedDate) {
        this.addTestResult('Migration System', 'Column Additions', 'PASS', 'Migration columns added successfully');
      } else {
        this.addTestResult('Migration System', 'Column Additions', 'FAIL', 'Migration columns missing');
      }
      
    } catch (error) {
      this.addTestResult('Migration System', 'Overall', 'FAIL', error.message);
    }
  }

  async testRecycleBinOperations() {
    try {
      logger.info('🗑️ Testing recycle bin operations...');
      
      // Create a test account
      const accountResult = await this.db.addAccount({
        account_name: 'Test Account',
        uid: 'test_uid_123',
        account_category: 'test'
      });
      
      if (!accountResult.success) {
        throw new Error('Failed to create test account');
      }
      
      const accountId = accountResult.id;
      
      // Move to recycle bin
      const recycleBinResult = await this.db.moveToRecycleBin('accounts', accountId, 'test_user');
      
      if (recycleBinResult.success) {
        this.addTestResult('Recycle Bin', 'Move to Recycle Bin', 'PASS', 'Account moved successfully');
      } else {
        this.addTestResult('Recycle Bin', 'Move to Recycle Bin', 'FAIL', recycleBinResult.error);
      }
      
      // Check recycle bin contents
      const recycleBinContents = await this.db.getRecycleBinContents();
      
      if (recycleBinContents.length > 0) {
        this.addTestResult('Recycle Bin', 'Get Contents', 'PASS', `${recycleBinContents.length} items found`);
      } else {
        this.addTestResult('Recycle Bin', 'Get Contents', 'FAIL', 'No items in recycle bin');
      }
      
      // Restore from recycle bin
      if (recycleBinResult.success) {
        const restoreResult = await this.db.restoreFromRecycleBin(recycleBinResult.recycleBinId, 'test_user');
        
        if (restoreResult.success) {
          this.addTestResult('Recycle Bin', 'Restore', 'PASS', 'Account restored successfully');
        } else {
          this.addTestResult('Recycle Bin', 'Restore', 'FAIL', restoreResult.error);
        }
      }
      
    } catch (error) {
      this.addTestResult('Recycle Bin', 'Overall', 'FAIL', error.message);
    }
  }

  async testSettingsManagement() {
    try {
      logger.info('⚙️ Testing settings management...');
      
      // Test setting string value
      const setStringResult = await this.db.setSetting('test_string', 'Hello World', 'string', 'test');
      if (setStringResult.success) {
        const stringValue = await this.db.getSetting('test_string');
        if (stringValue === 'Hello World') {
          this.addTestResult('Settings', 'String Setting', 'PASS', 'String value set and retrieved');
        } else {
          this.addTestResult('Settings', 'String Setting', 'FAIL', `Expected 'Hello World', got '${stringValue}'`);
        }
      } else {
        this.addTestResult('Settings', 'String Setting', 'FAIL', setStringResult.error);
      }
      
      // Test setting boolean value
      await this.db.setSetting('test_boolean', true, 'boolean', 'test');
      const booleanValue = await this.db.getSetting('test_boolean');
      if (booleanValue === true) {
        this.addTestResult('Settings', 'Boolean Setting', 'PASS', 'Boolean value set and retrieved');
      } else {
        this.addTestResult('Settings', 'Boolean Setting', 'FAIL', `Expected true, got ${booleanValue}`);
      }
      
      // Test setting number value
      await this.db.setSetting('test_number', 42.5, 'number', 'test');
      const numberValue = await this.db.getSetting('test_number');
      if (numberValue === 42.5) {
        this.addTestResult('Settings', 'Number Setting', 'PASS', 'Number value set and retrieved');
      } else {
        this.addTestResult('Settings', 'Number Setting', 'FAIL', `Expected 42.5, got ${numberValue}`);
      }
      
      // Test setting JSON value
      const testObject = { key: 'value', number: 123 };
      await this.db.setSetting('test_json', testObject, 'json', 'test');
      const jsonValue = await this.db.getSetting('test_json');
      if (JSON.stringify(jsonValue) === JSON.stringify(testObject)) {
        this.addTestResult('Settings', 'JSON Setting', 'PASS', 'JSON value set and retrieved');
      } else {
        this.addTestResult('Settings', 'JSON Setting', 'FAIL', 'JSON value mismatch');
      }
      
      // Test encrypted setting
      await this.db.setSetting('test_encrypted', 'secret_value', 'string', 'test', true);
      const encryptedValue = await this.db.getSetting('test_encrypted');
      if (encryptedValue === 'secret_value') {
        this.addTestResult('Settings', 'Encrypted Setting', 'PASS', 'Encrypted value set and retrieved');
      } else {
        this.addTestResult('Settings', 'Encrypted Setting', 'FAIL', 'Encrypted value mismatch');
      }
      
      // Test getting settings by category
      const categorySettings = await this.db.getSettingsByCategory('test');
      if (categorySettings.length >= 5) {
        this.addTestResult('Settings', 'Category Filter', 'PASS', `${categorySettings.length} settings in category`);
      } else {
        this.addTestResult('Settings', 'Category Filter', 'FAIL', `Expected 5+ settings, got ${categorySettings.length}`);
      }
      
    } catch (error) {
      this.addTestResult('Settings', 'Overall', 'FAIL', error.message);
    }
  }

  async testColumnConfiguration() {
    try {
      logger.info('📊 Testing column configuration...');
      
      // Save column configuration
      const columnConfig = {
        is_visible: true,
        column_order: 1,
        column_width: 150,
        sort_order: 'asc',
        filter_value: 'test'
      };
      
      const saveResult = await this.db.saveColumnConfig('accounts', 'account_name', columnConfig, 'test_user');
      
      if (saveResult.success) {
        this.addTestResult('Column Config', 'Save Config', 'PASS', 'Column configuration saved');
      } else {
        this.addTestResult('Column Config', 'Save Config', 'FAIL', saveResult.error);
      }
      
      // Get column configuration
      const retrievedConfig = await this.db.getColumnConfig('accounts', 'test_user');
      
      if (retrievedConfig.length > 0) {
        const config = retrievedConfig[0];
        if (config.column_name === 'account_name' && config.column_width === 150) {
          this.addTestResult('Column Config', 'Retrieve Config', 'PASS', 'Column configuration retrieved correctly');
        } else {
          this.addTestResult('Column Config', 'Retrieve Config', 'FAIL', 'Configuration data mismatch');
        }
      } else {
        this.addTestResult('Column Config', 'Retrieve Config', 'FAIL', 'No configuration found');
      }
      
    } catch (error) {
      this.addTestResult('Column Config', 'Overall', 'FAIL', error.message);
    }
  }

  async testImportExportHistory() {
    try {
      logger.info('📁 Testing import/export history...');
      
      // Log import operation
      const importResult = await this.db.logImportOperation('accounts', '/test/path.csv', 'test.csv', 1024);
      
      if (importResult.success) {
        this.addTestResult('Import/Export', 'Log Import', 'PASS', 'Import operation logged');
        
        // Update status
        const updateResult = await this.db.updateImportExportStatus(importResult.id, 'completed', 100);
        
        if (updateResult.success) {
          this.addTestResult('Import/Export', 'Update Status', 'PASS', 'Status updated successfully');
        } else {
          this.addTestResult('Import/Export', 'Update Status', 'FAIL', updateResult.error);
        }
      } else {
        this.addTestResult('Import/Export', 'Log Import', 'FAIL', importResult.error);
      }
      
      // Log export operation
      const exportResult = await this.db.logExportOperation('pages', '/test/export.csv', 'export.csv', 50);
      
      if (exportResult.success) {
        this.addTestResult('Import/Export', 'Log Export', 'PASS', 'Export operation logged');
      } else {
        this.addTestResult('Import/Export', 'Log Export', 'FAIL', exportResult.error);
      }
      
      // Get history
      const history = await this.db.getImportExportHistory(10);
      
      if (history.length >= 2) {
        this.addTestResult('Import/Export', 'Get History', 'PASS', `${history.length} operations in history`);
      } else {
        this.addTestResult('Import/Export', 'Get History', 'FAIL', `Expected 2+ operations, got ${history.length}`);
      }
      
    } catch (error) {
      this.addTestResult('Import/Export', 'Overall', 'FAIL', error.message);
    }
  }

  async testPerformanceMetrics() {
    try {
      logger.info('📈 Testing performance metrics...');
      
      // Record performance metrics
      const metrics = [
        { name: 'query_time', value: 15.5, unit: 'ms', category: 'database' },
        { name: 'memory_usage', value: 256, unit: 'MB', category: 'system' },
        { name: 'cpu_usage', value: 45.2, unit: '%', category: 'system' }
      ];
      
      let successCount = 0;
      for (const metric of metrics) {
        const result = await this.db.recordPerformanceMetric(
          metric.name, metric.value, metric.unit, metric.category
        );
        if (result.success) successCount++;
      }
      
      if (successCount === metrics.length) {
        this.addTestResult('Performance Metrics', 'Record Metrics', 'PASS', `${successCount} metrics recorded`);
      } else {
        this.addTestResult('Performance Metrics', 'Record Metrics', 'FAIL', `Only ${successCount}/${metrics.length} metrics recorded`);
      }
      
      // Test metrics retrieval through statistics
      const stats = await this.db.getDatabaseStatistics();
      
      if (stats.performance && Object.keys(stats.performance).length > 0) {
        this.addTestResult('Performance Metrics', 'Retrieve Metrics', 'PASS', 'Metrics retrieved in statistics');
      } else {
        this.addTestResult('Performance Metrics', 'Retrieve Metrics', 'FAIL', 'No metrics found in statistics');
      }
      
    } catch (error) {
      this.addTestResult('Performance Metrics', 'Overall', 'FAIL', error.message);
    }
  }

  async testAuditLogging() {
    try {
      logger.info('📋 Testing audit logging...');
      
      // Log audit events
      const auditEvents = [
        { type: 'create', table: 'accounts', recordId: 1, newValues: { name: 'Test' } },
        { type: 'update', table: 'accounts', recordId: 1, oldValues: { name: 'Test' }, newValues: { name: 'Updated' } },
        { type: 'delete', table: 'accounts', recordId: 1, oldValues: { name: 'Updated' } }
      ];
      
      let successCount = 0;
      for (const event of auditEvents) {
        const result = await this.db.logAuditEvent(
          event.type, event.table, event.recordId, 
          event.oldValues, event.newValues, 'test_user'
        );
        if (result.success) successCount++;
      }
      
      if (successCount === auditEvents.length) {
        this.addTestResult('Audit Logging', 'Log Events', 'PASS', `${successCount} events logged`);
      } else {
        this.addTestResult('Audit Logging', 'Log Events', 'FAIL', `Only ${successCount}/${auditEvents.length} events logged`);
      }
      
      // Get audit log
      const auditLog = await this.db.getAuditLog('accounts', 1, 10);
      
      if (auditLog.length >= 3) {
        this.addTestResult('Audit Logging', 'Retrieve Log', 'PASS', `${auditLog.length} audit entries retrieved`);
      } else {
        this.addTestResult('Audit Logging', 'Retrieve Log', 'FAIL', `Expected 3+ entries, got ${auditLog.length}`);
      }
      
    } catch (error) {
      this.addTestResult('Audit Logging', 'Overall', 'FAIL', error.message);
    }
  }

  async testStatisticsAndAnalytics() {
    try {
      logger.info('📊 Testing statistics and analytics...');
      
      // Get database statistics
      const stats = await this.db.getDatabaseStatistics();
      
      if (stats.tables && stats.total_records !== undefined) {
        this.addTestResult('Statistics', 'Database Stats', 'PASS', `${stats.total_records} total records`);
      } else {
        this.addTestResult('Statistics', 'Database Stats', 'FAIL', 'Statistics structure invalid');
      }
      
      // Get enhanced statistics with timing
      const enhancedStats = await this.db.getEnhancedStats();
      
      if (enhancedStats.query_time_ms !== undefined) {
        this.addTestResult('Statistics', 'Enhanced Stats', 'PASS', `Query time: ${enhancedStats.query_time_ms}ms`);
      } else {
        this.addTestResult('Statistics', 'Enhanced Stats', 'FAIL', 'Query time not recorded');
      }
      
    } catch (error) {
      this.addTestResult('Statistics', 'Overall', 'FAIL', error.message);
    }
  }

  async testBatchOperations() {
    try {
      logger.info('⚡ Testing batch operations...');
      
      // Create test data for batch insert
      const testAccounts = [];
      for (let i = 1; i <= 10; i++) {
        testAccounts.push({
          account_name: `Batch Account ${i}`,
          uid: `batch_uid_${i}`,
          account_category: 'batch_test',
          status: 'pending'
        });
      }
      
      // Perform batch insert
      const batchResult = await this.db.batchInsert('accounts', testAccounts, 5);
      
      if (batchResult.success && batchResult.insertedCount === 10) {
        this.addTestResult('Batch Operations', 'Batch Insert', 'PASS', `${batchResult.insertedCount} records inserted`);
      } else {
        this.addTestResult('Batch Operations', 'Batch Insert', 'FAIL', batchResult.error || 'Incorrect insert count');
      }
      
      // Verify batch insert worked
      const batchAccounts = this.db.db.prepare(`
        SELECT COUNT(*) as count FROM accounts 
        WHERE account_category = 'batch_test'
      `).get();
      
      if (batchAccounts.count === 10) {
        this.addTestResult('Batch Operations', 'Verify Insert', 'PASS', 'All batch records found');
      } else {
        this.addTestResult('Batch Operations', 'Verify Insert', 'FAIL', `Expected 10 records, found ${batchAccounts.count}`);
      }
      
    } catch (error) {
      this.addTestResult('Batch Operations', 'Overall', 'FAIL', error.message);
    }
  }

  async testDatabaseMaintenance() {
    try {
      logger.info('🔧 Testing database maintenance...');
      
      // Perform maintenance
      const maintenanceResult = await this.db.performMaintenance();
      
      if (maintenanceResult.success) {
        const results = maintenanceResult.results;
        
        if (results.vacuum && results.analyze && results.checkpoint) {
          this.addTestResult('Maintenance', 'Full Maintenance', 'PASS', `Completed in ${maintenanceResult.executionTime}ms`);
        } else {
          this.addTestResult('Maintenance', 'Full Maintenance', 'PARTIAL', 'Some operations failed');
        }
      } else {
        this.addTestResult('Maintenance', 'Full Maintenance', 'FAIL', maintenanceResult.error);
      }
      
    } catch (error) {
      this.addTestResult('Maintenance', 'Overall', 'FAIL', error.message);
    }
  }

  addTestResult(category, testName, status, message) {
    this.testResults.push({
      category,
      test: testName,
      status,
      message,
      timestamp: new Date().toISOString()
    });
    
    const statusIcon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⚠️';
    logger.info(`${statusIcon} ${category} - ${testName}: ${message}`);
  }

  generateReport() {
    const passed = this.testResults.filter(r => r.status === 'PASS').length;
    const failed = this.testResults.filter(r => r.status === 'FAIL').length;
    const partial = this.testResults.filter(r => r.status === 'PARTIAL').length;
    const total = this.testResults.length;

    return {
      summary: {
        total,
        passed,
        failed,
        partial,
        successRate: total > 0 ? Math.round((passed / total) * 100) : 0
      },
      results: this.testResults,
      timestamp: new Date().toISOString()
    };
  }

  async cleanup() {
    try {
      if (this.db && this.db.isConnected) {
        this.db.close();
      }
      
      if (await fs.pathExists(this.testDbPath)) {
        await fs.remove(this.testDbPath);
      }
      
      // Also remove WAL and SHM files
      const walPath = this.testDbPath + '-wal';
      const shmPath = this.testDbPath + '-shm';
      
      if (await fs.pathExists(walPath)) {
        await fs.remove(walPath);
      }
      
      if (await fs.pathExists(shmPath)) {
        await fs.remove(shmPath);
      }
      
    } catch (error) {
      logger.warn(`⚠️ Cleanup warning: ${error.message}`);
    }
  }
}

// Export test class
export { DatabaseEnhancementTest };

// Run tests if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const test = new DatabaseEnhancementTest();
  test.runAllTests()
    .then(report => {
      console.log('\n📊 Database Enhancement Test Report:');
      console.log(`Total Tests: ${report.summary.total}`);
      console.log(`Passed: ${report.summary.passed}`);
      console.log(`Failed: ${report.summary.failed}`);
      console.log(`Partial: ${report.summary.partial}`);
      console.log(`Success Rate: ${report.summary.successRate}%`);
      
      if (report.summary.failed > 0) {
        console.log('\n❌ Failed Tests:');
        report.results
          .filter(r => r.status === 'FAIL')
          .forEach(r => console.log(`  - ${r.category} - ${r.test}: ${r.message}`));
      }
      
      process.exit(report.summary.failed > 0 ? 1 : 0);
    })
    .catch(error => {
      console.error('❌ Test execution failed:', error);
      process.exit(1);
    });
}