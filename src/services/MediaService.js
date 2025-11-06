// Media Service
// Handles all media-related operations with Python feature parity

import BaseService from './BaseService.js';
import fs from 'fs-extra';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { mediaProcessor } from '../utils/mediaProcessor.js';

// Simple logger for MediaService to avoid circular dependencies
const mediaLogger = {
  info: (msg) => console.log(`ℹ️ [MediaService] ${msg}`),
  warn: (msg) => console.log(`⚠️ [MediaService] ${msg}`),
  error: (msg) => console.log(`❌ [MediaService] ${msg}`),
  addMedia: (event, filename, details) => console.log(`📁 [MediaService] ${event}: ${filename} ${details}`)
};

class MediaService extends BaseService {
  constructor() {
    super('media_library', 'id');
    this.requiredFields = ['filename', 'original_filename', 'filepath', 'type', 'size'];
    this.searchFields = ['filename', 'original_filename', 'type'];
    this.supportedFormats = {
      image: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'],
      video: ['.mp4', '.mov', '.avi', '.mkv', '.wmv', '.flv', '.webm']
    };
    this.maxFileSize = 4 * 1024 * 1024 * 1024; // 4GB
    this.mediaDirectory = null;
    this.validStatuses = ['uploaded', 'processing', 'processed', 'ready', 'failed', 'posted'];
  }

  async initialize() {
    try {
      await super.initialize();

      // Set up media directory
      this.mediaDirectory = path.join(process.cwd(), 'media');
      await fs.ensureDir(this.mediaDirectory);

      // Create subdirectories
      await fs.ensureDir(path.join(this.mediaDirectory, 'images'));
      await fs.ensureDir(path.join(this.mediaDirectory, 'videos'));
      await fs.ensureDir(path.join(this.mediaDirectory, 'thumbnails'));

      // ✅ Initialize mediaProcessor for video compression
      await mediaProcessor.initialize();

      mediaLogger.addMedia('init', '', `Media directory initialized: ${this.mediaDirectory}`);
      return { success: true, data: { mediaDirectory: this.mediaDirectory } };
    } catch (error) {
      mediaLogger.error(`Failed to initialize MediaService: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Data validation specific to media
  async validateData(data, id = null) {
    const errors = [];

    try {
      // Check required fields
      for (const field of this.requiredFields) {
        if (!data[field]) {
          errors.push(`${field} is required`);
        }
      }

      // Validate file type
      if (data.type && !['image', 'video'].includes(data.type)) {
        errors.push('Type must be either "image" or "video"');
      }

      // Validate file size
      if (data.size && data.size > this.maxFileSize) {
        errors.push(`File size exceeds maximum limit of ${this.maxFileSize / (1024 * 1024 * 1024)}GB`);
      }

      // Validate file extension
      if (data.filename && data.type) {
        const ext = path.extname(data.filename).toLowerCase();
        const supportedExts = this.supportedFormats[data.type];
        
        if (!supportedExts.includes(ext)) {
          errors.push(`Unsupported file extension for ${data.type}: ${ext}`);
        }
      }

      // Validate status
      if (data.status && !this.validStatuses.includes(data.status)) {
        errors.push(`Invalid status. Must be one of: ${this.validStatuses.join(', ')}`);
      }

      // Validate file path exists if provided
      if (data.filepath && !await fs.pathExists(data.filepath)) {
        errors.push(`File does not exist at path: ${data.filepath}`);
      }

      return {
        isValid: errors.length === 0,
        errors
      };
    } catch (error) {
      mediaLogger.error(`Media validation error: ${error.message}`);
      return {
        isValid: false,
        errors: [`Validation error: ${error.message}`]
      };
    }
  }

  // Process data for storage
  async processDataForStorage(data) {
    const processedData = { ...data };

    // Set default values
    processedData.status = processedData.status || 'uploaded';
    processedData.created_at = processedData.created_at || new Date().toISOString();
    processedData.updated_at = new Date().toISOString();

    // Generate unique filename if not provided
    if (!processedData.filename && processedData.original_filename) {
      const ext = path.extname(processedData.original_filename);
      processedData.filename = `${uuidv4()}${ext}`;
    }

    return processedData;
  }

  // Process result for display (sanitization)
  processResult(result) {
    if (!result) return null;

    try {
      // Basic sanitization - remove sensitive paths, etc.
      const sanitized = { ...result };
      
      // Parse metadata if it's a string
      if (sanitized.metadata && typeof sanitized.metadata === 'string') {
        try {
          sanitized.metadata = JSON.parse(sanitized.metadata);
        } catch (parseError) {
          mediaLogger.warn(`Failed to parse metadata for media ${result.id}: ${parseError.message}`);
          sanitized.metadata = {};
        }
      }

      return sanitized;
    } catch (error) {
      mediaLogger.warn(`Failed to process media result: ${error.message}`);
      return result;
    }
  }

  // Upload media file
  async uploadMedia(filePath, metadata = {}) {
    try {
      await this.ensureInitialized();
      const startTime = Date.now();
      
      mediaLogger.addMedia('upload_start', path.basename(filePath), `Starting upload from: ${filePath}`);

      // Validate file exists
      if (!await fs.pathExists(filePath)) {
        const error = `File not found: ${filePath}`;
        mediaLogger.error(error);
        return { success: false, error };
      }

      // Get file stats
      const stats = await fs.stat(filePath);
      const originalFilename = path.basename(filePath);
      const ext = path.extname(originalFilename).toLowerCase();
      
      // Determine file type
      const type = this.getFileType(ext);
      if (!type) {
        const error = `Unsupported file type: ${ext}`;
        mediaLogger.error(error);
        return { success: false, error };
      }

      // Validate file size
      if (stats.size > this.maxFileSize) {
        const error = `File size ${stats.size} exceeds maximum limit of ${this.maxFileSize}`;
        mediaLogger.error(error);
        return { success: false, error };
      }

      // Generate unique filename and destination path
      const filename = `${uuidv4()}${ext}`;
      const subDir = type === 'image' ? 'images' : 'videos';
      const destinationPath = path.join(this.mediaDirectory, subDir, filename);

      // Copy file to media directory
      await fs.copy(filePath, destinationPath);
      mediaLogger.addMedia('file_copied', filename, `Copied to: ${destinationPath}`);

      // ✅ NEW: Auto-compress videos if needed (>100MB)
      let finalPath = destinationPath;
      let compressed = false;
      let compressionInfo = null;

      if (type === 'video') {
        mediaLogger.addMedia('compression_check', filename, 'Checking if video needs compression...');

        const compressionResult = await mediaProcessor.autoCompressVideo(destinationPath);

        if (compressionResult.success && compressionResult.compressed) {
          finalPath = compressionResult.usePath;
          compressed = true;
          compressionInfo = {
            originalSize: compressionResult.originalSize,
            compressedSize: compressionResult.compressedSize,
            compressionRatio: compressionResult.compressionRatio
          };

          mediaLogger.addMedia('video_compressed', filename,
            `${compressionResult.originalSize.toFixed(2)}MB → ${compressionResult.compressedSize.toFixed(2)}MB (${compressionResult.compressionRatio}% saved)`);
        } else {
          mediaLogger.addMedia('compression_skipped', filename, compressionResult.message || 'No compression needed');
        }
      }

      // Extract metadata from final path (original or compressed)
      const extractedMetadata = await this.extractMetadata(finalPath, type);

      // Get final file stats
      const finalStats = await fs.stat(finalPath);

      // Create media record
      const mediaData = {
        filename,
        original_filename: originalFilename,
        filepath: finalPath, // ✅ Use compressed path if available
        type,
        size: finalStats.size, // ✅ Use compressed size if available
        width: extractedMetadata.width || null,
        height: extractedMetadata.height || null,
        duration: extractedMetadata.duration || null,
        metadata: JSON.stringify({
          ...extractedMetadata,
          compressed, // ✅ Track if video was compressed
          compressionInfo // ✅ Store compression details
        }),
        account_id: metadata.account_id || null,
        page_id: metadata.page_id || null,
        status: 'uploaded'
      };

      const result = await this.create(mediaData);

      if (result.success) {
        // Generate thumbnail asynchronously
        this.generateThumbnail(result.id).catch(error => {
          mediaLogger.warn(`Thumbnail generation failed for media ${result.id}: ${error.message}`);
        });
        
        const duration = Date.now() - startTime;
        mediaLogger.addMedia('upload_complete', filename, `Upload completed in ${duration}ms`);
        
        return { 
          success: true, 
          data: this.processResult({ ...mediaData, id: result.id }),
          uploadTime: duration
        };
      } else {
        // Clean up file if database insert failed
        try {
          await fs.remove(destinationPath);
        } catch (cleanupError) {
          mediaLogger.warn(`Failed to cleanup file after database error: ${cleanupError.message}`);
        }
        
        mediaLogger.error(`Failed to create media record: ${result.error}`);
        return { success: false, error: result.error };
      }
    } catch (error) {
      mediaLogger.error(`Failed to upload media: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Get media by ID
  async getMediaById(id) {
    try {
      await this.ensureInitialized();
      const startTime = Date.now();
      
      const media = await this.getById(id);
      
      const duration = Date.now() - startTime;
      
      if (media) {
        return { success: true, data: this.processResult(media) };
      } else {
        return { success: false, error: `Media with ID ${id} not found` };
      }
    } catch (error) {
      mediaLogger.error(`Failed to get media by ID ${id}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // List media with filters
  async listMedia(filterOptions = {}) {
    try {
      await this.ensureInitialized();
      const startTime = Date.now();
      
      mediaLogger.addMedia('list_start', '', `Listing media with filters: ${JSON.stringify(filterOptions)}`);

      let query = `
        SELECT ml.*, a.account_name, p.page_name
        FROM media_library ml
        LEFT JOIN accounts a ON ml.account_id = a.account_id
        LEFT JOIN pages p ON ml.page_id = p.page_id
        WHERE 1=1
      `;
      
      const params = [];

      // Apply filters
      if (filterOptions.type) {
        query += ` AND ml.type = ?`;
        params.push(filterOptions.type);
      }

      if (filterOptions.status) {
        query += ` AND ml.status = ?`;
        params.push(filterOptions.status);
      }

      if (filterOptions.account_id) {
        query += ` AND ml.account_id = ?`;
        params.push(filterOptions.account_id);
      }

      if (filterOptions.page_id) {
        query += ` AND ml.page_id = ?`;
        params.push(filterOptions.page_id);
      }

      if (filterOptions.search) {
        query += ` AND (ml.filename LIKE ? OR ml.original_filename LIKE ?)`;
        params.push(`%${filterOptions.search}%`, `%${filterOptions.search}%`);
      }

      if (filterOptions.dateFrom) {
        query += ` AND ml.created_at >= ?`;
        params.push(filterOptions.dateFrom);
      }

      if (filterOptions.dateTo) {
        query += ` AND ml.created_at <= ?`;
        params.push(filterOptions.dateTo);
      }

      // Add ordering
      const orderBy = filterOptions.orderBy || 'created_at';
      const orderDirection = filterOptions.orderDirection || 'DESC';
      query += ` ORDER BY ml.${orderBy} ${orderDirection}`;

      // Add pagination
      if (filterOptions.limit) {
        query += ` LIMIT ?`;
        params.push(filterOptions.limit);
        
        if (filterOptions.offset) {
          query += ` OFFSET ?`;
          params.push(filterOptions.offset);
        }
      }

      const stmt = this.db.db.prepare(query);
      const results = stmt.all(...params);

      // Process results
      const processedResults = results.map(media => this.processResult(media));

      const duration = Date.now() - startTime;
      mediaLogger.addMedia('list_complete', '', `Found ${results.length} media items`);

      return { 
        success: true, 
        data: processedResults,
        count: results.length,
        filters: filterOptions
      };
    } catch (error) {
      mediaLogger.error(`Failed to list media: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Delete media
  async deleteMedia(id, softDelete = true) {
    try {
      await this.ensureInitialized();
      const startTime = Date.now();
      
      mediaLogger.addMedia('delete_start', '', `Deleting media ID: ${id}, soft: ${softDelete}`);

      const media = await this.getById(id);
      if (!media) {
        const error = `Media with ID ${id} not found`;
        mediaLogger.error(error);
        return { success: false, error };
      }

      let result;
      
      if (softDelete) {
        // Soft delete - move to recycle bin
        result = await this.delete(id, false);
      } else {
        // Hard delete - remove files and database record
        try {
          // Delete physical files
          if (await fs.pathExists(media.filepath)) {
            await fs.remove(media.filepath);
            mediaLogger.addMedia('file_deleted', media.filename, `Removed file: ${media.filepath}`);
          }
          
          if (media.thumbnail_path && await fs.pathExists(media.thumbnail_path)) {
            await fs.remove(media.thumbnail_path);
            mediaLogger.addMedia('thumbnail_deleted', media.filename, `Removed thumbnail: ${media.thumbnail_path}`);
          }
        } catch (fileError) {
          mediaLogger.warn(`Failed to delete media files: ${fileError.message}`);
        }

        // Delete database record
        result = await this.delete(id, true);
      }

      if (result.success) {
        const duration = Date.now() - startTime;
        mediaLogger.addMedia('delete_complete', media.filename, `Deleted successfully (soft: ${softDelete})`);
        
        return { 
          success: true, 
          data: { id, softDelete, filename: media.filename },
          deleteTime: duration
        };
      } else {
        mediaLogger.error(`Failed to delete media: ${result.error}`);
        return { success: false, error: result.error };
      }
    } catch (error) {
      mediaLogger.error(`Failed to delete media ID ${id}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Restore media from recycle bin
  async restoreMedia(id) {
    try {
      await this.ensureInitialized();
      const startTime = Date.now();
      
      mediaLogger.addMedia('restore_start', '', `Restoring media ID: ${id}`);

      // Find in recycle bin
      const recycleBinContents = await this.db.getRecycleBinContents('media_library');
      const recycleBinItem = recycleBinContents.find(item => item.record_id === id);
      
      if (!recycleBinItem) {
        const error = `Media with ID ${id} not found in recycle bin`;
        mediaLogger.error(error);
        return { success: false, error };
      }

      // Restore from recycle bin
      const result = await this.db.restoreFromRecycleBin(recycleBinItem.id);
      
      if (result.success) {
        const duration = Date.now() - startTime;
        mediaLogger.addMedia('restore_complete', '', `Media ID ${id} restored successfully`);
        
        return { 
          success: true, 
          data: { id, restored: true },
          restoreTime: duration
        };
      } else {
        mediaLogger.error(`Failed to restore media: ${result.error}`);
        return { success: false, error: result.error };
      }
    } catch (error) {
      mediaLogger.error(`Failed to restore media ID ${id}: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Update media status
  async updateStatus(id, status, errorMessage = null) {
    try {
      await this.ensureInitialized();
      
      if (!this.validStatuses.includes(status)) {
        const error = `Invalid status: ${status}. Must be one of: ${this.validStatuses.join(', ')}`;
        mediaLogger.error(error);
        return { success: false, error };
      }

      const updateData = { 
        status,
        updated_at: new Date().toISOString()
      };

      if (errorMessage) {
        updateData.error_message = errorMessage;
      }

      const result = await this.update(id, updateData);
      
      if (result.success) {
        mediaLogger.addMedia('status_update', '', `Media ${id}: ${status}`);
        return { 
          success: true, 
          data: { id, status, errorMessage },
          updated_at: updateData.updated_at
        };
      } else {
        mediaLogger.error(`Failed to update media status: ${result.error}`);
        return { success: false, error: result.error };
      }
    } catch (error) {
      mediaLogger.error(`Failed to update media status: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Generate thumbnail for media
  async generateThumbnail(mediaId) {
    try {
      const media = await this.getById(mediaId);
      if (!media) {
        throw new Error(`Media ${mediaId} not found`);
      }

      const thumbnailDir = path.join(this.mediaDirectory, 'thumbnails');
      const thumbnailFilename = `thumb_${media.filename}.jpg`;
      const thumbnailPath = path.join(thumbnailDir, thumbnailFilename);

      // For images, copy as thumbnail (in production, you'd resize with sharp)
      if (media.type === 'image') {
        await fs.copy(media.filepath, thumbnailPath);
      } else {
        // For videos, create placeholder (in production, you'd use ffmpeg)
        const placeholderPath = path.join(process.cwd(), 'assets', 'video-placeholder.jpg');
        if (await fs.pathExists(placeholderPath)) {
          await fs.copy(placeholderPath, thumbnailPath);
        } else {
          // Create a simple placeholder file
          await fs.writeFile(thumbnailPath, Buffer.from('placeholder'));
        }
      }

      // Update media record with thumbnail path
      await this.update(mediaId, { thumbnail_path: thumbnailPath });

      mediaLogger.addMedia('thumbnail', media.filename, `Generated: ${thumbnailFilename}`);
      return { success: true, thumbnailPath };
    } catch (error) {
      mediaLogger.error(`Failed to generate thumbnail: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // ✅ ENHANCED: Extract metadata from media file using FFmpeg
  async extractMetadata(filepath, type) {
    try {
      const metadata = {
        filesize: (await fs.stat(filepath)).size,
        created: new Date().toISOString(),
        format: path.extname(filepath).toLowerCase()
      };

      // ✅ Use mediaProcessor to get actual media info
      try {
        const mediaInfo = await mediaProcessor.getMediaInfo(filepath);

        if (mediaInfo && mediaInfo.streams) {
          // Find video stream
          const videoStream = mediaInfo.streams.find(s => s.type === 'video');
          if (videoStream) {
            metadata.width = videoStream.width;
            metadata.height = videoStream.height;
            metadata.fps = videoStream.fps;
            metadata.codec = videoStream.codec;
            metadata.bitrate = videoStream.bitrate;
          }

          // Get duration from format
          if (mediaInfo.duration) {
            metadata.duration = mediaInfo.duration;
          }

          // Get format details
          if (mediaInfo.format) {
            metadata.formatName = mediaInfo.format;
          }

          if (mediaInfo.bitrate) {
            metadata.overallBitrate = mediaInfo.bitrate;
          }
        }
      } catch (ffmpegError) {
        mediaLogger.warn(`FFmpeg metadata extraction failed, using basic info: ${ffmpegError.message}`);

        // Fallback to basic metadata
        if (type === 'image') {
          metadata.width = null;
          metadata.height = null;
          metadata.colorSpace = 'unknown';
        } else if (type === 'video') {
          metadata.width = null;
          metadata.height = null;
          metadata.duration = null;
          metadata.fps = null;
          metadata.bitrate = null;
          metadata.codec = 'unknown';
        }
      }

      return metadata;
    } catch (error) {
      mediaLogger.warn(`Failed to extract metadata: ${error.message}`);
      return { error: error.message };
    }
  }

  // Get file type from extension
  getFileType(extension) {
    const ext = extension.toLowerCase();
    
    if (this.supportedFormats.image.includes(ext)) {
      return 'image';
    } else if (this.supportedFormats.video.includes(ext)) {
      return 'video';
    }
    
    return null;
  }

  // Validate supported formats
  validateFileFormat(filename) {
    const ext = path.extname(filename).toLowerCase();
    const allSupportedFormats = [
      ...this.supportedFormats.image,
      ...this.supportedFormats.video
    ];
    
    return {
      isSupported: allSupportedFormats.includes(ext),
      extension: ext,
      type: this.getFileType(ext)
    };
  }

  // Schedule media for posting
  async scheduleMediaPosting(mediaId, scheduleData) {
    try {
      await this.ensureInitialized();
      
      const media = await this.getById(mediaId);
      if (!media) {
        const error = `Media with ID ${mediaId} not found`;
        mediaLogger.error(error);
        return { success: false, error };
      }

      // Create scheduled task for media posting
      const taskData = {
        task_id: uuidv4(),
        account_id: scheduleData.account_id,
        page_id: scheduleData.page_id,
        task_type: 'media_post',
        task_data: {
          media_id: mediaId,
          caption: scheduleData.caption || '',
          post_type: scheduleData.post_type || 'feed'
        },
        scheduled_time: scheduleData.scheduled_time,
        status: 'pending'
      };

      const taskResult = await this.db.addScheduledTask(taskData);
      
      if (taskResult.success) {
        // Update media status to ready for posting
        await this.updateStatus(mediaId, 'ready');
        
        mediaLogger.addMedia('scheduled', media.filename, `Scheduled for: ${scheduleData.scheduled_time}`);
        
        return {
          success: true,
          data: {
            mediaId,
            taskId: taskData.task_id,
            scheduledTime: scheduleData.scheduled_time
          }
        };
      } else {
        mediaLogger.error(`Failed to schedule media posting: ${taskResult.error}`);
        return { success: false, error: taskResult.error };
      }
    } catch (error) {
      mediaLogger.error(`Failed to schedule media posting: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}

export { MediaService };
export default MediaService;