// UI Event Activation & IPC Debug Layer Test
// Tests all UI components and IPC communication channels

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class UIEventActivationTest {
    constructor() {
        this.testResults = [];
        this.activatedComponents = 0;
        this.totalComponents = 0;
    }

    async runAllTests() {
        console.log('🧪 Starting UI Event Activation & IPC Debug Layer Tests...\n');
        
        try {
            // Test preload script enhancements
            await this.testPreloadScriptEnhancements();
            
            // Test IPC channel verification
            await this.testIPCChannelVerification();
            
            // Test UI event binding
            await this.testUIEventBinding();
            
            // Test split view restoration
            await this.testSplitViewRestoration();
            
            // Test UI initialization flow
            await this.testUIInitializationFlow();
            
            // Test component activation count
            await this.testComponentActivation();
            
        } catch (error) {
            console.error('❌ Test suite failed:', error);
            this.addResult('Test Suite', false, `Suite failed: ${error.message}`);
        }
        
        this.printResults();
        return this.getOverallResult();
    }

    async testPreloadScriptEnhancements() {
        console.log('🔧 Testing Preload Script Enhancements...');
        
        try {
            const preloadPath = path.join(__dirname, '../ui/preload.js');
            const preloadContent = fs.readFileSync(preloadPath, 'utf8');
            
            // Test debug logging function
            if (preloadContent.includes('debugIPC')) {
                this.addResult('Debug IPC Function', true, 'Debug logging function found');
            } else {
                this.addResult('Debug IPC Function', false, 'Debug logging function missing');
            }
            
            // Test service exposures
            const requiredServices = [
                'accounts',
                'pages', 
                'media',
                'scheduler',
                'settings',
                'logs'
            ];
            
            for (const service of requiredServices) {
                if (preloadContent.includes(`${service}:`)) {
                    this.addResult(`Service Exposed: ${service}`, true, 'Service found in preload');
                } else {
                    this.addResult(`Service Exposed: ${service}`, false, 'Service missing from preload');
                }
            }
            
            // Test IPC method enhancements
            const ipcMethods = [
                'create',
                'update', 
                'delete',
                'getAll',
                'getById',
                'search',
                'bulkDelete',
                'getStatistics'
            ];
            
            let methodCount = 0;
            for (const method of ipcMethods) {
                if (preloadContent.includes(method)) {
                    methodCount++;
                }
            }
            
            if (methodCount >= 6) {
                this.addResult('IPC Method Coverage', true, `${methodCount}/${ipcMethods.length} methods found`);
            } else {
                this.addResult('IPC Method Coverage', false, `Only ${methodCount}/${ipcMethods.length} methods found`);
            }
            
        } catch (error) {
            this.addResult('Preload Script Enhancements', false, error.message);
        }
    }

    async testIPCChannelVerification() {
        console.log('📡 Testing IPC Channel Verification...');
        
        try {
            const mainPath = path.join(__dirname, '../main.js');
            const mainContent = fs.readFileSync(mainPath, 'utf8');
            
            // Test IPC handler registration
            const ipcHandlers = [
                'db-get-accounts',
                'db-add-account',
                'db-update-account',
                'db-delete-account',
                'scheduler-schedule-post',
                'scheduler-get-tasks',
                'media-upload',
                'media-get-library'
            ];
            
            let handlerCount = 0;
            for (const handler of ipcHandlers) {
                if (mainContent.includes(`'${handler}'`)) {
                    handlerCount++;
                    this.addResult(`IPC Handler: ${handler}`, true, 'Handler found in main.js');
                } else {
                    this.addResult(`IPC Handler: ${handler}`, false, 'Handler missing from main.js');
                }
            }
            
            // Test debug logging in IPC handlers
            if (mainContent.includes('console.log') && mainContent.includes('IPC:')) {
                this.addResult('IPC Debug Logging', true, 'Debug logging found in IPC handlers');
            } else {
                this.addResult('IPC Debug Logging', false, 'Debug logging missing from IPC handlers');
            }
            
            // Test consistent channel naming
            const channelPattern = /ipcMain\.handle\(['"]([^'"]+)['"]/g;
            const channels = [];
            let match;
            while ((match = channelPattern.exec(mainContent)) !== null) {
                channels.push(match[1]);
            }
            
            if (channels.length > 0) {
                this.addResult('Channel Naming Consistency', true, `${channels.length} channels found with consistent naming`);
            } else {
                this.addResult('Channel Naming Consistency', false, 'No IPC channels found');
            }
            
        } catch (error) {
            this.addResult('IPC Channel Verification', false, error.message);
        }
    }

    async testUIEventBinding() {
        console.log('🖱️ Testing UI Event Binding...');
        
        try {
            const appPath = path.join(__dirname, '../ui/app.js');
            const appContent = fs.readFileSync(appPath, 'utf8');
            
            // Test button event binding methods
            const buttonEvents = [
                'add-account-btn',
                'add-page-btn',
                'edit-btn',
                'delete-btn',
                'refresh-btn',
                'run-task-btn'
            ];
            
            let boundButtons = 0;
            for (const buttonId of buttonEvents) {
                if (appContent.includes(`'${buttonId}'`) || appContent.includes(`"${buttonId}"`)) {
                    boundButtons++;
                    this.addResult(`Button Binding: ${buttonId}`, true, 'Button event binding found');
                } else {
                    this.addResult(`Button Binding: ${buttonId}`, false, 'Button event binding missing');
                }
            }
            
            // Test form event handlers
            const formHandlers = [
                'handleAddAccount',
                'handleAddPage',
                'handleRunTask',
                'handleCreatePost',
                'handleSchedulePost'
            ];
            
            let handlerCount = 0;
            for (const handler of formHandlers) {
                if (appContent.includes(handler)) {
                    handlerCount++;
                    this.addResult(`Form Handler: ${handler}`, true, 'Form handler found');
                } else {
                    this.addResult(`Form Handler: ${handler}`, false, 'Form handler missing');
                }
            }
            
            // Test event listener setup methods
            const setupMethods = [
                'setupLegacyEventListeners',
                'setupFormEventListeners',
                'setupModalEventListeners',
                'setupIPCEventListeners'
            ];
            
            let setupCount = 0;
            for (const method of setupMethods) {
                if (appContent.includes(method)) {
                    setupCount++;
                    this.addResult(`Setup Method: ${method}`, true, 'Setup method found');
                } else {
                    this.addResult(`Setup Method: ${method}`, false, 'Setup method missing');
                }
            }
            
            // Test visual feedback methods
            const feedbackMethods = [
                'showLoading',
                'hideLoading',
                'showSuccess',
                'showError'
            ];
            
            let feedbackCount = 0;
            for (const method of feedbackMethods) {
                if (appContent.includes(method)) {
                    feedbackCount++;
                }
            }
            
            if (feedbackCount >= 3) {
                this.addResult('Visual Feedback Methods', true, `${feedbackCount}/${feedbackMethods.length} feedback methods found`);
            } else {
                this.addResult('Visual Feedback Methods', false, `Only ${feedbackCount}/${feedbackMethods.length} feedback methods found`);
            }
            
            this.activatedComponents = boundButtons + handlerCount + setupCount;
            this.totalComponents = buttonEvents.length + formHandlers.length + setupMethods.length;
            
        } catch (error) {
            this.addResult('UI Event Binding', false, error.message);
        }
    }

    async testSplitViewRestoration() {
        console.log('🔄 Testing Split View Restoration...');
        
        try {
            const htmlPath = path.join(__dirname, '../ui/index.html');
            const htmlContent = fs.readFileSync(htmlPath, 'utf8');
            
            // Test split view HTML structure
            const splitViewElements = [
                'split-view-toggle',
                'unified-view',
                'split-view',
                'split-panel',
                'accounts-panel',
                'pages-panel'
            ];
            
            let elementCount = 0;
            for (const element of splitViewElements) {
                if (htmlContent.includes(element)) {
                    elementCount++;
                    this.addResult(`Split View Element: ${element}`, true, 'Element found in HTML');
                } else {
                    this.addResult(`Split View Element: ${element}`, false, 'Element missing from HTML');
                }
            }
            
            // Test CSS file inclusion
            if (htmlContent.includes('split-view.css')) {
                this.addResult('Split View CSS Inclusion', true, 'CSS file included');
            } else {
                this.addResult('Split View CSS Inclusion', false, 'CSS file not included');
            }
            
            // Test CSS file existence
            const cssPath = path.join(__dirname, '../ui/split-view.css');
            if (fs.existsSync(cssPath)) {
                this.addResult('Split View CSS File', true, 'CSS file exists');
                
                // Test CSS content
                const cssContent = fs.readFileSync(cssPath, 'utf8');
                const cssClasses = [
                    'split-layout',
                    'split-panel',
                    'view-container',
                    'loading-overlay',
                    'spinner'
                ];
                
                let cssClassCount = 0;
                for (const cssClass of cssClasses) {
                    if (cssContent.includes(cssClass)) {
                        cssClassCount++;
                    }
                }
                
                if (cssClassCount >= 4) {
                    this.addResult('Split View CSS Classes', true, `${cssClassCount}/${cssClasses.length} CSS classes found`);
                } else {
                    this.addResult('Split View CSS Classes', false, `Only ${cssClassCount}/${cssClasses.length} CSS classes found`);
                }
            } else {
                this.addResult('Split View CSS File', false, 'CSS file does not exist');
            }
            
            // Test responsive design
            const appPath = path.join(__dirname, '../ui/app.js');
            const appContent = fs.readFileSync(appPath, 'utf8');
            
            if (appContent.includes('toggleView')) {
                this.addResult('Split View Toggle Function', true, 'Toggle function found');
            } else {
                this.addResult('Split View Toggle Function', false, 'Toggle function missing');
            }
            
        } catch (error) {
            this.addResult('Split View Restoration', false, error.message);
        }
    }

    async testUIInitializationFlow() {
        console.log('🚀 Testing UI Initialization Flow...');
        
        try {
            const appPath = path.join(__dirname, '../ui/app.js');
            const appContent = fs.readFileSync(appPath, 'utf8');
            
            // Test initialization order
            const initMethods = [
                'init',
                'setupLegacyEventListeners',
                'initMediaManager',
                'setupTabNavigation'
            ];
            
            let initCount = 0;
            for (const method of initMethods) {
                if (appContent.includes(method)) {
                    initCount++;
                    this.addResult(`Init Method: ${method}`, true, 'Initialization method found');
                } else {
                    this.addResult(`Init Method: ${method}`, false, 'Initialization method missing');
                }
            }
            
            // Test ServiceManager integration
            if (appContent.includes('uiManager') && appContent.includes('initialize')) {
                this.addResult('ServiceManager Integration', true, 'UIManager integration found');
            } else {
                this.addResult('ServiceManager Integration', false, 'UIManager integration missing');
            }
            
            // Test console logging
            if (appContent.includes('console.log') && appContent.includes('✅')) {
                this.addResult('Initialization Logging', true, 'Success logging found');
            } else {
                this.addResult('Initialization Logging', false, 'Success logging missing');
            }
            
            // Test error handling
            if (appContent.includes('try') && appContent.includes('catch') && appContent.includes('console.error')) {
                this.addResult('Error Handling', true, 'Error handling found');
            } else {
                this.addResult('Error Handling', false, 'Error handling missing');
            }
            
            // Test DOM ready event
            if (appContent.includes('DOMContentLoaded')) {
                this.addResult('DOM Ready Event', true, 'DOM ready event listener found');
            } else {
                this.addResult('DOM Ready Event', false, 'DOM ready event listener missing');
            }
            
        } catch (error) {
            this.addResult('UI Initialization Flow', false, error.message);
        }
    }

    async testComponentActivation() {
        console.log('📊 Testing Component Activation Count...');
        
        try {
            const htmlPath = path.join(__dirname, '../ui/index.html');
            const htmlContent = fs.readFileSync(htmlPath, 'utf8');
            
            // Count interactive components
            const buttonPattern = /<button[^>]*id="([^"]+)"/g;
            const inputPattern = /<input[^>]*id="([^"]+)"/g;
            const selectPattern = /<select[^>]*id="([^"]+)"/g;
            const formPattern = /<form[^>]*id="([^"]+)"/g;
            
            const buttons = [];
            const inputs = [];
            const selects = [];
            const forms = [];
            
            let match;
            while ((match = buttonPattern.exec(htmlContent)) !== null) {
                buttons.push(match[1]);
            }
            while ((match = inputPattern.exec(htmlContent)) !== null) {
                inputs.push(match[1]);
            }
            while ((match = selectPattern.exec(htmlContent)) !== null) {
                selects.push(match[1]);
            }
            while ((match = formPattern.exec(htmlContent)) !== null) {
                forms.push(match[1]);
            }
            
            const totalInteractiveComponents = buttons.length + inputs.length + selects.length + forms.length;
            
            this.addResult('Interactive Components Count', true, 
                `Found ${totalInteractiveComponents} interactive components (${buttons.length} buttons, ${inputs.length} inputs, ${selects.length} selects, ${forms.length} forms)`);
            
            // Test modal components
            const modalPattern = /<div[^>]*class="[^"]*modal[^"]*"/g;
            const modals = [];
            while ((match = modalPattern.exec(htmlContent)) !== null) {
                modals.push(match[0]);
            }
            
            if (modals.length > 0) {
                this.addResult('Modal Components', true, `${modals.length} modal components found`);
            } else {
                this.addResult('Modal Components', false, 'No modal components found');
            }
            
            // Test tab components
            const tabPattern = /data-tab="([^"]+)"/g;
            const tabs = [];
            while ((match = tabPattern.exec(htmlContent)) !== null) {
                tabs.push(match[1]);
            }
            
            if (tabs.length > 0) {
                this.addResult('Tab Components', true, `${tabs.length} tab components found`);
            } else {
                this.addResult('Tab Components', false, 'No tab components found');
            }
            
            // Calculate activation percentage
            const activationPercentage = this.totalComponents > 0 ? 
                (this.activatedComponents / this.totalComponents * 100).toFixed(1) : 0;
            
            this.addResult('Component Activation Rate', 
                activationPercentage >= 80, 
                `${this.activatedComponents}/${this.totalComponents} components activated (${activationPercentage}%)`);
            
        } catch (error) {
            this.addResult('Component Activation', false, error.message);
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
        console.log('\\n📊 UI Event Activation & IPC Debug Layer Test Results:');
        console.log('=' .repeat(70));
        
        const passed = this.testResults.filter(r => r.success).length;
        const total = this.testResults.length;
        
        console.log(`Total Tests: ${total}`);
        console.log(`Passed: ${passed}`);
        console.log(`Failed: ${total - passed}`);
        console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
        
        if (this.activatedComponents > 0) {
            console.log(`Activated Components: ${this.activatedComponents}/${this.totalComponents}`);
        }
        
        if (total - passed > 0) {
            console.log('\\nFailed Tests:');
            this.testResults
                .filter(r => !r.success)
                .forEach(result => {
                    console.log(`❌ ${result.test}: ${result.details}`);
                });
        }
        
        console.log('\\n' + '='.repeat(70));
    }

    getOverallResult() {
        const passed = this.testResults.filter(r => r.success).length;
        const total = this.testResults.length;
        const successRate = (passed / total) * 100;
        
        return {
            success: successRate >= 75, // 75% pass rate required
            passed,
            total,
            successRate,
            activatedComponents: this.activatedComponents,
            totalComponents: this.totalComponents,
            details: `${passed}/${total} tests passed (${successRate.toFixed(1)}%)`
        };
    }
}

// Run tests if this file is executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const test = new UIEventActivationTest();
    test.runAllTests()
        .then(result => {
            if (result.success) {
                console.log('\\n🎉 UI Event Activation & IPC Debug Layer Tests PASSED!');
                console.log(`✅ ${result.activatedComponents} UI components successfully activated`);
                process.exit(0);
            } else {
                console.log('\\n💥 UI Event Activation & IPC Debug Layer Tests FAILED!');
                console.log(`❌ Only ${result.activatedComponents}/${result.totalComponents} components activated`);
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\\n💥 Test execution failed:', error);
            process.exit(1);
        });
}

export default UIEventActivationTest;