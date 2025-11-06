// Simple Database Test
// Tests database connection and basic operations

import { EnhancedDatabase } from '../db/EnhancedDatabase.js';

async function testDatabase() {
    console.log('🧪 Simple Database Test Starting...\n');
    
    try {
        console.log('🔧 Creating database instance...');
        const db = new EnhancedDatabase();
        console.log('✅ Database instance created successfully');
        
        console.log('🔧 Connecting to database...');
        await db.connect();
        console.log('✅ Database connected successfully');
        
        console.log('🔧 Testing basic query...');
        const stats = await db.getStats();
        console.log('✅ Database query successful:', JSON.stringify(stats));
        
        console.log('🔧 Testing get accounts...');
        const accounts = await db.getAllAccounts();
        console.log(`✅ Retrieved ${accounts ? accounts.length : 0} accounts`);
        
        console.log('🔧 Testing get pages...');
        const pages = await db.getAllPages();
        console.log(`✅ Retrieved ${pages ? pages.length : 0} pages`);
        
        console.log('🔧 Closing database connection...');
        await db.close();
        console.log('✅ Database connection closed successfully');
        
        console.log('\n🎉 Database Test PASSED - All operations successful!');
        return true;
        
    } catch (error) {
        console.error('\n❌ Database Test FAILED:', error.message);
        console.error('Error details:', error);
        return false;
    }
}

// Run test
testDatabase()
    .then(success => {
        process.exit(success ? 0 : 1);
    })
    .catch(error => {
        console.error('💥 Test execution failed:', error);
        process.exit(1);
    });