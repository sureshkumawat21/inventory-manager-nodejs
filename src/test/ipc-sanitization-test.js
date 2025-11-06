// Test IPC data sanitization to prevent "An object could not be cloned" errors
import { DataSanitizer } from '../utils/dataSanitizer.js';
import { logger } from '../utils/logger.js';

class IpcSanitizationTest {
  constructor() {
    this.testResults = [];
  }

  async runAllTests() {
    console.log('🧪 Starting IPC Data Sanitization Tests');
    
    try {
      // Test basic data sanitization
      await this.testBasicSanitization();
      
      // Test database row sanitization
      await this.testDatabaseRowSanitization();
      
      // Test problematic data types
      await this.testProblematicDataTypes();
      
      // Test IPC response sanitization
      await this.testIpcResponseSanitization();
      
      // Test circular reference handling
      await this.testCircularReferences();
      
      this.printResults();
      
    } catch (error) {
      console.error(`❌ Test suite failed: ${error.message}`);
      throw error;
    }
  }

  async testBasicSanitization() {
    console.log('🔧 Testing basic data sanitization');
    
    const testData = {
      string: 'test',
      number: 42,
      boolean: true,
      null: null,
      undefined: undefined,
      date: new Date('2023-01-01'),
      buffer: Buffer.from('test'),
      bigint: BigInt(123),
      function: () => 'test',
      symbol: Symbol('test')
    };
    
    try {
      const sanitized = DataSanitizer.sanitize(testData);
      
      // Verify sanitization results
      const checks = [
        sanitized.string === 'test',
        sanitized.number === 42,
        sanitized.boolean === true,
        sanitized.null === null,
        sanitized.undefined === null, // Should be converted to null
        sanitized.date === '2023-01-01T00:00:00.000Z', // Should be ISO string
        sanitized.buffer === 'test', // Should be string
        sanitized.bigint === '123', // Should be string
        sanitized.function === null, // Should be removed
        sanitized.symbol === null // Should be removed
      ];
      
      const allPassed = checks.every(check => check);
      this.addResult('Basic Sanitization', allPassed, 
        `Converted ${Object.keys(testData).length} data types correctly`);
        
    } catch (error) {
      this.addResult('Basic Sanitization', false, `Error: ${error.message}`);
    }
  }

  async testDatabaseRowSanitization() {
    console.log('🗄️ Testing database row sanitization');
    
    const mockDbRows = [
      {
        account_id: 1,
        account_name: 'Test Account',
        uid: 'test123',
        created_date: new Date('2023-01-01'),
        last_interaction: undefined,
        cookies: '{"session": "abc123"}',
        password: Buffer.from('encrypted'),
        is_deleted: 0
      },
      {
        account_id: 2,
        account_name: 'Another Account',
        uid: 'test456',
        created_date: '2023-01-02T00:00:00.000Z',
        last_interaction: null,
        cookies: null,
        password: null,
        is_deleted: 1
      }
    ];
    
    try {
      const sanitized = DataSanitizer.sanitizeDbRows(mockDbRows);
      
      // Verify first row
      const row1 = sanitized[0];
      const checks = [
        row1.account_id === 1,
        row1.account_name === 'Test Account',
        row1.created_date === '2023-01-01T00:00:00.000Z',
        row1.last_interaction === null, // undefined -> null
        row1.cookies === '{"session": "abc123"}', // valid JSON preserved
        row1.password === 'encrypted', // Buffer -> string
        typeof row1.is_deleted === 'number'
      ];
      
      const allPassed = checks.every(check => check);
      this.addResult('Database Row Sanitization', allPassed, 
        `Sanitized ${mockDbRows.length} database rows correctly`);
        
    } catch (error) {
      this.addResult('Database Row Sanitization', false, `Error: ${error.message}`);
    }
  }

  async testProblematicDataTypes() {
    console.log('⚠️ Testing problematic data types');
    
    const problematicData = {
      regularObject: { a: 1, b: 2 },
      nestedObject: { 
        level1: { 
          level2: { 
            value: 'deep',
            date: new Date(),
            buffer: Buffer.from('nested')
          } 
        } 
      },
      arrayWithMixed: [
        'string',
        42,
        new Date(),
        Buffer.from('array'),
        undefined,
        null
      ],
      emptyArray: [],
      emptyObject: {}
    };
    
    try {
      const sanitized = DataSanitizer.sanitize(problematicData);
      
      // Verify the data is serializable
      const isSerializable = DataSanitizer.isSerializable(sanitized);
      
      // Check specific transformations
      const checks = [
        isSerializable,
        Array.isArray(sanitized.arrayWithMixed),
        sanitized.arrayWithMixed[4] === null, // undefined -> null
        typeof sanitized.nestedObject.level1.level2.date === 'string', // Date -> string
        sanitized.nestedObject.level1.level2.buffer === 'nested' // Buffer -> string
      ];
      
      const allPassed = checks.every(check => check);
      this.addResult('Problematic Data Types', allPassed, 
        'All problematic data types handled correctly');
        
    } catch (error) {
      this.addResult('Problematic Data Types', false, `Error: ${error.message}`);
    }
  }

  async testIpcResponseSanitization() {
    console.log('📡 Testing IPC response sanitization');
    
    const mockIpcResponse = {
      success: true,
      error: null,
      data: {
        accounts: [
          {
            id: 1,
            name: 'Test',
            created: new Date(),
            metadata: Buffer.from('meta')
          }
        ],
        timestamp: new Date(),
        count: BigInt(100)
      },
      extraField: undefined
    };
    
    try {
      const sanitized = DataSanitizer.sanitizeIpcResponse(mockIpcResponse);
      
      // Verify response structure
      const checks = [
        typeof sanitized.success === 'boolean',
        sanitized.error === null,
        sanitized.data !== null,
        typeof sanitized.data.timestamp === 'string', // Date -> string
        sanitized.data.count === '100', // BigInt -> string
        sanitized.extraField === null, // undefined -> null
        DataSanitizer.isSerializable(sanitized)
      ];
      
      const allPassed = checks.every(check => check);
      this.addResult('IPC Response Sanitization', allPassed, 
        'IPC response structure sanitized correctly');
        
    } catch (error) {
      this.addResult('IPC Response Sanitization', false, `Error: ${error.message}`);
    }
  }

  async testCircularReferences() {
    console.log('🔄 Testing circular reference handling');
    
    try {
      // Create circular reference
      const obj1 = { name: 'obj1' };
      const obj2 = { name: 'obj2', ref: obj1 };
      obj1.ref = obj2; // Create circular reference
      
      const dataWithCircular = {
        normal: 'data',
        circular: obj1
      };
      
      // This should not throw an error
      const sanitized = DataSanitizer.sanitize(dataWithCircular);
      
      const checks = [
        sanitized.normal === 'data',
        sanitized.circular !== null, // Should handle circular reference
        DataSanitizer.isSerializable(sanitized)
      ];
      
      const allPassed = checks.every(check => check);
      this.addResult('Circular Reference Handling', allPassed, 
        'Circular references handled without errors');
        
    } catch (error) {
      this.addResult('Circular Reference Handling', false, `Error: ${error.message}`);
    }
  }

  addResult(testName, success, details) {
    this.testResults.push({
      test: testName,
      success,
      details,
      timestamp: new Date().toISOString()
    });
    
    const status = success ? '✅' : '❌';
    console.log(`${status} ${testName}: ${details}`);
  }

  printResults() {
    console.log('\n📊 IPC Data Sanitization Test Results:');
    console.log('=' .repeat(60));
    
    let passedTests = 0;
    
    this.testResults.forEach(result => {
      const status = result.success ? '✅ PASS' : '❌ FAIL';
      console.log(`${status} ${result.test}`);
      console.log(`   Details: ${result.details}`);
      
      if (result.success) passedTests++;
    });
    
    console.log('=' .repeat(60));
    console.log(`📈 Summary: ${passedTests}/${this.testResults.length} tests passed`);
    
    if (passedTests === this.testResults.length) {
      console.log('🎉 All IPC sanitization tests passed! Data cloning errors should be resolved.');
    } else {
      console.error('⚠️ Some tests failed. IPC data cloning issues may still exist.');
    }
  }
}

// Run tests if called directly
async function runTests() {
  console.log('🧪 Starting IPC Data Sanitization Tests');
  
  const test = new IpcSanitizationTest();
  
  try {
    await test.runAllTests();
    console.log('✅ IPC sanitization test suite completed');
    process.exit(0);
  } catch (error) {
    console.error(`❌ Test suite failed: ${error.message}`);
    console.error(error.stack);
    process.exit(1);
  }
}

// Check if this file is being run directly
const isMainModule = process.argv[1] && process.argv[1].includes('ipc-sanitization-test.js');
if (isMainModule) {
  runTests();
}

export { IpcSanitizationTest };