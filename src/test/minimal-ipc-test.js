// Minimal test to verify IPC data sanitization without database
import { DataSanitizer } from '../utils/dataSanitizer.js';

function testMinimalIpcFlow() {
  console.log('🧪 Testing Minimal IPC Data Flow');
  
  try {
    // Simulate empty database result
    const emptyData = [];
    console.log(`📊 Empty data:`, emptyData);
    
    // Sanitize the data
    const sanitizedData = DataSanitizer.sanitizeDbRows(emptyData);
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
    
    // Test with mock account data
    const mockAccounts = [
      {
        account_id: 1,
        account_name: 'Test Account',
        uid: 'test123',
        status: 'active',
        created_date: '2023-01-01T00:00:00.000Z',
        password: '[ENCRYPTED]',
        two_fa_secret: null
      }
    ];
    
    console.log('\n🧪 Testing with mock account data');
    const sanitizedMockData = DataSanitizer.sanitizeDbRows(mockAccounts);
    const mockResponse = { success: true, data: sanitizedMockData };
    const finalMockResponse = DataSanitizer.sanitizeIpcResponse(mockResponse);
    
    const isMockSerializable = DataSanitizer.isSerializable(finalMockResponse);
    console.log(`✅ Mock data is serializable: ${isMockSerializable}`);
    
    if (isMockSerializable) {
      const mockSerialized = JSON.stringify(finalMockResponse);
      const mockDeserialized = JSON.parse(mockSerialized);
      console.log('✅ Mock serialization test passed');
    }
    
    console.log('✅ All tests completed successfully');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run the test
testMinimalIpcFlow();