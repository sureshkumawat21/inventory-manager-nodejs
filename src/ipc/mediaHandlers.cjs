/**
 * Media IPC Handlers
 * 
 * Handles all media-related operations (upload, library, delete, posting).
 */

/**
 * Create media handlers with dependencies
 * 
 * @param {Object} deps - Dependencies
 * @returns {Object} Media handlers
 */
function createMediaHandlers(deps) {
  const { mediaManager, db, postScheduler, taskManager, pagePosterTask, logger, DataSanitizer } = deps;

  return {
    /**
     * Upload media file
     */
    'media-upload': async (_, mediaData) => {
      try {
        const sanitizedInput = DataSanitizer.sanitize(mediaData);
        logger.info(`📁 IPC: Uploading media file: ${sanitizedInput.filename}`);

        const result = await mediaManager.addMediaFile(sanitizedInput.filePath, {
          account_id: sanitizedInput.account_id,
          page_id: sanitizedInput.page_id
        });

        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ Media upload error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({ success: false, error: error.message });
      }
    },

    /**
     * Get media library
     */
    'media-get-library': async (_, filters) => {
      try {
        const sanitizedFilters = DataSanitizer.sanitize(filters || {});
        const mediaLibrary = await mediaManager.getMediaLibrary(sanitizedFilters);

        return DataSanitizer.sanitizeIpcResponse({
          success: true,
          media: mediaLibrary
        });
      } catch (error) {
        logger.error(`❌ Media library get error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({ success: false, error: error.message });
      }
    },

    /**
     * Delete media file
     */
    'media-delete': async (_, mediaId) => {
      try {
        const sanitizedMediaId = DataSanitizer.sanitize(mediaId);
        logger.info(`🗑️ IPC: Deleting media: ${sanitizedMediaId}`);

        const result = await mediaManager.deleteMedia(sanitizedMediaId);
        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ Media delete error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({ success: false, error: error.message });
      }
    },

    /**
     * Create post with media
     */
    'media-create-post': async (_, postData) => {
      try {
        const sanitizedInput = DataSanitizer.sanitize(postData);
        logger.info(`✍️ IPC: Creating media post for account ${sanitizedInput.account_id}`);

        // Get account and page data
        const account = await db.getAccountByIdDecrypted(sanitizedInput.account_id);
        const page = db.getPageById(sanitizedInput.page_id);

        if (!account) {
          return DataSanitizer.sanitizeIpcResponse({ success: false, error: 'Account not found' });
        }

        if (!page) {
          return DataSanitizer.sanitizeIpcResponse({ success: false, error: 'Page not found' });
        }

        // Get media files
        const mediaFiles = [];
        for (const mediaId of sanitizedInput.media_ids) {
          const media = await mediaManager.getMediaById(mediaId);
          if (media && media.status === 'ready') {
            mediaFiles.push(media.filepath);
          }
        }

        if (mediaFiles.length === 0) {
          return DataSanitizer.sanitizeIpcResponse({ success: false, error: 'No ready media files found' });
        }

        // Create task data
        const taskData = {
          account_data: account,
          task_params: {
            page_url: page.page_url || `https://facebook.com/${page.uid_page_id}`,
            post_text: sanitizedInput.caption || '',
            media_files: mediaFiles,
            post_type: sanitizedInput.post_type || 'immediate'
          }
        };

        let result;

        if (sanitizedInput.post_type === 'scheduled' && sanitizedInput.scheduled_time) {
          // Schedule the post
          result = await postScheduler.schedulePost({
            account_id: sanitizedInput.account_id,
            page_id: sanitizedInput.page_id,
            post_text: sanitizedInput.caption || '',
            media_files: mediaFiles,
            scheduled_time: sanitizedInput.scheduled_time,
            page_url: taskData.task_params.page_url
          });
        } else {
          // Post immediately
          result = await taskManager.addTask(
            'media-posting',
            async () => {
              return await pagePosterTask.run(taskData);
            },
            { account_id: sanitizedInput.account_id, media_ids: sanitizedInput.media_ids }
          );
        }

        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ Media post creation error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({ success: false, error: error.message });
      }
    },

    /**
     * Get media statistics
     */
    'media-get-stats': async () => {
      try {
        const stats = await mediaManager.getStats();
        return DataSanitizer.sanitizeIpcResponse({
          success: true,
          stats: stats
        });
      } catch (error) {
        logger.error(`❌ Media stats error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({ success: false, error: error.message });
      }
    }
  };
}

module.exports = { createMediaHandlers };
