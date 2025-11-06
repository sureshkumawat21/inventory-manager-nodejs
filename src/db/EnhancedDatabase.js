// Enhanced Database Schema and Operations
// Extends InventoryDatabase with complete Python feature parity
// Adds: recycle_bin, app_settings, column_configs, import_export_history tables

import { InventoryDatabase } from './db.js';
import { logger } from '../utils/logger.js';
import { secureData } from '../utils/secureData.js';
import path from 'path';
import fs from 'fs-extra';

class EnhancedDatabase extends InventoryDatabase {
  constructor(dbPath = null) {
    super(dbPath);
    this.schemaVersion = '2.0.0';
    this.migrationHistory = [];
  }

  async connect() {
    // Call parent connect first
    await super.connect();
    
    // Check if we need to run migrations
    await this.runMigrations();
    
    return true;
  }

  async createTables() {
    // Call parent createTables first to create existing tables
    await super.createTables();
    
    // Add new enhanced tables
    const enhancedTables = [
      // Recycle bin for soft deletes - matches Python functionality
      `CREATE TABLE IF NOT EXISTS recycle_bin (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT NOT NULL,
        record_id INTEGER NOT NULL,
        record_data TEXT NOT NULL,
        deleted_date TEXT DEFAULT CURRENT_TIMESTAMP,
        deleted_by TEXT,
        original_table_schema TEXT,
        restore_dependencies TEXT
      )`,

      // Application settings - matches Python configuration system
      `CREATE TABLE IF NOT EXISTS app_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        setting_key TEXT UNIQUE NOT NULL,
        setting_value TEXT,
        setting_type TEXT DEFAULT 'string',
        setting_category TEXT DEFAULT 'general',
        is_encrypted INTEGER DEFAULT 0,
        description TEXT,
        default_value TEXT,
        updated_date TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_by TEXT
      )`,

      // Column configurations for table customization - matches Python UI
      `CREATE TABLE IF NOT EXISTS column_configs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT NOT NULL,
        column_name TEXT NOT NULL,
        is_visible INTEGER DEFAULT 1,
        column_order INTEGER DEFAULT 0,
        column_width INTEGER DEFAULT 100,
        sort_order TEXT DEFAULT 'none',
        filter_value TEXT,
        user_id TEXT DEFAULT 'default',
        created_date TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_date TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(table_name, column_name, user_id)
      )`,

      // Import/Export history tracking - matches Python data management
      `CREATE TABLE IF NOT EXISTS import_export_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        operation_type TEXT NOT NULL, -- 'import' or 'export'
        operation_subtype TEXT, -- 'accounts', 'pages', 'full_backup', etc.
        file_path TEXT,
        file_name TEXT,
        file_size INTEGER,
        record_count INTEGER DEFAULT 0,
        success_count INTEGER DEFAULT 0,
        error_count INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
        progress_percentage INTEGER DEFAULT 0,
        error_details TEXT,
        validation_results TEXT,
        created_date TEXT DEFAULT CURRENT_TIMESTAMP,
        started_date TEXT,
        completed_date TEXT,
        created_by TEXT
      )`,

      // Database migrations tracking
      `CREATE TABLE IF NOT EXISTS database_migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        migration_name TEXT UNIQUE NOT NULL,
        migration_version TEXT NOT NULL,
        applied_date TEXT DEFAULT CURRENT_TIMESTAMP,
        execution_time_ms INTEGER,
        success INTEGER DEFAULT 1,
        error_message TEXT
      )`,

      // Performance metrics tracking - matches Python monitoring
      `CREATE TABLE IF NOT EXISTS performance_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        metric_name TEXT NOT NULL,
        metric_value REAL NOT NULL,
        metric_unit TEXT,
        metric_category TEXT,
        recorded_date TEXT DEFAULT CURRENT_TIMESTAMP,
        context_data TEXT
      )`,

      // Audit log for sensitive operations - matches Python security
      `CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        operation_type TEXT NOT NULL,
        table_name TEXT,
        record_id INTEGER,
        old_values TEXT,
        new_values TEXT,
        user_id TEXT,
        ip_address TEXT,
        user_agent TEXT,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
        success INTEGER DEFAULT 1,
        error_message TEXT
      )`
    ];

    // Create enhanced tables
    for (const tableSQL of enhancedTables) {
      try {
        this.db.exec(tableSQL);
      } catch (error) {
        logger.error(`Error creating enhanced table: ${error.message}`);
        throw error;
      }
    }

    // Create additional indexes for enhanced functionality
    const enhancedIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_recycle_bin_table_record ON recycle_bin (table_name, record_id)',
      'CREATE INDEX IF NOT EXISTS idx_app_settings_category ON app_settings (setting_category)',
      'CREATE INDEX IF NOT EXISTS idx_column_configs_table_user ON column_configs (table_name, user_id)',
      'CREATE INDEX IF NOT EXISTS idx_import_export_type_status ON import_export_history (operation_type, status)',
      'CREATE INDEX IF NOT EXISTS idx_performance_metrics_name_date ON performance_metrics (metric_name, recorded_date)',
      'CREATE INDEX IF NOT EXISTS idx_audit_log_operation_timestamp ON audit_log (operation_type, timestamp)'
    ];

    for (const indexSQL of enhancedIndexes) {
      try {
        this.db.exec(indexSQL);
      } catch (error) {
        logger.warn(`Enhanced index creation warning: ${error.message}`);
      }
    }

    logger.info('✅ Enhanced database tables and indexes created');
  }

  // Migration system
  async runMigrations() {
    try {
      // Check if migrations table exists
      const migrationTableExists = this.db.prepare(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name='database_migrations'
      `).get();

      if (!migrationTableExists) {
        // Create migrations table first
        this.db.exec(`
          CREATE TABLE database_migrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            migration_name TEXT UNIQUE NOT NULL,
            migration_version TEXT NOT NULL,
            applied_date TEXT DEFAULT CURRENT_TIMESTAMP,
            execution_time_ms INTEGER,
            success INTEGER DEFAULT 1,
            error_message TEXT
          )
        `);
      }

      // Define migrations
      const migrations = [
        {
          name: 'add_last_interaction_to_accounts',
          version: '2.0.1',
          sql: `ALTER TABLE accounts ADD COLUMN last_interaction TEXT`
        },
        {
          name: 'add_created_date_to_accounts',
          version: '2.0.2',
          sql: `ALTER TABLE accounts ADD COLUMN created_date TEXT DEFAULT CURRENT_TIMESTAMP`
        },
        {
          name: 'add_video_start_end_dates_to_pages',
          version: '2.0.3',
          sql: `
            ALTER TABLE pages ADD COLUMN video_start_date TEXT;
            ALTER TABLE pages ADD COLUMN video_end_date TEXT;
            ALTER TABLE pages ADD COLUMN reels_start_date TEXT;
            ALTER TABLE pages ADD COLUMN reels_end_date TEXT;
            ALTER TABLE pages ADD COLUMN photo_start_date TEXT;
            ALTER TABLE pages ADD COLUMN photo_end_date TEXT;
          `
        }
      ];

      // Run each migration
      for (const migration of migrations) {
        await this.runMigration(migration);
      }

      logger.info('✅ Database migrations completed');
    } catch (error) {
      logger.error(`❌ Migration failed: ${error.message}`);
      throw error;
    }
  }

  async runMigration(migration) {
    try {
      // Check if migration already applied
      const existingMigration = this.db.prepare(`
        SELECT * FROM database_migrations 
        WHERE migration_name = ?
      `).get(migration.name);

      if (existingMigration) {
        logger.info(`⏭️ Migration ${migration.name} already applied`);
        return;
      }

      const startTime = Date.now();
      
      // Execute migration
      const statements = migration.sql.split(';').filter(s => s.trim());
      for (const statement of statements) {
        if (statement.trim()) {
          this.db.exec(statement);
        }
      }

      const executionTime = Date.now() - startTime;

      // Record migration
      this.db.prepare(`
        INSERT INTO database_migrations (
          migration_name, migration_version, execution_time_ms
        ) VALUES (?, ?, ?)
      `).run(migration.name, migration.version, executionTime);

      logger.info(`✅ Migration ${migration.name} applied in ${executionTime}ms`);
    } catch (error) {
      // Record failed migration
      this.db.prepare(`
        INSERT INTO database_migrations (
          migration_name, migration_version, success, error_message
        ) VALUES (?, ?, 0, ?)
      `).run(migration.name, migration.version, error.message);

      logger.error(`❌ Migration ${migration.name} failed: ${error.message}`);
      throw error;
    }
  }

  // Recycle Bin Operations
  async moveToRecycleBin(tableName, recordId, deletedBy = 'system') {
    return await this.safeExecute(async () => {
      // Get the record data before deletion
      const recordData = this.db.prepare(`SELECT * FROM ${tableName} WHERE ${this.getPrimaryKeyColumn(tableName)} = ?`).get(recordId);
      
      if (!recordData) {
        return { success: false, error: 'Record not found' };
      }

      // Get table schema for restoration
      const tableSchema = this.db.prepare(`
        SELECT sql FROM sqlite_master 
        WHERE type='table' AND name=?
      `).get(tableName);

      // Insert into recycle bin
      const recycleBinStmt = this.db.prepare(`
        INSERT INTO recycle_bin (
          table_name, record_id, record_data, deleted_by, original_table_schema
        ) VALUES (?, ?, ?, ?, ?)
      `);

      const recycleBinResult = recycleBinStmt.run(
        tableName,
        recordId,
        JSON.stringify(recordData),
        deletedBy,
        tableSchema ? tableSchema.sql : null
      );

      // Soft delete the record
      const deleteStmt = this.db.prepare(`UPDATE ${tableName} SET is_deleted = 1 WHERE ${this.getPrimaryKeyColumn(tableName)} = ?`);
      deleteStmt.run(recordId);

      // Log audit trail
      await this.logAuditEvent('soft_delete', tableName, recordId, recordData, null, deletedBy);

      logger.info(`✅ Record moved to recycle bin: ${tableName} ID ${recordId}`);
      return { success: true, recycleBinId: recycleBinResult.lastInsertRowid };
    }).catch(error => {
      logger.error(`❌ Failed to move to recycle bin: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  async restoreFromRecycleBin(recycleBinId, restoredBy = 'system') {
    return await this.safeExecute(async () => {
      // Get recycle bin record
      const recycleBinRecord = this.db.prepare(`
        SELECT * FROM recycle_bin WHERE id = ?
      `).get(recycleBinId);

      if (!recycleBinRecord) {
        return { success: false, error: 'Recycle bin record not found' };
      }

      const recordData = JSON.parse(recycleBinRecord.record_data);
      const tableName = recycleBinRecord.table_name;
      const recordId = recycleBinRecord.record_id;

      // Restore the record (unmark as deleted)
      const restoreStmt = this.db.prepare(`UPDATE ${tableName} SET is_deleted = 0 WHERE ${this.getPrimaryKeyColumn(tableName)} = ?`);
      const result = restoreStmt.run(recordId);

      if (result.changes === 0) {
        // Record doesn't exist, need to re-insert
        const columns = Object.keys(recordData);
        const placeholders = columns.map(() => '?').join(', ');
        const insertStmt = this.db.prepare(`
          INSERT INTO ${tableName} (${columns.join(', ')}) 
          VALUES (${placeholders})
        `);
        insertStmt.run(...Object.values(recordData));
      }

      // Remove from recycle bin
      this.db.prepare(`DELETE FROM recycle_bin WHERE id = ?`).run(recycleBinId);

      // Log audit trail
      await this.logAuditEvent('restore', tableName, recordId, null, recordData, restoredBy);

      logger.info(`✅ Record restored from recycle bin: ${tableName} ID ${recordId}`);
      return { success: true };
    }).catch(error => {
      logger.error(`❌ Failed to restore from recycle bin: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  async getRecycleBinContents(tableName = null) {
    return await this.safeExecute(async () => {
      let query = `
        SELECT rb.*, 
               CASE 
                 WHEN rb.table_name = 'accounts' THEN json_extract(rb.record_data, '$.account_name')
                 WHEN rb.table_name = 'pages' THEN json_extract(rb.record_data, '$.page_name')
                 ELSE 'Unknown'
               END as display_name
        FROM recycle_bin rb
      `;
      
      if (tableName) {
        query += ` WHERE rb.table_name = ?`;
      }
      
      query += ` ORDER BY rb.deleted_date DESC`;

      const stmt = this.db.prepare(query);
      return tableName ? stmt.all(tableName) : stmt.all();
    }).catch(error => {
      logger.error(`❌ Failed to get recycle bin contents: ${error.message}`);
      return [];
    });
  }

  async emptyRecycleBin(tableName = null, olderThanDays = null) {
    return await this.safeExecute(async () => {
      let query = `DELETE FROM recycle_bin`;
      const params = [];

      const conditions = [];
      if (tableName) {
        conditions.push(`table_name = ?`);
        params.push(tableName);
      }
      
      if (olderThanDays) {
        conditions.push(`deleted_date < datetime('now', '-${olderThanDays} days')`);
      }

      if (conditions.length > 0) {
        query += ` WHERE ${conditions.join(' AND ')}`;
      }

      const stmt = this.db.prepare(query);
      const result = stmt.run(...params);

      logger.info(`✅ Recycle bin emptied: ${result.changes} records removed`);
      return { success: true, deletedCount: result.changes };
    }).catch(error => {
      logger.error(`❌ Failed to empty recycle bin: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  // Settings Management
  async getSetting(key, defaultValue = null) {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        SELECT setting_value, setting_type, is_encrypted 
        FROM app_settings 
        WHERE setting_key = ?
      `);
      
      const setting = stmt.get(key);
      if (!setting) {
        return defaultValue;
      }

      let value = setting.setting_value;
      
      // Decrypt if encrypted
      if (setting.is_encrypted) {
        try {
          value = secureData.decrypt(value);
        } catch (error) {
          logger.warn(`⚠️ Failed to decrypt setting ${key}: ${error.message}`);
          return defaultValue;
        }
      }

      // Convert based on type
      switch (setting.setting_type) {
        case 'boolean':
          return value === 'true';
        case 'number':
          return parseFloat(value);
        case 'json':
          return JSON.parse(value);
        default:
          return value;
      }
    }).catch(error => {
      logger.error(`❌ Failed to get setting ${key}: ${error.message}`);
      return defaultValue;
    });
  }

  async setSetting(key, value, type = 'string', category = 'general', encrypt = false, description = null) {
    return await this.safeExecute(async () => {
      let stringValue = value;
      
      // Convert value to string based on type
      switch (type) {
        case 'boolean':
          stringValue = value ? 'true' : 'false';
          break;
        case 'number':
          stringValue = value.toString();
          break;
        case 'json':
          stringValue = JSON.stringify(value);
          break;
        default:
          stringValue = value.toString();
      }

      // Encrypt if requested
      if (encrypt) {
        stringValue = secureData.encrypt(stringValue);
      }

      const stmt = this.db.prepare(`
        INSERT OR REPLACE INTO app_settings (
          setting_key, setting_value, setting_type, setting_category, 
          is_encrypted, description, updated_date
        ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      stmt.run(key, stringValue, type, category, encrypt ? 1 : 0, description);

      logger.info(`✅ Setting updated: ${key}`);
      return { success: true };
    }).catch(error => {
      logger.error(`❌ Failed to set setting ${key}: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  async getSettingsByCategory(category) {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        SELECT * FROM app_settings 
        WHERE setting_category = ? 
        ORDER BY setting_key
      `);
      
      return stmt.all(category);
    }).catch(error => {
      logger.error(`❌ Failed to get settings by category: ${error.message}`);
      return [];
    });
  }

  // Column Configuration Management
  async getColumnConfig(tableName, userId = 'default') {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        SELECT * FROM column_configs 
        WHERE table_name = ? AND user_id = ?
        ORDER BY column_order
      `);
      
      return stmt.all(tableName, userId);
    }).catch(error => {
      logger.error(`❌ Failed to get column config: ${error.message}`);
      return [];
    });
  }

  async saveColumnConfig(tableName, columnName, config, userId = 'default') {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        INSERT OR REPLACE INTO column_configs (
          table_name, column_name, is_visible, column_order, 
          column_width, sort_order, filter_value, user_id, updated_date
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      stmt.run(
        tableName,
        columnName,
        config.is_visible ? 1 : 0,
        config.column_order || 0,
        config.column_width || 100,
        config.sort_order || 'none',
        config.filter_value || null,
        userId
      );

      return { success: true };
    }).catch(error => {
      logger.error(`❌ Failed to save column config: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  // Import/Export History Management
  async logImportOperation(operationType, filePath, fileName, fileSize) {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        INSERT INTO import_export_history (
          operation_type, operation_subtype, file_path, file_name, 
          file_size, status, created_by
        ) VALUES (?, ?, ?, ?, ?, 'pending', 'system')
      `);

      const result = stmt.run('import', operationType, filePath, fileName, fileSize);
      
      logger.info(`✅ Import operation logged: ${operationType}`);
      return { success: true, id: result.lastInsertRowid };
    }).catch(error => {
      logger.error(`❌ Failed to log import operation: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  async logExportOperation(operationType, filePath, fileName, recordCount) {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        INSERT INTO import_export_history (
          operation_type, operation_subtype, file_path, file_name, 
          record_count, status, created_by
        ) VALUES (?, ?, ?, ?, ?, 'pending', 'system')
      `);

      const result = stmt.run('export', operationType, filePath, fileName, recordCount);
      
      logger.info(`✅ Export operation logged: ${operationType}`);
      return { success: true, id: result.lastInsertRowid };
    }).catch(error => {
      logger.error(`❌ Failed to log export operation: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  async updateImportExportStatus(id, status, progressPercentage = null, errorDetails = null) {
    return await this.safeExecute(async () => {
      const updates = ['status = ?'];
      const values = [status, id];

      if (progressPercentage !== null) {
        updates.push('progress_percentage = ?');
        values.splice(-1, 0, progressPercentage);
      }

      if (errorDetails) {
        updates.push('error_details = ?');
        values.splice(-1, 0, errorDetails);
      }

      if (status === 'processing' && !this.db.prepare('SELECT started_date FROM import_export_history WHERE id = ?').get(id).started_date) {
        updates.push('started_date = CURRENT_TIMESTAMP');
      }

      if (status === 'completed' || status === 'failed') {
        updates.push('completed_date = CURRENT_TIMESTAMP');
      }

      const stmt = this.db.prepare(`
        UPDATE import_export_history 
        SET ${updates.join(', ')} 
        WHERE id = ?
      `);

      stmt.run(...values);
      return { success: true };
    }).catch(error => {
      logger.error(`❌ Failed to update import/export status: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  async getImportExportHistory(limit = 50) {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        SELECT * FROM import_export_history 
        ORDER BY created_date DESC 
        LIMIT ?
      `);
      
      return stmt.all(limit);
    }).catch(error => {
      logger.error(`❌ Failed to get import/export history: ${error.message}`);
      return [];
    });
  }

  // Statistics and Analytics
  async getDatabaseStatistics() {
    return await this.safeExecute(async () => {
      const stats = {
        tables: {},
        total_records: 0,
        database_size: 0,
        performance: {}
      };

      // Get table statistics
      const tables = ['accounts', 'pages', 'scheduled_tasks', 'task_logs', 'media_library', 'recycle_bin'];
      
      for (const table of tables) {
        try {
          const totalCount = this.db.prepare(`SELECT COUNT(*) as count FROM ${table}`).get().count;
          const activeCount = this.db.prepare(`SELECT COUNT(*) as count FROM ${table} WHERE is_deleted = 0 OR is_deleted IS NULL`).get().count;
          
          stats.tables[table] = {
            total: totalCount,
            active: activeCount,
            deleted: totalCount - activeCount
          };
          
          stats.total_records += totalCount;
        } catch (error) {
          logger.warn(`⚠️ Failed to get stats for table ${table}: ${error.message}`);
        }
      }

      // Get database file size
      try {
        const dbStats = await fs.stat(this.dbPath);
        stats.database_size = dbStats.size;
      } catch (error) {
        logger.warn(`⚠️ Failed to get database file size: ${error.message}`);
      }

      // Get recent performance metrics
      try {
        const recentMetrics = this.db.prepare(`
          SELECT metric_name, AVG(metric_value) as avg_value, metric_unit
          FROM performance_metrics 
          WHERE recorded_date > datetime('now', '-1 hour')
          GROUP BY metric_name
        `).all();

        for (const metric of recentMetrics) {
          stats.performance[metric.metric_name] = {
            value: metric.avg_value,
            unit: metric.metric_unit
          };
        }
      } catch (error) {
        logger.warn(`⚠️ Failed to get performance metrics: ${error.message}`);
      }

      return stats;
    }).catch(error => {
      logger.error(`❌ Failed to get database statistics: ${error.message}`);
      return { error: error.message };
    });
  }

  async recordPerformanceMetric(name, value, unit = null, category = null, context = null) {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        INSERT INTO performance_metrics (
          metric_name, metric_value, metric_unit, metric_category, context_data
        ) VALUES (?, ?, ?, ?, ?)
      `);

      stmt.run(name, value, unit, category, context ? JSON.stringify(context) : null);
      return { success: true };
    }).catch(error => {
      logger.error(`❌ Failed to record performance metric: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  // Audit Logging
  async logAuditEvent(operationType, tableName, recordId, oldValues, newValues, userId = 'system') {
    return await this.safeExecute(async () => {
      const stmt = this.db.prepare(`
        INSERT INTO audit_log (
          operation_type, table_name, record_id, old_values, 
          new_values, user_id, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      stmt.run(
        operationType,
        tableName,
        recordId,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        userId
      );

      return { success: true };
    }).catch(error => {
      logger.error(`❌ Failed to log audit event: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  async getAuditLog(tableName = null, recordId = null, limit = 100) {
    return await this.safeExecute(async () => {
      let query = `SELECT * FROM audit_log`;
      const params = [];

      const conditions = [];
      if (tableName) {
        conditions.push(`table_name = ?`);
        params.push(tableName);
      }
      
      if (recordId) {
        conditions.push(`record_id = ?`);
        params.push(recordId);
      }

      if (conditions.length > 0) {
        query += ` WHERE ${conditions.join(' AND ')}`;
      }

      query += ` ORDER BY timestamp DESC LIMIT ?`;
      params.push(limit);

      const stmt = this.db.prepare(query);
      return stmt.all(...params);
    }).catch(error => {
      logger.error(`❌ Failed to get audit log: ${error.message}`);
      return [];
    });
  }

  // Utility methods
  getPrimaryKeyColumn(tableName) {
    const primaryKeys = {
      'accounts': 'account_id',
      'pages': 'page_id',
      'scheduled_tasks': 'task_id',
      'media_library': 'id',
      'browser_profiles': 'profile_id',
      'browser_sessions': 'session_id'
    };
    
    return primaryKeys[tableName] || 'id';
  }

  // Enhanced statistics with performance timing
  async getEnhancedStats() {
    const startTime = Date.now();
    
    try {
      const stats = await this.getDatabaseStatistics();
      const executionTime = Date.now() - startTime;
      
      // Record performance metric
      await this.recordPerformanceMetric('database_stats_query_time', executionTime, 'ms', 'database');
      
      stats.query_time_ms = executionTime;
      return stats;
    } catch (error) {
      logger.error(`❌ Failed to get enhanced stats: ${error.message}`);
      return { error: error.message };
    }
  }

  // Batch operations for better performance
  async batchInsert(tableName, records, batchSize = 100) {
    return await this.safeExecute(async () => {
      if (!records || records.length === 0) {
        return { success: true, insertedCount: 0 };
      }

      const columns = Object.keys(records[0]);
      const placeholders = columns.map(() => '?').join(', ');
      const stmt = this.db.prepare(`
        INSERT INTO ${tableName} (${columns.join(', ')}) 
        VALUES (${placeholders})
      `);

      const transaction = this.db.transaction((recordBatch) => {
        for (const record of recordBatch) {
          stmt.run(...columns.map(col => record[col]));
        }
      });

      let insertedCount = 0;
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize);
        transaction(batch);
        insertedCount += batch.length;
      }

      logger.info(`✅ Batch insert completed: ${insertedCount} records into ${tableName}`);
      return { success: true, insertedCount };
    }).catch(error => {
      logger.error(`❌ Batch insert failed: ${error.message}`);
      return { success: false, error: error.message };
    });
  }

  // Database maintenance operations
  async performMaintenance() {
    return await this.safeExecute(async () => {
      const startTime = Date.now();
      const results = {
        vacuum: false,
        analyze: false,
        checkpoint: false,
        cleanup: false
      };

      try {
        // VACUUM to reclaim space
        this.db.exec('VACUUM');
        results.vacuum = true;
        logger.info('✅ Database VACUUM completed');
      } catch (error) {
        logger.warn(`⚠️ VACUUM failed: ${error.message}`);
      }

      try {
        // ANALYZE to update statistics
        this.db.exec('ANALYZE');
        results.analyze = true;
        logger.info('✅ Database ANALYZE completed');
      } catch (error) {
        logger.warn(`⚠️ ANALYZE failed: ${error.message}`);
      }

      try {
        // WAL checkpoint
        await this.checkpoint();
        results.checkpoint = true;
      } catch (error) {
        logger.warn(`⚠️ Checkpoint failed: ${error.message}`);
      }

      try {
        // Clean old performance metrics (older than 30 days)
        const cleanupResult = this.db.prepare(`
          DELETE FROM performance_metrics 
          WHERE recorded_date < datetime('now', '-30 days')
        `).run();
        
        results.cleanup = cleanupResult.changes;
        logger.info(`✅ Cleaned up ${cleanupResult.changes} old performance metrics`);
      } catch (error) {
        logger.warn(`⚠️ Cleanup failed: ${error.message}`);
      }

      const executionTime = Date.now() - startTime;
      await this.recordPerformanceMetric('database_maintenance_time', executionTime, 'ms', 'maintenance');

      logger.info(`✅ Database maintenance completed in ${executionTime}ms`);
      return { success: true, results, executionTime };
    }).catch(error => {
      logger.error(`❌ Database maintenance failed: ${error.message}`);
      return { success: false, error: error.message };
    });
  }
}

// Export enhanced database
export { EnhancedDatabase };
export default EnhancedDatabase;