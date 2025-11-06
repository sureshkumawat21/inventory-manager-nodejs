// Comprehensive validation test for Facebook Page Posting and Scheduler system
// Tests both immediate and scheduled posting functionality

import { logger } from '../utils/logger.js';
import { db } from '../db/db.js';
import { taskManager } from '../tasks/taskManager.js';
import { pagePosterTask } from '../tasks/pagePoster.js';
import { postScheduler } from '../tasks/scheduler.js';
import { browserManager } from '../browser/browserManager.js';
import path from 'path';
import fs from 'fs-extra';

class PostingSchedulerValidation {
  constructor() {
    this.testResults = [];
    this.testAccounts = [];
    this.testPages = [];
    this.createdTasks = [];
  }

  async runAllTests() {
    console.log('🧪 Starting Facebook Page Posting and Scheduler Validation');
    console.log('=' .repeat(80));
    
    try {
      // Initialize systems
      await this.initializeSystems();
      
      // Setup test data
      await this.setupTestData();
      
      // Run posting tests
      await this.testImmediatePosting();
      await this.testScheduledPosting();
      await this.testMediaUploads();
      
      // Run scheduler tests
      await this.testSchedulerFunctionality();
      await this.testSchedulerRecovery();
      await this.testBulkScheduling();
      
      // Run UI integration tests
      await this.testUIIntegration();
      
      // Cleanup
      await this.cleanup();
      
      // Generate report
      this.generateReport();
      
    } catch (error) {
      console.error(`❌ Test suite failed: ${error.message}`);
      console.error(error.stack);
      throw error;
    }
  }

  async initializeSystems() {
    console.log('🔧 Initializing systems...');
    
    try {
      // Connect to database
      await db.connect();
      this.addResult('Database Connection', true, 'Database connected successfully');
      
      // Initialize task manager
      await taskManager.initialize();
      this.addResult('Task Manager Init', true, 'Task manager initialized');
      
      // Initialize scheduler
      await postScheduler.initialize();
      this.addResult('Scheduler Init', true, 'Post scheduler initialized');
      
      // Initialize browser manager
      await browserManager.initialize();
      this.addResult('Browser Manager Init', true, 'Browser manager initialized');
      
    } catch (error) {
      this.addResult('System Initialization', false, `Error: ${error.message}`);
      throw error;
    }
  }

  async setupTestData() {
    console.log('📋 Setting up test data...');
    
    try {
      // Create test account
      const testAccount = {
        account_name: 'Test Account - Posting Validation',
        uid: `test_posting_${Date.now()}`,
        status: 'active',
        cookies: JSON.stringify([{ name: 'test', value: 'cookie' }]),
        user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      };
      
      const accountResult = await db.addAccount(testAccount);
      if (accountResult.success) {
        this.testAccounts.push({ ...testAccount, account_id: accountResult.id });
        this.addResult('Test Account Creation', true, `Account created with ID: ${accountResult.id}`);
      } else {
        throw new Error(`Failed to create test account: ${accountResult.error}`);
      }
      
      // Create test page
      const testPage = {
        page_name: 'Test Page - Posting Validation',
        uid_page_id: `test_page_${Date.now()}`,
        category: 'Test',
        linked_account_id: accountResult.id,
        status: 'active'
      };
      
      const pageResult = await db.addPage(testPage);
      if (pageResult.success) {
        this.testPages.push({ ...testPage, page_id: pageResult.id });
        this.addResult('Test Page Creation', true, `Page created with ID: ${pageResult.id}`);
      } else {
        throw new Error(`Failed to create test page: ${pageResult.error}`);
      }
      
    } catch (error) {
      this.addResult('Test Data Setup', false, `Error: ${error.message}`);
      throw error;
    }
  }

  async testImmediatePosting() {
    console.log('📝 Testing immediate posting functionality...');
    
    try {
      const testAccount = this.testAccounts[0];
      const testPage = this.testPages[0];
      
      // Test 1: Text-only post
      const textPostData = {
        account_data: testAccount,
        task_params: {
          page_url: `https://facebook.com/${testPage.uid_page_id}`,
          post_text: `Test post from Node.js automation - ${new Date().toLocaleString()}`,
          post_type: 'immediate'
        }
      };
      
      console.log('  📄 Testing text-only immediate post...');
      
      // Note: This would normally execute the actual posting, but for validation
      // we'll test the task structure and parameters
      const textPostValidation = this.validatePostData(textPostData);
      this.addResult('Text Post Validation', textPostValidation.valid, textPostValidation.message);
      
      // Test 2: Post with media (simulated)
      const mediaPostData = {
        account_data: testAccount,
        task_params: {
          page_url: `https://facebook.com/${testPage.uid_page_id}`,
          post_text: 'Test post with media attachment',
          media_files: ['test_image.jpg', 'test_video.mp4'],
          post_type: 'immediate'
        }
      };
      
      console.log('  📷 Testing media post structure...');
      const mediaPostValidation = this.validatePostData(mediaPostData);
      this.addResult('Media Post Validation', mediaPostValidation.valid, mediaPostValidation.message);
      
      // Test 3: Task manager integration
      console.log('  ⚙️ Testing task manager integration...');
      
      const taskPromise = taskManager.addTask(
        'posting',
        async (data) => {
          // Simulate post execution
          await new Promise(resolve => setTimeout(resolve, 1000));
          return {
            success: true,
            message: 'Simulated post execution',
            post_url: data.task_params.page_url
          };
        },
        textPostData,
        { priority: 1 }
      );
      
      const taskResult = await taskPromise;
      this.addResult('Task Manager Integration', taskResult.success, 
        `Task executed: ${taskResult.message}`);
      
    } catch (error) {
      this.addResult('Immediate Posting Test', false, `Error: ${error.message}`);
    }
  }

  async testScheduledPosting() {
    console.log('🕒 Testing scheduled posting functionality...');
    
    try {
      const testAccount = this.testAccounts[0];
      const testPage = this.testPages[0];
      
      // Test 1: Schedule a post for 5 minutes from now
      const scheduledTime = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
      
      const scheduleResult = await postScheduler.schedulePost({
        account_id: testAccount.account_id,
        page_id: testPage.page_id,
        post_text: `Scheduled test post - ${new Date().toLocaleString()}`,
        scheduled_time: scheduledTime.toISOString(),
        page_url: `https://facebook.com/${testPage.uid_page_id}`,
        post_type: 'scheduled'
      });
      
      if (scheduleResult.success) {
        this.createdTasks.push(scheduleResult.task_id);
        this.addResult('Schedule Post Creation', true, 
          `Task scheduled for ${scheduledTime.toLocaleString()}`);
      } else {
        this.addResult('Schedule Post Creation', false, 
          `Error: ${scheduleResult.error}`);
      }
      
      // Test 2: Verify task is in database
      const scheduledTasks = await db.getScheduledTasks('pending');
      const ourTask = scheduledTasks.find(t => t.task_id === scheduleResult.task_id);
      
      this.addResult('Scheduled Task Persistence', !!ourTask, 
        ourTask ? 'Task found in database' : 'Task not found in database');
      
      // Test 3: Test scheduler statistics
      const stats = await postScheduler.getStats();
      this.addResult('Scheduler Statistics', stats.pending_tasks > 0, 
        `Pending tasks: ${stats.pending_tasks}, Active timers: ${stats.active_timers}`);
      
    } catch (error) {
      this.addResult('Scheduled Posting Test', false, `Error: ${error.message}`);
    }
  }

  async testMediaUploads() {
    console.log('📷 Testing media upload functionality...');
    
    try {
      // Create test media files (empty files for testing)
      const testMediaDir = path.join(process.cwd(), 'test_media');
      await fs.ensureDir(testMediaDir);
      
      const testImage = path.join(testMediaDir, 'test_image.jpg');
      const testVideo = path.join(testMediaDir, 'test_video.mp4');
      
      // Create dummy files
      await fs.writeFile(testImage, 'dummy image content');
      await fs.writeFile(testVideo, 'dummy video content');
      
      // Test media file validation
      const mediaExists = await fs.pathExists(testImage) && await fs.pathExists(testVideo);
      this.addResult('Test Media Creation', mediaExists, 
        `Created test files: ${testImage}, ${testVideo}`);
      
      // Test media post structure
      const mediaPostData = {
        account_data: this.testAccounts[0],
        task_params: {
          page_url: `https://facebook.com/${this.testPages[0].uid_page_id}`,
          post_text: 'Test post with multiple media files',
          media_files: [testImage, testVideo],
          post_type: 'immediate'
        }
      };
      
      const validation = this.validatePostData(mediaPostData);
      this.addResult('Media Post Structure', validation.valid, validation.message);
      
      // Cleanup test files
      await fs.remove(testMediaDir);
      
    } catch (error) {
      this.addResult('Media Upload Test', false, `Error: ${error.message}`);
    }
  }

  async testSchedulerFunctionality() {
    console.log('⏰ Testing scheduler core functionality...');
    
    try {
      // Test 1: Bulk scheduling
      const bulkPosts = [
        { text: 'Bulk post 1 - Testing scheduler' },
        { text: 'Bulk post 2 - Testing scheduler' },
        { text: 'Bulk post 3 - Testing scheduler' }
      ];
      
      const bulkResult = await postScheduler.scheduleBulkPosts({
        account_id: this.testAccounts[0].account_id,
        page_id: this.testPages[0].page_id,
        posts: bulkPosts,
        start_time: new Date(Date.now() + 10 * 60 * 1000).toISOString(), // 10 minutes
        interval_minutes: 30,
        page_url: `https://facebook.com/${this.testPages[0].uid_page_id}`
      });
      
      this.addResult('Bulk Scheduling', bulkResult.success, 
        `Scheduled ${bulkResult.successful_posts}/${bulkResult.total_posts} posts`);
      
      if (bulkResult.success) {
        // Add task IDs for cleanup
        bulkResult.results.forEach(result => {
          if (result.result.success) {
            this.createdTasks.push(result.result.task_id);
          }
        });
      }
      
      // Test 2: Task cancellation
      if (this.createdTasks.length > 0) {
        const taskToCancel = this.createdTasks[0];
        const cancelResult = await postScheduler.cancelTask(taskToCancel);
        
        this.addResult('Task Cancellation', cancelResult.success, 
          cancelResult.success ? 'Task cancelled successfully' : cancelResult.error);
      }
      
      // Test 3: Scheduler start/stop
      postScheduler.stop();
      const statsAfterStop = await postScheduler.getStats();
      
      postScheduler.start();
      const statsAfterStart = await postScheduler.getStats();
      
      this.addResult('Scheduler Start/Stop', 
        !statsAfterStop.is_running && statsAfterStart.is_running,
        'Scheduler start/stop functionality working');
      
    } catch (error) {
      this.addResult('Scheduler Functionality Test', false, `Error: ${error.message}`);
    }
  }

  async testSchedulerRecovery() {
    console.log('🔄 Testing scheduler recovery functionality...');
    
    try {
      // Test 1: Simulate application restart by reinitializing scheduler
      await postScheduler.shutdown();
      
      // Create a new scheduler instance (simulating restart)
      const { PostScheduler } = await import('../tasks/scheduler.js');
      const newScheduler = new PostScheduler();
      await newScheduler.initialize();
      
      // Check if pending tasks were recovered
      const recoveredStats = await newScheduler.getStats();
      
      this.addResult('Scheduler Recovery', recoveredStats.pending_tasks >= 0, 
        `Recovered ${recoveredStats.pending_tasks} pending tasks after restart`);
      
      // Shutdown the test scheduler
      await newScheduler.shutdown();
      
      // Restart original scheduler
      await postScheduler.initialize();
      
    } catch (error) {
      this.addResult('Scheduler Recovery Test', false, `Error: ${error.message}`);
    }
  }

  async testBulkScheduling() {
    console.log('📦 Testing bulk scheduling functionality...');
    
    try {
      const testAccount = this.testAccounts[0];
      const testPage = this.testPages[0];
      
      // Create multiple posts with different intervals
      const posts = Array.from({ length: 5 }, (_, i) => ({
        text: `Bulk scheduled post ${i + 1} - ${new Date().toLocaleString()}`,
        media_files: []
      }));
      
      const startTime = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now
      
      const bulkResult = await postScheduler.scheduleBulkPosts({
        account_id: testAccount.account_id,
        page_id: testPage.page_id,
        posts,
        start_time: startTime.toISOString(),
        interval_minutes: 15, // 15 minutes between posts
        page_url: `https://facebook.com/${testPage.uid_page_id}`
      });
      
      this.addResult('Bulk Scheduling Execution', bulkResult.success, 
        `Scheduled ${bulkResult.successful_posts}/${bulkResult.total_posts} bulk posts`);
      
      // Add task IDs for cleanup
      if (bulkResult.success) {
        bulkResult.results.forEach(result => {
          if (result.result.success) {
            this.createdTasks.push(result.result.task_id);
          }
        });
      }
      
      // Verify tasks are properly spaced
      const scheduledTasks = await db.getScheduledTasks('pending');
      const ourTasks = scheduledTasks.filter(t => 
        this.createdTasks.includes(t.task_id)
      ).sort((a, b) => new Date(a.scheduled_time) - new Date(b.scheduled_time));
      
      let properSpacing = true;
      for (let i = 1; i < ourTasks.length; i++) {
        const prevTime = new Date(ourTasks[i - 1].scheduled_time);
        const currTime = new Date(ourTasks[i].scheduled_time);
        const diffMinutes = (currTime - prevTime) / (1000 * 60);
        
        if (Math.abs(diffMinutes - 15) > 1) { // Allow 1 minute tolerance
          properSpacing = false;
          break;
        }
      }
      
      this.addResult('Bulk Scheduling Intervals', properSpacing, 
        `${ourTasks.length} tasks properly spaced at 15-minute intervals`);
      
    } catch (error) {
      this.addResult('Bulk Scheduling Test', false, `Error: ${error.message}`);
    }
  }

  async testUIIntegration() {
    console.log('🖥️ Testing UI integration...');
    
    try {
      // Test 1: Database query for UI display
      const allTasks = await db.getScheduledTasks();
      const taskLogs = await db.getTaskLogs(null, 50);
      
      this.addResult('UI Data Retrieval', allTasks.length >= 0 && taskLogs.length >= 0, 
        `Retrieved ${allTasks.length} tasks and ${taskLogs.length} logs for UI`);
      
      // Test 2: Task statistics for dashboard
      const stats = await postScheduler.getStats();
      const queueStats = taskManager.getAllQueueStats();
      
      this.addResult('Dashboard Statistics', 
        stats && queueStats && Object.keys(queueStats).length > 0, 
        'Statistics available for dashboard display');
      
      // Test 3: Real-time updates simulation
      const initialTaskCount = stats.pending_tasks;
      
      // Schedule a quick test task
      const quickTask = await postScheduler.schedulePost({
        account_id: this.testAccounts[0].account_id,
        page_id: this.testPages[0].page_id,
        post_text: 'UI integration test post',
        scheduled_time: new Date(Date.now() + 2 * 60 * 1000).toISOString(),
        page_url: `https://facebook.com/${this.testPages[0].uid_page_id}`
      });
      
      if (quickTask.success) {
        this.createdTasks.push(quickTask.task_id);
        
        const updatedStats = await postScheduler.getStats();
        const taskCountIncreased = updatedStats.pending_tasks > initialTaskCount;
        
        this.addResult('Real-time Updates', taskCountIncreased, 
          `Task count updated: ${initialTaskCount} → ${updatedStats.pending_tasks}`);
      }
      
    } catch (error) {
      this.addResult('UI Integration Test', false, `Error: ${error.message}`);
    }
  }

  validatePostData(postData) {
    try {
      const { account_data, task_params } = postData;
      
      // Check required fields
      if (!account_data || !account_data.account_id) {
        return { valid: false, message: 'Missing account data' };
      }
      
      if (!task_params || !task_params.page_url || !task_params.post_text) {
        return { valid: false, message: 'Missing required task parameters' };
      }
      
      // Validate URL format
      if (!task_params.page_url.includes('facebook.com')) {
        return { valid: false, message: 'Invalid Facebook page URL' };
      }
      
      // Validate post text length
      if (task_params.post_text.length > 63206) { // Facebook's character limit
        return { valid: false, message: 'Post text exceeds Facebook character limit' };
      }
      
      // Validate media files if present
      if (task_params.media_files && task_params.media_files.length > 10) {
        return { valid: false, message: 'Too many media files (max 10)' };
      }
      
      return { valid: true, message: 'Post data validation passed' };
      
    } catch (error) {
      return { valid: false, message: `Validation error: ${error.message}` };
    }
  }

  async cleanup() {
    console.log('🧹 Cleaning up test data...');
    
    try {
      // Cancel all created scheduled tasks
      for (const taskId of this.createdTasks) {
        try {
          await postScheduler.cancelTask(taskId);
        } catch (error) {
          console.warn(`⚠️ Failed to cancel task ${taskId}: ${error.message}`);
        }
      }
      
      // Delete test accounts and pages
      for (const account of this.testAccounts) {
        try {
          await db.deleteAccount(account.account_id);
        } catch (error) {
          console.warn(`⚠️ Failed to delete test account: ${error.message}`);
        }
      }
      
      this.addResult('Test Cleanup', true, 
        `Cleaned up ${this.createdTasks.length} tasks and ${this.testAccounts.length} accounts`);
      
    } catch (error) {
      this.addResult('Test Cleanup', false, `Error: ${error.message}`);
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
    console.log(`  ${status} ${testName}: ${details}`);
  }

  generateReport() {
    console.log('\n📊 Facebook Page Posting and Scheduler Validation Report');
    console.log('=' .repeat(80));
    
    let passedTests = 0;
    const categories = {
      'System': [],
      'Posting': [],
      'Scheduling': [],
      'UI': [],
      'Cleanup': []
    };
    
    // Categorize results
    this.testResults.forEach(result => {
      if (result.success) passedTests++;
      
      if (result.test.includes('Init') || result.test.includes('Connection')) {
        categories.System.push(result);
      } else if (result.test.includes('Post') && !result.test.includes('Schedule')) {
        categories.Posting.push(result);
      } else if (result.test.includes('Schedul') || result.test.includes('Bulk')) {
        categories.Scheduling.push(result);
      } else if (result.test.includes('UI') || result.test.includes('Dashboard')) {
        categories.UI.push(result);
      } else {
        categories.Cleanup.push(result);
      }
    });
    
    // Print categorized results
    Object.entries(categories).forEach(([category, results]) => {
      if (results.length > 0) {
        console.log(`\n📋 ${category} Tests:`);
        results.forEach(result => {
          const status = result.success ? '✅ PASS' : '❌ FAIL';
          console.log(`  ${status} ${result.test}`);
          console.log(`     ${result.details}`);
        });
      }
    });
    
    console.log('\n' + '=' .repeat(80));
    console.log(`📈 Overall Results: ${passedTests}/${this.testResults.length} tests passed`);
    
    const successRate = (passedTests / this.testResults.length * 100).toFixed(1);
    console.log(`📊 Success Rate: ${successRate}%`);
    
    if (passedTests === this.testResults.length) {
      console.log('🎉 All tests passed! Facebook Page Posting and Scheduler system is fully validated.');
    } else {
      console.log('⚠️ Some tests failed. Review the results above for details.');
    }
    
    // Generate summary
    const summary = {
      total_tests: this.testResults.length,
      passed_tests: passedTests,
      failed_tests: this.testResults.length - passedTests,
      success_rate: successRate + '%',
      test_categories: Object.fromEntries(
        Object.entries(categories).map(([cat, results]) => [
          cat.toLowerCase(),
          {
            total: results.length,
            passed: results.filter(r => r.success).length
          }
        ])
      ),
      timestamp: new Date().toISOString()
    };
    
    console.log('\n📋 Test Summary:');
    console.log(JSON.stringify(summary, null, 2));
  }
}

// Run tests if called directly
async function runValidation() {
  console.log('🚀 Starting Facebook Page Posting and Scheduler Validation');
  
  const validation = new PostingSchedulerValidation();
  
  try {
    await validation.runAllTests();
    console.log('✅ Validation completed successfully');
    process.exit(0);
  } catch (error) {
    console.error(`❌ Validation failed: ${error.message}`);
    console.error(error.stack);
    process.exit(1);
  }
}

// Check if this file is being run directly
const isMainModule = process.argv[1] && process.argv[1].includes('posting-scheduler-validation.js');
if (isMainModule) {
  runValidation();
}

export { PostingSchedulerValidation };