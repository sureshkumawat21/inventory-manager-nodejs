// Scheduler Service
// Handles task scheduling and execution for posts and other automated tasks

import BaseService from './BaseService.js';
import { logger } from '../utils/logger.js';

class SchedulerService extends BaseService {
  constructor() {
    super();
    this.tableName = 'scheduled_tasks';
    this.runningTasks = new Map();
    this.taskQueue = [];
    this.isProcessing = false;
  }

  async initialize() {
    try {
      console.log('📅 Initializing Scheduler Service...');
      
      await super.initialize();
      
      // Create scheduled_tasks table if it doesn't exist
      await this.createScheduledTasksTable();
      
      // Start task processor
      this.startTaskProcessor();
      
      this.isInitialized = true;
      console.log('✅ Scheduler Service initialized successfully');
      
      return { success: true };
    } catch (error) {
      console.error(`❌ Failed to initialize Scheduler Service: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async createScheduledTasksTable() {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS scheduled_tasks (
        task_id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_type TEXT NOT NULL,
        account_id INTEGER,
        page_id INTEGER,
        post_text TEXT,
        media_ids TEXT,
        scheduled_time DATETIME NOT NULL,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        executed_at DATETIME,
        result TEXT,
        error_message TEXT,
        retry_count INTEGER DEFAULT 0,
        max_retries INTEGER DEFAULT 3,
        priority INTEGER DEFAULT 1,
        metadata TEXT,
        FOREIGN KEY (account_id) REFERENCES accounts(account_id),
        FOREIGN KEY (page_id) REFERENCES pages(page_id)
      )
    `;
    
    await this.db.run(createTableSQL);
    
    // Create indexes for better performance
    await this.db.run('CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_time ON scheduled_tasks(scheduled_time)');
    await this.db.run('CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_status ON scheduled_tasks(status)');
    await this.db.run('CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_account ON scheduled_tasks(account_id)');
  }

  async schedulePost(taskData) {
    try {
      const {
        account_id,
        page_id,
        post_text,
        media_ids = [],
        scheduled_time,
        priority = 1,
        metadata = {}
      } = taskData;

      // Validate required fields
      if (!account_id || !page_id || !scheduled_time) {
        throw new Error('Missing required fields: account_id, page_id, scheduled_time');
      }

      // Validate scheduled time is in the future
      const scheduledDate = new Date(scheduled_time);
      if (scheduledDate <= new Date()) {
        throw new Error('Scheduled time must be in the future');
      }

      const insertSQL = `
        INSERT INTO scheduled_tasks (
          task_type, account_id, page_id, post_text, media_ids,
          scheduled_time, priority, metadata
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const result = await this.db.run(insertSQL, [
        'post',
        account_id,
        page_id,
        post_text || '',
        JSON.stringify(media_ids),
        scheduled_time,
        priority,
        JSON.stringify(metadata)
      ]);

      logger.info(`📅 Post scheduled with ID: ${result.lastID}`);
      
      return {
        success: true,
        task_id: result.lastID,
        message: 'Post scheduled successfully'
      };
    } catch (error) {
      logger.error(`❌ Failed to schedule post: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async scheduleTask(taskData) {
    try {
      const {
        task_type,
        account_id,
        page_id,
        scheduled_time,
        priority = 1,
        metadata = {},
        max_retries = 3
      } = taskData;

      // Validate required fields
      if (!task_type || !scheduled_time) {
        throw new Error('Missing required fields: task_type, scheduled_time');
      }

      const insertSQL = `
        INSERT INTO scheduled_tasks (
          task_type, account_id, page_id, scheduled_time,
          priority, metadata, max_retries
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `;

      const result = await this.db.run(insertSQL, [
        task_type,
        account_id || null,
        page_id || null,
        scheduled_time,
        priority,
        JSON.stringify(metadata),
        max_retries
      ]);

      logger.info(`📅 Task scheduled with ID: ${result.lastID}`);
      
      return {
        success: true,
        task_id: result.lastID,
        message: 'Task scheduled successfully'
      };
    } catch (error) {
      logger.error(`❌ Failed to schedule task: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async listTasks(filters = {}) {
    try {
      let whereClause = 'WHERE 1=1';
      const params = [];

      if (filters.status) {
        whereClause += ' AND status = ?';
        params.push(filters.status);
      }

      if (filters.task_type) {
        whereClause += ' AND task_type = ?';
        params.push(filters.task_type);
      }

      if (filters.account_id) {
        whereClause += ' AND account_id = ?';
        params.push(filters.account_id);
      }

      if (filters.page_id) {
        whereClause += ' AND page_id = ?';
        params.push(filters.page_id);
      }

      if (filters.from_date) {
        whereClause += ' AND scheduled_time >= ?';
        params.push(filters.from_date);
      }

      if (filters.to_date) {
        whereClause += ' AND scheduled_time <= ?';
        params.push(filters.to_date);
      }

      const selectSQL = `
        SELECT 
          st.*,
          a.account_name,
          a.uid as account_uid,
          p.page_name,
          p.uid_page_id
        FROM scheduled_tasks st
        LEFT JOIN accounts a ON st.account_id = a.account_id
        LEFT JOIN pages p ON st.page_id = p.page_id
        ${whereClause}
        ORDER BY st.scheduled_time ASC
        LIMIT ${filters.limit || 100}
        OFFSET ${filters.offset || 0}
      `;

      const tasks = await this.db.all(selectSQL, params);
      
      // Parse JSON fields
      tasks.forEach(task => {
        try {
          task.media_ids = task.media_ids ? JSON.parse(task.media_ids) : [];
          task.metadata = task.metadata ? JSON.parse(task.metadata) : {};
        } catch (e) {
          task.media_ids = [];
          task.metadata = {};
        }
      });

      return tasks;
    } catch (error) {
      logger.error(`❌ Failed to list tasks: ${error.message}`);
      return [];
    }
  }

  async getTaskById(taskId) {
    try {
      const selectSQL = `
        SELECT 
          st.*,
          a.account_name,
          a.uid as account_uid,
          p.page_name,
          p.uid_page_id
        FROM scheduled_tasks st
        LEFT JOIN accounts a ON st.account_id = a.account_id
        LEFT JOIN pages p ON st.page_id = p.page_id
        WHERE st.task_id = ?
      `;

      const task = await this.db.get(selectSQL, [taskId]);
      
      if (task) {
        // Parse JSON fields
        try {
          task.media_ids = task.media_ids ? JSON.parse(task.media_ids) : [];
          task.metadata = task.metadata ? JSON.parse(task.metadata) : {};
        } catch (e) {
          task.media_ids = [];
          task.metadata = {};
        }
      }

      return task;
    } catch (error) {
      logger.error(`❌ Failed to get task: ${error.message}`);
      return null;
    }
  }

  async updateTaskStatus(taskId, status, result = null, errorMessage = null) {
    try {
      const updateSQL = `
        UPDATE scheduled_tasks 
        SET status = ?, updated_at = CURRENT_TIMESTAMP, result = ?, error_message = ?
        ${status === 'completed' || status === 'failed' ? ', executed_at = CURRENT_TIMESTAMP' : ''}
        WHERE task_id = ?
      `;

      await this.db.run(updateSQL, [
        status,
        result ? JSON.stringify(result) : null,
        errorMessage,
        taskId
      ]);

      logger.info(`📅 Task ${taskId} status updated to: ${status}`);
      
      return { success: true };
    } catch (error) {
      logger.error(`❌ Failed to update task status: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async cancelTask(taskId) {
    try {
      // Check if task is running
      if (this.runningTasks.has(taskId)) {
        // Stop the running task
        this.runningTasks.delete(taskId);
      }

      // Update status to cancelled
      await this.updateTaskStatus(taskId, 'cancelled');
      
      return { success: true, message: 'Task cancelled successfully' };
    } catch (error) {
      logger.error(`❌ Failed to cancel task: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async deleteTask(taskId) {
    try {
      // Cancel if running
      await this.cancelTask(taskId);
      
      // Delete from database
      const deleteSQL = 'DELETE FROM scheduled_tasks WHERE task_id = ?';
      await this.db.run(deleteSQL, [taskId]);
      
      logger.info(`📅 Task ${taskId} deleted`);
      
      return { success: true, message: 'Task deleted successfully' };
    } catch (error) {
      logger.error(`❌ Failed to delete task: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async runTaskNow(taskId) {
    try {
      const task = await this.getTaskById(taskId);
      if (!task) {
        throw new Error('Task not found');
      }

      if (task.status === 'running') {
        throw new Error('Task is already running');
      }

      if (task.status === 'completed') {
        throw new Error('Task is already completed');
      }

      // Update status to running
      await this.updateTaskStatus(taskId, 'running');
      
      // Execute the task
      const result = await this.executeTask(task);
      
      return result;
    } catch (error) {
      logger.error(`❌ Failed to run task now: ${error.message}`);
      await this.updateTaskStatus(taskId, 'failed', null, error.message);
      return { success: false, error: error.message };
    }
  }

  async executeTask(task) {
    try {
      this.runningTasks.set(task.task_id, task);
      
      let result;
      
      switch (task.task_type) {
        case 'post':
          result = await this.executePostTask(task);
          break;
        case 'login_test':
          result = await this.executeLoginTest(task);
          break;
        default:
          throw new Error(`Unknown task type: ${task.task_type}`);
      }

      // Update task as completed
      await this.updateTaskStatus(task.task_id, 'completed', result);
      this.runningTasks.delete(task.task_id);
      
      logger.info(`✅ Task ${task.task_id} completed successfully`);
      
      return { success: true, result };
    } catch (error) {
      // Update task as failed
      await this.updateTaskStatus(task.task_id, 'failed', null, error.message);
      this.runningTasks.delete(task.task_id);
      
      // Check if we should retry
      if (task.retry_count < task.max_retries) {
        await this.retryTask(task);
      }
      
      logger.error(`❌ Task ${task.task_id} failed: ${error.message}`);
      
      return { success: false, error: error.message };
    }
  }

  async executePostTask(task) {
    // This would integrate with the posting system
    // For now, simulate the posting process
    
    logger.info(`📝 Executing post task for page ${task.page_name}`);
    
    // Simulate posting delay
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    return {
      posted_at: new Date().toISOString(),
      post_id: `post_${Date.now()}`,
      message: 'Post published successfully'
    };
  }

  async executeLoginTest(task) {
    // This would integrate with the browser automation system
    // For now, simulate the login test
    
    logger.info(`🔐 Executing login test for account ${task.account_name}`);
    
    // Simulate login test delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    return {
      login_successful: true,
      response_time: 1500,
      message: 'Login test completed successfully'
    };
  }

  async retryTask(task) {
    try {
      // Increment retry count
      const updateSQL = `
        UPDATE scheduled_tasks 
        SET retry_count = retry_count + 1, status = 'pending', 
            scheduled_time = datetime('now', '+5 minutes')
        WHERE task_id = ?
      `;
      
      await this.db.run(updateSQL, [task.task_id]);
      
      logger.info(`🔄 Task ${task.task_id} scheduled for retry (attempt ${task.retry_count + 1})`);
    } catch (error) {
      logger.error(`❌ Failed to retry task: ${error.message}`);
    }
  }

  startTaskProcessor() {
    // Check for due tasks every 30 seconds
    setInterval(async () => {
      if (this.isProcessing) return;
      
      try {
        this.isProcessing = true;
        await this.processDueTasks();
      } catch (error) {
        logger.error(`❌ Task processor error: ${error.message}`);
      } finally {
        this.isProcessing = false;
      }
    }, 30000);
    
    logger.info('📅 Task processor started');
  }

  async processDueTasks() {
    try {
      // Get tasks that are due for execution
      const dueTasks = await this.db.all(`
        SELECT * FROM scheduled_tasks 
        WHERE status = 'pending' 
        AND scheduled_time <= datetime('now')
        ORDER BY priority DESC, scheduled_time ASC
        LIMIT 5
      `);

      for (const task of dueTasks) {
        try {
          await this.executeTask(task);
        } catch (error) {
          logger.error(`❌ Failed to execute due task ${task.task_id}: ${error.message}`);
        }
      }
    } catch (error) {
      logger.error(`❌ Failed to process due tasks: ${error.message}`);
    }
  }

  async getTaskStatistics() {
    try {
      const stats = await this.db.get(`
        SELECT 
          COUNT(*) as total_tasks,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_tasks,
          SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running_tasks,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_tasks,
          SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_tasks
        FROM scheduled_tasks
      `);

      return {
        ...stats,
        active_tasks: this.runningTasks.size,
        queue_size: this.taskQueue.length
      };
    } catch (error) {
      logger.error(`❌ Failed to get task statistics: ${error.message}`);
      return { error: error.message };
    }
  }

  async bulkDeleteTasks(taskIds, status = null) {
    try {
      let whereClause = 'task_id IN (' + taskIds.map(() => '?').join(',') + ')';
      let params = [...taskIds];
      
      if (status) {
        whereClause += ' AND status = ?';
        params.push(status);
      }

      // Cancel running tasks first
      for (const taskId of taskIds) {
        if (this.runningTasks.has(taskId)) {
          this.runningTasks.delete(taskId);
        }
      }

      const deleteSQL = `DELETE FROM scheduled_tasks WHERE ${whereClause}`;
      const result = await this.db.run(deleteSQL, params);
      
      logger.info(`📅 Bulk deleted ${result.changes} tasks`);
      
      return {
        success: true,
        deletedCount: result.changes,
        message: `${result.changes} tasks deleted successfully`
      };
    } catch (error) {
      logger.error(`❌ Failed to bulk delete tasks: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async clearCompletedTasks() {
    try {
      const deleteSQL = "DELETE FROM scheduled_tasks WHERE status IN ('completed', 'failed', 'cancelled')";
      const result = await this.db.run(deleteSQL);
      
      logger.info(`📅 Cleared ${result.changes} completed tasks`);
      
      return {
        success: true,
        deletedCount: result.changes,
        message: `${result.changes} completed tasks cleared`
      };
    } catch (error) {
      logger.error(`❌ Failed to clear completed tasks: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}

export default SchedulerService;