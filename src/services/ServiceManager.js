// Service Manager
// Coordinates all service instances and provides unified access

import AccountService from './AccountService.js';
import PageService from './PageService.js';
import MediaService from './MediaService.js';
import SchedulerService from './SchedulerService.js';
import { logger } from '../utils/logger.js';

class ServiceManager {
  constructor() {
    this.services = {};
    this.isInitialized = false;
  }

  async initialize() {
    try {
      if (this.isInitialized) {
        return { success: true };
      }

      console.log('🔧 Initializing Service Manager...');
      
      // Initialize all services
      this.services.account = new AccountService();
      this.services.page = new PageService();
      this.services.media = new MediaService();
      this.services.scheduler = new SchedulerService();
      
      // Initialize each service
      await this.services.account.initialize();
      await this.services.page.initialize();
      await this.services.media.initialize();
      await this.services.scheduler.initialize();
      
      this.isInitialized = true;
      console.log('✅ Service Manager initialized successfully');
      
      return { success: true };
    } catch (error) {
      console.error(`❌ Failed to initialize Service Manager: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Account Service Methods
  async createAccount(accountData) {
    try {
      return await this.services.account.create(accountData);
    } catch (error) {
      console.error(`❌ Failed to create account: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async updateAccount(accountId, accountData) {
    try {
      return await this.services.account.update(accountId, accountData);
    } catch (error) {
      console.error(`❌ Failed to update account: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async deleteAccount(accountId, hardDelete = false) {
    try {
      return await this.services.account.delete(accountId, hardDelete);
    } catch (error) {
      console.error(`❌ Failed to delete account: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async getAllAccounts(filters = {}) {
    try {
      return await this.services.account.getAll(filters);
    } catch (error) {
      console.error(`❌ Failed to get accounts: ${error.message}`);
      return [];
    }
  }

  async getAccountById(accountId) {
    try {
      return await this.services.account.getById(accountId);
    } catch (error) {
      console.error(`❌ Failed to get account: ${error.message}`);
      return null;
    }
  }

  async searchAccounts(searchTerm) {
    try {
      return await this.services.account.searchAccounts(searchTerm);
    } catch (error) {
      console.error(`❌ Failed to search accounts: ${error.message}`);
      return [];
    }
  }

  async bulkDeleteAccounts(accountIds, hardDelete = false) {
    try {
      return await this.services.account.bulkDelete(accountIds, hardDelete);
    } catch (error) {
      console.error(`❌ Failed to bulk delete accounts: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Page Service Methods
  async createPage(pageData) {
    try {
      return await this.services.page.create(pageData);
    } catch (error) {
      console.error(`❌ Failed to create page: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async updatePage(pageId, pageData) {
    try {
      return await this.services.page.update(pageId, pageData);
    } catch (error) {
      console.error(`❌ Failed to update page: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async deletePage(pageId, hardDelete = false) {
    try {
      return await this.services.page.delete(pageId, hardDelete);
    } catch (error) {
      console.error(`❌ Failed to delete page: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async getAllPages(filters = {}) {
    try {
      return await this.services.page.getAll(filters);
    } catch (error) {
      console.error(`❌ Failed to get pages: ${error.message}`);
      return [];
    }
  }

  async getPageById(pageId) {
    try {
      return await this.services.page.getById(pageId);
    } catch (error) {
      console.error(`❌ Failed to get page: ${error.message}`);
      return null;
    }
  }

  async searchPages(searchTerm) {
    try {
      return await this.services.page.searchPages(searchTerm);
    } catch (error) {
      console.error(`❌ Failed to search pages: ${error.message}`);
      return [];
    }
  }

  async bulkDeletePages(pageIds, hardDelete = false) {
    try {
      return await this.services.page.bulkDelete(pageIds, hardDelete);
    } catch (error) {
      console.error(`❌ Failed to bulk delete pages: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Media Service Methods
  async uploadMedia(filePath, metadata = {}) {
    try {
      return await this.services.media.uploadMedia(filePath, metadata);
    } catch (error) {
      console.error(`❌ Failed to upload media: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async getMediaById(mediaId) {
    try {
      return await this.services.media.getMediaById(mediaId);
    } catch (error) {
      console.error(`❌ Failed to get media: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async listMedia(filterOptions = {}) {
    try {
      return await this.services.media.listMedia(filterOptions);
    } catch (error) {
      console.error(`❌ Failed to list media: ${error.message}`);
      return { success: false, error: error.message, data: [] };
    }
  }

  async deleteMedia(mediaId, softDelete = true) {
    try {
      return await this.services.media.deleteMedia(mediaId, softDelete);
    } catch (error) {
      console.error(`❌ Failed to delete media: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async restoreMedia(mediaId) {
    try {
      return await this.services.media.restoreMedia(mediaId);
    } catch (error) {
      console.error(`❌ Failed to restore media: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  validateFileFormat(filename) {
    try {
      return this.services.media.validateFileFormat(filename);
    } catch (error) {
      console.error(`❌ Failed to validate file format: ${error.message}`);
      return { isSupported: false, error: error.message };
    }
  }

  // Scheduler Service Methods
  async schedulePost(taskData) {
    try {
      return await this.services.scheduler.schedulePost(taskData);
    } catch (error) {
      console.error(`❌ Failed to schedule post: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async scheduleTask(taskData) {
    try {
      return await this.services.scheduler.scheduleTask(taskData);
    } catch (error) {
      console.error(`❌ Failed to schedule task: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async listTasks(filters = {}) {
    try {
      return await this.services.scheduler.listTasks(filters);
    } catch (error) {
      console.error(`❌ Failed to list tasks: ${error.message}`);
      return [];
    }
  }

  async getTaskById(taskId) {
    try {
      return await this.services.scheduler.getTaskById(taskId);
    } catch (error) {
      console.error(`❌ Failed to get task: ${error.message}`);
      return null;
    }
  }

  async runTaskNow(taskId) {
    try {
      return await this.services.scheduler.runTaskNow(taskId);
    } catch (error) {
      console.error(`❌ Failed to run task: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async cancelTask(taskId) {
    try {
      return await this.services.scheduler.cancelTask(taskId);
    } catch (error) {
      console.error(`❌ Failed to cancel task: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async deleteTask(taskId) {
    try {
      return await this.services.scheduler.deleteTask(taskId);
    } catch (error) {
      console.error(`❌ Failed to delete task: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Statistics Methods
  async getAccountStatistics() {
    try {
      return await this.services.account.getAccountStatistics();
    } catch (error) {
      console.error(`❌ Failed to get account statistics: ${error.message}`);
      return { error: error.message };
    }
  }

  async getPageStatistics() {
    try {
      return await this.services.page.getPageStatistics();
    } catch (error) {
      console.error(`❌ Failed to get page statistics: ${error.message}`);
      return { error: error.message };
    }
  }

  async getMediaStatistics() {
    try {
      return await this.services.media.getMediaStatistics();
    } catch (error) {
      console.error(`❌ Failed to get media statistics: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async getTaskStatistics() {
    try {
      return await this.services.scheduler.getTaskStatistics();
    } catch (error) {
      console.error(`❌ Failed to get task statistics: ${error.message}`);
      return { error: error.message };
    }
  }

  // Service Health Check
  async healthCheck() {
    const health = {
      serviceManager: true,
      services: {}
    };

    try {
      // Check each service
      for (const [name, service] of Object.entries(this.services)) {
        try {
          health.services[name] = service.isInitialized || false;
        } catch (error) {
          health.services[name] = false;
        }
      }

      return health;
    } catch (error) {
      console.error(`❌ Health check failed: ${error.message}`);
      return { serviceManager: false, error: error.message };
    }
  }
}

// Create singleton instance
const serviceManager = new ServiceManager();

export { ServiceManager, serviceManager };
export default serviceManager;