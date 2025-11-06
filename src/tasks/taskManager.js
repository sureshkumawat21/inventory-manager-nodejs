// Migrated from: automation/task_manager.py, workers/bulk_operation_worker.py
// Task queue management with p-queue for concurrency control

import PQueue from 'p-queue';
import { EventEmitter } from 'events';
import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';

class TaskManager extends EventEmitter {
  constructor() {
    super();
    this.queues = new Map();
    this.activeTasks = new Map();
    this.taskHistory = [];
    this.initialized = false;
  }

  async initialize() {
    try {
      await config.initialize();
      
      // Create default queues
      this.createQueue('login', {
        concurrency: config.getChromeThreads(),
        interval: 1000, // 1 second between tasks
        intervalCap: 1
      });
      
      this.createQueue('posting', {
        concurrency: 5,
        interval: 2000, // 2 seconds between posts
        intervalCap: 1
      });
      
      this.createQueue('bulk', {
        concurrency: 10,
        interval: 500,
        intervalCap: 1
      });
      
      this.initialized = true;
      logger.info('✅ Task manager initialized');
      
      return true;
    } catch (error) {
      logger.error(`❌ Failed to initialize task manager: ${error.message}`);
      throw error;
    }
  }

  /**
   * Create a new task queue
   * @param {string} name - Queue name
   * @param {Object} options - Queue options
   */
  createQueue(name, options = {}) {
    const defaultOptions = {
      concurrency: 5,
      interval: 1000,
      intervalCap: 1,
      timeout: 300000, // 5 minutes
      throwOnTimeout: false
    };

    const queueOptions = { ...defaultOptions, ...options };
    const queue = new PQueue(queueOptions);
    
    // Add event listeners
    queue.on('active', () => {
      logger.addTask(name, 'QUEUE', `Active tasks: ${queue.pending}/${queue.size}`);
    });
    
    queue.on('idle', () => {
      logger.addTask(name, 'QUEUE', 'Queue is idle');
    });
    
    queue.on('error', (error) => {
      logger.error(`❌ Queue error [${name}]: ${error.message}`);
    });

    this.queues.set(name, queue);
    logger.info(`✅ Created queue: ${name} (concurrency: ${queueOptions.concurrency})`);
    
    return queue;
  }

  /**
   * Add task to queue
   * @param {string} queueName - Queue name
   * @param {Function} taskFunction - Task function to execute
   * @param {Object} taskData - Task data
   * @param {Object} options - Task options
   * @returns {Promise} - Task promise
   */
  async addTask(queueName, taskFunction, taskData = {}, options = {}) {
    if (!this.initialized) {
      await this.initialize();
    }

    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    const taskId = this.generateTaskId();
    const task = {
      id: taskId,
      queueName,
      taskData,
      startTime: null,
      endTime: null,
      status: 'pending',
      result: null,
      error: null,
      ...options
    };

    // Add to active tasks
    this.activeTasks.set(taskId, task);

    logger.addTask(queueName, taskData.account_id || 'UNKNOWN', `Task queued: ${taskId}`);

    // Create wrapped task function
    const wrappedTask = async () => {
      task.startTime = new Date();
      task.status = 'running';
      
      try {
        logger.addTask(queueName, taskData.account_id || 'UNKNOWN', `Task started: ${taskId}`);
        
        // Execute task
        const result = await taskFunction(taskData);
        
        task.endTime = new Date();
        task.status = 'completed';
        task.result = result;
        
        const duration = task.endTime - task.startTime;
        logger.addTask(queueName, taskData.account_id || 'UNKNOWN', `Task completed: ${taskId} (${duration}ms)`);
        
        // Emit success event
        this.emit('taskCompleted', { taskId, result, duration });
        
        return result;
        
      } catch (error) {
        task.endTime = new Date();
        task.status = 'failed';
        task.error = error.message;
        
        const duration = task.endTime - task.startTime;
        logger.error(`❌ Task failed: ${taskId} (${duration}ms) - ${error.message}`);
        
        // Emit error event
        this.emit('taskFailed', { taskId, error, duration });
        
        throw error;
        
      } finally {
        // Move to history and remove from active
        this.taskHistory.push({ ...task });
        this.activeTasks.delete(taskId);
        
        // Keep history limited
        if (this.taskHistory.length > 1000) {
          this.taskHistory = this.taskHistory.slice(-500);
        }
      }
    };

    // Add to queue with priority
    const priority = options.priority || 0;
    return queue.add(wrappedTask, { priority });
  }

  /**
   * Add multiple tasks in bulk
   * @param {string} queueName - Queue name
   * @param {Array} tasks - Array of task objects
   * @returns {Promise<Array>} - Array of task promises
   */
  async addBulkTasks(queueName, tasks) {
    const promises = tasks.map(({ taskFunction, taskData, options }) => 
      this.addTask(queueName, taskFunction, taskData, options)
    );
    
    logger.addTask(queueName, 'BULK', `Added ${tasks.length} bulk tasks`);
    return Promise.allSettled(promises);
  }

  /**
   * Pause queue
   * @param {string} queueName - Queue name
   */
  pauseQueue(queueName) {
    const queue = this.queues.get(queueName);
    if (queue) {
      queue.pause();
      logger.addTask(queueName, 'QUEUE', 'Queue paused');
    }
  }

  /**
   * Resume queue
   * @param {string} queueName - Queue name
   */
  resumeQueue(queueName) {
    const queue = this.queues.get(queueName);
    if (queue) {
      queue.start();
      logger.addTask(queueName, 'QUEUE', 'Queue resumed');
    }
  }

  /**
   * Clear queue
   * @param {string} queueName - Queue name
   */
  clearQueue(queueName) {
    const queue = this.queues.get(queueName);
    if (queue) {
      queue.clear();
      logger.addTask(queueName, 'QUEUE', 'Queue cleared');
    }
  }

  /**
   * Get queue statistics
   * @param {string} queueName - Queue name
   * @returns {Object} - Queue stats
   */
  getQueueStats(queueName) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      return null;
    }

    return {
      name: queueName,
      size: queue.size,
      pending: queue.pending,
      isPaused: queue.isPaused,
      concurrency: queue.concurrency
    };
  }

  /**
   * Get all queue statistics
   * @returns {Object} - All queue stats
   */
  getAllQueueStats() {
    const stats = {};
    
    for (const [name, queue] of this.queues) {
      stats[name] = this.getQueueStats(name);
    }
    
    return stats;
  }

  /**
   * Get active tasks
   * @returns {Array} - Array of active tasks
   */
  getActiveTasks() {
    return Array.from(this.activeTasks.values());
  }

  /**
   * Get task history
   * @param {number} limit - Number of recent tasks to return
   * @returns {Array} - Array of completed tasks
   */
  getTaskHistory(limit = 100) {
    return this.taskHistory.slice(-limit);
  }

  /**
   * Get task by ID
   * @param {string} taskId - Task ID
   * @returns {Object|null} - Task object
   */
  getTask(taskId) {
    // Check active tasks first
    const activeTask = this.activeTasks.get(taskId);
    if (activeTask) {
      return activeTask;
    }

    // Check history
    return this.taskHistory.find(task => task.id === taskId) || null;
  }

  /**
   * Cancel task by ID
   * @param {string} taskId - Task ID
   * @returns {boolean} - Success status
   */
  cancelTask(taskId) {
    const task = this.activeTasks.get(taskId);
    if (task && task.status === 'pending') {
      // Remove from queue (this is tricky with p-queue, so we mark as cancelled)
      task.status = 'cancelled';
      task.endTime = new Date();
      
      this.taskHistory.push({ ...task });
      this.activeTasks.delete(taskId);
      
      logger.addTask(task.queueName, task.taskData.account_id || 'UNKNOWN', `Task cancelled: ${taskId}`);
      return true;
    }
    
    return false;
  }

  /**
   * Generate unique task ID
   * @returns {string} - Task ID
   */
  generateTaskId() {
    return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Shutdown all queues
   */
  async shutdown() {
    logger.info('🛑 Shutting down task manager...');
    
    const shutdownPromises = [];
    
    for (const [name, queue] of this.queues) {
      logger.addTask(name, 'QUEUE', 'Shutting down queue...');
      
      // Pause queue to prevent new tasks
      queue.pause();
      
      // Wait for pending tasks to complete (with timeout)
      const shutdownPromise = Promise.race([
        queue.onIdle(),
        new Promise(resolve => setTimeout(resolve, 30000)) // 30 second timeout
      ]);
      
      shutdownPromises.push(shutdownPromise);
    }
    
    await Promise.all(shutdownPromises);
    
    // Clear all queues
    this.queues.clear();
    this.activeTasks.clear();
    
    logger.info('✅ Task manager shutdown complete');
  }
}

// Export singleton instance
export const taskManager = new TaskManager();
export default taskManager;