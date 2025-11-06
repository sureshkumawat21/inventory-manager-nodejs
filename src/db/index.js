// Enhanced Database Instance
// Main database export with enhanced functionality

import { EnhancedDatabase } from './EnhancedDatabase.js';
import { logger } from '../utils/logger.js';

// Create enhanced database instance
const enhancedDb = new EnhancedDatabase();

// Initialize database connection
let isInitialized = false;

async function initializeDatabase() {
  if (isInitialized) {
    return enhancedDb;
  }

  try {
    await enhancedDb.connect();
    isInitialized = true;
    logger.info('✅ Enhanced database initialized successfully');
    return enhancedDb;
  } catch (error) {
    logger.error(`❌ Enhanced database initialization failed: ${error.message}`);
    throw error;
  }
}

// Export enhanced database instance and initialization function
export { enhancedDb as db, initializeDatabase };
export default enhancedDb;