// Simple UI-Service Integration Test
// Tests the core UI-Service integration functionality

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class SimpleUIIntegrationTest {
    constructor() {
        this.testResults = [];
    }

    async runTests() {
        console.log('🧪 Starting Simple UI-Service Integration Tests...\n');
        
        try {
            // Test file structure
            await this.testFileStructure();
            
            // Test service files
            await this.testServiceFiles();
            
            // Test UI files
            await this.testUIFiles();
            
            // Test integration points
            await this.testIntegrationPoints();
            
        } catch (error) {
            console.error('❌ Test suite failed:', error);
            this.addResult('Test Suite', false, `Suite failed: ${error.message}`);
        }
        
        this.printResults();
        return this.getOverallResult();
    }

    async testFileStructure() {
        console.log('📁 Testing File Structure...');
        
        const requiredFiles = [
            'src/services/ServiceManager.js',
            'src/services/AccountService.js',
            'src/services/PageService.js',
            'src/services/MediaService.js',
            'src/services/SchedulerService.js',
            'src/ui/UIManager.js',
            'src/ui/app.js',
            'src/ui/index.html'
        ];
        
        for (const file of requiredFiles) {
            const filePath = path.join(__dirname, '../../', file);
            if (fs.existsSync(filePath)) {
                this.addResult(`File exists: ${file}`, true, 'File found');
            } else {
                this.addResult(`File exists: ${file}`, false, 'File not found');
            }
        }
    }

    async testServiceFiles() {
        console.log('🔧 Testing Service Files...');
        
        try {
            // Test ServiceManager file content
            const serviceManagerPath = path.join(__dirname, '../services/ServiceManager.js');
            const serviceManagerContent = fs.readFileSync(serviceManagerPath, 'utf8');
            
            const requiredImports = [
                'AccountService',
                'PageService', 
                'MediaService',
                'SchedulerService'
            ];
            
            for (const importName of requiredImports) {
                if (serviceManagerContent.includes(importName)) {
                    this.addResult(`ServiceManager imports ${importName}`, true, 'Import found');
                } else {
                    this.addResult(`ServiceManager imports ${importName}`, false, 'Import missing');
                }
            }
            
            // Test if ServiceManager has required methods
            const requiredMethods = [
                'initialize',
                'createAccount',
                'createPage',
                'uploadMedia',
                'schedulePost'
            ];
            
            for (const method of requiredMethods) {
                if (serviceManagerContent.includes(method)) {
                    this.addResult(`ServiceManager has ${method}`, true, 'Method found');
                } else {
                    this.addResult(`ServiceManager has ${method}`, false, 'Method missing');
                }
            }
            
        } catch (error) {
            this.addResult('Service Files Test', false, error.message);
        }
    }

    async testUIFiles() {
        console.log('🎨 Testing UI Files...');
        
        try {
            // Test UIManager file content
            const uiManagerPath = path.join(__dirname, '../ui/UIManager.js');
            const uiManagerContent = fs.readFileSync(uiManagerPath, 'utf8');
            
            // Test if UIManager imports ServiceManager
            if (uiManagerContent.includes('serviceManager')) {
                this.addResult('UIManager imports ServiceManager', true, 'Import found');
            } else {
                this.addResult('UIManager imports ServiceManager', false, 'Import missing');
            }
            
            // Test if UIManager has required methods
            const requiredMethods = [
                'initialize',
                'loadAccounts',
                'loadPages',
                'loadMedia',
                'loadTasks',
                'handleAddAccount',
                'handleAddPage'
            ];
            
            for (const method of requiredMethods) {
                if (uiManagerContent.includes(method)) {
                    this.addResult(`UIManager has ${method}`, true, 'Method found');
                } else {
                    this.addResult(`UIManager has ${method}`, false, 'Method missing');
                }
            }
            
            // Test HTML file
            const htmlPath = path.join(__dirname, '../ui/index.html');
            const htmlContent = fs.readFileSync(htmlPath, 'utf8');
            
            const requiredElements = [
                'add-account-btn',
                'add-page-btn',
                'edit-btn',
                'delete-btn',
                'refresh-btn',
                'run-task-btn'
            ];
            
            for (const elementId of requiredElements) {
                if (htmlContent.includes(`id="${elementId}"`)) {
                    this.addResult(`HTML has ${elementId}`, true, 'Element found');
                } else {
                    this.addResult(`HTML has ${elementId}`, false, 'Element missing');
                }
            }
            
        } catch (error) {
            this.addResult('UI Files Test', false, error.message);
        }
    }

    async testIntegrationPoints() {
        console.log('🔗 Testing Integration Points...');
        
        try {
            // Test app.js integration
            const appPath = path.join(__dirname, '../ui/app.js');
            const appContent = fs.readFileSync(appPath, 'utf8');
            
            if (appContent.includes('UIManager')) {
                this.addResult('app.js imports UIManager', true, 'Integration found');
            } else {
                this.addResult('app.js imports UIManager', false, 'Integration missing');
            }
            
            // Test HTML script loading
            const htmlPath = path.join(__dirname, '../ui/index.html');
            const htmlContent = fs.readFileSync(htmlPath, 'utf8');
            
            if (htmlContent.includes('UIManager.js') && htmlContent.includes('app.js')) {
                this.addResult('HTML loads required scripts', true, 'Scripts found');
            } else {
                this.addResult('HTML loads required scripts', false, 'Scripts missing');
            }
            
            // Test service method calls in UIManager
            const uiManagerPath = path.join(__dirname, '../ui/UIManager.js');
            const uiManagerContent = fs.readFileSync(uiManagerPath, 'utf8');
            
            const serviceCalls = [
                'serviceManager.createAccount',
                'serviceManager.createPage',
                'serviceManager.getAllAccounts',
                'serviceManager.getAllPages',
                'serviceManager.schedulePost'
            ];
            
            for (const call of serviceCalls) {
                if (uiManagerContent.includes(call)) {
                    this.addResult(`UIManager calls ${call}`, true, 'Service call found');
                } else {
                    this.addResult(`UIManager calls ${call}`, false, 'Service call missing');
                }
            }
            
        } catch (error) {
            this.addResult('Integration Points Test', false, error.message);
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
        console.log('\\n📊 Simple UI-Service Integration Test Results:');
        console.log('=' .repeat(60));
        
        const passed = this.testResults.filter(r => r.success).length;
        const total = this.testResults.length;
        
        console.log(`Total Tests: ${total}`);
        console.log(`Passed: ${passed}`);
        console.log(`Failed: ${total - passed}`);
        console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
        
        if (total - passed > 0) {
            console.log('\\nFailed Tests:');
            this.testResults
                .filter(r => !r.success)
                .forEach(result => {
                    console.log(`❌ ${result.test}: ${result.details}`);
                });
        }
        
        console.log('\\n' + '='.repeat(60));
    }

    getOverallResult() {
        const passed = this.testResults.filter(r => r.success).length;
        const total = this.testResults.length;
        const successRate = (passed / total) * 100;
        
        return {
            success: successRate >= 80, // 80% pass rate required
            passed,
            total,
            successRate,
            details: `${passed}/${total} tests passed (${successRate.toFixed(1)}%)`
        };
    }
}

// Run tests if this file is executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const test = new SimpleUIIntegrationTest();
    test.runTests()
        .then(result => {
            if (result.success) {
                console.log('\\n🎉 Simple UI-Service Integration Tests PASSED!');
                process.exit(0);
            } else {
                console.log('\\n💥 Simple UI-Service Integration Tests FAILED!');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\\n💥 Test execution failed:', error);
            process.exit(1);
        });
}

export default SimpleUIIntegrationTest;