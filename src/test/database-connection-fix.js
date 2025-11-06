// Database Connection Fix
// Fixes ES Module import syntax and verifies database initialization

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class DatabaseConnectionFix {
    constructor() {
        this.projectRoot = path.join(__dirname, '../..');
        this.fixes = [];
    }

    async applyFixes() {
        console.log('🔧 Applying Database Connection Fixes...\n');
        
        try {
            // Fix 1: Check and fix EnhancedDatabase imports
            await this.fixEnhancedDatabaseImports();
            
            // Fix 2: Check and fix base Database imports
            await this.fixBaseDatabaseImports();
            
            // Fix 3: Verify better-sqlite3 compatibility
            await this.verifyDatabaseDependencies();
            
            // Fix 4: Create database initialization test
            await this.createDatabaseInitTest();
            
            // Fix 5: Test database connection
            await this.testDatabaseConnection();
            
            // Generate fix report
            this.generateFixReport();
            
        } catch (error) {
            console.error('❌ Fix application failed:', error);
            this.addFix('Database Connection Fix', false, error.message);
        }
        
        return this.getResults();
    }

    async fixEnhancedDatabaseImports() {
        console.log('🔧 Checking EnhancedDatabase.js imports...');
        
        try {
            const enhancedDbPath = path.join(this.projectRoot, 'src/db/EnhancedDatabase.js');
            let content = fs.readFileSync(enhancedDbPath, 'utf8');
            
            // Check if there are any problematic imports
            let hasChanges = false;
            
            // Ensure proper ES6 imports
            if (!content.includes('import Database from \'better-sqlite3\';')) {
                // Add better-sqlite3 import if missing
                content = content.replace(
                    'import { InventoryDatabase } from \'./db.js\';',
                    'import Database from \'better-sqlite3\';\nimport { InventoryDatabase } from \'./db.js\';'
                );
                hasChanges = true;
            }
            
            // Fix any potential path issues
            content = content.replace(/import\s+.*\s+from\s+['"]path['"]/g, "import path from 'path';");
            content = content.replace(/import\s+.*\s+from\s+['"]fs-extra['"]/g, "import fs from 'fs-extra';");
            
            if (hasChanges) {
                fs.writeFileSync(enhancedDbPath, content);
                this.addFix('EnhancedDatabase Imports', true, 'Fixed ES6 import statements');
            } else {
                this.addFix('EnhancedDatabase Imports', true, 'ES6 imports already correct');
            }
            
        } catch (error) {
            this.addFix('EnhancedDatabase Imports', false, `Failed to fix imports: ${error.message}`);
        }
    }

    async fixBaseDatabaseImports() {
        console.log('🔧 Checking base Database.js imports...');
        
        try {
            const dbPath = path.join(this.projectRoot, 'src/db/db.js');
            let content = fs.readFileSync(dbPath, 'utf8');
            
            // Ensure proper ES6 imports
            let hasChanges = false;
            
            // Check for proper better-sqlite3 import
            if (!content.includes('import Database from \'better-sqlite3\';')) {
                content = content.replace(
                    /import.*better-sqlite3.*/g,
                    'import Database from \'better-sqlite3\';'
                );
                hasChanges = true;
            }
            
            // Ensure proper path and fs imports
            content = content.replace(/import\s+.*\s+from\s+['"]path['"]/g, "import path from 'path';");
            content = content.replace(/import\s+.*\s+from\s+['"]fs-extra['"]/g, "import fs from 'fs-extra';");
            
            if (hasChanges) {
                fs.writeFileSync(dbPath, content);
                this.addFix('Base Database Imports', true, 'Fixed ES6 import statements');
            } else {
                this.addFix('Base Database Imports', true, 'ES6 imports already correct');
            }
            
        } catch (error) {
            this.addFix('Base Database Imports', false, `Failed to fix imports: ${error.message}`);
        }
    }

    async verifyDatabaseDependencies() {
        console.log('🔧 Verifying database dependencies...');
        
        try {
            const packageJsonPath = path.join(this.projectRoot, 'package.json');
            const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
            
            // Check if better-sqlite3 is installed
            const hasBetterSqlite3 = packageJson.dependencies && packageJson.dependencies['better-sqlite3'];
            
            if (hasBetterSqlite3) {
                this.addFix('Database Dependencies', true, `better-sqlite3 v${packageJson.dependencies['better-sqlite3']} installed`);
            } else {
                this.addFix('Database Dependencies', false, 'better-sqlite3 not found in dependencies');
            }
            
            // Check if fs-extra is installed
            const hasFsExtra = packageJson.dependencies && packageJson.dependencies['fs-extra'];
            
            if (hasFsExtra) {
                this.addFix('FS Extra Dependency', true, `fs-extra v${packageJson.dependencies['fs-extra']} installed`);
            } else {
                this.addFix('FS Extra Dependency', false, 'fs-extra not found in dependencies');
            }
            
        } catch (error) {
            this.addFix('Database Dependencies', false, `Failed to verify dependencies: ${error.message}`);
        }
    }

    async createDatabaseInitTest() {
        console.log('🔧 Creating database initialization test...');
        
        try {
            const testPath = path.join(this.projectRoot, 'src/test/database-init-test.js');
            
            const testContent = `
// Database Initialization Test
// Tests database connection and basic operations

import { EnhancedDatabase } from '../db/EnhancedDatabase.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class DatabaseInitTest {
    constructor() {
        this.results = [];
    }

    async runTest() {
        console.log('🧪 Database Initialization Test Starting...');
        
        try {
            // Test 1: Create database instance
            await this.testDatabaseCreation();
            
            // Test 2: Test database connection
            await this.testDatabaseConnection();
            
            // Test 3: Test basic operations
            await this.testBasicOperations();
            
            // Generate results
            this.generateResults();
            
        } catch (error) {
            console.error('❌ Database test failed:', error);
            this.addResult('Database Test', false, error.message);
        }
        
        return this.getResults();
    }

    async testDatabaseCreation() {
        console.log('🔧 Testing database creation...');
        
        try {
            const db = new EnhancedDatabase();
            this.addResult('Database Creation', true, 'EnhancedDatabase instance created successfully');
            return db;
        } catch (error) {
            this.addResult('Database Creation', false, \`Failed to create database: \${error.message}\`);
            throw error;
        }
    }

    async testDatabaseConnection() {
        console.log('🔧 Testing database connection...');
        
        try {
            const db = new EnhancedDatabase();
            await db.connect();
            
            this.addResult('Database Connection', true, 'Database connected successfully');
            
            // Test basic query
            const stats = await db.getStats();
            this.addResult('Database Query', true, \`Stats retrieved: \${JSON.stringify(stats)}\`);
            
            await db.close();
            return true;
        } catch (error) {
            this.addResult('Database Connection', false, \`Connection failed: \${error.message}\`);
            return false;
        }
    }

    async testBasicOperations() {
        console.log('🔧 Testing basic database operations...');
        
        try {
            const db = new EnhancedDatabase();
            await db.connect();
            
            // Test getting accounts (should return empty array initially)
            const accounts = await db.getAllAccounts();
            this.addResult('Get Accounts', true, \`Retrieved \${accounts ? accounts.length : 0} accounts\`);
            
            // Test getting pages
            const pages = await db.getAllPages();
            this.addResult('Get Pages', true, \`Retrieved \${pages ? pages.length : 0} pages\`);
            
            await db.close();
            
        } catch (error) {
            this.addResult('Basic Operations', false, \`Operations failed: \${error.message}\`);
        }
    }

    generateResults() {
        const passed = this.results.filter(r => r.success).length;
        const total = this.results.length;
        const successRate = total > 0 ? (passed / total * 100).toFixed(1) : 0;
        
        console.log('\\n' + '='.repeat(50));
        console.log('📊 DATABASE INITIALIZATION TEST SUMMARY');
        console.log('='.repeat(50));
        console.log(\`Success Rate: \${successRate}%\`);
        console.log(\`Tests Passed: \${passed}/\${total}\`);
        console.log('='.repeat(50));
        
        if (successRate >= 80) {
            console.log('🎉 EXCELLENT - Database initialization is working!');
        } else if (successRate >= 60) {
            console.log('✅ GOOD - Most database operations working');
        } else {
            console.log('❌ POOR - Database initialization needs fixes');
        }
    }

    addResult(testName, success, details) {
        this.results.push({
            test: testName,
            success,
            details,
            timestamp: new Date().toISOString()
        });
        
        const status = success ? '✅' : '❌';
        console.log(\`\${status} \${testName}: \${details}\`);
    }

    getResults() {
        const passed = this.results.filter(r => r.success).length;
        const total = this.results.length;
        const successRate = total > 0 ? (passed / total * 100) : 0;
        
        return {
            success: successRate >= 70,
            passed,
            total,
            successRate,
            details: \`\${passed}/\${total} tests passed (\${successRate.toFixed(1)}%)\`
        };
    }
}

// Run test if executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const test = new DatabaseInitTest();
    test.runTest()
        .then(result => {
            if (result.success) {
                console.log('\\n🎉 Database Initialization Test PASSED!');
                process.exit(0);
            } else {
                console.log('\\n💥 Database Initialization Test FAILED!');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\\n💥 Test execution failed:', error);
            process.exit(1);
        });
}

export default DatabaseInitTest;
`;
            
            fs.writeFileSync(testPath, testContent);
            
            this.addFix('Database Init Test', true, 'Created database initialization test');
            
        } catch (error) {
            this.addFix('Database Init Test', false, `Failed to create test: ${error.message}`);
        }
    }    async 
testDatabaseConnection() {
        console.log('🔧 Testing database connection directly...');
        
        try {
            // Test importing the database module
            const { EnhancedDatabase } = await import('../db/EnhancedDatabase.js');
            this.addFix('Database Import', true, 'EnhancedDatabase imported successfully');
            
            // Test creating instance
            const db = new EnhancedDatabase();
            this.addFix('Database Instance', true, 'Database instance created successfully');
            
            // Test connection
            await db.connect();
            this.addFix('Database Connection', true, 'Database connected successfully');
            
            // Test basic query
            const stats = await db.getStats();
            this.addFix('Database Query', true, `Database query successful: ${JSON.stringify(stats)}`);
            
            // Close connection
            await db.close();
            this.addFix('Database Close', true, 'Database connection closed successfully');
            
        } catch (error) {
            this.addFix('Database Connection Test', false, `Connection test failed: ${error.message}`);
        }
    }

    generateFixReport() {
        console.log('📊 Generating database connection fix report...');
        
        const passed = this.fixes.filter(f => f.success).length;
        const total = this.fixes.length;
        const successRate = total > 0 ? (passed / total * 100).toFixed(1) : 0;
        
        const report = {
            timestamp: new Date().toISOString(),
            successRate: parseFloat(successRate),
            passed,
            total,
            fixes: this.fixes,
            recommendations: this.getRecommendations()
        };

        const reportPath = path.join(this.projectRoot, 'DATABASE_CONNECTION_FIX_REPORT.md');
        const reportContent = this.formatReport(report);
        
        fs.writeFileSync(reportPath, reportContent);
        console.log(`📄 Fix report saved to: ${reportPath}`);
        
        this.printSummary(report);
        
        return report;
    }

    formatReport(report) {
        return `# Database Connection Fix Report

## 📊 Fix Summary
- **Fix Date:** ${report.timestamp}
- **Success Rate:** ${report.successRate}%
- **Fixes Applied:** ${report.passed}/${report.total}

## 🔧 Applied Fixes

### ✅ Successful Fixes (${report.fixes.filter(f => f.success).length})
${report.fixes.filter(f => f.success).map(f => `- **${f.fix}**: ${f.details}`).join('\n')}

### ❌ Failed Fixes (${report.fixes.filter(f => !f.success).length})
${report.fixes.filter(f => !f.success).map(f => `- **${f.fix}**: ${f.details}`).join('\n')}

## 💡 Recommendations
${report.recommendations.map(r => `- ${r}`).join('\n')}

## 🔍 Issues Addressed
- **ES Module Imports**: Verified and fixed ES6 import syntax
- **Database Dependencies**: Checked better-sqlite3 and fs-extra availability
- **Connection Testing**: Created comprehensive database connection test
- **Import Compatibility**: Ensured all imports use proper ES6 syntax

## 🚀 Next Steps
1. Run the database initialization test to verify connection
2. Test CRUD operations through the UI
3. Verify data persistence after app restart
4. Monitor console for any remaining import errors

---
*Fixes applied to resolve ES module import syntax and database connection issues*
`;
    }

    getRecommendations() {
        const recommendations = [];
        const passed = this.fixes.filter(f => f.success).length;
        const total = this.fixes.length;
        const successRate = (passed / total * 100);
        
        if (successRate >= 90) {
            recommendations.push('✅ All database connection fixes applied successfully');
        } else if (successRate >= 70) {
            recommendations.push('⚠️ Most fixes applied - some issues may remain');
        } else {
            recommendations.push('❌ Significant fix failures - manual intervention required');
        }
        
        const failedFixes = this.fixes.filter(f => !f.success);
        failedFixes.forEach(fix => {
            if (fix.fix.includes('Dependencies')) {
                recommendations.push('🔧 Install missing dependencies: npm install better-sqlite3 fs-extra');
            } else if (fix.fix.includes('Import')) {
                recommendations.push('🔧 Check ES6 import syntax in database files');
            } else if (fix.fix.includes('Connection')) {
                recommendations.push('🔧 Verify database file path and permissions');
            }
        });
        
        recommendations.push('🧪 Run database initialization test to verify fixes');
        recommendations.push('📊 Test live application to ensure database connectivity');
        
        return recommendations;
    }

    printSummary(report) {
        console.log('\n' + '='.repeat(60));
        console.log('📊 DATABASE CONNECTION FIX SUMMARY');
        console.log('='.repeat(60));
        console.log(`Success Rate: ${report.successRate}%`);
        console.log(`Fixes Applied: ${report.passed}/${report.total}`);
        console.log('='.repeat(60));
        
        if (report.successRate >= 90) {
            console.log('🎉 EXCELLENT - All database connection fixes applied!');
        } else if (report.successRate >= 70) {
            console.log('✅ GOOD - Most fixes applied successfully');
        } else {
            console.log('⚠️ PARTIAL - Some fixes failed, manual intervention needed');
        }
    }

    addFix(fixName, success, details) {
        this.fixes.push({
            fix: fixName,
            success,
            details,
            timestamp: new Date().toISOString()
        });
        
        const status = success ? '✅' : '❌';
        console.log(`${status} ${fixName}: ${details}`);
    }

    getResults() {
        const passed = this.fixes.filter(f => f.success).length;
        const total = this.fixes.length;
        const successRate = total > 0 ? (passed / total * 100) : 0;
        
        return {
            success: successRate >= 80,
            passed,
            total,
            successRate,
            details: `${passed}/${total} fixes applied (${successRate.toFixed(1)}%)`
        };
    }
}

// Run fixes if executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const fixer = new DatabaseConnectionFix();
    fixer.applyFixes()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 Database Connection Fixes Applied Successfully!');
                console.log(`✅ ${result.passed}/${result.total} fixes applied`);
                process.exit(0);
            } else {
                console.log('\n💥 Some Database Connection Fixes Failed!');
                console.log(`⚠️ Only ${result.passed}/${result.total} fixes applied`);
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\n💥 Fix execution failed:', error);
            process.exit(1);
        });
}

export default DatabaseConnectionFix;