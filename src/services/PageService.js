// Page Service
// Handles all page-related operations with Python feature parity

import BaseService from './BaseService.js';
import { logger } from '../utils/logger.js';
import { isEmpty } = require('../utils/validators.cjs');
import fs from 'fs-extra';
import path from 'path';

class PageService extends BaseService {
  constructor() {
    super('pages', 'page_id');
    this.requiredFields = ['page_name', 'linked_account_id'];
    this.searchFields = ['page_name', 'uid_page_id', 'category'];
    this.mediaTypes = ['video', 'reels', 'photo'];
  }

  // Data validation specific to pages
  async validateData(data, id = null) {
    const errors = [];

    // Check required fields using utility
    for (const field of this.requiredFields) {
      if (isEmpty(data[field])) {
        errors.push(`${field} is required`);
      }
    }

    // Validate linked account exists
    if (data.linked_account_id) {
      try {
        const accountStmt = this.db.db.prepare(`
          SELECT account_id FROM accounts 
          WHERE account_id = ? AND is_deleted = 0
        `);
        const account = accountStmt.get(data.linked_account_id);
        
        if (!account) {
          errors.push(`Linked account with ID ${data.linked_account_id} not found`);
        }
      } catch (error) {
        logger.warn(`⚠️ Failed to validate linked account: ${error.message}`);
      }
    }

    // Validate UID uniqueness if provided
    if (data.uid_page_id) {
      try {
        let query = `SELECT page_id FROM pages WHERE uid_page_id = ? AND is_deleted = 0`;
        const params = [data.uid_page_id];
        
        if (id) {
          query += ` AND page_id != ?`;
          params.push(id);
        }

        const stmt = this.db.db.prepare(query);
        const existing = stmt.get(...params);
        
        if (existing) {
          errors.push(`Page UID '${data.uid_page_id}' already exists`);
        }
      } catch (error) {
        logger.warn(`⚠️ Failed to validate page UID uniqueness: ${error.message}`);
      }
    }

    // Validate status
    const validStatuses = ['active', 'inactive', 'suspended', 'pending'];
    if (data.status && !validStatuses.includes(data.status)) {
      errors.push(`Invalid status. Must be one of: ${validStatuses.join(', ')}`);
    }

    // Validate posts per day values
    for (const mediaType of this.mediaTypes) {
      const field = `${mediaType}_posts_per_day`;
      if (data[field] !== undefined) {
        const value = parseInt(data[field]);
        if (isNaN(value) || value < 0 || value > 50) {
          errors.push(`${field} must be a number between 0 and 50`);
        }
      }
    }

    // Validate date ranges
    for (const mediaType of this.mediaTypes) {
      const startField = `${mediaType}_start_date`;
      const endField = `${mediaType}_end_date`;
      
      if (data[startField] && data[endField]) {
        const startDate = new Date(data[startField]);
        const endDate = new Date(data[endField]);
        
        if (startDate >= endDate) {
          errors.push(`${startField} must be before ${endField}`);
        }
      }
    }

    // Validate media folders if provided
    for (const mediaType of this.mediaTypes) {
      const folderField = `${mediaType}_folder`;
      if (data[folderField]) {
        const folderPath = data[folderField];
        if (!path.isAbsolute(folderPath)) {
          errors.push(`${folderField} must be an absolute path`);
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Process data for storage
  async processDataForStorage(data) {
    const processedData = { ...data };

    // Set default values
    processedData.status = processedData.status || 'active';
    processedData.is_deleted = 0;
    processedData.note = processedData.note || '';

    // Set default posts per day
    for (const mediaType of this.mediaTypes) {
      const field = `${mediaType}_posts_per_day`;
      if (processedData[field] === undefined) {
        processedData[field] = mediaType === 'reels' ? 2 : 1;
      }
    }

    // Set default enabled status
    for (const mediaType of this.mediaTypes) {
      const field = `${mediaType}_enabled`;
      if (processedData[field] === undefined) {
        processedData[field] = 1;
      }
    }

    // Set default status for each media type
    for (const mediaType of this.mediaTypes) {
      const field = `${mediaType}_status`;
      if (!processedData[field]) {
        processedData[field] = 'active';
      }
    }

    return processedData;
  }

  // Get pages with admin account information
  async getAllWithAdmins() {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      const stmt = this.db.db.prepare(`
        SELECT p.*, a.account_name as admin_name, a.profile_id as admin_profile_id
        FROM pages p
        LEFT JOIN accounts a ON p.linked_account_id = a.account_id
        WHERE p.is_deleted = 0
        ORDER BY p.page_id
      `);

      const results = stmt.all();

      const duration = Date.now() - startTime;
      logger.addPerf('PageService.getAllWithAdmins', duration, `${results.length} pages`);

      return results;
    } catch (error) {
      logger.error(`❌ Failed to get pages with admins: ${error.message}`);
      throw error;
    }
  }

  // Get pages by linked account
  async getByAccount(accountId) {
    return await this.getAll({ linked_account_id: accountId });
  }

  // Get pages by category
  async getByCategory(category) {
    return await this.getAll({ category });
  }

  // Get pages by status
  async getByStatus(status) {
    return await this.getAll({ status });
  }

  // Link page to additional admin accounts
  async addPageAdmin(pageId, accountId, isPrimary = false) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      // Verify page exists
      const page = await this.getById(pageId);
      if (!page) {
        throw new Error(`Page ${pageId} not found`);
      }

      // Verify account exists
      const accountStmt = this.db.db.prepare(`
        SELECT account_id FROM accounts 
        WHERE account_id = ? AND is_deleted = 0
      `);
      const account = accountStmt.get(accountId);
      
      if (!account) {
        throw new Error(`Account ${accountId} not found`);
      }

      // Check if relationship already exists
      const existingStmt = this.db.db.prepare(`
        SELECT id FROM page_admins 
        WHERE page_id = ? AND account_id = ?
      `);
      const existing = existingStmt.get(pageId, accountId);
      
      if (existing) {
        throw new Error(`Account ${accountId} is already an admin of page ${pageId}`);
      }

      // If setting as primary, remove primary status from others
      if (isPrimary) {
        const updatePrimaryStmt = this.db.db.prepare(`
          UPDATE page_admins 
          SET is_primary = 0 
          WHERE page_id = ?
        `);
        updatePrimaryStmt.run(pageId);
      }

      // Add page admin relationship
      const insertStmt = this.db.db.prepare(`
        INSERT INTO page_admins (page_id, account_id, is_primary, added_date)
        VALUES (?, ?, ?, ?)
      `);

      const result = insertStmt.run(pageId, accountId, isPrimary ? 1 : 0, new Date().toISOString());

      const duration = Date.now() - startTime;
      logger.addPerf('PageService.addPageAdmin', duration, `Page: ${pageId}, Account: ${accountId}`);

      // Log audit event
      await this.db.logAuditEvent('add_page_admin', 'page_admins', result.lastInsertRowid, null, {
        page_id: pageId,
        account_id: accountId,
        is_primary: isPrimary
      });

      logger.info(`✅ Page admin added: Page ${pageId}, Account ${accountId}, Primary: ${isPrimary}`);
      return { success: true, id: result.lastInsertRowid };
    } catch (error) {
      logger.error(`❌ Failed to add page admin: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Remove page admin
  async removePageAdmin(pageId, accountId) {
    await this.ensureInitialized();
    
    try {
      const startTime = Date.now();
      
      const stmt = this.db.db.prepare(`
        DELETE FROM page_admins 
        WHERE page_id = ? AND account_id = ?
      `);

      const result = stmt.run(pageId, accountId);

      if (result.changes === 0) {
        throw new Error(`Page admin relationship not found: Page ${pageId}, Account ${accountId}`);
      }

      const duration = Date.now() - startTime;
      logger.addPerf('PageService.removePageAdmin', duration, `Page: ${pageId}, Account: ${accountId}`);

      // Log audit event
      await this.db.logAuditEvent('remove_page_admin', 'page_admins', null, {
        page_id: pageId,
        account_id: accountId
      }, null);

      logger.info(`✅ Page admin removed: Page ${pageId}, Account ${accountId}`);
      return { success: true };
    } catch (error) {
      logger.error(`❌ Failed to remove page admin: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Get page admins
  async getPageAdmins(pageId) {
    await this.ensureInitialized();
    
    try {
      const stmt = this.db.db.prepare(`
        SELECT pa.*, a.account_name, a.profile_id
        FROM page_admins pa
        JOIN accounts a ON pa.account_id = a.account_id
        WHERE pa.page_id = ? AND a.is_deleted = 0
        ORDER BY pa.is_primary DESC, pa.added_date ASC
      `);

      return stmt.all(pageId);
    } catch (error) {
      logger.error(`❌ Failed to get page admins: ${error.message}`);
      throw error;
    }
  }

  // Update media schedule for a page
  async updateMediaSchedule(pageId, mediaType, scheduleData) {
    await this.ensureInitialized();
    
    try {
      if (!this.mediaTypes.includes(mediaType)) {
        throw new Error(`Invalid media type: ${mediaType}`);
      }

      const updateData = {};
      
      // Map schedule data to database fields
      if (scheduleData.startDate) {
        updateData[`${mediaType}_start_date`] = scheduleData.startDate;
      }
      
      if (scheduleData.endDate) {
        updateData[`${mediaType}_end_date`] = scheduleData.endDate;
      }
      
      if (scheduleData.postsPerDay !== undefined) {
        updateData[`${mediaType}_posts_per_day`] = scheduleData.postsPerDay;
      }
      
      if (scheduleData.folder) {
        updateData[`${mediaType}_folder`] = scheduleData.folder;
      }
      
      if (scheduleData.enabled !== undefined) {
        updateData[`${mediaType}_enabled`] = scheduleData.enabled ? 1 : 0;
      }
      
      if (scheduleData.status) {
        updateData[`${mediaType}_status`] = scheduleData.status;
      }

      const result = await this.update(pageId, updateData);
      
      if (result.success) {
        logger.info(`✅ Media schedule updated: Page ${pageId}, Type: ${mediaType}`);
      }
      
      return result;
    } catch (error) {
      logger.error(`❌ Failed to update media schedule: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Get media schedule for a page
  async getMediaSchedule(pageId) {
    await this.ensureInitialized();
    
    try {
      const page = await this.getById(pageId);
      if (!page) {
        throw new Error(`Page ${pageId} not found`);
      }

      const schedule = {};
      
      for (const mediaType of this.mediaTypes) {
        schedule[mediaType] = {
          startDate: page[`${mediaType}_start_date`],
          endDate: page[`${mediaType}_end_date`],
          postsPerDay: page[`${mediaType}_posts_per_day`] || 1,
          folder: page[`${mediaType}_folder`],
          enabled: page[`${mediaType}_enabled`] === 1,
          status: page[`${mediaType}_status`] || 'active'
        };
      }

      return schedule;
    } catch (error) {
      logger.error(`❌ Failed to get media schedule: ${error.message}`);
      throw error;
    }
  }

  // Validate media folders
  async validateMediaFolders(pageId) {
    await this.ensureInitialized();
    
    try {
      const page = await this.getById(pageId);
      if (!page) {
        throw new Error(`Page ${pageId} not found`);
      }

      const validation = {
        pageId,
        folders: {},
        isValid: true,
        errors: []
      };

      for (const mediaType of this.mediaTypes) {
        const folderPath = page[`${mediaType}_folder`];
        const folderValidation = {
          path: folderPath,
          exists: false,
          readable: false,
          fileCount: 0,
          supportedFiles: 0,
          errors: []
        };

        if (folderPath) {
          try {
            // Check if folder exists
            if (await fs.pathExists(folderPath)) {
              folderValidation.exists = true;
              
              // Check if readable
              try {
                await fs.access(folderPath, fs.constants.R_OK);
                folderValidation.readable = true;
                
                // Count files
                const files = await fs.readdir(folderPath);
                folderValidation.fileCount = files.length;
                
                // Count supported files
                const supportedExtensions = this.getSupportedExtensions(mediaType);
                folderValidation.supportedFiles = files.filter(file => {
                  const ext = path.extname(file).toLowerCase();
                  return supportedExtensions.includes(ext);
                }).length;
                
              } catch (accessError) {
                folderValidation.errors.push('Folder is not readable');
                validation.isValid = false;
              }
            } else {
              folderValidation.errors.push('Folder does not exist');
              validation.isValid = false;
            }
          } catch (error) {
            folderValidation.errors.push(`Validation error: ${error.message}`);
            validation.isValid = false;
          }
        }

        validation.folders[mediaType] = folderValidation;
      }

      return validation;
    } catch (error) {
      logger.error(`❌ Failed to validate media folders: ${error.message}`);
      throw error;
    }
  }

  // Get supported file extensions by media type
  getSupportedExtensions(mediaType) {
    const extensions = {
      video: ['.mp4', '.avi', '.mov', '.mkv', '.wmv', '.flv', '.webm'],
      reels: ['.mp4', '.mov', '.webm'],
      photo: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp']
    };
    
    return extensions[mediaType] || [];
  }

  // Calculate posting schedule
  async calculatePostingSchedule(pageId, mediaType, dateRange = 7) {
    await this.ensureInitialized();
    
    try {
      const schedule = await this.getMediaSchedule(pageId);
      const mediaSchedule = schedule[mediaType];
      
      if (!mediaSchedule.enabled || !mediaSchedule.startDate || !mediaSchedule.endDate) {
        return {
          pageId,
          mediaType,
          schedule: [],
          totalPosts: 0,
          message: 'Media type not configured or disabled'
        };
      }

      const startDate = new Date(mediaSchedule.startDate);
      const endDate = new Date(mediaSchedule.endDate);
      const postsPerDay = mediaSchedule.postsPerDay;
      
      const scheduleItems = [];
      const currentDate = new Date(Math.max(startDate.getTime(), Date.now()));
      const limitDate = new Date(currentDate.getTime() + (dateRange * 24 * 60 * 60 * 1000));
      const actualEndDate = new Date(Math.min(endDate.getTime(), limitDate.getTime()));

      let postCount = 0;
      const date = new Date(currentDate);
      
      while (date <= actualEndDate) {
        for (let i = 0; i < postsPerDay; i++) {
          const postTime = new Date(date);
          // Distribute posts throughout the day
          const hourOffset = Math.floor((24 / postsPerDay) * i);
          const minuteOffset = Math.floor(Math.random() * 60);
          postTime.setHours(hourOffset, minuteOffset, 0, 0);
          
          scheduleItems.push({
            scheduledTime: postTime.toISOString(),
            mediaType,
            postNumber: postCount + 1,
            dayNumber: Math.floor((date.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1
          });
          
          postCount++;
        }
        
        date.setDate(date.getDate() + 1);
      }

      return {
        pageId,
        mediaType,
        schedule: scheduleItems,
        totalPosts: postCount,
        dateRange: {
          start: currentDate.toISOString(),
          end: actualEndDate.toISOString()
        },
        postsPerDay
      };
    } catch (error) {
      logger.error(`❌ Failed to calculate posting schedule: ${error.message}`);
      throw error;
    }
  }

  // Get page statistics
  async getPageStatistics() {
    await this.ensureInitialized();
    
    try {
      const baseStats = await this.getStatistics();
      
      // Get status distribution
      const statusStmt = this.db.db.prepare(`
        SELECT status, COUNT(*) as count 
        FROM pages 
        WHERE is_deleted = 0 
        GROUP BY status
      `);
      const statusDistribution = statusStmt.all();

      // Get category distribution
      const categoryStmt = this.db.db.prepare(`
        SELECT category, COUNT(*) as count 
        FROM pages 
        WHERE is_deleted = 0 AND category IS NOT NULL 
        GROUP BY category
      `);
      const categoryDistribution = categoryStmt.all();

      // Get media type enablement
      const mediaStats = {};
      for (const mediaType of this.mediaTypes) {
        const enabledStmt = this.db.db.prepare(`
          SELECT COUNT(*) as count 
          FROM pages 
          WHERE is_deleted = 0 AND ${mediaType}_enabled = 1
        `);
        mediaStats[`${mediaType}_enabled`] = enabledStmt.get().count;
      }

      // Get pages with schedules
      const scheduledStmt = this.db.db.prepare(`
        SELECT COUNT(*) as count 
        FROM pages 
        WHERE is_deleted = 0 AND (
          video_start_date IS NOT NULL OR 
          reels_start_date IS NOT NULL OR 
          photo_start_date IS NOT NULL
        )
      `);
      const scheduledPages = scheduledStmt.get().count;

      return {
        ...baseStats,
        statusDistribution,
        categoryDistribution,
        mediaStats,
        scheduledPages,
        unscheduledPages: baseStats.active - scheduledPages
      };
    } catch (error) {
      logger.error(`❌ Failed to get page statistics: ${error.message}`);
      throw error;
    }
  }

  // Search pages
  async searchPages(searchTerm) {
    return await this.search(searchTerm, this.searchFields);
  }

  // Bulk operations
  async bulkUpdateStatus(pageIds, status) {
    const validStatuses = ['active', 'inactive', 'suspended', 'pending'];
    if (!validStatuses.includes(status)) {
      throw new Error(`Invalid status: ${status}`);
    }

    const updates = pageIds.map(id => ({
      id,
      data: { status }
    }));

    return await this.bulkUpdate(updates);
  }

  async bulkUpdateCategory(pageIds, category) {
    const updates = pageIds.map(id => ({
      id,
      data: { category }
    }));

    return await this.bulkUpdate(updates);
  }

  async bulkLinkToAccount(pageIds, accountId) {
    // Verify account exists
    const accountStmt = this.db.db.prepare(`
      SELECT account_id FROM accounts 
      WHERE account_id = ? AND is_deleted = 0
    `);
    const account = accountStmt.get(accountId);
    
    if (!account) {
      throw new Error(`Account ${accountId} not found`);
    }

    const updates = pageIds.map(id => ({
      id,
      data: { linked_account_id: accountId }
    }));

    return await this.bulkUpdate(updates);
  }
}

export { PageService };
export default PageService;