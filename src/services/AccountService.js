// Account Service
// Handles all account-related operations with Python feature parity

import BaseService from './BaseService.js';
import { logger } from '../utils/logger.js';
import { secureData } from '../utils/secureData.js';
import { isEmpty } = require('../utils/validators.cjs');
import fs from 'fs-extra';
import path from 'path';
import csv from 'csv-parser';
import { createObjectCsvWriter } from 'csv-writer';

class AccountService extends BaseService {
  constructor() {
    super('accounts', 'account_id');
    this.encryptedFields = ['password', 'two_fa_secret', 'cookies', 'access_token'];
    this.requiredFields = ['account_name', 'uid'];
    this.searchFields = ['account_name', 'uid', 'account_category', 'proxy_location'];
  }

  // Data validation specific to accounts
  async validateData(data, id = null) {
    const errors = [];

    // Check required fields using utility
    for (const field of this.requiredFields) {
      if (isEmpty(data[field])) {
        errors.push(`${field} is required`);
      }
    }

    // Validate UID uniqueness
    if (data.uid) {
      try {
        let query = `SELECT account_id FROM accounts WHERE uid = ? AND is_deleted = 0`;
        const params = [data.uid];
        
        if (id) {
          query += ` AND account_id != ?`;
          params.push(id);
        }

        const stmt = this.db.db.prepare(query);
        const existing = stmt.get(...params);
        
        if (existing) {
          errors.push(`UID '${data.uid}' already exists`);
        }
      } catch (error) {
        logger.warn(`⚠️ Failed to validate UID uniqueness: ${error.message}`);
      }
    }

    // Validate email format if provided
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      errors.push('Invalid email format');
    }

    // Validate proxy format if provided
    if (data.proxy && !this.validateProxyFormat(data.proxy)) {
      errors.push('Invalid proxy format. Expected: protocol://username:password@host:port');
    }

    // Validate status
    const validStatuses = ['pending', 'active', 'inactive', 'suspended', 'error'];
    if (data.status && !validStatuses.includes(data.status)) {
      errors.push(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Process data for storage (encryption)
  async processDataForStorage(data) {
    const processedData = { ...data };

    // Encrypt sensitive fields
    for (const field of this.encryptedFields) {
      if (processedData[field] && processedData[field] !== '[ENCRYPTED]') {
        try {
          processedData[field] = secureData.encrypt(processedData[field]);
        } catch (error) {
          logger.warn(`⚠️ Failed to encrypt ${field}: ${error.message}`);
        }
      }
    }

    // Add timestamps
    if (!processedData.created_date) {
      processedData.created_date = new Date().toISOString();
    }

    // Set default values
    processedData.status = processedData.status || 'pending';
    processedData.is_deleted = 0;
    processedData.note = processedData.note || '';

    return processedData;
  }

  // Process result for display (decryption)
  processResult(result) {
    if (!result) return null;

    const processedResult = { ...result };

    // Decrypt sensitive fields for display (show as [ENCRYPTED])
    for (const field of this.encryptedFields) {
      if (processedResult[field]) {
        processedResult[field] = '[ENCRYPTED]';
      }
    }

    return processedResult;
  }

  // Get account with decrypted sensitive data (for editing)
  async getByIdDecrypted(id) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      const stmt = this.db.db.prepare(`
        SELECT * FROM accounts 
        WHERE account_id = ? AND is_deleted = 0
      `);
      
      const result = stmt.get(id);
      
      if (!result) {
        return null;
      }

      // Decrypt sensitive fields
      for (const field of this.encryptedFields) {
        if (result[field] && result[field] !== '[ENCRYPTED]') {
          try {
            result[field] = secureData.decrypt(result[field]);
          } catch (error) {
            logger.warn(`⚠️ Failed to decrypt ${field} for account ${id}: ${error.message}`);
            result[field] = null;
          }
        }
      }

      const duration = Date.now() - startTime;
      logger.addPerf('AccountService.getByIdDecrypted', duration, `ID: ${id}`);

      return result;
    } catch (error) {
      logger.error(`❌ Failed to get decrypted account ${id}: ${error.message}`);
      throw error;
    }
  }

  // Update account cookies after login
  async updateCookies(accountId, cookies) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      const cookiesJson = typeof cookies === 'string' ? cookies : JSON.stringify(cookies);
      const encryptedCookies = secureData.encrypt(cookiesJson);
      
      const stmt = this.db.db.prepare(`
        UPDATE accounts 
        SET cookies = ?, last_interaction = ?
        WHERE account_id = ? AND is_deleted = 0
      `);

      const result = stmt.run(encryptedCookies, new Date().toISOString(), accountId);

      if (result.changes === 0) {
        throw new Error(`Account ${accountId} not found`);
      }

      const duration = Date.now() - startTime;
      logger.addPerf('AccountService.updateCookies', duration, `ID: ${accountId}`);

      // Log audit event
      await this.db.logAuditEvent('update_cookies', 'accounts', accountId, null, { cookies_updated: true });

      logger.info(`✅ Cookies updated for account ${accountId}`);
      return { success: true };
    } catch (error) {
      logger.error(`❌ Failed to update cookies for account ${accountId}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Import accounts from CSV
  async importFromCSV(filePath, options = {}) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      if (!await fs.pathExists(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      // Log import operation
      const fileStats = await fs.stat(filePath);
      const importLog = await this.db.logImportOperation(
        'accounts', 
        filePath, 
        path.basename(filePath), 
        fileStats.size
      );

      if (!importLog.success) {
        throw new Error('Failed to log import operation');
      }

      const importId = importLog.id;
      
      // Update status to processing
      await this.db.updateImportExportStatus(importId, 'processing');

      const accounts = [];
      const errors = [];
      let lineNumber = 0;

      return new Promise((resolve, reject) => {
        fs.createReadStream(filePath)
          .pipe(csv())
          .on('data', (row) => {
            lineNumber++;
            
            try {
              // Map CSV columns to account fields
              const accountData = this.mapCSVRowToAccount(row, options.columnMapping);
              accounts.push({ lineNumber, data: accountData });
            } catch (error) {
              errors.push({ lineNumber, error: error.message, row });
            }
          })
          .on('end', async () => {
            try {
              // Validate all accounts
              const validationResults = [];
              for (const account of accounts) {
                const validation = await this.validateData(account.data);
                validationResults.push({
                  ...account,
                  validation
                });
              }

              // Filter valid accounts
              const validAccounts = validationResults.filter(a => a.validation.isValid);
              const invalidAccounts = validationResults.filter(a => !a.validation.isValid);

              // Add validation errors
              invalidAccounts.forEach(account => {
                errors.push({
                  lineNumber: account.lineNumber,
                  error: account.validation.errors.join(', '),
                  row: account.data
                });
              });

              let successCount = 0;
              let errorCount = errors.length;

              // Import valid accounts
              if (validAccounts.length > 0) {
                const importData = validAccounts.map(a => a.data);
                const bulkResult = await this.bulkCreate(importData);
                
                if (bulkResult.success) {
                  successCount = bulkResult.insertedCount;
                } else {
                  errorCount += validAccounts.length;
                  errors.push({ error: bulkResult.error });
                }
              }

              // Update import status
              const finalStatus = errorCount === 0 ? 'completed' : (successCount > 0 ? 'completed' : 'failed');
              await this.db.updateImportExportStatus(
                importId, 
                finalStatus, 
                100, 
                errors.length > 0 ? JSON.stringify(errors) : null
              );

              const duration = Date.now() - startTime;
              logger.addPerf('AccountService.importFromCSV', duration, `${successCount} imported, ${errorCount} errors`);

              logger.info(`✅ CSV import completed: ${successCount} accounts imported, ${errorCount} errors`);
              
              resolve({
                success: true,
                importId,
                totalProcessed: accounts.length,
                successCount,
                errorCount,
                errors: errors.slice(0, 100), // Limit errors in response
                duration
              });

            } catch (error) {
              await this.db.updateImportExportStatus(importId, 'failed', 0, error.message);
              reject(error);
            }
          })
          .on('error', async (error) => {
            await this.db.updateImportExportStatus(importId, 'failed', 0, error.message);
            reject(error);
          });
      });

    } catch (error) {
      logger.error(`❌ Failed to import accounts from CSV: ${error.message}`);
      throw error;
    }
  }

  // Export accounts to CSV
  async exportToCSV(filePath, accountIds = null, options = {}) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      // Get accounts to export
      let accounts;
      if (accountIds && accountIds.length > 0) {
        accounts = [];
        for (const id of accountIds) {
          const account = await this.getById(id);
          if (account) accounts.push(account);
        }
      } else {
        accounts = await this.getAll();
      }

      if (accounts.length === 0) {
        throw new Error('No accounts to export');
      }

      // Log export operation
      const exportLog = await this.db.logExportOperation(
        'accounts',
        filePath,
        path.basename(filePath),
        accounts.length
      );

      if (!exportLog.success) {
        throw new Error('Failed to log export operation');
      }

      const exportId = exportLog.id;
      
      // Update status to processing
      await this.db.updateImportExportStatus(exportId, 'processing');

      // Define CSV columns
      const columns = [
        { id: 'account_id', title: 'ID' },
        { id: 'profile_id', title: 'Profile ID' },
        { id: 'account_name', title: 'Account Name' },
        { id: 'uid', title: 'UID' },
        { id: 'account_category', title: 'Category' },
        { id: 'status', title: 'Status' },
        { id: 'monetization', title: 'Monetization' },
        { id: 'proxy', title: 'Proxy' },
        { id: 'proxy_location', title: 'Proxy Location' },
        { id: 'note', title: 'Note' },
        { id: 'created_date', title: 'Created Date' },
        { id: 'last_interaction', title: 'Last Interaction' }
      ];

      // Include sensitive data if requested and user has permission
      if (options.includeSensitiveData) {
        columns.push(
          { id: 'password', title: 'Password' },
          { id: 'two_fa_secret', title: '2FA Secret' }
        );
        
        // Get decrypted data
        const decryptedAccounts = [];
        for (const account of accounts) {
          const decrypted = await this.getByIdDecrypted(account.account_id);
          decryptedAccounts.push(decrypted);
        }
        accounts = decryptedAccounts;
      }

      // Create CSV writer
      const csvWriter = createObjectCsvWriter({
        path: filePath,
        header: columns
      });

      // Write CSV
      await csvWriter.writeRecords(accounts);

      // Update export status
      await this.db.updateImportExportStatus(exportId, 'completed', 100);

      const duration = Date.now() - startTime;
      logger.addPerf('AccountService.exportToCSV', duration, `${accounts.length} accounts`);

      logger.info(`✅ Accounts exported to CSV: ${accounts.length} records`);
      
      return {
        success: true,
        exportId,
        filePath,
        recordCount: accounts.length,
        duration
      };

    } catch (error) {
      logger.error(`❌ Failed to export accounts to CSV: ${error.message}`);
      throw error;
    }
  }

  // Get accounts by category
  async getByCategory(category) {
    return await this.getAll({ account_category: category });
  }

  // Get accounts by status
  async getByStatus(status) {
    return await this.getAll({ status });
  }

  // Search accounts
  async searchAccounts(searchTerm) {
    return await this.search(searchTerm, this.searchFields);
  }

  // Get account statistics
  async getAccountStatistics() {
    await this.ensureInitialized();
    
    try {
      const baseStats = await this.getStatistics();
      
      // Get status distribution
      const statusStmt = this.db.db.prepare(`
        SELECT status, COUNT(*) as count 
        FROM accounts 
        WHERE is_deleted = 0 
        GROUP BY status
      `);
      const statusDistribution = statusStmt.all();

      // Get category distribution
      const categoryStmt = this.db.db.prepare(`
        SELECT account_category, COUNT(*) as count 
        FROM accounts 
        WHERE is_deleted = 0 AND account_category IS NOT NULL 
        GROUP BY account_category
      `);
      const categoryDistribution = categoryStmt.all();

      // Get recent activity
      const recentStmt = this.db.db.prepare(`
        SELECT COUNT(*) as count 
        FROM accounts 
        WHERE is_deleted = 0 AND last_interaction > datetime('now', '-7 days')
      `);
      const recentActivity = recentStmt.get().count;

      return {
        ...baseStats,
        statusDistribution,
        categoryDistribution,
        recentActivity,
        inactiveAccounts: baseStats.active - recentActivity
      };
    } catch (error) {
      logger.error(`❌ Failed to get account statistics: ${error.message}`);
      throw error;
    }
  }

  // Utility methods
  validateProxyFormat(proxy) {
    // Basic proxy format validation: protocol://username:password@host:port
    const proxyRegex = /^(http|https|socks4|socks5):\/\/([^:]+:[^@]+@)?([^:]+):(\d+)$/;
    return proxyRegex.test(proxy);
  }

  mapCSVRowToAccount(row, columnMapping = {}) {
    const defaultMapping = {
      'account_name': ['account_name', 'name', 'Account Name'],
      'uid': ['uid', 'UID', 'user_id', 'User ID'],
      'profile_id': ['profile_id', 'Profile ID'],
      'account_category': ['account_category', 'category', 'Category'],
      'status': ['status', 'Status'],
      'monetization': ['monetization', 'Monetization'],
      'proxy': ['proxy', 'Proxy'],
      'proxy_location': ['proxy_location', 'Proxy Location'],
      'password': ['password', 'Password'],
      'two_fa_secret': ['two_fa_secret', '2fa', '2FA', 'Two Factor'],
      'note': ['note', 'Note', 'Notes']
    };

    const mapping = { ...defaultMapping, ...columnMapping };
    const accountData = {};

    // Map CSV columns to account fields
    for (const [field, possibleColumns] of Object.entries(mapping)) {
      for (const column of possibleColumns) {
        if (row[column] !== undefined && row[column] !== '') {
          accountData[field] = row[column];
          break;
        }
      }
    }

    return accountData;
  }

  // Bulk operations with validation
  async bulkUpdateStatus(accountIds, status) {
    await this.ensureInitialized();
    
    try {
      const validStatuses = ['pending', 'active', 'inactive', 'suspended', 'error'];
      if (!validStatuses.includes(status)) {
        throw new Error(`Invalid status: ${status}`);
      }

      const updates = accountIds.map(id => ({
        id,
        data: { status }
      }));

      return await this.bulkUpdate(updates);
    } catch (error) {
      logger.error(`❌ Failed to bulk update account status: ${error.message}`);
      throw error;
    }
  }

  async bulkUpdateCategory(accountIds, category) {
    await this.ensureInitialized();
    
    try {
      const updates = accountIds.map(id => ({
        id,
        data: { account_category: category }
      }));

      return await this.bulkUpdate(updates);
    } catch (error) {
      logger.error(`❌ Failed to bulk update account category: ${error.message}`);
      throw error;
    }
  }

  // Account validation and testing
  async validateAccountCredentials(accountId) {
    await this.ensureInitialized();
    
    try {
      const account = await this.getByIdDecrypted(accountId);
      if (!account) {
        throw new Error(`Account ${accountId} not found`);
      }

      // Basic validation
      const issues = [];
      
      if (!account.uid) {
        issues.push('Missing UID');
      }
      
      if (!account.account_name) {
        issues.push('Missing account name');
      }

      if (account.proxy && !this.validateProxyFormat(account.proxy)) {
        issues.push('Invalid proxy format');
      }

      return {
        accountId,
        isValid: issues.length === 0,
        issues,
        lastValidation: new Date().toISOString()
      };
    } catch (error) {
      logger.error(`❌ Failed to validate account credentials: ${error.message}`);
      throw error;
    }
  }
}

export { AccountService };
export default AccountService;