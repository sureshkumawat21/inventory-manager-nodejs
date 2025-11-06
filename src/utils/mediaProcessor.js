// Advanced Media Processing Utility with FFmpeg Integration
// Handles video compression, thumbnail generation, and metadata extraction
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';
import ffprobePath from 'ffprobe-static';
import path from 'path';
import fs from 'fs-extra';
import { EventEmitter } from 'events';
import { logger } from './logger.js';
import { pathManager } from './pathManager.cjs';

// ✅ Set FFmpeg binary paths from static packages
ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath.path);

class MediaProcessor extends EventEmitter {
  constructor() {
    super();
    this.supportedFormats = {
      image: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'],
      video: ['.mp4', '.avi', '.mov', '.mkv', '.wmv', '.flv', '.webm'],
      audio: ['.mp3', '.wav', '.aac', '.ogg', '.m4a']
    };
    this.maxVideoResolution = '1920x1080';
    this.videoCodec = 'libx264';
    this.audioCodec = 'aac';
    this.videoBitrate = '2000k';
    this.audioBitrate = '128k';
    this.maxFileSizeMB = 100; // Target max file size for Facebook
    this.compressedDir = null; // Will be set in initialize()
  }

  /**
   * Initialize media processor with paths
   */
  async initialize() {
    try {
      const mediaLibraryPath = pathManager.get('mediaLibrary');
      this.compressedDir = path.join(mediaLibraryPath, 'compressed');
      await fs.ensureDir(this.compressedDir);
      logger.info('✅ MediaProcessor initialized with compressed directory:', this.compressedDir);
    } catch (error) {
      logger.error('❌ MediaProcessor initialization failed:', error.message);
      throw error;
    }
  }

  /**
   * Process media file for Facebook posting
   * @param {string} inputPath - Path to input media file
   * @param {string} outputDir - Directory for processed files
   * @returns {Object} - Processing result with metadata
   */
  async processMedia(inputPath, outputDir) {
    try {
      logger.info(`🎬 Processing media: ${path.basename(inputPath)}`);
      
      // Ensure output directory exists
      await fs.ensureDir(outputDir);
      
      const fileInfo = await this.getMediaInfo(inputPath);
      const mediaType = this.getMediaType(inputPath);
      
      let result = {
        success: true,
        originalPath: inputPath,
        mediaType,
        fileInfo,
        processedFiles: {}
      };

      switch (mediaType) {
        case 'image':
          result = await this.processImage(inputPath, outputDir, result);
          break;
        case 'video':
          result = await this.processVideo(inputPath, outputDir, result);
          break;
        default:
          throw new Error(`Unsupported media type: ${mediaType}`);
      }

      logger.info(`✅ Media processing completed: ${path.basename(inputPath)}`);
      return result;
    } catch (error) {
      logger.error(`❌ Media processing failed: ${error.message}`);
      return {
        success: false,
        error: error.message,
        originalPath: inputPath
      };
    }
  }

  /**
   * Process image file
   * @param {string} inputPath - Input image path
   * @param {string} outputDir - Output directory
   * @param {Object} result - Result object to update
   * @returns {Object} - Updated result
   */
  async processImage(inputPath, outputDir, result) {
    try {
      const filename = path.basename(inputPath, path.extname(inputPath));
      const outputPath = path.join(outputDir, `${filename}_processed.jpg`);
      
      // For images, we mainly just copy and potentially convert to JPEG
      if (path.extname(inputPath).toLowerCase() === '.jpg' || 
          path.extname(inputPath).toLowerCase() === '.jpeg') {
        // Just copy if already JPEG
        await fs.copy(inputPath, outputPath);
      } else {
        // Convert to JPEG using FFmpeg
        await this.convertImageToJpeg(inputPath, outputPath);
      }
      
      result.processedFiles.main = outputPath;
      result.processedFiles.thumbnail = outputPath; // Same as main for images
      
      return result;
    } catch (error) {
      throw new Error(`Image processing failed: ${error.message}`);
    }
  }

  /**
   * Process video file
   * @param {string} inputPath - Input video path
   * @param {string} outputDir - Output directory
   * @param {Object} result - Result object to update
   * @returns {Object} - Updated result
   */
  async processVideo(inputPath, outputDir, result) {
    try {
      const filename = path.basename(inputPath, path.extname(inputPath));
      const outputPath = path.join(outputDir, `${filename}_processed.mp4`);
      const thumbnailPath = path.join(outputDir, `${filename}_thumb.jpg`);
      
      // Process video with compression and normalization
      await this.compressVideo(inputPath, outputPath);
      
      // Generate thumbnail
      await this.generateThumbnail(inputPath, thumbnailPath);
      
      result.processedFiles.main = outputPath;
      result.processedFiles.thumbnail = thumbnailPath;
      
      return result;
    } catch (error) {
      throw new Error(`Video processing failed: ${error.message}`);
    }
  }

  /**
   * ✅ ENHANCED: Compress and normalize video with EventEmitter progress
   * @param {string} inputPath - Input video path
   * @param {string} outputPath - Output video path
   * @param {boolean} emitEvents - Whether to emit progress events (default: true)
   * @returns {Promise<Object>} - Compression result with metadata
   */
  async compressVideo(inputPath, outputPath, emitEvents = true) {
    return new Promise(async (resolve, reject) => {
      try {
        logger.info(`🔄 Compressing video: ${path.basename(inputPath)}`);

        // Check input file size
        const inputStats = await fs.stat(inputPath);
        const inputSizeMB = inputStats.size / (1024 * 1024);

        // Emit started event
        if (emitEvents) {
          this.emit('compression-started', {
            filename: path.basename(inputPath),
            inputSize: inputSizeMB,
            inputPath
          });
        }

        ffmpeg(inputPath)
          .videoCodec(this.videoCodec)
          .audioCodec(this.audioCodec)
          .videoBitrate(this.videoBitrate)
          .audioBitrate(this.audioBitrate)
          .size(this.maxVideoResolution)
          .autopad()
          .format('mp4')
          .on('start', (commandLine) => {
            logger.info(`🎬 FFmpeg command: ${commandLine}`);
          })
          .on('progress', (progress) => {
            if (progress.percent) {
              const percent = Math.round(progress.percent);
              logger.info(`📊 Video compression progress: ${percent}%`);

              // ✅ Emit progress event (0-100%)
              if (emitEvents) {
                this.emit('compression-progress', {
                  filename: path.basename(inputPath),
                  percent,
                  timemark: progress.timemark,
                  currentFps: progress.currentFps,
                  targetSize: progress.targetSize
                });
              }
            }
          })
          .on('end', async () => {
            logger.info(`✅ Video compression completed: ${path.basename(outputPath)}`);

            // Get output file size
            const outputStats = await fs.stat(outputPath);
            const outputSizeMB = outputStats.size / (1024 * 1024);
            const compressionRatio = ((inputSizeMB - outputSizeMB) / inputSizeMB * 100).toFixed(1);

            const result = {
              success: true,
              inputPath,
              outputPath,
              inputSize: inputSizeMB,
              outputSize: outputSizeMB,
              compressionRatio: parseFloat(compressionRatio),
              filename: path.basename(outputPath)
            };

            // ✅ Emit completed event
            if (emitEvents) {
              this.emit('compression-completed', result);
            }

            resolve(result);
          })
          .on('error', (error) => {
            logger.error(`❌ Video compression failed: ${error.message}`);

            // ✅ Emit error event
            if (emitEvents) {
              this.emit('compression-error', {
                filename: path.basename(inputPath),
                error: error.message
              });
            }

            reject(error);
          })
          .save(outputPath);
      } catch (error) {
        logger.error(`❌ Video compression setup failed: ${error.message}`);

        if (emitEvents) {
          this.emit('compression-error', {
            filename: path.basename(inputPath),
            error: error.message
          });
        }

        reject(error);
      }
    });
  }

  /**
   * Generate video thumbnail
   * @param {string} inputPath - Input video path
   * @param {string} thumbnailPath - Output thumbnail path
   * @returns {Promise} - FFmpeg promise
   */
  async generateThumbnail(inputPath, thumbnailPath) {
    return new Promise((resolve, reject) => {
      logger.info(`📸 Generating thumbnail: ${path.basename(inputPath)}`);
      
      ffmpeg(inputPath)
        .screenshots({
          timestamps: ['00:00:01'],
          filename: path.basename(thumbnailPath),
          folder: path.dirname(thumbnailPath),
          size: '320x240'
        })
        .on('end', () => {
          logger.info(`✅ Thumbnail generated: ${path.basename(thumbnailPath)}`);
          resolve();
        })
        .on('error', (error) => {
          logger.error(`❌ Thumbnail generation failed: ${error.message}`);
          reject(error);
        });
    });
  }

  /**
   * Convert image to JPEG
   * @param {string} inputPath - Input image path
   * @param {string} outputPath - Output JPEG path
   * @returns {Promise} - FFmpeg promise
   */
  async convertImageToJpeg(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
      logger.info(`🖼️ Converting image to JPEG: ${path.basename(inputPath)}`);
      
      ffmpeg(inputPath)
        .format('mjpeg')
        .on('end', () => {
          logger.info(`✅ Image conversion completed: ${path.basename(outputPath)}`);
          resolve();
        })
        .on('error', (error) => {
          logger.error(`❌ Image conversion failed: ${error.message}`);
          reject(error);
        })
        .save(outputPath);
    });
  }

  /**
   * Get media file information
   * @param {string} filePath - Path to media file
   * @returns {Promise<Object>} - Media information
   */
  async getMediaInfo(filePath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (error, metadata) => {
        if (error) {
          reject(error);
          return;
        }

        const info = {
          filename: path.basename(filePath),
          size: metadata.format.size,
          duration: metadata.format.duration,
          bitrate: metadata.format.bit_rate,
          format: metadata.format.format_name,
          streams: metadata.streams.map(stream => ({
            type: stream.codec_type,
            codec: stream.codec_name,
            width: stream.width,
            height: stream.height,
            fps: stream.r_frame_rate,
            bitrate: stream.bit_rate
          }))
        };

        resolve(info);
      });
    });
  }

  /**
   * Determine media type from file extension
   * @param {string} filePath - Path to media file
   * @returns {string} - Media type (image, video, audio, unknown)
   */
  getMediaType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    
    if (this.supportedFormats.image.includes(ext)) {
      return 'image';
    } else if (this.supportedFormats.video.includes(ext)) {
      return 'video';
    } else if (this.supportedFormats.audio.includes(ext)) {
      return 'audio';
    } else {
      return 'unknown';
    }
  }

  /**
   * Validate media file for Facebook posting
   * @param {string} filePath - Path to media file
   * @returns {Object} - Validation result
   */
  async validateMediaFile(filePath) {
    try {
      // Check if file exists
      if (!await fs.pathExists(filePath)) {
        return { valid: false, error: 'File does not exist' };
      }

      // Check file size (Facebook limits)
      const stats = await fs.stat(filePath);
      const fileSizeMB = stats.size / (1024 * 1024);
      const mediaType = this.getMediaType(filePath);

      // Facebook size limits
      const sizeLimits = {
        image: 100, // 100MB for images
        video: 4000, // 4GB for videos
        audio: 100 // 100MB for audio
      };

      if (fileSizeMB > sizeLimits[mediaType]) {
        return { 
          valid: false, 
          error: `File size (${fileSizeMB.toFixed(1)}MB) exceeds Facebook limit (${sizeLimits[mediaType]}MB)` 
        };
      }

      // Check if format is supported
      if (mediaType === 'unknown') {
        return { valid: false, error: 'Unsupported file format' };
      }

      // For videos, check duration (Facebook limit: 240 minutes)
      if (mediaType === 'video') {
        try {
          const info = await this.getMediaInfo(filePath);
          if (info.duration > 14400) { // 240 minutes in seconds
            return { 
              valid: false, 
              error: `Video duration (${Math.round(info.duration/60)} min) exceeds Facebook limit (240 min)` 
            };
          }
        } catch (error) {
          return { valid: false, error: 'Could not read video metadata' };
        }
      }

      return { 
        valid: true, 
        mediaType, 
        size: fileSizeMB,
        path: filePath 
      };
    } catch (error) {
      return { valid: false, error: error.message };
    }
  }

  /**
   * Get supported file extensions for file picker
   * @returns {Array} - Array of supported extensions
   */
  getSupportedExtensions() {
    return [
      ...this.supportedFormats.image,
      ...this.supportedFormats.video,
      ...this.supportedFormats.audio
    ];
  }

  /**
   * Format file size for display
   * @param {number} bytes - File size in bytes
   * @returns {string} - Formatted file size
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Format duration for display
   * @param {number} seconds - Duration in seconds
   * @returns {string} - Formatted duration (HH:MM:SS)
   */
  formatDuration(seconds) {
    if (!seconds || seconds < 0) return '00:00';

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
  }

  /**
   * ✅ NEW: Auto-compress video if it exceeds size limit
   * Checks video file size and compresses to compressed/ directory if needed
   * @param {string} videoPath - Path to video file
   * @param {number} maxSizeMB - Maximum file size in MB (default: 100MB for Facebook)
   * @returns {Promise<Object>} - Result with path to use (original or compressed)
   */
  async autoCompressVideo(videoPath, maxSizeMB = null) {
    try {
      // Use default if not specified
      const targetSize = maxSizeMB || this.maxFileSizeMB;

      // Ensure compressed directory exists
      if (!this.compressedDir) {
        await this.initialize();
      }

      // Check current file size
      const stats = await fs.stat(videoPath);
      const currentSizeMB = stats.size / (1024 * 1024);

      logger.info(`📊 Video size check: ${currentSizeMB.toFixed(2)}MB (limit: ${targetSize}MB)`);

      // If file is already under the limit, return original path
      if (currentSizeMB <= targetSize) {
        logger.info(`✅ Video is already under size limit, no compression needed`);
        return {
          success: true,
          compressed: false,
          originalPath: videoPath,
          usePath: videoPath,
          originalSize: currentSizeMB,
          message: 'Video already under size limit'
        };
      }

      // Compress the video
      logger.info(`🔄 Video exceeds ${targetSize}MB limit, starting compression...`);

      const filename = path.basename(videoPath, path.extname(videoPath));
      const outputPath = path.join(this.compressedDir, `${filename}_compressed.mp4`);

      // Perform compression with events
      const compressionResult = await this.compressVideo(videoPath, outputPath, true);

      logger.info(`✅ Video compressed: ${currentSizeMB.toFixed(2)}MB → ${compressionResult.outputSize.toFixed(2)}MB`);

      return {
        success: true,
        compressed: true,
        originalPath: videoPath,
        compressedPath: outputPath,
        usePath: outputPath,
        originalSize: currentSizeMB,
        compressedSize: compressionResult.outputSize,
        compressionRatio: compressionResult.compressionRatio,
        message: `Compressed ${compressionResult.compressionRatio}%`
      };

    } catch (error) {
      logger.error(`❌ Auto-compression failed: ${error.message}`);
      return {
        success: false,
        error: error.message,
        originalPath: videoPath,
        usePath: videoPath, // Fallback to original
        message: 'Compression failed, using original video'
      };
    }
  }

  /**
   * ✅ NEW: Batch compress multiple videos
   * @param {Array<string>} videoPaths - Array of video file paths
   * @param {number} maxSizeMB - Maximum file size in MB
   * @returns {Promise<Array<Object>>} - Array of compression results
   */
  async batchCompressVideos(videoPaths, maxSizeMB = null) {
    const results = [];

    for (const videoPath of videoPaths) {
      try {
        logger.info(`\n🎬 Processing video ${results.length + 1}/${videoPaths.length}: ${path.basename(videoPath)}`);

        const result = await this.autoCompressVideo(videoPath, maxSizeMB);
        results.push(result);

        // Emit batch progress
        this.emit('batch-progress', {
          current: results.length,
          total: videoPaths.length,
          filename: path.basename(videoPath),
          result
        });

      } catch (error) {
        logger.error(`❌ Failed to process ${path.basename(videoPath)}: ${error.message}`);
        results.push({
          success: false,
          error: error.message,
          originalPath: videoPath
        });
      }
    }

    // Emit batch completion
    this.emit('batch-completed', {
      total: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results
    });

    return results;
  }
}

// Export singleton instance
export const mediaProcessor = new MediaProcessor();
export default mediaProcessor;