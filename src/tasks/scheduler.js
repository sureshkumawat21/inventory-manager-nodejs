// Facebook Page Posting Scheduler System
// Handles scheduled posts with timezone support and persistence

import { EventEmitter } from 'events';
import { logger } from '../utils/logger.js';
import { db } from '../db/db.js';
import { taskManager } from './taskManager.js';
import { pagePosterTask } from './pagePoster.js';

class PostScheduler extends EventEmitter {
  constructor() {
    super();
    this.scheduledTasks = new Map();
    this.timers = new Map();
    this.isRunning = false;
    this.checkInterval = 30000; // Check every 30 seconds
    this.checkTimer = null;
  }

  async initialize() {
    try {
      logger.info('🕒 Initializing Post Scheduler...');
      
      // Load pending scheduled tasks from database
      await this.loadPendingTasks();
      
      // Start the scheduler
      this.start();
      
      logger.info('✅ Post Scheduler initialized');
      return true;
    } catch (error) {
      logger.error(`❌ Failed to initialize scheduler: ${error.message}`);
      throw error;
    }
  }

  /**
   * Schedule a post for later execution
   * @param {Object} scheduleData - Schedule configuration
   * @returns {Object} - Schedule result
   */
  async schedulePost(scheduleData) {
    try {
      const {
        account_id,
        page_id,
        post_text,
        media_files = [],
        scheduled_time,
        page_url,
        post_type = 'immediate'
      } = scheduleData;

      // Validate required fields
      if (!account_id || !page_id || !post_text || !scheduled_time) {
        return {
          success: false,
          error: 'Missing required fields: account_id, page_id, post_text, scheduled_time'
        };
      }

      // ✅ FIXED BUG-013: Validate scheduled_time is valid and in the future
      const scheduledDate = new Date(scheduled_time);
      const now = new Date();

      // Check if date is valid
      if (isNaN(scheduledDate.getTime())) {
        return {
          success: false,
          error: 'Invalid scheduled_time format. Please use ISO 8601 format (e.g., 2025-12-31T15:30:00Z)'
        };
      }

      // Check if date is in the future (with 1-minute grace period)
      const oneMinuteAgo = new Date(now.getTime() - 60000);
      if (scheduledDate < oneMinuteAgo) {
        return {
          success: false,
          error: `Cannot schedule post in the past. Scheduled time: ${scheduledDate.toISOString()}, Current time: ${now.toISOString()}`
        };
      }

      // Check if date is reasonable (not more than 1 year in the future)
      const oneYearFromNow = new Date(now.getTime() + (365 * 24 * 60 * 60 * 1000));
      if (scheduledDate > oneYearFromNow) {
        return {
          success: false,
          error: 'Cannot schedule post more than 1 year in the future'
        };
      }

      // Generate unique task ID
      const taskId = this.generateTaskId();
      
      // Prepare task data
      const taskData = {
        task_id: taskId,
        account_id,
        page_id,
        task_type: 'facebook_post',
        task_data: {
          post_text,
          media_files,
          page_url,
          post_type
        },
        scheduled_time: new Date(scheduled_time).toISOString(),
        status: 'pending',
        max_attempts: 3
      };

      // Save to database
      const dbResult = await db.addScheduledTask(taskData);
      if (!dbResult.success) {
        return {
          success: false,
          error: `Failed to save scheduled task: ${dbResult.error}`
        };
      }

      // Add to memory
      this.scheduledTasks.set(taskId, taskData);

      // Set up timer if scheduled for near future
      this.setupTaskTimer(taskData);

      // Log the scheduling
      await this.logTask(taskId, account_id, page_id, 'info', 
        `🕒 Post scheduled for ${new Date(scheduled_time).toLocaleString()}`);

      logger.info(`✅ Post scheduled: ${taskId} for ${new Date(scheduled_time).toLocaleString()}`);

      return {
        success: true,
        task_id: taskId,
        scheduled_time: taskData.scheduled_time
      };

    } catch (error) {
      logger.error(`❌ Failed to schedule post: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Schedule multiple posts with intervals
   * @param {Object} bulkScheduleData - Bulk schedule configuration
   * @returns {Object} - Bulk schedule result
   */
  async scheduleBulkPosts(bulkScheduleData) {
    try {
      const {
        account_id,
        page_id,
        posts,
        start_time,
        interval_minutes = 60,
        page_url
      } = bulkScheduleData;

      const results = [];
      let currentTime = new Date(start_time);

      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];
        
        const scheduleResult = await this.schedulePost({
          account_id,
          page_id,
          post_text: post.text,
          media_files: post.media_files || [],
          scheduled_time: currentTime.toISOString(),
          page_url,
          post_type: 'scheduled'
        });

        results.push({
          index: i,
          post_text: post.text.substring(0, 50) + '...',
          scheduled_time: currentTime.toISOString(),
          result: scheduleResult
        });

        // Add interval for next post
        currentTime = new Date(currentTime.getTime() + (interval_minutes * 60 * 1000));
      }

      const successCount = results.filter(r => r.result.success).length;
      
      logger.info(`✅ Bulk scheduling completed: ${successCount}/${posts.length} posts scheduled`);

      return {
        success: true,
        total_posts: posts.length,
        successful_posts: successCount,
        results
      };

    } catch (error) {
      logger.error(`❌ Failed to schedule bulk posts: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Load pending tasks from database on startup
   */
  async loadPendingTasks() {
    try {
      const pendingTasks = await db.getScheduledTasks('pending');
      
      for (const task of pendingTasks) {
        this.scheduledTasks.set(task.task_id, task);
        this.setupTaskTimer(task);
      }

      logger.info(`📋 Loaded ${pendingTasks.length} pending scheduled tasks`);
      
      // Also load 'running' tasks that might have been interrupted
      const runningTasks = await db.getScheduledTasks('running');
      for (const task of runningTasks) {
        // Reset running tasks to pending
        await db.updateScheduledTask(task.task_id, { 
          status: 'pending',
          error_message: 'Task reset after application restart'
        });
        
        this.scheduledTasks.set(task.task_id, { ...task, status: 'pending' });
        this.setupTaskTimer(task);
      }

      if (runningTasks.length > 0) {
        logger.info(`🔄 Reset ${runningTasks.length} interrupted tasks to pending`);
      }

    } catch (error) {
      logger.error(`❌ Failed to load pending tasks: ${error.message}`);
    }
  }

  /**
   * Set up timer for a scheduled task
   * @param {Object} taskData - Task data
   */
  setupTaskTimer(taskData) {
    const scheduledTime = new Date(taskData.scheduled_time);
    const now = new Date();
    const delay = scheduledTime.getTime() - now.getTime();

    // Only set timer if task is in the future and within reasonable range (24 hours)
    if (delay > 0 && delay <= 24 * 60 * 60 * 1000) {
      const timer = setTimeout(() => {
        this.executeScheduledTask(taskData.task_id);
      }, delay);

      this.timers.set(taskData.task_id, timer);
      
      logger.info(`⏰ Timer set for task ${taskData.task_id}: ${scheduledTime.toLocaleString()}`);
    } else if (delay <= 0) {
      // Task is overdue, execute immediately
      logger.info(`⚡ Executing overdue task: ${taskData.task_id}`);
      setImmediate(() => this.executeScheduledTask(taskData.task_id));
    }
  }

  /**
   * Execute a scheduled task
   * @param {string} taskId - Task ID
   */
  async executeScheduledTask(taskId) {
    try {
      const taskData = this.scheduledTasks.get(taskId);
      if (!taskData) {
        logger.warn(`⚠️ Task not found: ${taskId}`);
        return;
      }

      logger.info(`🚀 Executing scheduled task: ${taskId}`);
      
      // Update status to running
      await db.updateScheduledTask(taskId, { 
        status: 'running',
        last_attempt: new Date().toISOString(),
        attempts: (taskData.attempts || 0) + 1
      });

      await this.logTask(taskId, taskData.account_id, taskData.page_id, 'info', 
        '🚀 Scheduled post execution started');

      // Get account data
      const account = await db.getAccountById(taskData.account_id);
      if (!account) {
        throw new Error(`Account not found: ${taskData.account_id}`);
      }

      // Prepare task parameters for pagePosterTask
      const postTaskData = {
        account_data: account,
        task_params: {
          page_url: taskData.task_data.page_url,
          post_text: taskData.task_data.post_text,
          media_files: taskData.task_data.media_files || []
        }
      };

      // Execute the post using taskManager
      const result = await taskManager.addTask(
        'posting',
        () => pagePosterTask.run(postTaskData),
        { account_id: taskData.account_id, task_id: taskId }
      );

      if (result.success) {
        // Task completed successfully
        await db.updateScheduledTask(taskId, { 
          status: 'completed',
          result: JSON.stringify(result)
        });

        await this.logTask(taskId, taskData.account_id, taskData.page_id, 'info', 
          '✅ Scheduled post executed successfully');

        logger.info(`✅ Scheduled task completed: ${taskId}`);
        
        this.emit('taskCompleted', { taskId, result });
      } else {
        throw new Error(result.message || 'Post execution failed');
      }

    } catch (error) {
      logger.error(`❌ Scheduled task execution failed: ${taskId} - ${error.message}`);
      
      const taskData = this.scheduledTasks.get(taskId);
      const attempts = (taskData?.attempts || 0) + 1;
      const maxAttempts = taskData?.max_attempts || 3;

      if (attempts >= maxAttempts) {
        // Max attempts reached, mark as failed
        await db.updateScheduledTask(taskId, { 
          status: 'failed',
          error_message: error.message
        });

        await this.logTask(taskId, taskData?.account_id, taskData?.page_id, 'error', 
          `❌ Scheduled post failed after ${attempts} attempts: ${error.message}`);

        this.emit('taskFailed', { taskId, error: error.message, attempts });
      } else {
        // Retry later
        const retryDelay = Math.min(300000 * attempts, 1800000); // 5min, 10min, 30min max
        const retryTime = new Date(Date.now() + retryDelay);

        await db.updateScheduledTask(taskId, { 
          status: 'pending',
          scheduled_time: retryTime.toISOString(),
          error_message: `Retry ${attempts}/${maxAttempts}: ${error.message}`
        });

        await this.logTask(taskId, taskData?.account_id, taskData?.page_id, 'warn', 
          `⚠️ Scheduled post failed, retrying in ${Math.round(retryDelay/60000)} minutes (attempt ${attempts}/${maxAttempts})`);

        // Set up retry timer
        this.setupTaskTimer({ ...taskData, scheduled_time: retryTime.toISOString() });
        
        this.emit('taskRetry', { taskId, attempts, retryTime });
      }
    } finally {
      // Clean up timer
      const timer = this.timers.get(taskId);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(taskId);
      }

      // Remove from memory if completed or failed
      const taskData = this.scheduledTasks.get(taskId);
      if (taskData && ['completed', 'failed'].includes(taskData.status)) {
        this.scheduledTasks.delete(taskId);
      }
    }
  }

  /**
   * Start the scheduler
   */
  start() {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    
    // Set up periodic check for tasks
    this.checkTimer = setInterval(() => {
      this.checkPendingTasks();
    }, this.checkInterval);

    logger.info('▶️ Post Scheduler started');
  }

  /**
   * Stop the scheduler
   */
  stop() {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;

    // Clear check timer
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
      this.checkTimer = null;
    }

    // Clear all task timers
    for (const [taskId, timer] of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();

    logger.info('⏹️ Post Scheduler stopped');
  }

  /**
   * Periodic check for pending tasks
   */
  async checkPendingTasks() {
    try {
      const now = new Date();
      const pendingTasks = await db.getScheduledTasks('pending');
      
      for (const task of pendingTasks) {
        const scheduledTime = new Date(task.scheduled_time);
        
        // Execute overdue tasks
        if (scheduledTime <= now && !this.timers.has(task.task_id)) {
          logger.info(`⚡ Found overdue task: ${task.task_id}`);
          setImmediate(() => this.executeScheduledTask(task.task_id));
        }
        // Set up timers for future tasks that don't have them
        else if (scheduledTime > now && !this.timers.has(task.task_id)) {
          this.setupTaskTimer(task);
        }
      }

    } catch (error) {
      logger.error(`❌ Error checking pending tasks: ${error.message}`);
    }
  }

  /**
   * Get scheduler statistics
   * @returns {Object} - Scheduler stats
   */
  async getStats() {
    try {
      const pendingTasks = await db.getScheduledTasks('pending');
      const completedTasks = await db.getScheduledTasks('completed');
      const failedTasks = await db.getScheduledTasks('failed');
      
      return {
        is_running: this.isRunning,
        pending_tasks: pendingTasks.length,
        completed_tasks: completedTasks.length,
        failed_tasks: failedTasks.length,
        active_timers: this.timers.size,
        next_execution: this.getNextExecutionTime()
      };
    } catch (error) {
      logger.error(`❌ Failed to get scheduler stats: ${error.message}`);
      return { error: error.message };
    }
  }

  /**
   * Get next scheduled execution time
   * @returns {string|null} - Next execution time
   */
  getNextExecutionTime() {
    let nextTime = null;
    
    for (const task of this.scheduledTasks.values()) {
      if (task.status === 'pending') {
        const scheduledTime = new Date(task.scheduled_time);
        if (!nextTime || scheduledTime < nextTime) {
          nextTime = scheduledTime;
        }
      }
    }
    
    return nextTime ? nextTime.toISOString() : null;
  }

  /**
   * Cancel a scheduled task
   * @param {string} taskId - Task ID
   * @returns {Object} - Cancel result
   */
  async cancelTask(taskId) {
    try {
      const task = this.scheduledTasks.get(taskId);
      if (!task) {
        return { success: false, error: 'Task not found' };
      }

      if (task.status !== 'pending') {
        return { success: false, error: `Cannot cancel task with status: ${task.status}` };
      }

      // Update database
      await db.updateScheduledTask(taskId, { 
        status: 'cancelled',
        error_message: 'Cancelled by user'
      });

      // Clear timer
      const timer = this.timers.get(taskId);
      if (timer) {
        clearTimeout(timer);
        this.timers.delete(taskId);
      }

      // Remove from memory
      this.scheduledTasks.delete(taskId);

      await this.logTask(taskId, task.account_id, task.page_id, 'info', 
        '🚫 Scheduled post cancelled by user');

      logger.info(`🚫 Scheduled task cancelled: ${taskId}`);

      return { success: true };

    } catch (error) {
      logger.error(`❌ Failed to cancel task: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Log task activity
   * @param {string} taskId - Task ID
   * @param {number} accountId - Account ID
   * @param {number} pageId - Page ID
   * @param {string} level - Log level
   * @param {string} message - Log message
   */
  async logTask(taskId, accountId, pageId, level, message) {
    try {
      await db.addTaskLog({
        task_id: taskId,
        account_id: accountId,
        page_id: pageId,
        log_level: level,
        message
      });
    } catch (error) {
      logger.error(`❌ Failed to log task activity: ${error.message}`);
    }
  }

  /**
   * Generate unique task ID
   * @returns {string} - Task ID
   */
  generateTaskId() {
    return `sched_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Shutdown scheduler
   */
  async shutdown() {
    logger.info('🛑 Shutting down Post Scheduler...');
    
    this.stop();
    
    // Update any running tasks to pending
    const runningTasks = await db.getScheduledTasks('running');
    for (const task of runningTasks) {
      await db.updateScheduledTask(task.task_id, { 
        status: 'pending',
        error_message: 'Application shutdown'
      });
    }

    logger.info('✅ Post Scheduler shutdown complete');
  }
}

// Export singleton instance
export const postScheduler = new PostScheduler();
export default postScheduler;