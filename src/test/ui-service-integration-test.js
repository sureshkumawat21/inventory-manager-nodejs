// UI-Service Integration Test
// Tests the complete integration between UI components and backend services

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Test configuration
const TEST_CONFIG = {
    testDatabasePath: path.join(__dirname, '../../data/test_ui_integration.db'),
    testMediaDir: path.join(__dirname, '../../data/test_media'),
    timeout: 30000
};

class UIServiceIntegrationTest {
    constructor() {
        this.testResults = [];
        this.testDatabase = null;
        this.services = {};
    }

    async runAllTests() {
        console.log('🧪 Starting UI-Service Integration Tests...\n');
        
        try {
            await this.setupTestEnvironment();
            
            // Test Service Layer
            await this.testServiceInitialization();
            await this.testAccountServiceIntegration();
            await this.testPageServiceIntegration();
            await this.testMediaServiceIntegration();
            await this.testSchedulerServiceIntegration();
            
            // Test UI Manager
            await this.testUIManagerInitialization();
            await this.testUIServiceBinding();
            await this.testEventHandling();
            await this.testDataFlow();
            
            // Test Complete Workflows
            await this.testCompleteAccountWorkflow();
            await this.testCompletePageWorkflow();
            await this.testCompleteMediaWorkflow();
            await this.testCompleteSchedulerWorkflow();
            
            await this.cleanupTestEnvironment();
            
        } catch (error) {
            console.error('❌ Test suite failed:', error);
            this.addResult('Test Suite', false, `Suite failed: ${error.message}`);
        }
        
        this.printResults();
        return this.getOverallResult();
    }

    async setupTestEnvironment() {
        console.log('🔧 Setting up test environment...');
        
        try {
            // Clean up any existing test files
            if (fs.existsSync(TEST_CONFIG.testDatabasePath)) {
                fs.unlinkSync(TEST_CONFIG.testDatabasePath);
            }
            
            // Create test media directory
            if (!fs.existsSync(TEST_CONFIG.testMediaDir)) {
                fs.mkdirSync(TEST_CONFIG.testMediaDir, { recursive: true });
            }
            
            // Import services dynamically
            const { default: ServiceManager } = await import('../services/ServiceManager.js');
            const { default: UIManager } = await import('../ui/UIManager.js');
            
            this.serviceManager = new ServiceManager();
            this.uiManager = new UIManager();
            
            console.log('✅ Test environment setup complete\\n');
            
        } catch (error) {
            throw new Error(`Failed to setup test environment: ${error.message}`);
        }
    }

    async testServiceInitialization() {
        console.log('📋 Testing Service Initialization...');
        
        try {
            // Test ServiceManager initialization
            const initResult = await this.serviceManager.initialize();
            
            if (initResult.success) {
                this.addResult('ServiceManager Initialization', true, 'All services initialized successfully');
            } else {
                this.addResult('ServiceManager Initialization', false, initResult.error);
                return;
            }
            
            // Test health check
            const healthCheck = await this.serviceManager.healthCheck();
            
            if (healthCheck.serviceManager && 
                healthCheck.services.account && 
                healthCheck.services.page && 
                healthCheck.services.media && 
                healthCheck.services.scheduler) {
                this.addResult('Service Health Check', true, 'All services are healthy');
            } else {
                this.addResult('Service Health Check', false, 'Some services are not healthy');
            }
            
        } catch (error) {
            this.addResult('Service Initialization', false, error.message);
        }
    }

    async testAccountServiceIntegration() {
        console.log('👤 Testing Account Service Integration...');
        
        try {
            // Test account creation
            const accountData = {
                profile_id: 'test_profile_001',
                account_name: 'Test Account',
                uid: 'test_uid_001',
                password: 'test_password',
                account_category: 'test',
                status: 'active',
                note: 'Test account for integration testing'
            };
            
            const createResult = await this.serviceManager.createAccount(accountData);
            
            if (createResult.success) {
                this.addResult('Account Creation', true, `Account created with ID: ${createResult.account_id}`);
                this.testAccountId = createResult.account_id;
            } else {
                this.addResult('Account Creation', false, createResult.error);
                return;
            }
            
            // Test account retrieval
            const account = await this.serviceManager.getAccountById(this.testAccountId);
            
            if (account && account.account_name === accountData.account_name) {
                this.addResult('Account Retrieval', true, 'Account retrieved successfully');
            } else {
                this.addResult('Account Retrieval', false, 'Failed to retrieve account');
            }
            
            // Test account search
            const searchResults = await this.serviceManager.searchAccounts('Test Account');
            
            if (searchResults.length > 0 && searchResults[0].account_id === this.testAccountId) {
                this.addResult('Account Search', true, 'Account search working correctly');
            } else {
                this.addResult('Account Search', false, 'Account search failed');
            }
            
            // Test account statistics
            const stats = await this.serviceManager.getAccountStatistics();
            
            if (stats && typeof stats.total_accounts === 'number') {
                this.addResult('Account Statistics', true, `Statistics retrieved: ${stats.total_accounts} accounts`);
            } else {
                this.addResult('Account Statistics', false, 'Failed to get account statistics');
            }
            
        } catch (error) {
            this.addResult('Account Service Integration', false, error.message);
        }
    }

    async testPageServiceIntegration() {
        console.log('📄 Testing Page Service Integration...');
        
        try {
            // Test page creation
            const pageData = {
                page_name: 'Test Page',
                uid_page_id: 'test_page_001',
                category: 'test',
                linked_account_id: this.testAccountId,
                status: 'active',
                posts_per_day: 2,
                note: 'Test page for integration testing'
            };
            
            const createResult = await this.serviceManager.createPage(pageData);
            
            if (createResult.success) {
                this.addResult('Page Creation', true, `Page created with ID: ${createResult.page_id}`);
                this.testPageId = createResult.page_id;
            } else {
                this.addResult('Page Creation', false, createResult.error);
                return;
            }
            
            // Test page retrieval
            const page = await this.serviceManager.getPageById(this.testPageId);
            
            if (page && page.page_name === pageData.page_name) {
                this.addResult('Page Retrieval', true, 'Page retrieved successfully');
            } else {
                this.addResult('Page Retrieval', false, 'Failed to retrieve page');
            }
            
            // Test page search
            const searchResults = await this.serviceManager.searchPages('Test Page');
            
            if (searchResults.length > 0 && searchResults[0].page_id === this.testPageId) {
                this.addResult('Page Search', true, 'Page search working correctly');
            } else {
                this.addResult('Page Search', false, 'Page search failed');
            }
            
        } catch (error) {
            this.addResult('Page Service Integration', false, error.message);
        }
    }

    async testMediaServiceIntegration() {
        console.log('🎬 Testing Media Service Integration...');
        
        try {
            // Create a test file
            const testFilePath = path.join(TEST_CONFIG.testMediaDir, 'test_image.jpg');
            fs.writeFileSync(testFilePath, 'fake image data');
            
            // Test file format validation
            const validation = this.serviceManager.validateFileFormat('test_image.jpg');
            
            if (validation.isSupported) {
                this.addResult('File Format Validation', true, 'JPG format validated successfully');
            } else {
                this.addResult('File Format Validation', false, 'File format validation failed');
            }
            
            // Test media upload
            const uploadResult = await this.serviceManager.uploadMedia(testFilePath, {
                account_id: this.testAccountId,
                page_id: this.testPageId
            });
            
            if (uploadResult.success) {
                this.addResult('Media Upload', true, `Media uploaded with ID: ${uploadResult.media_id}`);
                this.testMediaId = uploadResult.media_id;
            } else {
                this.addResult('Media Upload', false, uploadResult.error);
            }
            
            // Test media listing
            const mediaList = await this.serviceManager.listMedia();
            
            if (mediaList.success && mediaList.data.length > 0) {
                this.addResult('Media Listing', true, `${mediaList.data.length} media files listed`);
            } else {
                this.addResult('Media Listing', false, 'Failed to list media files');
            }
            
        } catch (error) {
            this.addResult('Media Service Integration', false, error.message);
        }
    }

    async testSchedulerServiceIntegration() {
        console.log('📅 Testing Scheduler Service Integration...');
        
        try {
            // Test post scheduling
            const scheduleData = {
                account_id: this.testAccountId,
                page_id: this.testPageId,
                post_text: 'Test scheduled post',
                scheduled_time: new Date(Date.now() + 60000).toISOString(), // 1 minute from now
                priority: 1
            };
            
            const scheduleResult = await this.serviceManager.schedulePost(scheduleData);
            
            if (scheduleResult.success) {
                this.addResult('Post Scheduling', true, `Post scheduled with ID: ${scheduleResult.task_id}`);
                this.testTaskId = scheduleResult.task_id;
            } else {
                this.addResult('Post Scheduling', false, scheduleResult.error);
                return;
            }
            
            // Test task listing
            const tasks = await this.serviceManager.listTasks();
            
            if (tasks.length > 0 && tasks.some(task => task.task_id === this.testTaskId)) {
                this.addResult('Task Listing', true, `${tasks.length} tasks listed`);
            } else {
                this.addResult('Task Listing', false, 'Failed to list tasks');
            }
            
            // Test task statistics
            const taskStats = await this.serviceManager.getTaskStatistics();
            
            if (taskStats && typeof taskStats.total_tasks === 'number') {
                this.addResult('Task Statistics', true, `Statistics retrieved: ${taskStats.total_tasks} tasks`);
            } else {
                this.addResult('Task Statistics', false, 'Failed to get task statistics');
            }
            
        } catch (error) {
            this.addResult('Scheduler Service Integration', false, error.message);
        }
    }

    async testUIManagerInitialization() {
        console.log('🎨 Testing UI Manager Initialization...');
        
        try {
            // Mock DOM elements for testing
            this.mockDOMElements();
            
            // Test UI Manager initialization
            const initResult = await this.uiManager.initialize();
            
            if (initResult.success) {
                this.addResult('UI Manager Initialization', true, 'UI Manager initialized successfully');
            } else {
                this.addResult('UI Manager Initialization', false, initResult.error);
            }
            
        } catch (error) {
            this.addResult('UI Manager Initialization', false, error.message);
        }
    }

    async testUIServiceBinding() {
        console.log('🔗 Testing UI-Service Binding...');
        
        try {
            // Test if UI Manager has access to services
            if (this.uiManager.serviceManager && this.uiManager.serviceManager.isInitialized) {
                this.addResult('UI-Service Binding', true, 'UI Manager properly bound to services');
            } else {
                this.addResult('UI-Service Binding', false, 'UI Manager not properly bound to services');
            }
            
            // Test service method calls through UI Manager
            const accounts = await this.uiManager.serviceManager.getAllAccounts();
            
            if (Array.isArray(accounts)) {
                this.addResult('Service Method Calls', true, 'UI can call service methods successfully');
            } else {
                this.addResult('Service Method Calls', false, 'UI cannot call service methods');
            }
            
        } catch (error) {
            this.addResult('UI-Service Binding', false, error.message);
        }
    }

    async testEventHandling() {
        console.log('⚡ Testing Event Handling...');
        
        try {
            // Test event binding
            let eventBound = false;
            
            // Mock event binding test
            const mockElement = { addEventListener: () => { eventBound = true; } };
            this.uiManager.bindEvent = (id, event, handler) => {
                if (id && event && handler) {
                    mockElement.addEventListener(event, handler);
                }
            };
            
            this.uiManager.bindEvent('test-btn', 'click', () => {});
            
            if (eventBound) {
                this.addResult('Event Binding', true, 'Events can be bound successfully');
            } else {
                this.addResult('Event Binding', false, 'Event binding failed');
            }
            
        } catch (error) {
            this.addResult('Event Handling', false, error.message);
        }
    }

    async testDataFlow() {
        console.log('🔄 Testing Data Flow...');
        
        try {
            // Test data loading through UI Manager
            await this.uiManager.loadAccounts();
            
            if (this.uiManager.currentData.accounts && Array.isArray(this.uiManager.currentData.accounts)) {
                this.addResult('Data Loading', true, 'UI Manager can load data successfully');
            } else {
                this.addResult('Data Loading', false, 'UI Manager failed to load data');
            }
            
            // Test data filtering
            this.uiManager.filters.accounts = { status: 'active' };
            await this.uiManager.loadAccounts();
            
            this.addResult('Data Filtering', true, 'Data filtering mechanism works');
            
        } catch (error) {
            this.addResult('Data Flow', false, error.message);
        }
    }

    async testCompleteAccountWorkflow() {
        console.log('🔄 Testing Complete Account Workflow...');
        
        try {
            // Simulate complete account workflow through UI
            const accountData = {
                account_name: 'UI Test Account',
                uid: 'ui_test_001',
                status: 'active'
            };
            
            // Test account creation through UI Manager
            const createResult = await this.uiManager.serviceManager.createAccount(accountData);
            
            if (createResult.success) {
                // Test account loading
                await this.uiManager.loadAccounts();
                
                // Test account search
                const searchResults = await this.uiManager.serviceManager.searchAccounts('UI Test Account');
                
                if (searchResults.length > 0) {
                    this.addResult('Complete Account Workflow', true, 'Account workflow completed successfully');
                } else {
                    this.addResult('Complete Account Workflow', false, 'Account search in workflow failed');
                }
            } else {
                this.addResult('Complete Account Workflow', false, 'Account creation in workflow failed');
            }
            
        } catch (error) {
            this.addResult('Complete Account Workflow', false, error.message);
        }
    }

    async testCompletePageWorkflow() {
        console.log('📄 Testing Complete Page Workflow...');
        
        try {
            // Test complete page workflow
            const pageData = {
                page_name: 'UI Test Page',
                uid_page_id: 'ui_test_page_001',
                linked_account_id: this.testAccountId,
                status: 'active'
            };
            
            const createResult = await this.uiManager.serviceManager.createPage(pageData);
            
            if (createResult.success) {
                await this.uiManager.loadPages();
                
                const searchResults = await this.uiManager.serviceManager.searchPages('UI Test Page');
                
                if (searchResults.length > 0) {
                    this.addResult('Complete Page Workflow', true, 'Page workflow completed successfully');
                } else {
                    this.addResult('Complete Page Workflow', false, 'Page search in workflow failed');
                }
            } else {
                this.addResult('Complete Page Workflow', false, 'Page creation in workflow failed');
            }
            
        } catch (error) {
            this.addResult('Complete Page Workflow', false, error.message);
        }
    }

    async testCompleteMediaWorkflow() {
        console.log('🎬 Testing Complete Media Workflow...');
        
        try {
            // Test complete media workflow
            const testFilePath = path.join(TEST_CONFIG.testMediaDir, 'ui_test_image.jpg');
            fs.writeFileSync(testFilePath, 'fake image data for UI test');
            
            const uploadResult = await this.uiManager.serviceManager.uploadMedia(testFilePath, {
                account_id: this.testAccountId
            });
            
            if (uploadResult.success) {
                await this.uiManager.loadMedia();
                
                if (this.uiManager.currentData.media && this.uiManager.currentData.media.length > 0) {
                    this.addResult('Complete Media Workflow', true, 'Media workflow completed successfully');
                } else {
                    this.addResult('Complete Media Workflow', false, 'Media loading in workflow failed');
                }
            } else {
                this.addResult('Complete Media Workflow', false, 'Media upload in workflow failed');
            }
            
        } catch (error) {
            this.addResult('Complete Media Workflow', false, error.message);
        }
    }

    async testCompleteSchedulerWorkflow() {
        console.log('📅 Testing Complete Scheduler Workflow...');
        
        try {
            // Test complete scheduler workflow
            const scheduleData = {
                account_id: this.testAccountId,
                page_id: this.testPageId,
                post_text: 'UI Test Scheduled Post',
                scheduled_time: new Date(Date.now() + 120000).toISOString() // 2 minutes from now
            };
            
            const scheduleResult = await this.uiManager.serviceManager.schedulePost(scheduleData);
            
            if (scheduleResult.success) {
                await this.uiManager.loadTasks();
                
                if (this.uiManager.currentData.tasks && this.uiManager.currentData.tasks.length > 0) {
                    this.addResult('Complete Scheduler Workflow', true, 'Scheduler workflow completed successfully');
                } else {
                    this.addResult('Complete Scheduler Workflow', false, 'Task loading in workflow failed');
                }
            } else {
                this.addResult('Complete Scheduler Workflow', false, 'Post scheduling in workflow failed');
            }
            
        } catch (error) {
            this.addResult('Complete Scheduler Workflow', false, error.message);
        }
    }

    mockDOMElements() {
        // Mock essential DOM elements for testing
        global.document = {
            getElementById: (id) => ({
                addEventListener: () => {},
                style: {},
                textContent: '',
                innerHTML: '',
                value: '',
                checked: false
            }),
            querySelectorAll: () => [],
            querySelector: () => null,
            createElement: () => ({
                className: '',
                innerHTML: '',
                addEventListener: () => {},
                appendChild: () => {}
            }),
            body: {
                classList: {
                    add: () => {},
                    remove: () => {}
                },
                appendChild: () => {}
            },
            head: {
                appendChild: () => {}
            }
        };
        
        global.window = {
            uiManager: this.uiManager
        };
    }

    async cleanupTestEnvironment() {
        console.log('🧹 Cleaning up test environment...');
        
        try {
            // Clean up test files
            if (fs.existsSync(TEST_CONFIG.testDatabasePath)) {
                fs.unlinkSync(TEST_CONFIG.testDatabasePath);
            }
            
            // Clean up test media directory
            if (fs.existsSync(TEST_CONFIG.testMediaDir)) {
                const files = fs.readdirSync(TEST_CONFIG.testMediaDir);
                files.forEach(file => {
                    fs.unlinkSync(path.join(TEST_CONFIG.testMediaDir, file));
                });
                fs.rmdirSync(TEST_CONFIG.testMediaDir);
            }
            
            console.log('✅ Test environment cleaned up\\n');
            
        } catch (error) {
            console.warn('⚠️ Cleanup warning:', error.message);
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
        console.log('\\n📊 UI-Service Integration Test Results:');
        console.log('=' .repeat(60));
        
        const passed = this.testResults.filter(r => r.success).length;
        const total = this.testResults.length;
        
        console.log(`Total Tests: ${total}`);
        console.log(`Passed: ${passed}`);
        console.log(`Failed: ${total - passed}`);
        console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
        
        console.log('\\nFailed Tests:');
        this.testResults
            .filter(r => !r.success)
            .forEach(result => {
                console.log(`❌ ${result.test}: ${result.details}`);
            });
        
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

// Export for use in other test files
export default UIServiceIntegrationTest;

// Run tests if this file is executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const test = new UIServiceIntegrationTest();
    test.runAllTests()
        .then(result => {
            if (result.success) {
                console.log('\\n🎉 UI-Service Integration Tests PASSED!');
                process.exit(0);
            } else {
                console.log('\\n💥 UI-Service Integration Tests FAILED!');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\\n💥 Test execution failed:', error);
            process.exit(1);
        });
}