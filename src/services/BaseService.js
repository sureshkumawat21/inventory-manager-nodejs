// Base Service Class
// Provides common functionality for all service classes

import { EnhancedDatabase } from '../db/EnhancedDatabase.js';
import { logger } from '../utils/logger.js';
import { secureData } from '../utils/secureData.js';

class BaseService {
  constructor(tableName, primaryKey = 'id') {
    this.tableName = tableName;
    this.primaryKey = primaryKey;
    this.db = new EnhancedDatabase();
    this.isInitialized = false;
  }

  async initialize() {
    if (this.isInitialized) {
      return true;
    }

    try {
      await this.db.connect();
      this.isInitialized = true;
      logger.info(`✅ ${this.constructor.name} initialized`);
      return true;
    } catch (error) {
      logger.error(`❌ Failed to initialize ${this.constructor.name}: ${error.message}`);
      throw error;
    }
  }

  // Common CRUD operations
  async getAll(filters = {}) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      let query = `SELECT * FROM ${this.tableName}`;
      const params = [];
      const conditions = [];

      // Add is_deleted filter by default
      if (this.hasColumn('is_deleted')) {
        conditions.push('is_deleted = 0');
      }

      // Apply filters
      for (const [key, value] of Object.entries(filters)) {
        if (value !== null && value !== undefined) {
          conditions.push(`${key} = ?`);
          params.push(value);
        }
      }

      if (conditions.length > 0) {
        query += ` WHERE ${conditions.join(' AND ')}`;
      }

      query += ` ORDER BY ${this.primaryKey}`;

      const stmt = this.db.db.prepare(query);
      const results = stmt.all(...params);

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.getAll`, duration, `${results.length} records`);

      return this.processResults(results);
    } catch (error) {
      logger.error(`❌ Failed to get all ${this.tableName}: ${error.message}`);
      throw error;
    }
  }

  async getById(id) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      let query = `SELECT * FROM ${this.tableName} WHERE ${this.primaryKey} = ?`;
      
      if (this.hasColumn('is_deleted')) {
        query += ' AND is_deleted = 0';
      }

      const stmt = this.db.db.prepare(query);
      const result = stmt.get(id);

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.getById`, duration, `ID: ${id}`);

      return result ? this.processResult(result) : null;
    } catch (error) {
      logger.error(`❌ Failed to get ${this.tableName} by ID ${id}: ${error.message}`);
      throw error;
    }
  }

  async create(data) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      // Validate data
      const validationResult = await this.validateData(data);
      if (!validationResult.isValid) {
        throw new Error(`Validation failed: ${validationResult.errors.join(', ')}`);
      }

      // Process data (encryption, etc.)
      const processedData = await this.processDataForStorage(data);

      // Build insert query
      const columns = Object.keys(processedData);
      const placeholders = columns.map(col => `@${col}`).join(', ');
      
      const query = `
        INSERT INTO ${this.tableName} (${columns.join(', ')})
        VALUES (${placeholders})
      `;

      const stmt = this.db.db.prepare(query);
      const result = stmt.run(processedData);

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.create`, duration, `ID: ${result.lastInsertRowid}`);

      // Log audit event
      await this.db.logAuditEvent('create', this.tableName, result.lastInsertRowid, null, processedData);

      logger.info(`✅ ${this.constructor.name} created: ID ${result.lastInsertRowid}`);
      return { success: true, id: result.lastInsertRowid, data: processedData };
    } catch (error) {
      logger.error(`❌ Failed to create ${this.tableName}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async update(id, data) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      // Get existing record for audit
      const existingRecord = await this.getById(id);
      if (!existingRecord) {
        throw new Error(`${this.tableName} with ID ${id} not found`);
      }

      // Validate data
      const validationResult = await this.validateData(data, id);
      if (!validationResult.isValid) {
        throw new Error(`Validation failed: ${validationResult.errors.join(', ')}`);
      }

      // Process data
      const processedData = await this.processDataForStorage(data);

      // Build update query
      const updates = [];
      const values = { [this.primaryKey]: id };

      for (const [key, value] of Object.entries(processedData)) {
        updates.push(`${key} = @${key}`);
        values[key] = value;
      }

      if (updates.length === 0) {
        return { success: false, error: 'No valid fields to update' };
      }

      let query = `UPDATE ${this.tableName} SET ${updates.join(', ')} WHERE ${this.primaryKey} = @${this.primaryKey}`;
      
      if (this.hasColumn('is_deleted')) {
        query += ' AND is_deleted = 0';
      }

      const stmt = this.db.db.prepare(query);
      const result = stmt.run(values);

      if (result.changes === 0) {
        throw new Error(`${this.tableName} with ID ${id} not found or no changes made`);
      }

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.update`, duration, `ID: ${id}`);

      // Log audit event
      await this.db.logAuditEvent('update', this.tableName, id, existingRecord, processedData);

      logger.info(`✅ ${this.constructor.name} updated: ID ${id}`);
      return { success: true, id, data: processedData };
    } catch (error) {
      logger.error(`❌ Failed to update ${this.tableName} ID ${id}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async delete(id, hardDelete = false) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      // Get existing record for audit
      const existingRecord = await this.getById(id);
      if (!existingRecord) {
        throw new Error(`${this.tableName} with ID ${id} not found`);
      }

      let result;
      
      if (hardDelete || !this.hasColumn('is_deleted')) {
        // Hard delete
        const stmt = this.db.db.prepare(`DELETE FROM ${this.tableName} WHERE ${this.primaryKey} = ?`);
        result = stmt.run(id);
        
        // Log audit event
        await this.db.logAuditEvent('hard_delete', this.tableName, id, existingRecord, null);
      } else {
        // Soft delete - move to recycle bin
        const recycleBinResult = await this.db.moveToRecycleBin(this.tableName, id);
        if (!recycleBinResult.success) {
          throw new Error(recycleBinResult.error);
        }
        result = { changes: 1 };
      }

      if (result.changes === 0) {
        throw new Error(`${this.tableName} with ID ${id} not found`);
      }

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.delete`, duration, `ID: ${id}, hard: ${hardDelete}`);

      logger.info(`✅ ${this.constructor.name} deleted: ID ${id} (${hardDelete ? 'hard' : 'soft'})`);
      return { success: true, id, hardDelete };
    } catch (error) {
      logger.error(`❌ Failed to delete ${this.tableName} ID ${id}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async bulkCreate(dataArray) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      if (!Array.isArray(dataArray) || dataArray.length === 0) {
        throw new Error('Data array is required and must not be empty');
      }

      // Validate all data first
      for (let i = 0; i < dataArray.length; i++) {
        const validationResult = await this.validateData(dataArray[i]);
        if (!validationResult.isValid) {
          throw new Error(`Validation failed for item ${i + 1}: ${validationResult.errors.join(', ')}`);
        }
      }

      // Process all data
      const processedDataArray = [];
      for (const data of dataArray) {
        processedDataArray.push(await this.processDataForStorage(data));
      }

      // Use batch insert from enhanced database
      const result = await this.db.batchInsert(this.tableName, processedDataArray);

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.bulkCreate`, duration, `${result.insertedCount} records`);

      logger.info(`✅ ${this.constructor.name} bulk created: ${result.insertedCount} records`);
      return result;
    } catch (error) {
      logger.error(`❌ Failed to bulk create ${this.tableName}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async bulkUpdate(updates) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      if (!Array.isArray(updates) || updates.length === 0) {
        throw new Error('Updates array is required and must not be empty');
      }

      const results = [];
      
      // Use transaction for bulk updates
      await this.db.executeTransaction(() => {
        for (const update of updates) {
          if (!update.id || !update.data) {
            throw new Error('Each update must have id and data properties');
          }
          
          const result = this.update(update.id, update.data);
          results.push(result);
        }
      });

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.bulkUpdate`, duration, `${updates.length} records`);

      const successCount = results.filter(r => r.success).length;
      logger.info(`✅ ${this.constructor.name} bulk updated: ${successCount}/${updates.length} records`);
      
      return { success: true, results, successCount, totalCount: updates.length };
    } catch (error) {
      logger.error(`❌ Failed to bulk update ${this.tableName}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async bulkDelete(ids, hardDelete = false) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      if (!Array.isArray(ids) || ids.length === 0) {
        throw new Error('IDs array is required and must not be empty');
      }

      const results = [];
      
      // Use transaction for bulk deletes
      await this.db.executeTransaction(() => {
        for (const id of ids) {
          const result = this.delete(id, hardDelete);
          results.push(result);
        }
      });

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.bulkDelete`, duration, `${ids.length} records`);

      const successCount = results.filter(r => r.success).length;
      logger.info(`✅ ${this.constructor.name} bulk deleted: ${successCount}/${ids.length} records`);
      
      return { success: true, results, successCount, totalCount: ids.length };
    } catch (error) {
      logger.error(`❌ Failed to bulk delete ${this.tableName}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Utility methods
  async ensureInitialized() {
    if (!this.isInitialized) {
      await this.initialize();
    }
  }

  hasColumn(columnName) {
    try {
      const schema = this.db.db.prepare(`PRAGMA table_info(${this.tableName})`).all();
      return schema.some(col => col.name === columnName);
    } catch (error) {
      logger.warn(`⚠️ Failed to check column ${columnName} in ${this.tableName}: ${error.message}`);
      return false;
    }
  }

  // Override these methods in child classes
  async validateData(data, id = null) {
    // Default validation - override in child classes
    return { isValid: true, errors: [] };
  }

  async processDataForStorage(data) {
    // Default processing - override in child classes for encryption, etc.
    return { ...data };
  }

  processResult(result) {
    // Default result processing - override in child classes for decryption, etc.
    return result;
  }

  processResults(results) {
    // Process array of results
    return results.map(result => this.processResult(result));
  }

  // Statistics and analytics
  async getStatistics() {
    await this.ensureInitialized();
    
    try {
      const stats = {
        total: 0,
        active: 0,
        deleted: 0
      };

      // Total count
      const totalStmt = this.db.db.prepare(`SELECT COUNT(*) as count FROM ${this.tableName}`);
      stats.total = totalStmt.get().count;

      // Active count
      if (this.hasColumn('is_deleted')) {
        const activeStmt = this.db.db.prepare(`SELECT COUNT(*) as count FROM ${this.tableName} WHERE is_deleted = 0`);
        stats.active = activeStmt.get().count;
        stats.deleted = stats.total - stats.active;
      } else {
        stats.active = stats.total;
      }

      return stats;
    } catch (error) {
      logger.error(`❌ Failed to get statistics for ${this.tableName}: ${error.message}`);
      return { error: error.message };
    }
  }

  // Search functionality
  async search(searchTerm, searchFields = []) {
    await this.ensureInitialized();
    
    try {
      if (!searchTerm || searchFields.length === 0) {
        return [];
      }

      const startTime = Date.now();
      
      let query = `SELECT * FROM ${this.tableName} WHERE `;
      const conditions = [];
      const params = [];

      // Add is_deleted filter
      if (this.hasColumn('is_deleted')) {
        conditions.push('is_deleted = 0');
      }

      // Add search conditions
      const searchConditions = searchFields.map(field => `${field} LIKE ?`);
      if (searchConditions.length > 0) {
        conditions.push(`(${searchConditions.join(' OR ')})`);
        // Add search term for each field
        searchFields.forEach(() => params.push(`%${searchTerm}%`));
      }

      query += conditions.join(' AND ');
      query += ` ORDER BY ${this.primaryKey}`;

      const stmt = this.db.db.prepare(query);
      const results = stmt.all(...params);

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.search`, duration, `${results.length} results for "${searchTerm}"`);

      return this.processResults(results);
    } catch (error) {
      logger.error(`❌ Failed to search ${this.tableName}: ${error.message}`);
      throw error;
    }
  }

  // Pagination
  async getPaginated(page = 1, limit = 50, filters = {}) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      const offset = (page - 1) * limit;
      
      let query = `SELECT * FROM ${this.tableName}`;
      const params = [];
      const conditions = [];

      // Add is_deleted filter
      if (this.hasColumn('is_deleted')) {
        conditions.push('is_deleted = 0');
      }

      // Apply filters
      for (const [key, value] of Object.entries(filters)) {
        if (value !== null && value !== undefined) {
          conditions.push(`${key} = ?`);
          params.push(value);
        }
      }

      if (conditions.length > 0) {
        query += ` WHERE ${conditions.join(' AND ')}`;
      }

      // Get total count
      const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as count');
      const countStmt = this.db.db.prepare(countQuery);
      const totalCount = countStmt.get(...params).count;

      // Add pagination
      query += ` ORDER BY ${this.primaryKey} LIMIT ? OFFSET ?`;
      params.push(limit, offset);

      const stmt = this.db.db.prepare(query);
      const results = stmt.all(...params);

      const duration = Date.now() - startTime;
      logger.addPerf(`${this.constructor.name}.getPaginated`, duration, `Page ${page}, ${results.length} records`);

      return {
        data: this.processResults(results),
        pagination: {
          page,
          limit,
          totalCount,
          totalPages: Math.ceil(totalCount / limit),
          hasNext: page < Math.ceil(totalCount / limit),
          hasPrev: page > 1
        }
      };
    } catch (error) {
      logger.error(`❌ Failed to get paginated ${this.tableName}: ${error.message}`);
      throw error;
    }
  }

  // Performance monitoring
  async recordMetric(metricName, value, unit = null, context = null) {
    try {
      await this.db.recordPerformanceMetric(
        `${this.constructor.name}.${metricName}`,
        value,
        unit,
        'service',
        context
      );
    } catch (error) {
      logger.warn(`⚠️ Failed to record metric: ${error.message}`);
    }
  }
}

export { BaseService };
export default BaseService;