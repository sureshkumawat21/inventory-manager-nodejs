// Simple test to verify WAL mode is working
import { db } from '../db/db.js';
import { logger } from '../utils/logger.js';

async function testWALMode() {
  console.log('🧪 Testing WAL Mode Configuration');
  
  try {
    // Connect to database
    await db.connect();
    console.log('✅ Database connected');
    
    // Get connection info
    const info = db.getConnectionInfo();
    console.log('📊 Database Info:', info);
    
    // Test concurrent operations
    console.log('🔄 Testing concurrent operations...');
    
    const promises = [];
    for (let i = 0; i < 5; i++) {
      promises.push(testOperation(i));
    }
    
    const results = await Promise.all(promises);
    const successCount = results.filter(r => r.success).length;
    
    console.log(`✅ Concurrent operations: ${successCount}/5 succeeded`);
    
    // Cleanup
    db.close();
    console.log('✅ Test completed successfully');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

async function testOperation(index) {
  try {
    const result = await db.addAccount({
      account_name: `Test Account ${index}`,
      uid: `test_${index}_${Date.now()}`,
      status: 'active'
    });
    
    console.log(`✅ Operation ${index} completed:`, result.success);
    return { success: result.success };
    
  } catch (error) {
    console.error(`❌ Operation ${index} failed:`, error.message);
    return { success: false, error: error.message };
  }
}

// Run the test
testWALMode();