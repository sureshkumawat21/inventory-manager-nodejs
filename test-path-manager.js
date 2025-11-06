// Quick test script to verify path manager functionality
// Run with: node test-path-manager.js

const { app } = require('electron');
const { pathManager } = require('./src/utils/pathManager.cjs');

// Mock app for testing
if (!app.isReady()) {
  console.log('🧪 Testing PathManager (mocked environment)...');
  
  // Mock Electron app methods for testing
  const mockApp = {
    getPath: (name) => {
      const paths = {
        'userData': 'C:\\Users\\Test\\AppData\\Roaming\\inventory-manager-pro',
        'appData': 'C:\\Users\\Test\\AppData\\Roaming'
      };
      return paths[name] || '/mock/path';
    },
    getAppPath: () => 'C:\\Projects\\InventoryManager_Node',
    isPackaged: false
  };
  
  // Replace app methods for testing
  Object.assign(app, mockApp);
  
  // Test path manager
  testPathManager();
} else {
  console.log('🧪 Testing PathManager (real Electron environment)...');
  testPathManager();
}

async function testPathManager() {
  try {
    console.log('\n📁 Initializing PathManager...');
    const paths = await pathManager.initialize();
    
    console.log('\n✅ PathManager initialized successfully!');
    console.log('\n📋 Generated Paths:');
    console.log('==================');
    
    Object.entries(paths).forEach(([key, value]) => {
      console.log(`${key.padEnd(20)}: ${value}`);
    });
    
    console.log('\n🔍 Testing path retrieval...');
    console.log(`Database path: ${pathManager.get('database')}`);
    console.log(`Browser profiles: ${pathManager.get('browserProfiles')}`);
    console.log(`Chrome executable: ${pathManager.get('chrome')}`);
    
    console.log('\n✅ All tests passed!');
    
  } catch (error) {
    console.error('\n❌ PathManager test failed:', error.message);
    console.error(error.stack);
  }
}