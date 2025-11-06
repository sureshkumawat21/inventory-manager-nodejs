
// Database Initializer
// Provides a centralized way to initialize and access the database

import { EnhancedDatabase } from './EnhancedDatabase.js';
import { logger } from '../utils/logger.js';

class DatabaseInitializer {
    constructor() {
        this.db = null;
        this.isInitialized = false;
    }

    async initialize() {
        if (this.isInitialized && this.db) {
            return this.db;
        }

        try {
            logger.info('🔧 Initializing Enhanced Database...');
            
            // Create database instance
            this.db = new EnhancedDatabase();
            
            // Connect and initialize
            await this.db.connect();
            
            // Verify database is working
            const stats = await this.db.getStats();
            logger.info(`✅ Database initialized - ${stats.accounts || 0} accounts, ${stats.pages || 0} pages`);
            
            this.isInitialized = true;
            return this.db;
            
        } catch (error) {
            logger.error(`❌ Database initialization failed: ${error.message}`);
            throw error;
        }
    }

    getDatabase() {
        if (!this.isInitialized || !this.db) {
            throw new Error('Database not initialized. Call initialize() first.');
        }
        return this.db;
    }

    async close() {
        if (this.db) {
            await this.db.close();
            this.db = null;
            this.isInitialized = false;
            logger.info('✅ Database connection closed');
        }
    }
}

// Export singleton instance
export const databaseInitializer = new DatabaseInitializer();
export default databaseInitializer;
