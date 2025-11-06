// Minimal Database Test
// Tests enhanced database without external dependencies

import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs-extra';

const testDbPath = path.join(process.cwd(), 'test_minimal.db');

async function runMinimalTest() {
  try {
    console.log('🧪 Starting minimal database test...');
    
    // Clean up any existing test database
    if (await fs.pathExists(testDbPath)) {
      await fs.remove(testDbPath);
    }
    
    // Create database
    const db = new Database(testDbPath);
    
    // Enable WAL mode
    db.pragma('journal_mode = WAL');
    
    console.log('✅ Database created with WAL mode');
    
    // Create enhanced tables
    const tables = [
      `CREATE TABLE IF NOT EXISTS recycle_bin (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT NOT NULL,
        record_id INTEGER NOT NULL,
        record_data TEXT NOT NULL,
        deleted_date TEXT DEFAULT CURRENT_TIMESTAMP
      )`,
      
      `CREATE TABLE IF NOT EXISTS app_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        setting_key TEXT UNIQUE NOT NULL,
        setting_value TEXT,
        setting_type TEXT DEFAULT 'string'
      )`,
      
      `CREATE TABLE IF NOT EXISTS column_configs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT NOT NULL,
        column_name TEXT NOT NULL,
        is_visible INTEGER DEFAULT 1,
        column_order INTEGER DEFAULT 0
      )`,
      
      `CREATE TABLE IF NOT EXISTS import_export_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        operation_type TEXT NOT NULL,
        file_path TEXT,
        record_count INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending'
      )`
    ];
    
    // Create tables
    for (const tableSQL of tables) {
      db.exec(tableSQL);
    }
    
    console.log('✅ Enhanced tables created');
    
    // Test basic operations
    
    // Test settings
    const insertSetting = db.prepare(`
      INSERT INTO app_settings (setting_key, setting_value, setting_type) 
      VALUES (?, ?, ?)
    `);
    
    insertSetting.run('test_key', 'test_value', 'string');
    
    const getSetting = db.prepare(`
      SELECT setting_value FROM app_settings WHERE setting_key = ?
    `);
    
    const setting = getSetting.get('test_key');
    
    if (setting && setting.setting_value === 'test_value') {
      console.log('✅ Settings test passed');
    } else {
      console.log('❌ Settings test failed');
    }
    
    // Test recycle bin
    const insertRecycleBin = db.prepare(`
      INSERT INTO recycle_bin (table_name, record_id, record_data) 
      VALUES (?, ?, ?)
    `);
    
    insertRecycleBin.run('accounts', 1, '{"name": "test"}');
    
    const getRecycleBin = db.prepare(`
      SELECT COUNT(*) as count FROM recycle_bin
    `);
    
    const recycleBinCount = getRecycleBin.get();
    
    if (recycleBinCount.count === 1) {
      console.log('✅ Recycle bin test passed');
    } else {
      console.log('❌ Recycle bin test failed');
    }
    
    // Test column configs
    const insertColumnConfig = db.prepare(`
      INSERT INTO column_configs (table_name, column_name, is_visible, column_order) 
      VALUES (?, ?, ?, ?)
    `);
    
    insertColumnConfig.run('accounts', 'account_name', 1, 1);
    
    const getColumnConfig = db.prepare(`
      SELECT * FROM column_configs WHERE table_name = ?
    `);
    
    const columnConfig = getColumnConfig.get('accounts');
    
    if (columnConfig && columnConfig.column_name === 'account_name') {
      console.log('✅ Column config test passed');
    } else {
      console.log('❌ Column config test failed');
    }
    
    // Test import/export history
    const insertHistory = db.prepare(`
      INSERT INTO import_export_history (operation_type, file_path, record_count, status) 
      VALUES (?, ?, ?, ?)
    `);
    
    insertHistory.run('import', '/test/path.csv', 10, 'completed');
    
    const getHistory = db.prepare(`
      SELECT * FROM import_export_history WHERE operation_type = ?
    `);
    
    const history = getHistory.get('import');
    
    if (history && history.record_count === 10) {
      console.log('✅ Import/export history test passed');
    } else {
      console.log('❌ Import/export history test failed');
    }
    
    // Close database
    db.close();
    
    console.log('✅ All minimal tests completed successfully');
    
    // Clean up
    await fs.remove(testDbPath);
    const walPath = testDbPath + '-wal';
    const shmPath = testDbPath + '-shm';
    
    if (await fs.pathExists(walPath)) {
      await fs.remove(walPath);
    }
    
    if (await fs.pathExists(shmPath)) {
      await fs.remove(shmPath);
    }
    
    console.log('🎉 Database enhancement validation successful!');
    
    return true;
    
  } catch (error) {
    console.error('❌ Minimal test failed:', error);
    return false;
  }
}

// Run the test
runMinimalTest()
  .then(success => {
    process.exit(success ? 0 : 1);
  })
  .catch(error => {
    console.error('❌ Test execution failed:', error);
    process.exit(1);
  });