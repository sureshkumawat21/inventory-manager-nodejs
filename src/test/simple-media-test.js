// Simple MediaService Import Test

console.log('Testing MediaService import...');

try {
  // Try importing the MediaService
  import('../services/MediaService.js')
    .then(module => {
      console.log('✅ MediaService imported successfully');
      console.log('Available exports:', Object.keys(module));
      
      if (module.default) {
        console.log('✅ Default export available');
        const MediaService = module.default;
        const instance = new MediaService();
        console.log('✅ MediaService instance created');
        console.log('Table name:', instance.tableName);
        console.log('Primary key:', instance.primaryKey);
      } else {
        console.log('❌ No default export found');
      }
      
      if (module.MediaService) {
        console.log('✅ Named export available');
      } else {
        console.log('❌ No named export found');
      }
    })
    .catch(error => {
      console.error('❌ Import failed:', error.message);
      console.error('Stack:', error.stack);
    });
} catch (error) {
  console.error('❌ Test failed:', error.message);
}