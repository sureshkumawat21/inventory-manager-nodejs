/**
 * pybridge.js - Python Bridge for Legacy Scripts
 * Migrated from: N/A (new utility for calling Python helpers)
 *
 * Purpose: Call existing Python scripts for media processing (ffmpeg, yt-dlp)
 */

const { spawn } = require('child_process');
const logger = require('./logger');

class PythonBridge {
  /**
   * Execute Python script
   * @param {string} scriptPath - Path to Python script
   * @param {Array} args - Command line arguments
   * @returns {Promise<Object>} - { success, stdout, stderr, exitCode }
   */
  static async executePythonScript(scriptPath, args = []) {
    return new Promise((resolve) => {
      logger.info(`Executing Python script: ${scriptPath}`);

      const python = spawn('python', [scriptPath, ...args]);

      let stdout = '';
      let stderr = '';

      python.stdout.on('data', (data) => {
        stdout += data.toString();
      });

      python.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      python.on('close', (exitCode) => {
        const success = exitCode === 0;

        if (success) {
          logger.info(`✓ Python script completed successfully`);
        } else {
          logger.error(`✗ Python script failed with exit code ${exitCode}`);
          logger.error(`stderr: ${stderr}`);
        }

        resolve({
          success,
          stdout,
          stderr,
          exitCode
        });
      });

      python.on('error', (error) => {
        logger.error('Failed to start Python script:', error);
        resolve({
          success: false,
          stdout: '',
          stderr: error.message,
          exitCode: -1
        });
      });
    });
  }

  /**
   * Download video using yt-dlp (calls Python script)
   * @param {string} url - Video URL
   * @param {string} outputPath - Output file path
   * @returns {Promise<boolean>} - Success status
   */
  static async downloadVideo(url, outputPath) {
    logger.info(`Downloading video: ${url}`);

    // This would call a Python script that uses yt-dlp
    // For now, this is a stub implementation

    logger.warn('Video download via Python bridge - not implemented');

    return false;
  }

  /**
   * Compress video using ffmpeg (calls Python script)
   * @param {string} inputPath - Input video path
   * @param {string} outputPath - Output video path
   * @param {Object} options - Compression options
   * @returns {Promise<boolean>} - Success status
   */
  static async compressVideo(inputPath, outputPath, options = {}) {
    logger.info(`Compressing video: ${inputPath} → ${outputPath}`);

    // This would call a Python script that uses ffmpeg
    // For now, this is a stub implementation

    logger.warn('Video compression via Python bridge - not implemented');

    return false;
  }

  /**
   * Check if Python is available
   * @returns {Promise<boolean>} - True if Python is available
   */
  static async checkPythonAvailable() {
    try {
      const result = await this.executePythonScript('-c', ['print("test")']);
      return result.success;
    } catch (error) {
      return false;
    }
  }
}

module.exports = PythonBridge;
