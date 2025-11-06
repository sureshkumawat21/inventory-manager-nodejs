// Migrated from: database/connection.py, database/operations.py
// Database wrapper using better-sqlite3 with same schema as Python version
// Enhanced with pagination and caching for BUG-006 fix

import path from 'path';
import fs from 'fs-extra';
import NodeCache from 'node-cache';
import PQueue from 'p-queue';
import { logger } from '../utils/logger.js';
import { secureData } from '../utils/secureData.js';
import { pathManager } from '../utils/pathManager.cjs';

// Dynamic import for better-sqlite3 to avoid ES module compatibility issues
let Database = null;

class InventoryDatabase {
  constructor(dbPath = null) {
    // Use dynamic path from path manager, with fallback for initialization
    this.dbPath = dbPath || this.getDefaultDbPath();
    this.db = null;
    this.isConnected = false;

    // ✅ FIXED BUG-019: Replace manual transaction queue with p-queue for thread-safe operations
    this.writeQueue = new PQueue({
      concurrency: 1,  // Only one write operation at a time
      timeout: 30000,  // 30 second timeout per operation
      throwOnTimeout: true
    });
    
    // ✅ FIXED BUG-015: Initialize caching system with proper cloning
    this.cache = new NodeCache({
      stdTTL: 60,           // 60 seconds default TTL
      checkperiod: 120,     // Check for expired keys every 2 minutes
      useClones: true,      // ✅ FIXED: Clone objects to prevent mutation bugs and memory leaks
      deleteOnExpire: true, // Auto-delete expired keys
      maxKeys: 500          // ✅ FIXED: Reduced from 1000 to prevent memory issues
    });
    
    // ✅ NEW: Cache key prefixes for different data types
    this.cacheKeys = {
      accounts: 'accounts',
      pages: 'pages',
      stats: 'stats',
      accountById: 'account_by_id',
      pageById: 'page_by_id'
    };
    
    // ✅ NEW: Default pagination settings
    this.defaultPagination = {
      limit: 50,
      offset: 0,
      maxLimit: 1000 // Prevent excessive data requests
    };
  }

  /**
   * ✅ NEW: Cache invalidation methods
   */
  
  /**
   * Clear all accounts-related cache entries
   */
  clearAccountsCache() {
    const keys = this.cache.keys();
    const accountKeys = keys.filter(key => key.startsWith(this.cacheKeys.accounts));
    
    accountKeys.forEach(key => this.cache.del(key));
    
    if (accountKeys.length > 0) {
      logger.debug(`🗑️ Cleared ${accountKeys.length} accounts cache entries`);
    }
  }

  /**
   * Clear all pages-related cache entries
   */
  clearPagesCache() {
    const keys = this.cache.keys();
    const pageKeys = keys.filter(key => key.startsWith(this.cacheKeys.pages));
    
    pageKeys.forEach(key => this.cache.del(key));
    
    if (pageKeys.length > 0) {
      logger.debug(`🗑️ Cleared ${pageKeys.length} pages cache entries`);
    }
  }

  /**
   * Clear stats cache
   */
  clearStatsCache() {
    const keys = this.cache.keys();
    const statsKeys = keys.filter(key => key.startsWith(this.cacheKeys.stats));
    
    statsKeys.forEach(key => this.cache.del(key));
    
    if (statsKeys.length > 0) {
      logger.debug(`🗑️ Cleared ${statsKeys.length} stats cache entries`);
    }
  }

  /**
   * Clear specific account cache by ID
   */
  clearAccountByIdCache(accountId) {
    const key = `${this.cacheKeys.accountById}_${accountId}`;
    this.cache.del(key);
    logger.debug(`🗑️ Cleared account cache: ${key}`);
  }

  /**
   * Clear all cache entries
   */
  clearAllCache() {
    const keyCount = this.cache.keys().length;
    this.cache.flushAll();
    
    if (keyCount > 0) {
      logger.info(`🗑️ Cleared all cache entries (${keyCount} keys)`);
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    const keys = this.cache.keys();
    const stats = this.cache.getStats();

    return {
      totalKeys: keys.length,
      accountKeys: keys.filter(k => k.startsWith(this.cacheKeys.accounts)).length,
      pageKeys: keys.filter(k => k.startsWith(this.cacheKeys.pages)).length,
      statsKeys: keys.filter(k => k.startsWith(this.cacheKeys.stats)).length,
      hits: stats.hits,
      misses: stats.misses,
      hitRate: stats.hits / (stats.hits + stats.misses) || 0
    };
  }

  /**
   * ✅ FIXED BUG-019: Queue a write operation to ensure thread-safe database access
   * @param {Function} operation - Async function to execute
   * @returns {Promise} - Result of the operation
   */
  async queueWrite(operation) {
    try {
      const result = await this.writeQueue.add(operation);
      return result;
    } catch (error) {
      if (error.message && error.message.includes('timeout')) {
        logger.error(`❌ Database write operation timed out after 30 seconds`);
        throw new Error('Database operation timeout - please try again');
      }
      throw error;
    }
  }

  /**
   * Get write queue statistics
   */
  getQueueStats() {
    return {
      size: this.writeQueue.size,
      pending: this.writeQueue.pending,
      isPaused: this.writeQueue.isPaused
    };
  }

  /**
   * Get default database path with fallback logic
   */
  getDefaultDbPath() {
    try {
      // Try to use path manager if initialized
      if (pathManager.initialized) {
        return pathManager.get('database');
      }
    } catch (error) {
      // Path manager not initialized yet, use fallback
    }

    // Fallback to legacy path for development
    return path.join(process.cwd(), '..', 'InventoryManager_python', 'inventory.db');
  }

  async connect() {
    try {
      // Dynamic import for better-sqlite3 to avoid ES module compatibility issues
      if (!Database) {
        const sqlite3Module = await import('better-sqlite3');
        Database = sqlite3Module.default;
        logger.info('✅ better-sqlite3 imported dynamically');
      }
      
      // Ensure directory exists
      await fs.ensureDir(path.dirname(this.dbPath));
      
      // Check if database exists and is accessible
      let needsRecreation = false;
      
      if (await fs.pathExists(this.dbPath)) {
        try {
          // Try to connect to existing database with optimized settings
          this.db = new Database(this.dbPath, {
            timeout: 10000,  // 10 second timeout for opening database
            verbose: process.env.NODE_ENV === 'development' ? console.log : null
          });
          
          // Configure WAL mode and concurrency settings immediately
          this.configureDatabase();
          
          // Test database integrity
          const testQuery = this.db.prepare('SELECT name FROM sqlite_master WHERE type="table"');
          testQuery.all();
          
          logger.info(`✅ Database connected with WAL mode: ${this.dbPath}`);
          
        } catch (dbError) {
          logger.warn(`⚠️ Database corrupted or incompatible: ${dbError.message}`);
          needsRecreation = true;
        }
      } else {
        logger.info(`📄 Database file not found: ${this.dbPath}`);
        needsRecreation = true;
      }
      
      // Recreate database if needed
      if (needsRecreation) {
        await this.recreateDatabase();
      }
      
      this.isConnected = true;
      
      // Create/verify tables
      await this.createTables();
      
      return true;
    } catch (error) {
      logger.error(`❌ Database connection failed: ${error.message}`);
      throw error;
    }
  }

  configureDatabase() {
    // Enable Write-Ahead Logging (WAL) mode for better concurrency
    this.db.pragma('journal_mode = WAL');
    
    // Set busy timeout to 5 seconds to handle concurrent access
    this.db.pragma('busy_timeout = 5000');
    
    // Enable foreign key constraints
    this.db.pragma('foreign_keys = ON');
    
    // Optimize WAL mode settings
    this.db.pragma('synchronous = NORMAL');  // Faster than FULL, still safe in WAL mode
    this.db.pragma('cache_size = 10000');    // 10MB cache
    this.db.pragma('temp_store = MEMORY');   // Store temp tables in memory
    this.db.pragma('mmap_size = 268435456'); // 256MB memory-mapped I/O
    
    // WAL auto-checkpoint settings
    this.db.pragma('wal_autocheckpoint = 1000'); // Checkpoint every 1000 pages
    
    logger.info('✅ Database configured with WAL mode and concurrency optimizations');
  }

  // Transaction management for better concurrency
  async executeTransaction(operations) {
    return new Promise((resolve, reject) => {
      this.transactionQueue.push({ operations, resolve, reject });
      this.processTransactionQueue();
    });
  }

  async processTransactionQueue() {
    if (this.isProcessingTransaction || this.transactionQueue.length === 0) {
      return;
    }

    this.isProcessingTransaction = true;
    const { operations, resolve, reject } = this.transactionQueue.shift();

    try {
      const transaction = this.db.transaction(operations);
      const result = transaction();
      resolve(result);
    } catch (error) {
      logger.error(`❌ Transaction failed: ${error.message}`);
      reject(error);
    } finally {
      this.isProcessingTransaction = false;
      // Process next transaction in queue
      if (this.transactionQueue.length > 0) {
        setImmediate(() => this.processTransactionQueue());
      }
    }
  }

  // Safe database operation wrapper with retry logic
  async safeExecute(operation, maxRetries = 3) {
    let lastError;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        // Check if it's a database lock error
        if (error.message.includes('database is locked') || 
            error.message.includes('SQLITE_BUSY') ||
            error.code === 'SQLITE_BUSY') {
          
          if (attempt < maxRetries) {
            const delay = Math.min(100 * Math.pow(2, attempt - 1), 1000); // Exponential backoff, max 1s
            logger.warn(`⚠️ Database busy, retrying in ${delay}ms (attempt ${attempt}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, delay));
            continue;
          }
        }
        
        // For non-lock errors or final attempt, throw immediately
        throw error;
      }
    }
    
    throw lastError;
  }

  async recreateDatabase() {
    try {
      logger.info('⚙️ Rebuilding new database file');
      
      // Close existing connection if open
      if (this.db) {
        try {
          this.db.close();
          this.db = null;
        } catch (closeError) {
          logger.warn(`⚠️ Error closing database: ${closeError.message}`);
        }
      }
      
      // Try to remove corrupted database with retry logic
      if (await fs.pathExists(this.dbPath)) {
        let retries = 3;
        while (retries > 0) {
          try {
            await fs.remove(this.dbPath);
            logger.info('🗑️ Removed corrupted database file');
            break;
          } catch (removeError) {
            if (removeError.code === 'EBUSY' && retries > 1) {
              logger.warn(`⚠️ Database file busy, retrying... (${retries - 1} attempts left)`);
              await new Promise(resolve => setTimeout(resolve, 2000));
              retries--;
            } else {
              // If we can't remove it, create with different name
              const timestamp = Date.now();
              this.dbPath = this.dbPath.replace('.db', `_${timestamp}.db`);
              logger.warn(`⚠️ Using alternative database path: ${this.dbPath}`);
              break;
            }
          }
        }
      }
      
      // Create new database with optimized settings
      this.db = new Database(this.dbPath, {
        timeout: 10000,  // 10 second timeout for opening database
        verbose: process.env.NODE_ENV === 'development' ? console.log : null
      });
      
      // Configure WAL mode and concurrency settings
      this.configureDatabase();
      
      logger.info(`✅ New database created: ${this.dbPath}`);
      
    } catch (error) {
      logger.error(`❌ Database recreation failed: ${error.message}`);
      throw error;
    }
  }

  async createTables() {
    const tables = [
      // Accounts table - matches Python schema exactly
      `CREATE TABLE IF NOT EXISTS accounts (
        account_id INTEGER PRIMARY KEY AUTOINCREMENT,
        profile_id TEXT,
        account_name TEXT NOT NULL,
        uid TEXT UNIQUE,
        account_category TEXT,
        status TEXT DEFAULT 'pending',
        monetization TEXT,
        proxy TEXT,
        proxy_location TEXT,
        is_deleted INTEGER DEFAULT 0,
        note TEXT DEFAULT '',
        cookies TEXT,
        access_token TEXT,
        user_agent TEXT,
        password TEXT,
        two_fa_secret TEXT,
        CHECK (profile_id IS NOT NULL OR uid IS NOT NULL)
      )`,

      // Pages table - matches Python schema with media scheduling
      `CREATE TABLE IF NOT EXISTS pages (
        page_id INTEGER PRIMARY KEY AUTOINCREMENT,
        page_name TEXT NOT NULL,
        uid_page_id TEXT,
        category TEXT,
        content_folder TEXT,
        used_folders TEXT,
        video_schedule_date TEXT,
        video_posts_per_day INTEGER,
        reels_schedule_date TEXT,
        reels_posts_per_day INTEGER,
        photo_schedule_date TEXT,
        photo_posts_per_day INTEGER,
        note TEXT,
        status TEXT DEFAULT 'active',
        monetization TEXT,
        is_deleted INTEGER DEFAULT 0,
        linked_account_id INTEGER,
        video_folder TEXT,
        reels_folder TEXT,
        photo_folder TEXT,
        video_used_folders TEXT,
        reels_used_folders TEXT,
        photo_used_folders TEXT,
        followers TEXT,
        last_interaction TEXT,
        video_enabled INTEGER DEFAULT 1,
        reels_enabled INTEGER DEFAULT 1,
        photo_enabled INTEGER DEFAULT 1,
        video_status TEXT DEFAULT 'active',
        reels_status TEXT DEFAULT 'active',
        photo_status TEXT DEFAULT 'active',
        FOREIGN KEY (linked_account_id) REFERENCES accounts (account_id) ON DELETE CASCADE
      )`,

      // Page admins table
      `CREATE TABLE IF NOT EXISTS page_admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        page_id INTEGER NOT NULL,
        account_id INTEGER NOT NULL,
        is_primary INTEGER DEFAULT 0,
        added_date TEXT,
        FOREIGN KEY (page_id) REFERENCES pages (page_id) ON DELETE CASCADE,
        FOREIGN KEY (account_id) REFERENCES accounts (account_id) ON DELETE CASCADE,
        UNIQUE(page_id, account_id)
      )`,

      // Browser profiles table
      `CREATE TABLE IF NOT EXISTS browser_profiles (
        profile_id INTEGER PRIMARY KEY AUTOINCREMENT,
        account_id INTEGER,
        page_id INTEGER,
        profile_path TEXT NOT NULL,
        user_agent TEXT,
        proxy_config TEXT,
        viewport_settings TEXT,
        custom_flags TEXT,
        extensions TEXT,
        last_used TEXT,
        profile_settings TEXT,
        is_active INTEGER DEFAULT 1,
        created_date TEXT,
        FOREIGN KEY (account_id) REFERENCES accounts (account_id) ON DELETE CASCADE,
        FOREIGN KEY (page_id) REFERENCES pages (page_id) ON DELETE CASCADE,
        UNIQUE(account_id, page_id)
      )`,

      // Browser sessions table
      `CREATE TABLE IF NOT EXISTS browser_sessions (
        session_id TEXT PRIMARY KEY,
        profile_id INTEGER NOT NULL,
        process_id INTEGER,
        start_time TEXT,
        last_activity TEXT,
        status TEXT DEFAULT 'inactive',
        browser_url TEXT,
        proxy_used TEXT,
        user_agent_used TEXT,
        FOREIGN KEY (profile_id) REFERENCES browser_profiles (profile_id) ON DELETE CASCADE
      )`,

      // Scheduled tasks table
      `CREATE TABLE IF NOT EXISTS scheduled_tasks (
        task_id TEXT PRIMARY KEY,
        account_id INTEGER,
        page_id INTEGER,
        task_type TEXT NOT NULL,
        task_data TEXT NOT NULL,
        scheduled_time TEXT NOT NULL,
        created_time TEXT DEFAULT CURRENT_TIMESTAMP,
        status TEXT DEFAULT 'pending',
        attempts INTEGER DEFAULT 0,
        max_attempts INTEGER DEFAULT 3,
        last_attempt TEXT,
        result TEXT,
        error_message TEXT,
        FOREIGN KEY (account_id) REFERENCES accounts (account_id) ON DELETE CASCADE,
        FOREIGN KEY (page_id) REFERENCES pages (page_id) ON DELETE CASCADE
      )`,

      // Task execution log table
      `CREATE TABLE IF NOT EXISTS task_logs (
        log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id TEXT,
        account_id INTEGER,
        page_id INTEGER,
        log_level TEXT DEFAULT 'info',
        message TEXT NOT NULL,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES scheduled_tasks (task_id) ON DELETE CASCADE,
        FOREIGN KEY (account_id) REFERENCES accounts (account_id) ON DELETE CASCADE,
        FOREIGN KEY (page_id) REFERENCES pages (page_id) ON DELETE CASCADE
      )`,

      // Media library table
      `CREATE TABLE IF NOT EXISTS media_library (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        original_filename TEXT NOT NULL,
        filepath TEXT NOT NULL,
        type TEXT NOT NULL,
        size INTEGER NOT NULL,
        duration REAL,
        width INTEGER,
        height INTEGER,
        thumbnail_path TEXT,
        metadata TEXT,
        status TEXT DEFAULT 'uploaded',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        account_id INTEGER,
        page_id INTEGER,
        FOREIGN KEY (account_id) REFERENCES accounts (account_id) ON DELETE SET NULL,
        FOREIGN KEY (page_id) REFERENCES pages (page_id) ON DELETE SET NULL
      )`,

      // Media posts relationship table
      `CREATE TABLE IF NOT EXISTS media_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        media_id INTEGER NOT NULL,
        task_id TEXT,
        post_caption TEXT,
        post_status TEXT DEFAULT 'pending',
        scheduled_time TEXT,
        posted_time TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (media_id) REFERENCES media_library (id) ON DELETE CASCADE,
        FOREIGN KEY (task_id) REFERENCES scheduled_tasks (task_id) ON DELETE SET NULL
      )`
    ];

    // Create tables
    for (const tableSQL of tables) {
      try {
        this.db.exec(tableSQL);
      } catch (error) {
        logger.error(`Error creating table: ${error.message}`);
        throw error;
      }
    }

    // Create indexes
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_accounts_profile_id ON accounts (profile_id)',
      'CREATE INDEX IF NOT EXISTS idx_accounts_uid ON accounts (uid)',
      'CREATE INDEX IF NOT EXISTS idx_accounts_deleted ON accounts (is_deleted)',
      'CREATE INDEX IF NOT EXISTS idx_pages_linked_account_id ON pages (linked_account_id)',
      'CREATE INDEX IF NOT EXISTS idx_pages_deleted ON pages (is_deleted)',
      'CREATE INDEX IF NOT EXISTS idx_page_admins_page_id ON page_admins (page_id)',
      'CREATE INDEX IF NOT EXISTS idx_page_admins_account_id ON page_admins (account_id)',
      'CREATE INDEX IF NOT EXISTS idx_browser_profiles_account_id ON browser_profiles (account_id)',
      'CREATE INDEX IF NOT EXISTS idx_browser_sessions_status ON browser_sessions (status)',
      'CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_status ON scheduled_tasks (status)',
      'CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_scheduled_time ON scheduled_tasks (scheduled_time)',
      'CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_account_id ON scheduled_tasks (account_id)',
      'CREATE INDEX IF NOT EXISTS idx_task_logs_task_id ON task_logs (task_id)',
      'CREATE INDEX IF NOT EXISTS idx_task_logs_timestamp ON task_logs (timestamp)',
      'CREATE INDEX IF NOT EXISTS idx_media_library_type ON media_library (type)',
      'CREATE INDEX IF NOT EXISTS idx_media_library_status ON media_library (status)',
      'CREATE INDEX IF NOT EXISTS idx_media_library_created_at ON media_library (created_at)',
      'CREATE INDEX IF NOT EXISTS idx_media_posts_media_id ON media_posts (media_id)',
      'CREATE INDEX IF NOT EXISTS idx_media_posts_status ON media_posts (post_status)'
    ];

    for (const indexSQL of indexes) {
      try {
        this.db.exec(indexSQL);
      } catch (error) {
        logger.warn(`Index creation warning: ${error.message}`);
      }
    }

    logger.info('✅ Database tables and indexes created');
  }

  // Account operations with safe execution
  async addAccount(data) {
    return await this.safeExecute(async () => {
      try {
        // Encrypt sensitive data
        const encryptedPassword = data.password ? secureData.encrypt(data.password) : null;
        const encryptedTwoFA = data.two_fa_secret ? secureData.encrypt(data.two_fa_secret) : null;

        const stmt = this.db.prepare(`
          INSERT INTO accounts (
            profile_id, account_name, uid, password, account_category,
            status, monetization, proxy, proxy_location, two_fa_secret,
            cookies, access_token, user_agent, note
          )
          VALUES (
            @profile_id, @account_name, @uid, @password, @account_category,
            @status, @monetization, @proxy, @proxy_location, @two_fa_secret,
            @cookies, @access_token, @user_agent, @note
          )
        `);

        const result = stmt.run({
          profile_id: data.profile_id || null,
          account_name: data.account_name || data.name || '',
          uid: data.uid,
          password: encryptedPassword,
          account_category: data.account_category || data.category || '',
          status: data.status || 'pending',
          monetization: data.monetization || null,
          proxy: data.proxy || null,
          proxy_location: data.proxy_location || null,
          two_fa_secret: encryptedTwoFA,
          cookies: data.cookies || null,
          access_token: data.access_token || null,
          user_agent: data.user_agent || null,
          note: data.note || ''
        });

        logger.info(`✅ Account added: ${data.account_name || data.uid} (ID: ${result.lastInsertRowid})`);
        
        // ✅ NEW: Clear accounts cache after successful insert
        this.clearAccountsCache();
        this.clearStatsCache();
        
        return { success: true, id: result.lastInsertRowid };
      } catch (error) {
        const accountIdentifier = data.account_name || data.name || data.uid || 'unknown';
        const contextError = new Error(`Error in addAccount: Failed to add account '${accountIdentifier}'. Reason: ${error.message}`);
        logger.error(`❌ ${contextError.message}`);
        throw contextError;
      }
    }).catch(error => {
      return { success: false, error: error.message };
    });
  }

  async updateAccount(accountId, data) {
    return await this.safeExecute(async () => {
      try {
        const allowedFields = [
          'profile_id', 'account_name', 'uid', 'password', 'account_category',
          'status', 'monetization', 'proxy', 'proxy_location', 'two_fa_secret',
          'cookies', 'access_token', 'user_agent', 'note', 'last_interaction'
        ];

        const updates = [];
        const values = { account_id: accountId };

        for (const [key, value] of Object.entries(data)) {
          if (allowedFields.includes(key)) {
            // Encrypt sensitive fields
            if (key === 'password' && value) {
              values[key] = secureData.encrypt(value);
            } else if (key === 'two_fa_secret' && value) {
              values[key] = secureData.encrypt(value);
            } else {
              values[key] = value;
            }
            updates.push(`${key} = @${key}`);
          }
        }

        if (updates.length === 0) {
          return { success: false, error: 'No valid fields to update' };
        }

        const stmt = this.db.prepare(`
          UPDATE accounts 
          SET ${updates.join(', ')} 
          WHERE account_id = @account_id AND is_deleted = 0
        `);

        const result = stmt.run(values);
        if (result.changes > 0) {
          logger.info(`✅ Account updated: ID ${accountId}`);
          
          // ✅ NEW: Clear accounts cache after successful update
          this.clearAccountsCache();
          this.clearAccountByIdCache(accountId);
          this.clearStatsCache();
          
          return { success: true };
        } else {
          return { success: false, error: 'Account not found or no changes made' };
        }
      } catch (error) {
        const contextError = new Error(`Error in updateAccount: Failed to update account (ID: ${accountId}). Reason: ${error.message}`);
        logger.error(`❌ ${contextError.message}`);
        throw contextError;
      }
    }).catch(error => {
      return { success: false, error: error.message };
    });
  }

  /**
   * ✅ ENHANCED: Get all accounts with pagination and caching support
   * @param {Object} options - Pagination and filtering options
   * @param {number} options.limit - Number of records per page (default: 50, max: 1000)
   * @param {number} options.offset - Number of records to skip (default: 0)
   * @param {string} options.search - Search term for account name or UID (optional)
   * @param {string} options.status - Filter by account status (optional)
   * @param {string} options.sortBy - Sort field (default: 'account_id')
   * @param {string} options.sortOrder - Sort order 'asc' or 'desc' (default: 'asc')
   * @returns {Object} - { data: accounts[], totalCount: number, page: number, totalPages: number }
   */
  async getAllAccounts(options = {}) {
    return await this.safeExecute(async () => {
      // Normalize and validate options
      const {
        limit = this.defaultPagination.limit,
        offset = this.defaultPagination.offset,
        search = '',
        status = '',
        sortBy = 'account_id',
        sortOrder = 'asc'
      } = options;

      // Validate and sanitize inputs
      const sanitizedLimit = Math.min(Math.max(1, parseInt(limit) || this.defaultPagination.limit), this.defaultPagination.maxLimit);
      const sanitizedOffset = Math.max(0, parseInt(offset) || 0);
      const sanitizedSortOrder = ['asc', 'desc'].includes(sortOrder?.toLowerCase()) ? sortOrder.toLowerCase() : 'asc';
      const allowedSortFields = ['account_id', 'account_name', 'uid', 'status', 'created_at', 'last_login'];
      const sanitizedSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'account_id';

      // Create cache key based on parameters
      const cacheKey = `${this.cacheKeys.accounts}_${sanitizedLimit}_${sanitizedOffset}_${search}_${status}_${sanitizedSortBy}_${sanitizedSortOrder}`;
      
      // Check cache first
      const cachedResult = this.cache.get(cacheKey);
      if (cachedResult) {
        logger.debug(`📋 Cache hit for accounts: ${cacheKey}`);
        return cachedResult;
      }

      // Build WHERE clause
      let whereClause = 'WHERE is_deleted = 0';
      const params = [];

      if (search && search.trim()) {
        whereClause += ' AND (account_name LIKE ? OR uid LIKE ? OR profile_id LIKE ?)';
        const searchTerm = `%${search.trim()}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      if (status && status.trim()) {
        whereClause += ' AND status = ?';
        params.push(status.trim());
      }

      // Build ORDER BY clause
      const orderClause = `ORDER BY ${sanitizedSortBy} ${sanitizedSortOrder.toUpperCase()}`;

      // Get total count for pagination
      const countStmt = this.db.prepare(`
        SELECT COUNT(*) as total FROM accounts ${whereClause}
      `);
      const { total } = countStmt.get(...params);

      // Get paginated data
      const dataStmt = this.db.prepare(`
        SELECT * FROM accounts 
        ${whereClause} 
        ${orderClause}
        LIMIT ? OFFSET ?
      `);
      
      const accounts = dataStmt.all(...params, sanitizedLimit, sanitizedOffset);
      
      // Decrypt sensitive fields for display
      const processedAccounts = accounts.map(account => ({
        ...account,
        password: account.password ? '[ENCRYPTED]' : null,
        two_fa_secret: account.two_fa_secret ? '[ENCRYPTED]' : null
      }));

      // Calculate pagination info
      const totalPages = Math.ceil(total / sanitizedLimit);
      const currentPage = Math.floor(sanitizedOffset / sanitizedLimit) + 1;

      const result = {
        data: processedAccounts,
        totalCount: total,
        page: currentPage,
        totalPages: totalPages,
        limit: sanitizedLimit,
        offset: sanitizedOffset,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1
      };

      // Cache the result
      this.cache.set(cacheKey, result);
      logger.debug(`📋 Cached accounts result: ${cacheKey} (${processedAccounts.length} records)`);

      return result;
    }).catch(error => {
      const contextError = new Error(`Error in getAllAccounts: Failed to retrieve accounts (limit: ${options.limit || 'default'}, offset: ${options.offset || 0}, search: '${options.search || 'none'}'). Reason: ${error.message}`);
      logger.error(`❌ ${contextError.message}`);
      return {
        data: [],
        totalCount: 0,
        page: 1,
        totalPages: 0,
        limit: this.defaultPagination.limit,
        offset: 0,
        hasNextPage: false,
        hasPrevPage: false
      };
    });
  }

  getAccountById(accountId) {
    try {
      const stmt = this.db.prepare(`
        SELECT * FROM accounts 
        WHERE account_id = ? AND is_deleted = 0
      `);

      const account = stmt.get(accountId);
      if (account) {
        // Decrypt sensitive fields
        if (account.password && account.password !== '[ENCRYPTED]') {
          try {
            account.password = secureData.decrypt(account.password);
          } catch (decryptError) {
            logger.warn(`⚠️ Failed to decrypt password for account ${accountId}: ${decryptError.message}`);
            account.password = null;
          }
        }
        if (account.two_fa_secret && account.two_fa_secret !== '[ENCRYPTED]') {
          try {
            account.two_fa_secret = secureData.decrypt(account.two_fa_secret);
          } catch (decryptError) {
            logger.warn(`⚠️ Failed to decrypt 2FA secret for account ${accountId}: ${decryptError.message}`);
            account.two_fa_secret = null;
          }
        }
      }
      return account;
    } catch (error) {
      const contextError = new Error(`Error in getAccountById: Failed to retrieve account (ID: ${accountId}). Reason: ${error.message}`);
      logger.error(`❌ ${contextError.message}`);
      return null;
    }
  }

  // Page operations
  addPage(data) {
    try {
      const stmt = this.db.prepare(`
        INSERT INTO pages (
          page_name, uid_page_id, category, linked_account_id,
          video_folder, reels_folder, photo_folder,
          video_schedule_date, video_posts_per_day,
          reels_schedule_date, reels_posts_per_day,
          photo_schedule_date, photo_posts_per_day,
          status, note
        )
        VALUES (
          @page_name, @uid_page_id, @category, @linked_account_id,
          @video_folder, @reels_folder, @photo_folder,
          @video_schedule_date, @video_posts_per_day,
          @reels_schedule_date, @reels_posts_per_day,
          @photo_schedule_date, @photo_posts_per_day,
          @status, @note
        )
      `);

      const result = stmt.run({
        page_name: data.page_name || data.name,
        uid_page_id: data.uid_page_id || data.uid,
        category: data.category || '',
        linked_account_id: data.linked_account_id || data.admin_account_id,
        video_folder: data.video_folder || null,
        reels_folder: data.reels_folder || null,
        photo_folder: data.photo_folder || null,
        video_schedule_date: data.video_schedule_date || null,
        video_posts_per_day: data.video_posts_per_day || 1,
        reels_schedule_date: data.reels_schedule_date || null,
        reels_posts_per_day: data.reels_posts_per_day || 2,
        photo_schedule_date: data.photo_schedule_date || null,
        photo_posts_per_day: data.photo_posts_per_day || 1,
        status: data.status || 'active',
        note: data.note || ''
      });

      logger.info(`✅ Page added: ${data.page_name || data.name} (ID: ${result.lastInsertRowid})`);
      
      // ✅ NEW: Clear pages cache after successful insert
      this.clearPagesCache();
      this.clearStatsCache();
      
      return { success: true, id: result.lastInsertRowid };
    } catch (error) {
      const pageIdentifier = data.page_name || data.name || data.uid_page_id || data.uid || 'unknown';
      const contextError = new Error(`Error in addPage: Failed to add page '${pageIdentifier}'. Reason: ${error.message}`);
      logger.error(`❌ ${contextError.message}`);
      return { success: false, error: contextError.message };
    }
  }

  /**
   * ✅ ENHANCED: Get all pages with pagination and caching support
   * @param {Object} options - Pagination and filtering options
   * @param {number} options.limit - Number of records per page (default: 50, max: 1000)
   * @param {number} options.offset - Number of records to skip (default: 0)
   * @param {string} options.search - Search term for page name or UID (optional)
   * @param {number} options.accountId - Filter by linked account ID (optional)
   * @param {string} options.status - Filter by page status (optional)
   * @param {string} options.sortBy - Sort field (default: 'page_id')
   * @param {string} options.sortOrder - Sort order 'asc' or 'desc' (default: 'asc')
   * @returns {Object} - { data: pages[], totalCount: number, page: number, totalPages: number }
   */
  getAllPages(options = {}) {
    try {
      // Normalize and validate options
      const {
        limit = this.defaultPagination.limit,
        offset = this.defaultPagination.offset,
        search = '',
        accountId = null,
        status = '',
        sortBy = 'page_id',
        sortOrder = 'asc'
      } = options;

      // Validate and sanitize inputs
      const sanitizedLimit = Math.min(Math.max(1, parseInt(limit) || this.defaultPagination.limit), this.defaultPagination.maxLimit);
      const sanitizedOffset = Math.max(0, parseInt(offset) || 0);
      const sanitizedSortOrder = ['asc', 'desc'].includes(sortOrder?.toLowerCase()) ? sortOrder.toLowerCase() : 'asc';
      const allowedSortFields = ['page_id', 'page_name', 'uid_page_id', 'followers', 'status', 'created_at'];
      const sanitizedSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'page_id';

      // Create cache key based on parameters
      const cacheKey = `${this.cacheKeys.pages}_${sanitizedLimit}_${sanitizedOffset}_${search}_${accountId}_${status}_${sanitizedSortBy}_${sanitizedSortOrder}`;
      
      // Check cache first
      const cachedResult = this.cache.get(cacheKey);
      if (cachedResult) {
        logger.debug(`📋 Cache hit for pages: ${cacheKey}`);
        return cachedResult;
      }

      // Build WHERE clause
      let whereClause = 'WHERE p.is_deleted = 0';
      const params = [];

      if (search && search.trim()) {
        whereClause += ' AND (p.page_name LIKE ? OR p.uid_page_id LIKE ? OR a.account_name LIKE ?)';
        const searchTerm = `%${search.trim()}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      if (accountId && parseInt(accountId)) {
        whereClause += ' AND p.linked_account_id = ?';
        params.push(parseInt(accountId));
      }

      if (status && status.trim()) {
        whereClause += ' AND p.status = ?';
        params.push(status.trim());
      }

      // Build ORDER BY clause (prefix with table alias)
      const orderClause = `ORDER BY p.${sanitizedSortBy} ${sanitizedSortOrder.toUpperCase()}`;

      // Get total count for pagination
      const countStmt = this.db.prepare(`
        SELECT COUNT(*) as total 
        FROM pages p
        LEFT JOIN accounts a ON p.linked_account_id = a.account_id
        ${whereClause}
      `);
      const { total } = countStmt.get(...params);

      // Get paginated data
      const dataStmt = this.db.prepare(`
        SELECT p.*, a.account_name as admin_name, a.profile_id as admin_profile_id
        FROM pages p
        LEFT JOIN accounts a ON p.linked_account_id = a.account_id
        ${whereClause} 
        ${orderClause}
        LIMIT ? OFFSET ?
      `);
      
      const pages = dataStmt.all(...params, sanitizedLimit, sanitizedOffset);

      // Calculate pagination info
      const totalPages = Math.ceil(total / sanitizedLimit);
      const currentPage = Math.floor(sanitizedOffset / sanitizedLimit) + 1;

      const result = {
        data: pages,
        totalCount: total,
        page: currentPage,
        totalPages: totalPages,
        limit: sanitizedLimit,
        offset: sanitizedOffset,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1
      };

      // Cache the result
      this.cache.set(cacheKey, result);
      logger.debug(`📋 Cached pages result: ${cacheKey} (${pages.length} records)`);

      return result;
    } catch (error) {
      const contextError = new Error(`Error in getAllPages: Failed to retrieve pages (limit: ${options.limit || 'default'}, offset: ${options.offset || 0}, search: '${options.search || 'none'}'). Reason: ${error.message}`);
      logger.error(`❌ ${contextError.message}`);
      return {
        data: [],
        totalCount: 0,
        page: 1,
        totalPages: 0,
        limit: this.defaultPagination.limit,
        offset: 0,
        hasNextPage: false,
        hasPrevPage: false
      };
    }
  }

  // Update account cookies after successful login with safe execution
  async updateAccountCookies(accountId, cookiesJson) {
    return await this.safeExecute(async () => {
      try {
        // First try with last_interaction column
        let stmt = this.db.prepare(`
          UPDATE accounts 
          SET cookies = ?, last_interaction = ?
          WHERE account_id = ? AND is_deleted = 0
        `);

        try {
          const result = stmt.run(cookiesJson, new Date().toISOString(), accountId);
          if (result.changes > 0) {
            logger.info(`✅ Cookies updated for account ID: ${accountId}`);
            return { success: true };
          } else {
            return { success: false, error: 'Account not found or no changes made' };
          }
        } catch (error) {
          // If last_interaction column doesn't exist, try without it
          if (error.message.includes('no such column: last_interaction')) {
            logger.warn('⚠️ last_interaction column not found, updating cookies only');
            stmt = this.db.prepare(`
              UPDATE accounts 
              SET cookies = ?
              WHERE account_id = ? AND is_deleted = 0
            `);
            const result = stmt.run(cookiesJson, accountId);
            if (result.changes > 0) {
              logger.info(`✅ Cookies updated for account ID: ${accountId}`);
              return { success: true };
            } else {
              return { success: false, error: 'Account not found or no changes made' };
            }
          } else {
            throw error;
          }
        }
      } catch (error) {
        const contextError = new Error(`Error in updateAccountCookies: Failed to update cookies for account (ID: ${accountId}). Reason: ${error.message}`);
        logger.error(`❌ ${contextError.message}`);
        throw contextError;
      }
    }).catch(error => {
      return { success: false, error: error.message };
    });
  }

  // Database statistics
  getStats() {
    try {
      const accountsCount = this.db.prepare('SELECT COUNT(*) as count FROM accounts WHERE is_deleted = 0').get().count;
      const pagesCount = this.db.prepare('SELECT COUNT(*) as count FROM pages WHERE is_deleted = 0').get().count;
      const deletedCount = this.db.prepare('SELECT COUNT(*) as count FROM accounts WHERE is_deleted = 1').get().count +
                          this.db.prepare('SELECT COUNT(*) as count FROM pages WHERE is_deleted = 1').get().count;

      return {
        total_accounts: accountsCount,
        total_pages: pagesCount,
        deleted_items: deletedCount,
        database_path: this.dbPath
      };
    } catch (error) {
      const contextError = new Error(`Error in getStats: Failed to retrieve database statistics. Reason: ${error.message}`);
      logger.error(`❌ ${contextError.message}`);
      return { error: contextError.message };
    }
  }

  // Delete account (soft delete)
  deleteAccount(accountId) {
    try {
      const stmt = this.db.prepare(`
        UPDATE accounts 
        SET is_deleted = 1 
        WHERE account_id = ?
      `);

      const result = stmt.run(accountId);
      if (result.changes > 0) {
        logger.info(`✅ Account deleted: ID ${accountId}`);
        
        // ✅ NEW: Clear accounts cache after successful delete
        this.clearAccountsCache();
        this.clearAccountByIdCache(accountId);
        this.clearStatsCache();
        
        return { success: true };
      } else {
        return { success: false, error: 'Account not found' };
      }
    } catch (error) {
      const contextError = new Error(`Error in deleteAccount: Failed to delete account (ID: ${accountId}). Reason: ${error.message}`);
      logger.error(`❌ ${contextError.message}`);
      return { success: false, error: contextError.message };
    }
  }

  // Get account by ID with decryption
  getAccountByIdDecrypted(accountId) {
    try {
      const stmt = this.db.prepare(`
        SELECT * FROM accounts 
        WHERE account_id = ? AND is_deleted = 0
      `);

      const account = stmt.get(accountId);
      if (account) {
        // Decrypt sensitive fields for editing
        if (account.password && account.password !== '[ENCRYPTED]') {
          try {
            account.password = secureData.decrypt(account.password);
          } catch (decryptError) {
            logger.warn(`⚠️ Failed to decrypt password for account ${accountId}`);
            account.password = '';
          }
        }
        if (account.two_fa_secret && account.two_fa_secret !== '[ENCRYPTED]') {
          try {
            account.two_fa_secret = secureData.decrypt(account.two_fa_secret);
          } catch (decryptError) {
            logger.warn(`⚠️ Failed to decrypt 2FA secret for account ${accountId}`);
            account.two_fa_secret = '';
          }
        }
      }
      return account;
    } catch (error) {
      const contextError = new Error(`Error in getAccountByIdDecrypted: Failed to retrieve and decrypt account (ID: ${accountId}). Reason: ${error.message}`);
      logger.error(`❌ ${contextError.message}`);
      return null;
    }
  }

  // Scheduled task operations
  async addScheduledTask(taskData) {
    return await this.safeExecute(async () => {
      try {
        const stmt = this.db.prepare(`
          INSERT INTO scheduled_tasks (
            task_id, account_id, page_id, task_type, task_data,
            scheduled_time, status, max_attempts
          )
          VALUES (
            @task_id, @account_id, @page_id, @task_type, @task_data,
            @scheduled_time, @status, @max_attempts
          )
        `);

        const result = stmt.run({
          task_id: taskData.task_id,
          account_id: taskData.account_id || null,
          page_id: taskData.page_id || null,
          task_type: taskData.task_type,
          task_data: JSON.stringify(taskData.task_data),
          scheduled_time: taskData.scheduled_time,
          status: taskData.status || 'pending',
          max_attempts: taskData.max_attempts || 3
        });

        logger.info(`✅ Scheduled task added: ${taskData.task_id}`);
        return { success: true, id: result.lastInsertRowid };
      } catch (error) {
        const taskIdentifier = taskData.task_id || 'unknown';
        const contextError = new Error(`Error in addScheduledTask: Failed to add scheduled task '${taskIdentifier}' (type: ${taskData.task_type || 'unknown'}). Reason: ${error.message}`);
        logger.error(`❌ ${contextError.message}`);
        throw contextError;
      }
    }).catch(error => {
      return { success: false, error: error.message };
    });
  }

  async getScheduledTasks(status = null) {
    return await this.safeExecute(async () => {
      try {
        let query = `
          SELECT st.*, a.account_name, p.page_name
          FROM scheduled_tasks st
          LEFT JOIN accounts a ON st.account_id = a.account_id
          LEFT JOIN pages p ON st.page_id = p.page_id
        `;
        
        if (status) {
          query += ` WHERE st.status = ?`;
        }
        
        query += ` ORDER BY st.scheduled_time ASC`;

        const stmt = this.db.prepare(query);
        const tasks = status ? stmt.all(status) : stmt.all();
        
        return tasks.map(task => ({
          ...task,
          task_data: JSON.parse(task.task_data || '{}')
        }));
      } catch (error) {
        const statusFilter = status ? ` with status '${status}'` : '';
        const contextError = new Error(`Error in getScheduledTasks: Failed to retrieve scheduled tasks${statusFilter}. Reason: ${error.message}`);
        logger.error(`❌ ${contextError.message}`);
        throw contextError;
      }
    }).catch(error => {
      return [];
    });
  }

  async updateScheduledTask(taskId, updates) {
    return await this.safeExecute(async () => {
      try {
        const allowedFields = [
          'status', 'attempts', 'last_attempt', 'result', 'error_message'
        ];

        const updateFields = [];
        const values = { task_id: taskId };

        for (const [key, value] of Object.entries(updates)) {
          if (allowedFields.includes(key)) {
            updateFields.push(`${key} = @${key}`);
            values[key] = typeof value === 'object' ? JSON.stringify(value) : value;
          }
        }

        if (updateFields.length === 0) {
          return { success: false, error: 'No valid fields to update' };
        }

        const stmt = this.db.prepare(`
          UPDATE scheduled_tasks 
          SET ${updateFields.join(', ')} 
          WHERE task_id = @task_id
        `);

        const result = stmt.run(values);
        if (result.changes > 0) {
          logger.info(`✅ Scheduled task updated: ${taskId}`);
          return { success: true };
        } else {
          return { success: false, error: 'Task not found' };
        }
      } catch (error) {
        const contextError = new Error(`Error in updateScheduledTask: Failed to update scheduled task '${taskId}'. Reason: ${error.message}`);
        logger.error(`❌ ${contextError.message}`);
        throw contextError;
      }
    }).catch(error => {
      return { success: false, error: error.message };
    });
  }

  async addTaskLog(logData) {
    return await this.safeExecute(async () => {
      try {
        const stmt = this.db.prepare(`
          INSERT INTO task_logs (
            task_id, account_id, page_id, log_level, message
          )
          VALUES (
            @task_id, @account_id, @page_id, @log_level, @message
          )
        `);

        const result = stmt.run({
          task_id: logData.task_id || null,
          account_id: logData.account_id || null,
          page_id: logData.page_id || null,
          log_level: logData.log_level || 'info',
          message: logData.message
        });

        return { success: true, id: result.lastInsertRowid };
      } catch (error) {
        const taskIdentifier = logData.task_id || 'unknown';
        const contextError = new Error(`Error in addTaskLog: Failed to add task log for task '${taskIdentifier}'. Reason: ${error.message}`);
        logger.error(`❌ ${contextError.message}`);
        throw contextError;
      }
    }).catch(error => {
      return { success: false, error: error.message };
    });
  }

  async getTaskLogs(taskId = null, limit = 100) {
    return await this.safeExecute(async () => {
      try {
        let query = `
          SELECT tl.*, a.account_name, p.page_name
          FROM task_logs tl
          LEFT JOIN accounts a ON tl.account_id = a.account_id
          LEFT JOIN pages p ON tl.page_id = p.page_id
        `;
        
        if (taskId) {
          query += ` WHERE tl.task_id = ?`;
        }
        
        query += ` ORDER BY tl.timestamp DESC LIMIT ?`;

        const stmt = this.db.prepare(query);
        return taskId ? stmt.all(taskId, limit) : stmt.all(limit);
      } catch (error) {
        const taskFilter = taskId ? ` for task '${taskId}'` : '';
        const contextError = new Error(`Error in getTaskLogs: Failed to retrieve task logs${taskFilter} (limit: ${limit}). Reason: ${error.message}`);
        logger.error(`❌ ${contextError.message}`);
        throw contextError;
      }
    }).catch(error => {
      return [];
    });
  }

  close() {
    if (this.db) {
      try {
        // Checkpoint WAL file before closing to ensure all data is written
        this.db.pragma('wal_checkpoint(TRUNCATE)');
        logger.info('✅ WAL checkpoint completed');
      } catch (error) {
        logger.warn(`⚠️ WAL checkpoint warning: ${error.message}`);
      }
      
      this.db.close();
      this.isConnected = false;
      logger.info('✅ Database connection closed');
    }
  }

  // Force WAL checkpoint - useful for cleanup
  async checkpoint() {
    if (this.db && this.isConnected) {
      return await this.safeExecute(async () => {
        const result = this.db.pragma('wal_checkpoint(TRUNCATE)');
        logger.info(`✅ WAL checkpoint: ${result.length} pages written`);
        return result;
      }).catch(error => {
        logger.error(`❌ WAL checkpoint failed: ${error.message}`);
        return null;
      });
    }
  }

  // Get database connection status and WAL info
  getConnectionInfo() {
    if (!this.db || !this.isConnected) {
      return { connected: false };
    }

    try {
      const journalMode = this.db.pragma('journal_mode', { simple: true });
      const walInfo = this.db.pragma('wal_checkpoint', { simple: true });
      const busyTimeout = this.db.pragma('busy_timeout', { simple: true });
      
      return {
        connected: true,
        journalMode,
        walInfo,
        busyTimeout,
        dbPath: this.dbPath
      };
    } catch (error) {
      logger.error(`❌ Failed to get connection info: ${error.message}`);
      return { connected: false, error: error.message };
    }
  }
}

// Export singleton instance and class
export const db = new InventoryDatabase();
export { InventoryDatabase };
export default db;

// Note: For enhanced functionality, import EnhancedDatabase from './EnhancedDatabase.js'