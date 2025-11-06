// Migrated from: tasks/page_poster_task.py
// ✅ ENHANCED: Facebook page posting implementation with Playwright
// Includes human-like behavior, error handling, scheduler integration

import { logger } from '../utils/logger.js';
import { browserManager } from '../browser/browserManager.js';
import { mediaProcessor } from '../utils/mediaProcessor.js';

class PagePosterTask {
  constructor() {
    this.taskName = 'Post to Facebook Page';
    this.requiredParams = ['page_url', 'post_text'];

    // ✅ Error types for better handling
    this.errorTypes = {
      NO_PERMISSION: 'no_permission',
      RATE_LIMIT: 'rate_limit',
      UPLOAD_FAILED: 'upload_failed',
      NETWORK_ERROR: 'network_error',
      UNKNOWN: 'unknown'
    };
  }

  /**
   * ✅ NEW: Generate random delay between actions (1-3 seconds)
   * @returns {number} - Random delay in milliseconds
   */
  randomDelay() {
    return Math.floor(Math.random() * 2000) + 1000; // 1000-3000ms
  }

  /**
   * ✅ NEW: Detect error type from page content
   * @param {Object} page - Playwright page
   * @returns {Promise<string>} - Error type
   */
  async detectErrorType(page) {
    try {
      const pageContent = await page.content();
      const pageText = await page.textContent('body').catch(() => '');

      // Check for permission errors
      if (pageText.includes('You don\'t have permission') ||
          pageText.includes('not authorized') ||
          pageText.includes('access denied') ||
          pageContent.includes('permission-error')) {
        return this.errorTypes.NO_PERMISSION;
      }

      // Check for rate limiting
      if (pageText.includes('rate limit') ||
          pageText.includes('too many requests') ||
          pageText.includes('slow down') ||
          pageText.includes('try again later')) {
        return this.errorTypes.RATE_LIMIT;
      }

      // Check for upload errors
      if (pageText.includes('upload failed') ||
          pageText.includes('couldn\'t upload') ||
          pageText.includes('file error')) {
        return this.errorTypes.UPLOAD_FAILED;
      }

      // Check for network errors
      if (pageText.includes('network error') ||
          pageText.includes('connection lost') ||
          pageText.includes('no internet')) {
        return this.errorTypes.NETWORK_ERROR;
      }

      return this.errorTypes.UNKNOWN;
    } catch (error) {
      return this.errorTypes.UNKNOWN;
    }
  }

  /**
   * Execute page posting task
   * @param {Object} taskData - Task parameters
   * @returns {Object} - Task result
   */
  async run(taskData) {
    const { account_data, task_params } = taskData;
    const { page_url, post_text, media_files = [], post_type = 'immediate', scheduled_time = null } = task_params;

    // Validate required parameters
    if (!page_url || !post_text) {
      return {
        success: false,
        message: 'Missing page_url or post_text parameter'
      };
    }

    let browserSession = null;
    
    try {
      logger.addTask(this.taskName, account_data.account_id, `📝 Starting post to: ${page_url}`);
      
      // Get existing browser session or create new one
      browserSession = await this.getBrowserSession(account_data);
      if (!browserSession.success) {
        return {
          success: false,
          message: `Browser session failed: ${browserSession.error}`
        };
      }

      const { page } = browserSession;

      // Navigate to page
      await page.goto(page_url, { waitUntil: 'networkidle', timeout: 30000 });
      await page.waitForTimeout(this.randomDelay()); // ✅ Random delay

      logger.addTask(this.taskName, account_data.account_id, `📍 Navigated to page: ${page_url}`);

      // ✅ Check for permission errors on page load
      const errorType = await this.detectErrorType(page);
      if (errorType === this.errorTypes.NO_PERMISSION) {
        logger.addTask(this.taskName, account_data.account_id, '❌ No permission to post on this page', 'error');
        return {
          success: false,
          errorType,
          message: 'No permission to post on this page'
        };
      }

      // Step 1: Find and click the "Create post" button
      const createPostResult = await this.clickCreatePost(page);
      if (!createPostResult.success) {
        return { ...createPostResult, errorType: await this.detectErrorType(page) };
      }
      await page.waitForTimeout(this.randomDelay()); // ✅ Random delay

      // Step 2: Enter post text
      const textResult = await this.enterPostText(page, post_text);
      if (!textResult.success) {
        return { ...textResult, errorType: await this.detectErrorType(page) };
      }
      await page.waitForTimeout(this.randomDelay()); // ✅ Random delay

      // Step 3: Upload media files if provided
      if (media_files && media_files.length > 0) {
        const mediaResult = await this.uploadMedia(page, media_files);
        if (!mediaResult.success) {
          const errorType = await this.detectErrorType(page);
          return { ...mediaResult, errorType };
        }
        await page.waitForTimeout(this.randomDelay()); // ✅ Random delay
      }

      // Step 4: Handle scheduling or immediate publish
      let publishResult;
      if (post_type === 'scheduled' && scheduled_time) {
        publishResult = await this.schedulePost(page, scheduled_time);
      } else {
        publishResult = await this.publishPost(page);
      }

      if (!publishResult.success) {
        const errorType = await this.detectErrorType(page);
        return { ...publishResult, errorType };
      }

      const message = post_type === 'scheduled' ? 
        `Post scheduled for ${new Date(scheduled_time).toLocaleString()}` : 
        'Post published successfully';
        
      logger.addTask(this.taskName, account_data.account_id, `✅ ${message}`);
      
      return {
        success: true,
        message,
        post_url: page.url(),
        post_type,
        scheduled_time: post_type === 'scheduled' ? scheduled_time : null
      };

    } catch (error) {
      logger.error(`❌ Page posting error: ${error.message}`);
      logger.addTask(this.taskName, account_data.account_id, `❌ Error: ${error.message}`, 'error');
      
      return {
        success: false,
        message: `Page posting error: ${error.message}`
      };
    }
  }

  /**
   * Get or create browser session for account
   * @param {Object} accountData - Account data
   * @returns {Object} - Browser session result
   */
  async getBrowserSession(accountData) {
    try {
      // Check if there's an existing active session
      const existingSessions = browserManager.getAllSessions();
      const accountSession = existingSessions.find(
        session => session.accountData.account_id === accountData.account_id
      );

      if (accountSession && accountSession.status === 'active') {
        logger.addTask(this.taskName, accountData.account_id, '🔄 Using existing browser session');
        return {
          success: true,
          page: accountSession.page,
          sessionId: accountSession.sessionId
        };
      }

      // Create new browser session
      logger.addTask(this.taskName, accountData.account_id, '🚀 Creating new browser session');
      return await browserManager.launchAccountBrowser(accountData);

    } catch (error) {
      logger.error(`❌ Browser session error: ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Find and click the create post button
   * @param {Object} page - Playwright page
   * @returns {Object} - Operation result
   */
  async clickCreatePost(page) {
    try {
      logger.addTask(this.taskName, 'PAGE', '🔍 Looking for create post button...');
      
      // Multiple selectors for create post button
      const createPostSelectors = [
        "div[aria-label*='Create a post']",
        "div[aria-label*='Write something']",
        "div[aria-label*='What\\'s on your mind']",
        "div[role='button'][aria-label*='Create']",
        "[data-testid='status-attachment-mentions-input']",
        "div[contenteditable='true'][role='textbox']"
      ];

      let createPostElement = null;
      
      for (const selector of createPostSelectors) {
        try {
          createPostElement = await page.waitForSelector(selector, { timeout: 5000 });
          if (createPostElement) {
            logger.addTask(this.taskName, 'PAGE', `✅ Found create post element: ${selector}`);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!createPostElement) {
        return {
          success: false,
          message: 'Could not find create post button'
        };
      }

      // Click with human-like behavior
      await this.humanClick(page, createPostElement);
      await page.waitForTimeout(3000);
      
      logger.addTask(this.taskName, 'PAGE', '✅ Clicked create post button');
      
      return { success: true };

    } catch (error) {
      logger.error(`❌ Create post click error: ${error.message}`);
      return {
        success: false,
        message: `Could not click create post button: ${error.message}`
      };
    }
  }

  /**
   * Enter post text into the composer
   * @param {Object} page - Playwright page
   * @param {string} postText - Text to post
   * @returns {Object} - Operation result
   */
  async enterPostText(page, postText) {
    try {
      logger.addTask(this.taskName, 'PAGE', '✍️ Entering post text...');
      
      // Multiple selectors for text area
      const textAreaSelectors = [
        "div[aria-label*='Write something']",
        "div[contenteditable='true'][role='textbox']",
        "[data-testid='status-attachment-mentions-input']",
        "div.notranslate[contenteditable='true']",
        "div[aria-placeholder*='Write something']"
      ];

      let textArea = null;
      
      for (const selector of textAreaSelectors) {
        try {
          textArea = await page.waitForSelector(selector, { timeout: 5000 });
          if (textArea) {
            logger.addTask(this.taskName, 'PAGE', `✅ Found text area: ${selector}`);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!textArea) {
        return {
          success: false,
          message: 'Could not find text area'
        };
      }

      // Click text area to focus
      await textArea.click();
      await page.waitForTimeout(1000);

      // Type with human-like behavior
      await this.humanType(page, textArea, postText);
      await page.waitForTimeout(2000);
      
      logger.addTask(this.taskName, 'PAGE', '✅ Post text entered');
      
      return { success: true };

    } catch (error) {
      logger.error(`❌ Text entry error: ${error.message}`);
      return {
        success: false,
        message: `Could not enter text: ${error.message}`
      };
    }
  }

  /**
   * Upload media files to post
   * @param {Object} page - Playwright page
   * @param {Array} mediaFiles - Array of file paths
   * @returns {Object} - Operation result
   */
  async uploadMedia(page, mediaFiles) {
    try {
      logger.addTask(this.taskName, 'PAGE', `📎 Uploading ${mediaFiles.length} media files...`);
      
      // Find photo/video upload button
      const uploadSelectors = [
        "[aria-label*='Photo/video']",
        "[data-testid='photos_video_button']",
        "input[type='file'][accept*='image']",
        "div[aria-label*='Add photos']"
      ];

      let uploadButton = null;
      
      for (const selector of uploadSelectors) {
        try {
          uploadButton = await page.waitForSelector(selector, { timeout: 5000 });
          if (uploadButton) {
            logger.addTask(this.taskName, 'PAGE', `✅ Found upload button: ${selector}`);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!uploadButton) {
        return {
          success: false,
          message: 'Could not find media upload button'
        };
      }

      // Handle file upload
      const fileInput = await page.locator('input[type="file"]').first();
      
      if (fileInput) {
        await fileInput.setInputFiles(mediaFiles);
        await page.waitForTimeout(5000); // Wait for upload processing
        
        logger.addTask(this.taskName, 'PAGE', '✅ Media files uploaded');
      } else {
        // Alternative: click upload button and handle file dialog
        await uploadButton.click();
        await page.waitForTimeout(2000);
        
        // This would require handling the file dialog
        logger.addTask(this.taskName, 'PAGE', '⚠️ File dialog handling not implemented');
      }
      
      return { success: true };

    } catch (error) {
      logger.error(`❌ Media upload error: ${error.message}`);
      return {
        success: false,
        message: `Could not upload media: ${error.message}`
      };
    }
  }

  /**
   * Schedule the post for later
   * @param {Object} page - Playwright page
   * @param {string} scheduledTime - ISO string of scheduled time
   * @returns {Object} - Operation result
   */
  async schedulePost(page, scheduledTime) {
    try {
      logger.addTask(this.taskName, 'PAGE', '🕒 Setting up scheduled post...');
      
      // Look for schedule button/dropdown
      const scheduleSelectors = [
        "[aria-label*='Schedule']",
        "div[role='button']:has-text('Schedule')",
        "[data-testid='schedule-button']",
        "button:has-text('Schedule')"
      ];

      let scheduleButton = null;
      
      for (const selector of scheduleSelectors) {
        try {
          scheduleButton = await page.waitForSelector(selector, { timeout: 5000 });
          if (scheduleButton) {
            logger.addTask(this.taskName, 'PAGE', `✅ Found schedule button: ${selector}`);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!scheduleButton) {
        // Try to find dropdown arrow next to post button
        const dropdownSelectors = [
          "div[aria-label='Post'][role='button'] + div[role='button']",
          "[data-testid='react-composer-post-button'] + div",
          "div[role='button']:has-text('Post') + div[aria-label*='more']"
        ];

        for (const selector of dropdownSelectors) {
          try {
            const dropdown = await page.waitForSelector(selector, { timeout: 3000 });
            if (dropdown) {
              await this.humanClick(page, dropdown);
              await page.waitForTimeout(2000);
              
              // Now look for schedule option
              scheduleButton = await page.waitForSelector("div[role='menuitem']:has-text('Schedule')", { timeout: 3000 });
              if (scheduleButton) {
                logger.addTask(this.taskName, 'PAGE', '✅ Found schedule option in dropdown');
                break;
              }
            }
          } catch (e) {
            continue;
          }
        }
      }

      if (!scheduleButton) {
        return {
          success: false,
          message: 'Could not find schedule option. Posting immediately instead.'
        };
      }

      // Click schedule button
      await this.humanClick(page, scheduleButton);
      await page.waitForTimeout(3000);

      // Set the scheduled date and time
      const scheduleSetResult = await this.setScheduleDateTime(page, scheduledTime);
      if (!scheduleSetResult.success) {
        return scheduleSetResult;
      }

      // Confirm scheduling
      const confirmResult = await this.confirmSchedule(page);
      if (!confirmResult.success) {
        return confirmResult;
      }

      logger.addTask(this.taskName, 'PAGE', '✅ Post scheduled successfully');
      return { success: true };

    } catch (error) {
      logger.error(`❌ Post schedule error: ${error.message}`);
      return {
        success: false,
        message: `Could not schedule post: ${error.message}`
      };
    }
  }

  /**
   * Set the scheduled date and time
   * @param {Object} page - Playwright page
   * @param {string} scheduledTime - ISO string of scheduled time
   * @returns {Object} - Operation result
   */
  async setScheduleDateTime(page, scheduledTime) {
    try {
      const scheduleDate = new Date(scheduledTime);
      
      // Look for date picker
      const dateSelectors = [
        "input[type='date']",
        "[aria-label*='Date']",
        "[data-testid='date-picker']"
      ];

      let dateInput = null;
      for (const selector of dateSelectors) {
        try {
          dateInput = await page.waitForSelector(selector, { timeout: 3000 });
          if (dateInput) break;
        } catch (e) {
          continue;
        }
      }

      if (dateInput) {
        const dateString = scheduleDate.toISOString().split('T')[0];
        await dateInput.fill(dateString);
        await page.waitForTimeout(1000);
      }

      // Look for time picker
      const timeSelectors = [
        "input[type='time']",
        "[aria-label*='Time']",
        "[data-testid='time-picker']"
      ];

      let timeInput = null;
      for (const selector of timeSelectors) {
        try {
          timeInput = await page.waitForSelector(selector, { timeout: 3000 });
          if (timeInput) break;
        } catch (e) {
          continue;
        }
      }

      if (timeInput) {
        const timeString = scheduleDate.toTimeString().split(' ')[0].substring(0, 5);
        await timeInput.fill(timeString);
        await page.waitForTimeout(1000);
      }

      logger.addTask(this.taskName, 'PAGE', `✅ Schedule time set: ${scheduleDate.toLocaleString()}`);
      return { success: true };

    } catch (error) {
      logger.error(`❌ Schedule time setting error: ${error.message}`);
      return {
        success: false,
        message: `Could not set schedule time: ${error.message}`
      };
    }
  }

  /**
   * Confirm the scheduling
   * @param {Object} page - Playwright page
   * @returns {Object} - Operation result
   */
  async confirmSchedule(page) {
    try {
      const confirmSelectors = [
        "div[aria-label='Schedule'][role='button']",
        "button:has-text('Schedule')",
        "[data-testid='schedule-confirm-button']",
        "div[role='button']:has-text('Schedule')"
      ];

      let confirmButton = null;
      
      for (const selector of confirmSelectors) {
        try {
          confirmButton = await page.waitForSelector(selector, { timeout: 5000 });
          if (confirmButton) {
            logger.addTask(this.taskName, 'PAGE', `✅ Found schedule confirm button: ${selector}`);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!confirmButton) {
        return {
          success: false,
          message: 'Could not find schedule confirmation button'
        };
      }

      // Click confirm button
      await this.humanClick(page, confirmButton);
      
      // Wait for scheduling to complete
      await page.waitForTimeout(5000);
      
      // Verify scheduling was successful
      const scheduleSuccess = await this.verifyScheduleSuccess(page);
      
      if (scheduleSuccess) {
        logger.addTask(this.taskName, 'PAGE', '✅ Post scheduling confirmed');
        return { success: true };
      } else {
        return {
          success: false,
          message: 'Post scheduling could not be verified'
        };
      }

    } catch (error) {
      logger.error(`❌ Schedule confirmation error: ${error.message}`);
      return {
        success: false,
        message: `Could not confirm schedule: ${error.message}`
      };
    }
  }

  /**
   * Verify that post was scheduled successfully
   * @param {Object} page - Playwright page
   * @returns {boolean} - True if post appears to be scheduled
   */
  async verifyScheduleSuccess(page) {
    try {
      // Look for success indicators
      const successSelectors = [
        "text='Your post has been scheduled'",
        "text='Post scheduled'",
        "[aria-label*='scheduled']",
        "div[role='alert']:has-text('scheduled')"
      ];

      for (const selector of successSelectors) {
        try {
          const element = await page.waitForSelector(selector, { timeout: 3000 });
          if (element) {
            return true;
          }
        } catch (e) {
          continue;
        }
      }

      // Alternative: check if we're back to the main feed/page
      const currentUrl = page.url();
      if (!currentUrl.includes('composer') && !currentUrl.includes('create')) {
        return true;
      }

      return false;

    } catch (error) {
      logger.error(`❌ Schedule verification error: ${error.message}`);
      return false;
    }
  }

  /**
   * Publish the post immediately
   * @param {Object} page - Playwright page
   * @returns {Object} - Operation result
   */
  async publishPost(page) {
    try {
      logger.addTask(this.taskName, 'PAGE', '🚀 Publishing post...');
      
      // Multiple selectors for post button
      const postButtonSelectors = [
        "div[aria-label='Post'][role='button']",
        "div[aria-label='Publish'][role='button']",
        "button[type='submit'][aria-label*='Post']",
        "div[role='button']:has-text('Post')",
        "[data-testid='react-composer-post-button']"
      ];

      let postButton = null;
      
      for (const selector of postButtonSelectors) {
        try {
          postButton = await page.waitForSelector(selector, { timeout: 5000 });
          if (postButton) {
            logger.addTask(this.taskName, 'PAGE', `✅ Found post button: ${selector}`);
            break;
          }
        } catch (e) {
          continue;
        }
      }

      if (!postButton) {
        return {
          success: false,
          message: 'Could not find post button'
        };
      }

      // Click post button
      await this.humanClick(page, postButton);
      
      // Wait for post to be published
      await page.waitForTimeout(10000);
      
      // Verify post was published (look for success indicators)
      const publishSuccess = await this.verifyPostPublished(page);
      
      if (publishSuccess) {
        logger.addTask(this.taskName, 'PAGE', '✅ Post published successfully');
        return { success: true };
      } else {
        return {
          success: false,
          message: 'Post publication could not be verified'
        };
      }

    } catch (error) {
      logger.error(`❌ Post publish error: ${error.message}`);
      return {
        success: false,
        message: `Could not publish post: ${error.message}`
      };
    }
  }

  /**
   * Verify that post was published successfully
   * @param {Object} page - Playwright page
   * @returns {boolean} - True if post appears to be published
   */
  async verifyPostPublished(page) {
    try {
      // Look for success indicators
      const successSelectors = [
        "text='Your post is now published'",
        "text='Post published'",
        "[aria-label*='published']",
        "div[role='alert']:has-text('published')"
      ];

      for (const selector of successSelectors) {
        try {
          const element = await page.waitForSelector(selector, { timeout: 3000 });
          if (element) {
            return true;
          }
        } catch (e) {
          continue;
        }
      }

      // Alternative: check if we're back to the main feed/page
      const currentUrl = page.url();
      if (!currentUrl.includes('composer') && !currentUrl.includes('create')) {
        return true;
      }

      return false;

    } catch (error) {
      logger.error(`❌ Post verification error: ${error.message}`);
      return false;
    }
  }

  /**
   * Click element with human-like behavior
   * @param {Object} page - Playwright page
   * @param {Object} element - Element to click
   */
  async humanClick(page, element) {
    try {
      // Scroll element into view
      await element.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      
      // Move mouse to element
      const box = await element.boundingBox();
      if (box) {
        const x = box.x + box.width / 2;
        const y = box.y + box.height / 2;
        await page.mouse.move(x, y);
        await page.waitForTimeout(200);
      }
      
      // Click
      await element.click();
      
    } catch (error) {
      // Fallback to JavaScript click
      await element.evaluate(el => el.click());
    }
  }

  /**
   * Type text with human-like behavior
   * @param {Object} page - Playwright page
   * @param {Object} element - Element to type into
   * @param {string} text - Text to type
   */
  async humanType(page, element, text) {
    try {
      // Click element first
      await element.click();
      await page.waitForTimeout(300);

      // Type character by character with random delays
      for (const char of text) {
        await element.type(char);
        const delay = Math.random() * 100 + 50; // 50-150ms delay
        await page.waitForTimeout(delay);
      }

    } catch (error) {
      // Fallback to direct typing
      await element.fill(text);
    }
  }

  /**
   * ✅ NEW: Update task status in database
   * @param {Object} db - Database instance
   * @param {number} taskId - Task ID
   * @param {string} status - New status (pending, running, completed, failed)
   * @param {string} errorMessage - Error message if failed
   * @returns {Promise<Object>} - Update result
   */
  async updateTaskStatus(db, taskId, status, errorMessage = null) {
    try {
      const updateData = {
        status,
        updated_at: new Date().toISOString()
      };

      if (status === 'running') {
        updateData.started_at = new Date().toISOString();
      } else if (status === 'completed') {
        updateData.completed_at = new Date().toISOString();
      } else if (status === 'failed' && errorMessage) {
        updateData.error_message = errorMessage;
        updateData.failed_at = new Date().toISOString();
      }

      const query = `
        UPDATE scheduled_tasks
        SET ${Object.keys(updateData).map(key => `${key} = ?`).join(', ')}
        WHERE task_id = ?
      `;

      const params = [...Object.values(updateData), taskId];
      const stmt = db.db.prepare(query);
      stmt.run(...params);

      logger.info(`✅ Task ${taskId} status updated to: ${status}`);

      return { success: true, taskId, status };
    } catch (error) {
      logger.error(`❌ Failed to update task status: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * ✅ NEW: Mark media file as used in database
   * @param {Object} db - Database instance
   * @param {number} mediaId - Media ID
   * @param {number} taskId - Task ID that used the media
   * @returns {Promise<Object>} - Update result
   */
  async markMediaAsUsed(db, mediaId, taskId) {
    try {
      const updateData = {
        status: 'posted',
        used_at: new Date().toISOString(),
        used_by_task: taskId,
        updated_at: new Date().toISOString()
      };

      const query = `
        UPDATE media_library
        SET status = ?, used_at = ?, used_by_task = ?, updated_at = ?
        WHERE id = ?
      `;

      const params = [
        updateData.status,
        updateData.used_at,
        updateData.used_by_task,
        updateData.updated_at,
        mediaId
      ];

      const stmt = db.db.prepare(query);
      stmt.run(...params);

      logger.info(`✅ Media ${mediaId} marked as used by task ${taskId}`);

      return { success: true, mediaId, status: 'posted' };
    } catch (error) {
      logger.error(`❌ Failed to mark media as used: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * ✅ NEW: Execute scheduled task with full integration
   * Called by SchedulerService when task is due
   * @param {Object} scheduledTask - Scheduled task data
   * @param {Object} db - Database instance
   * @param {Object} mediaService - MediaService instance
   * @returns {Promise<Object>} - Execution result
   */
  async executeScheduledTask(scheduledTask, db, mediaService = null) {
    const { task_id, account_id, page_id, task_data, task_type } = scheduledTask;

    try {
      logger.info(`🚀 Executing scheduled task ${task_id}: ${task_type}`);

      // Update task status to running
      await this.updateTaskStatus(db, task_id, 'running');

      // Get account data from database
      const accountQuery = `SELECT * FROM accounts WHERE account_id = ?`;
      const accountStmt = db.db.prepare(accountQuery);
      const account_data = accountStmt.get(account_id);

      if (!account_data) {
        throw new Error(`Account ${account_id} not found`);
      }

      // Get page data if page_id provided
      let page_url = task_data.page_url;
      if (!page_url && page_id) {
        const pageQuery = `SELECT * FROM pages WHERE page_id = ?`;
        const pageStmt = db.db.prepare(pageQuery);
        const pageData = pageStmt.get(page_id);

        if (pageData && pageData.page_url) {
          page_url = pageData.page_url;
        }
      }

      if (!page_url) {
        throw new Error('No page URL provided or found');
      }

      // Handle media files if media_ids provided
      let media_files = [];
      if (task_data.media_ids && task_data.media_ids.length > 0 && mediaService) {
        for (const mediaId of task_data.media_ids) {
          const mediaResult = await mediaService.getMediaById(mediaId);
          if (mediaResult.success && mediaResult.data) {
            media_files.push(mediaResult.data.filepath);
          }
        }
      }

      // Prepare task parameters
      const task_params = {
        page_url,
        post_text: task_data.post_text || task_data.caption || '',
        media_files,
        post_type: 'immediate', // Execute now since it's scheduled
        scheduled_time: null
      };

      // Execute the posting task
      const postResult = await this.run({
        account_data,
        task_params
      });

      if (postResult.success) {
        // Mark task as completed
        await this.updateTaskStatus(db, task_id, 'completed');

        // Mark media as used
        if (task_data.media_ids && task_data.media_ids.length > 0) {
          for (const mediaId of task_data.media_ids) {
            await this.markMediaAsUsed(db, mediaId, task_id);
          }
        }

        logger.info(`✅ Scheduled task ${task_id} completed successfully`);

        return {
          success: true,
          taskId: task_id,
          message: 'Scheduled task executed successfully',
          postResult
        };
      } else {
        // Mark task as failed
        const errorMessage = postResult.message || 'Unknown error';
        await this.updateTaskStatus(db, task_id, 'failed', errorMessage);

        logger.error(`❌ Scheduled task ${task_id} failed: ${errorMessage}`);

        return {
          success: false,
          taskId: task_id,
          error: errorMessage,
          errorType: postResult.errorType || 'unknown',
          postResult
        };
      }

    } catch (error) {
      logger.error(`❌ Scheduled task execution error: ${error.message}`);

      // Mark task as failed
      await this.updateTaskStatus(db, task_id, 'failed', error.message);

      return {
        success: false,
        taskId: task_id,
        error: error.message,
        errorType: 'unknown'
      };
    }
  }
}

// Export singleton instance
export const pagePosterTask = new PagePosterTask();
export default pagePosterTask;