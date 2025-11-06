// Advanced Media Manager with FFmpeg integration
// Handles video compression, thumbnail generation, and metadata extraction

import path from 'path';
import fs from 'fs-extra';
import { spawn } from 'child_process';
import { logger } from './logger.js';
import { db } from '../db/db.js';
import { pathManager } from './pathManager.cjs';

class MediaManager {
  constructor() {
    // ✅ FIXED BUG-017: Removed hardcoded paths, will use pathManager
    this.mediaLibraryPath = null;
    this.thumbnailsPath = null;
    this.processedPath = null;
    this.supportedImageTypes = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    this.supportedVideoTypes = ['.mp4', '.mov', '.avi', '.mkv', '.webm'];
    this.maxVideoResolution = { width: 1920, height: 1080 };
    this.maxFileSize = 100 * 1024 * 1024; // 100MB
  }

  async initialize() {
    try {
      // ✅ FIXED BUG-017: Get paths from pathManager instead of hardcoding
      this.mediaLibraryPath = pathManager.get('mediaLibrary');
      this.thumbnailsPath = path.join(this.mediaLibraryPath, 'thumbnails');
      this.processedPath = path.join(this.mediaLibraryPath, 'processed');

      logger.info(`📁 Media library path: ${this.mediaLibraryPath}`);

      // Ensure media directories exist
      await fs.ensureDir(this.mediaLibraryPath);
      await fs.ensureDir(this.thumbnailsPath);
      await fs.ensureDir(this.processedPath);
      
      // Check FFmpeg availability
      const ffmpegAvailable = await this.checkFFmpegAvailability();
      if (!ffmpegAvailable) {
        logger.warn('⚠️ FFmpeg not found. Video processing will be limited.');
      }
      
      logger.info('✅ Media Manager initialized');
      return true;
    } catch (error) {
      logger.error(`❌ Failed to initialize Media Manager: ${error.message}`);
      throw error;
    }
  }

  /**
   * Process and add media file to library
   * @param {string} filePath - Path to media file
   * @param {Object} options - Processing options
   * @returns {Object} - Processing result
   */
  async addMediaFile(filePath, options = {}) {
    try {
      const {
        account_id = null,
        page_id = null,
        compress = true,
        generateThumbnail = true
      } = options;

      // Validate file exists
      if (!await fs.pathExists(filePath)) {
        return { success: false, error: 'File not found' };
      }

      // Get file info
      const fileStats = await fs.stat(filePath);
      const fileExt = path.extname(filePath).toLowerCase();
      const originalFilename = path.basename(filePath);
      
      // Check file size
      if (fileStats.size > this.maxFileSize) {
        return { 
          success: false, 
          error: `File too large: ${Math.round(fileStats.size / 1024 / 1024)}MB (max: 100MB)` 
        };
      }

      // ✅ FIXED BUG-018: Validate file type using both extension and magic numbers
      const mediaType = this.getMediaType(fileExt);
      if (!mediaType) {
        return { success: false, error: `Unsupported file type: ${fileExt}` };
      }

      // Validate actual file content using magic numbers (prevents renamed executables)
      const isValidFile = await this.validateFileSignature(filePath, mediaType);
      if (!isValidFile) {
        return {
          success: false,
          error: `File validation failed: The file does not match its extension. Possible security risk.`
        };
      }

      // Generate unique filename
      const uniqueFilename = this.generateUniqueFilename(originalFilename);
      const processedFilePath = path.join(this.processedPath, uniqueFilename);

      let mediaInfo = {
        filename: uniqueFilename,
        original_filename: originalFilename,
        filepath: processedFilePath,
        type: mediaType,
        size: fileStats.size,
        account_id,
        page_id,
        status: 'processing'
      };

      // Add to database first
      const dbResult = await this.addMediaToDatabase(mediaInfo);
      if (!dbResult.success) {
        return { success: false, error: `Database error: ${dbResult.error}` };
      }

      const mediaId = dbResult.id;

      try {
        // Process media based on type
        if (mediaType === 'video') {
          const videoResult = await this.processVideo(filePath, processedFilePath, generateThumbnail);
          if (videoResult.success) {
            mediaInfo = { ...mediaInfo, ...videoResult.metadata };
          } else {
            // Copy original if processing fails
            await fs.copy(filePath, processedFilePath);
            logger.warn(`⚠️ Video processing failed, using original: ${videoResult.error}`);
          }
        } else if (mediaType === 'image') {
          const imageResult = await this.processImage(filePath, processedFilePath, generateThumbnail);
          if (imageResult.success) {
            mediaInfo = { ...mediaInfo, ...imageResult.metadata };
          } else {
            // Copy original if processing fails
            await fs.copy(filePath, processedFilePath);
            logger.warn(`⚠️ Image processing failed, using original: ${imageResult.error}`);
          }
        } else {
          // Copy file as-is for other types
          await fs.copy(filePath, processedFilePath);
        }

        // Update database with final info
        await this.updateMediaInDatabase(mediaId, {
          ...mediaInfo,
          status: 'ready'
        });

        logger.info(`✅ Media processed: ${originalFilename} → ${uniqueFilename}`);

        return {
          success: true,
          media_id: mediaId,
          media_info: mediaInfo
        };

      } catch (processingError) {
        // Update database with error status
        await this.updateMediaInDatabase(mediaId, {
          status: 'error',
          error_message: processingError.message
        });

        throw processingError;
      }

    } catch (error) {
      logger.error(`❌ Media processing error: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process video file with FFmpeg
   * @param {string} inputPath - Input video path
   * @param {string} outputPath - Output video path
   * @param {boolean} generateThumbnail - Whether to generate thumbnail
   * @returns {Object} - Processing result
   */
  async processVideo(inputPath, outputPath, generateThumbnail = true) {
    try {
      // Get video metadata first
      const metadata = await this.getVideoMetadata(inputPath);
      
      // Determine if compression is needed
      const needsCompression = 
        metadata.width > this.maxVideoResolution.width ||
        metadata.height > this.maxVideoResolution.height ||
        metadata.bitrate > 5000000; // 5Mbps

      if (needsCompression) {
        // Compress video
        const compressionResult = await this.compressVideo(inputPath, outputPath);
        if (!compressionResult.success) {
          return compressionResult;
        }
      } else {
        // Copy original if no compression needed
        await fs.copy(inputPath, outputPath);
      }

      // Generate thumbnail
      let thumbnailPath = null;
      if (generateThumbnail) {
        const thumbnailResult = await this.generateVideoThumbnail(outputPath);
        if (thumbnailResult.success) {
          thumbnailPath = thumbnailResult.thumbnailPath;
        }
      }

      // Get final metadata
      const finalMetadata = await this.getVideoMetadata(outputPath);

      return {
        success: true,
        metadata: {
          duration: finalMetadata.duration,
          width: finalMetadata.width,
          height: finalMetadata.height,
          thumbnail_path: thumbnailPath,
          metadata: JSON.stringify(finalMetadata)
        }
      };

    } catch (error) {
      logger.error(`❌ Video processing error: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process image file
   * @param {string} inputPath - Input image path
   * @param {string} outputPath - Output image path
   * @param {boolean} generateThumbnail - Whether to generate thumbnail
   * @returns {Object} - Processing result
   */
  async processImage(inputPath, outputPath, generateThumbnail = true) {
    try {
      // Copy image (could add compression here if needed)
      await fs.copy(inputPath, outputPath);

      // Get image metadata
      const metadata = await this.getImageMetadata(outputPath);

      // Generate thumbnail
      let thumbnailPath = null;
      if (generateThumbnail) {
        const thumbnailResult = await this.generateImageThumbnail(outputPath);
        if (thumbnailResult.success) {
          thumbnailPath = thumbnailResult.thumbnailPath;
        }
      }

      return {
        success: true,
        metadata: {
          width: metadata.width,
          height: metadata.height,
          thumbnail_path: thumbnailPath,
          metadata: JSON.stringify(metadata)
        }
      };

    } catch (error) {
      logger.error(`❌ Image processing error: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Compress video using FFmpeg
   * @param {string} inputPath - Input video path
   * @param {string} outputPath - Output video path
   * @returns {Object} - Compression result
   */
  async compressVideo(inputPath, outputPath) {
    return new Promise((resolve) => {
      const ffmpegArgs = [
        '-i', inputPath,
        '-c:v', 'libx264',
        '-c:a', 'aac',
        '-crf', '23',
        '-preset', 'medium',
        '-vf', `scale='min(${this.maxVideoResolution.width},iw)':'min(${this.maxVideoResolution.height},ih)':force_original_aspect_ratio=decrease`,
        '-movflags', '+faststart',
        '-y', // Overwrite output file
        outputPath
      ];

      const ffmpeg = spawn('ffmpeg', ffmpegArgs);
      let stderr = '';

      ffmpeg.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          logger.info(`✅ Video compressed: ${path.basename(inputPath)}`);
          resolve({ success: true });
        } else {
          logger.error(`❌ Video compression failed: ${stderr}`);
          resolve({ success: false, error: `FFmpeg error: ${stderr}` });
        }
      });

      ffmpeg.on('error', (error) => {
        logger.error(`❌ FFmpeg spawn error: ${error.message}`);
        resolve({ success: false, error: error.message });
      });
    });
  }

  /**
   * Generate video thumbnail using FFmpeg
   * @param {string} videoPath - Video file path
   * @returns {Object} - Thumbnail generation result
   */
  async generateVideoThumbnail(videoPath) {
    return new Promise((resolve) => {
      const thumbnailFilename = path.basename(videoPath, path.extname(videoPath)) + '_thumb.jpg';
      const thumbnailPath = path.join(this.thumbnailsPath, thumbnailFilename);

      const ffmpegArgs = [
        '-i', videoPath,
        '-ss', '00:00:01', // Capture at 1 second
        '-vframes', '1',
        '-vf', 'scale=320:240:force_original_aspect_ratio=decrease',
        '-y',
        thumbnailPath
      ];

      const ffmpeg = spawn('ffmpeg', ffmpegArgs);
      let stderr = '';

      ffmpeg.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          logger.info(`✅ Thumbnail generated: ${thumbnailFilename}`);
          resolve({ success: true, thumbnailPath });
        } else {
          logger.error(`❌ Thumbnail generation failed: ${stderr}`);
          resolve({ success: false, error: stderr });
        }
      });

      ffmpeg.on('error', (error) => {
        resolve({ success: false, error: error.message });
      });
    });
  }

  /**
   * Generate image thumbnail
   * @param {string} imagePath - Image file path
   * @returns {Object} - Thumbnail generation result
   */
  async generateImageThumbnail(imagePath) {
    try {
      const thumbnailFilename = path.basename(imagePath, path.extname(imagePath)) + '_thumb.jpg';
      const thumbnailPath = path.join(this.thumbnailsPath, thumbnailFilename);

      // Use FFmpeg for image thumbnail generation
      return new Promise((resolve) => {
        const ffmpegArgs = [
          '-i', imagePath,
          '-vf', 'scale=320:240:force_original_aspect_ratio=decrease',
          '-y',
          thumbnailPath
        ];

        const ffmpeg = spawn('ffmpeg', ffmpegArgs);
        let stderr = '';

        ffmpeg.stderr.on('data', (data) => {
          stderr += data.toString();
        });

        ffmpeg.on('close', (code) => {
          if (code === 0) {
            resolve({ success: true, thumbnailPath });
          } else {
            resolve({ success: false, error: stderr });
          }
        });

        ffmpeg.on('error', (error) => {
          resolve({ success: false, error: error.message });
        });
      });

    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Get video metadata using FFprobe
   * @param {string} videoPath - Video file path
   * @returns {Object} - Video metadata
   */
  async getVideoMetadata(videoPath) {
    return new Promise((resolve) => {
      const ffprobeArgs = [
        '-v', 'quiet',
        '-print_format', 'json',
        '-show_format',
        '-show_streams',
        videoPath
      ];

      const ffprobe = spawn('ffprobe', ffprobeArgs);
      let stdout = '';
      let stderr = '';

      ffprobe.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      ffprobe.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      ffprobe.on('close', (code) => {
        if (code === 0) {
          try {
            const metadata = JSON.parse(stdout);
            const videoStream = metadata.streams.find(s => s.codec_type === 'video');
            
            resolve({
              duration: parseFloat(metadata.format.duration) || 0,
              width: videoStream?.width || 0,
              height: videoStream?.height || 0,
              bitrate: parseInt(metadata.format.bit_rate) || 0,
              codec: videoStream?.codec_name || 'unknown',
              fps: eval(videoStream?.r_frame_rate) || 0
            });
          } catch (parseError) {
            resolve({ duration: 0, width: 0, height: 0, bitrate: 0 });
          }
        } else {
          resolve({ duration: 0, width: 0, height: 0, bitrate: 0 });
        }
      });

      ffprobe.on('error', (error) => {
        resolve({ duration: 0, width: 0, height: 0, bitrate: 0 });
      });
    });
  }

  /**
   * Get image metadata
   * @param {string} imagePath - Image file path
   * @returns {Object} - Image metadata
   */
  async getImageMetadata(imagePath) {
    try {
      // Use FFprobe for image metadata
      return new Promise((resolve) => {
        const ffprobeArgs = [
          '-v', 'quiet',
          '-print_format', 'json',
          '-show_streams',
          imagePath
        ];

        const ffprobe = spawn('ffprobe', ffprobeArgs);
        let stdout = '';

        ffprobe.stdout.on('data', (data) => {
          stdout += data.toString();
        });

        ffprobe.on('close', (code) => {
          if (code === 0) {
            try {
              const metadata = JSON.parse(stdout);
              const imageStream = metadata.streams[0];
              
              resolve({
                width: imageStream?.width || 0,
                height: imageStream?.height || 0,
                format: imageStream?.codec_name || 'unknown'
              });
            } catch (parseError) {
              resolve({ width: 0, height: 0, format: 'unknown' });
            }
          } else {
            resolve({ width: 0, height: 0, format: 'unknown' });
          }
        });

        ffprobe.on('error', (error) => {
          resolve({ width: 0, height: 0, format: 'unknown' });
        });
      });

    } catch (error) {
      return { width: 0, height: 0, format: 'unknown' };
    }
  }

  /**
   * Add media to database
   * @param {Object} mediaInfo - Media information
   * @returns {Object} - Database result
   */
  async addMediaToDatabase(mediaInfo) {
    try {
      const stmt = db.db.prepare(`
        INSERT INTO media_library (
          filename, original_filename, filepath, type, size,
          duration, width, height, thumbnail_path, metadata,
          status, account_id, page_id
        )
        VALUES (
          @filename, @original_filename, @filepath, @type, @size,
          @duration, @width, @height, @thumbnail_path, @metadata,
          @status, @account_id, @page_id
        )
      `);

      const result = stmt.run({
        filename: mediaInfo.filename,
        original_filename: mediaInfo.original_filename,
        filepath: mediaInfo.filepath,
        type: mediaInfo.type,
        size: mediaInfo.size,
        duration: mediaInfo.duration || null,
        width: mediaInfo.width || null,
        height: mediaInfo.height || null,
        thumbnail_path: mediaInfo.thumbnail_path || null,
        metadata: mediaInfo.metadata || null,
        status: mediaInfo.status,
        account_id: mediaInfo.account_id,
        page_id: mediaInfo.page_id
      });

      return { success: true, id: result.lastInsertRowid };
    } catch (error) {
      logger.error(`❌ Failed to add media to database: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Update media in database
   * @param {number} mediaId - Media ID
   * @param {Object} updates - Updates to apply
   * @returns {Object} - Update result
   */
  async updateMediaInDatabase(mediaId, updates) {
    try {
      const allowedFields = [
        'status', 'duration', 'width', 'height', 'thumbnail_path', 
        'metadata', 'error_message', 'updated_at'
      ];

      const updateFields = [];
      const values = { id: mediaId, updated_at: new Date().toISOString() };

      for (const [key, value] of Object.entries(updates)) {
        if (allowedFields.includes(key)) {
          updateFields.push(`${key} = @${key}`);
          values[key] = value;
        }
      }

      if (updateFields.length === 0) {
        return { success: false, error: 'No valid fields to update' };
      }

      const stmt = db.db.prepare(`
        UPDATE media_library 
        SET ${updateFields.join(', ')}, updated_at = @updated_at
        WHERE id = @id
      `);

      const result = stmt.run(values);
      return { success: result.changes > 0 };
    } catch (error) {
      logger.error(`❌ Failed to update media in database: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get all media from library
   * @param {Object} filters - Filter options
   * @returns {Array} - Media items
   */
  async getMediaLibrary(filters = {}) {
    try {
      let query = `
        SELECT ml.*, a.account_name, p.page_name
        FROM media_library ml
        LEFT JOIN accounts a ON ml.account_id = a.account_id
        LEFT JOIN pages p ON ml.page_id = p.page_id
      `;

      const conditions = [];
      const params = [];

      if (filters.type) {
        conditions.push('ml.type = ?');
        params.push(filters.type);
      }

      if (filters.status) {
        conditions.push('ml.status = ?');
        params.push(filters.status);
      }

      if (filters.account_id) {
        conditions.push('ml.account_id = ?');
        params.push(filters.account_id);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY ml.created_at DESC';

      const stmt = db.db.prepare(query);
      return stmt.all(...params);
    } catch (error) {
      logger.error(`❌ Failed to get media library: ${error.message}`);
      return [];
    }
  }

  /**
   * Delete media from library
   * @param {number} mediaId - Media ID
   * @returns {Object} - Delete result
   */
  async deleteMedia(mediaId) {
    try {
      // Get media info first
      const media = await this.getMediaById(mediaId);
      if (!media) {
        return { success: false, error: 'Media not found' };
      }

      // Delete files
      if (await fs.pathExists(media.filepath)) {
        await fs.remove(media.filepath);
      }

      if (media.thumbnail_path && await fs.pathExists(media.thumbnail_path)) {
        await fs.remove(media.thumbnail_path);
      }

      // Delete from database
      const stmt = db.db.prepare('DELETE FROM media_library WHERE id = ?');
      const result = stmt.run(mediaId);

      if (result.changes > 0) {
        logger.info(`🗑️ Media deleted: ${media.original_filename}`);
        return { success: true };
      } else {
        return { success: false, error: 'Media not found in database' };
      }

    } catch (error) {
      logger.error(`❌ Failed to delete media: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get media by ID
   * @param {number} mediaId - Media ID
   * @returns {Object|null} - Media object
   */
  async getMediaById(mediaId) {
    try {
      const stmt = db.db.prepare('SELECT * FROM media_library WHERE id = ?');
      return stmt.get(mediaId);
    } catch (error) {
      logger.error(`❌ Failed to get media by ID: ${error.message}`);
      return null;
    }
  }

  /**
   * Check FFmpeg availability
   * @returns {boolean} - True if FFmpeg is available
   */
  async checkFFmpegAvailability() {
    return new Promise((resolve) => {
      const ffmpeg = spawn('ffmpeg', ['-version']);
      
      ffmpeg.on('close', (code) => {
        resolve(code === 0);
      });

      ffmpeg.on('error', () => {
        resolve(false);
      });
    });
  }

  /**
   * Determine media type from file extension
   * @param {string} extension - File extension
   * @returns {string|null} - Media type
   */
  getMediaType(extension) {
    if (this.supportedImageTypes.includes(extension)) {
      return 'image';
    } else if (this.supportedVideoTypes.includes(extension)) {
      return 'video';
    }
    return null;
  }

  /**
   * ✅ FIXED BUG-018: Validate file signature using magic numbers
   * @param {string} filePath - Path to file
   * @param {string} mediaType - Expected media type ('image' or 'video')
   * @returns {boolean} - True if file signature matches expected type
   */
  async validateFileSignature(filePath, mediaType) {
    try {
      // Read first 12 bytes of file (enough to identify most file types)
      const fileHandle = await fs.open(filePath, 'r');
      const buffer = Buffer.alloc(12);
      await fileHandle.read(buffer, 0, 12, 0);
      await fileHandle.close();

      // Define magic number signatures for supported file types
      const signatures = {
        // Image signatures
        'image': [
          { type: 'jpg', magic: [0xFF, 0xD8, 0xFF] },                    // JPEG
          { type: 'png', magic: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] }, // PNG
          { type: 'gif', magic: [0x47, 0x49, 0x46, 0x38] },              // GIF (GIF87a or GIF89a)
          { type: 'webp', magic: [0x52, 0x49, 0x46, 0x46], offset: 8, secondary: [0x57, 0x45, 0x42, 0x50] } // WebP (RIFF...WEBP)
        ],
        // Video signatures
        'video': [
          { type: 'mp4', magic: [0x66, 0x74, 0x79, 0x70], offset: 4 },   // MP4 (ftyp at offset 4)
          { type: 'avi', magic: [0x52, 0x49, 0x46, 0x46], offset: 8, secondary: [0x41, 0x56, 0x49, 0x20] }, // AVI (RIFF...AVI )
          { type: 'mov', magic: [0x66, 0x74, 0x79, 0x70, 0x71, 0x74], offset: 4 }, // MOV (ftypqt)
          { type: 'mkv', magic: [0x1A, 0x45, 0xDF, 0xA3] },              // Matroska/MKV
          { type: 'webm', magic: [0x1A, 0x45, 0xDF, 0xA3] }              // WebM (same as MKV)
        ]
      };

      // Get signatures for expected media type
      const expectedSignatures = signatures[mediaType];
      if (!expectedSignatures) {
        logger.warn(`⚠️ No signatures defined for media type: ${mediaType}`);
        return true; // Allow if no signatures defined (fallback)
      }

      // Check if file matches any expected signature
      for (const sig of expectedSignatures) {
        const offset = sig.offset || 0;
        const magic = sig.magic;
        let matches = true;

        // Check primary magic number
        for (let i = 0; i < magic.length; i++) {
          if (buffer[offset + i] !== magic[i]) {
            matches = false;
            break;
          }
        }

        // Check secondary magic number if exists (e.g., for RIFF-based formats)
        if (matches && sig.secondary) {
          const secOffset = sig.offset ? 0 : 8; // Usually at offset 8 for RIFF
          for (let i = 0; i < sig.secondary.length; i++) {
            if (buffer[secOffset + i] !== sig.secondary[i]) {
              matches = false;
              break;
            }
          }
        }

        if (matches) {
          logger.debug(`✅ File signature validated: ${sig.type}`);
          return true;
        }
      }

      // Log the actual bytes for debugging
      const hexBytes = Array.from(buffer.slice(0, 12))
        .map(b => b.toString(16).padStart(2, '0'))
        .join(' ');
      logger.warn(`⚠️ File signature mismatch. Expected: ${mediaType}, Got bytes: ${hexBytes}`);

      return false;
    } catch (error) {
      logger.error(`❌ Error validating file signature: ${error.message}`);
      // On error, fail closed for security
      return false;
    }
  }

  /**
   * Generate unique filename
   * @param {string} originalFilename - Original filename
   * @returns {string} - Unique filename
   */
  generateUniqueFilename(originalFilename) {
    const ext = path.extname(originalFilename);
    const name = path.basename(originalFilename, ext);
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 6);
    
    return `${name}_${timestamp}_${random}${ext}`;
  }

  /**
   * Get media library statistics
   * @returns {Object} - Statistics
   */
  async getStats() {
    try {
      const totalStmt = db.db.prepare('SELECT COUNT(*) as count FROM media_library');
      const imageStmt = db.db.prepare('SELECT COUNT(*) as count FROM media_library WHERE type = "image"');
      const videoStmt = db.db.prepare('SELECT COUNT(*) as count FROM media_library WHERE type = "video"');
      const sizeStmt = db.db.prepare('SELECT SUM(size) as total_size FROM media_library');

      return {
        total_files: totalStmt.get().count,
        total_images: imageStmt.get().count,
        total_videos: videoStmt.get().count,
        total_size: sizeStmt.get().total_size || 0
      };
    } catch (error) {
      logger.error(`❌ Failed to get media stats: ${error.message}`);
      return { total_files: 0, total_images: 0, total_videos: 0, total_size: 0 };
    }
  }
}

// Export singleton instance
export const mediaManager = new MediaManager();
export default mediaManager;