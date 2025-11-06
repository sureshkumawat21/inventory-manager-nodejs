// Test minimal MediaService

console.log('Testing minimal MediaService...');

import('../test/minimal-media-service.js')
  .then(module => {
    console.log('✅ Minimal MediaService imported successfully');
    console.log('Available exports:', Object.keys(module));
    
    if (module.default) {
      console.log('✅ Default export available');
      const MediaService = module.default;
      const instance = new MediaService();
      console.log('✅ MediaService instance created');
      console.log('Table name:', instance.tableName);
      
      // Test methods
      const formatTest = instance.validateFileFormat('test.jpg');
      console.log('✅ Format validation works:', formatTest);
      
    } else {
      console.log('❌ No default export found');
    }
  })
  .catch(error => {
    console.error('❌ Import failed:', error.message);
  });