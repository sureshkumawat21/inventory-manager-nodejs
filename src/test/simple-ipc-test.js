// Simple test to verify IPC data sanitization is working
import { db } from '../db/db.js';
import { DataSanitizer } from '../utils/dataSanitizer.js';
import { logger } from '../utils/logger.js';

async function testIpcDataFlow() {
  console.log('🧪 Testing IPC Data Flow');
  
  try {
    // Connect to database
    await db.connect();
    console.log('✅ Database connected');
    
    // Get accounts directly from database
    console.log('📊 Getting accounts from database...');
    const data = await db.getAllAccounts();
    console.log(`📊 Raw data from database:`, data);
    console.log(`📊 Data type: ${typeof data}, Array: ${Array.isArray(data)}`);
    
    // Ensure data is always an array
    const accountsArray = Array.isArray(data) ? data : [];
    console.log(`📊 Accounts array length: ${accountsArray.length}`);
    
    // Sanitize the data
    console.log('🧹 Sanitizing data...');
    const sanitizedData = DataSanitizer.sanitizeDbRows(accountsArray);
    console.log(`📊 Sanitized data:`, sanitizedData);
    
    // Create IPC response
    const response = { success: true, data: sanitizedData };
    const finalResponse = DataSanitizer.sanitizeIpcResponse(response);
    console.log(`📊 Final IPC response:`, finalResponse);
    
    // Test serializability
    const isSerializable = DataSanitizer.isSerializable(finalResponse);
    console.log(`✅ Is serializable: ${isSerializable}`);
    
    if (isSerializable) {
      // Try to actually serialize it
      const serialized = JSON.stringify(finalResponse);
      const deserialized = JSON.parse(serialized);
      console.log('✅ Serialization test passed');
      console.log(`📊 Deserialized:`, deserialized);
    } else {
      console.error('❌ Serialization test failed');
    }
    
    // Cleanup
    db.close();
    console.log('✅ Test completed successfully');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run the test
testIpcDataFlow();