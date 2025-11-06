/**
 * File System Helper Utilities
 * 
 * Centralized file system operations to reduce code duplication.
 * Provides safe, consistent file operations with error handling.
 */

const fs = require('fs-extra');
const path = require('path');

/**
 * Check if a file or directory exists
 * 
 * @param {string} filePath - Path to check
 * @returns {Promise<boolean>} True if exists
 */
async function fileExists(filePath) {
  try {
    return await fs.pathExists(filePath);
  } catch (error) {
    return false;
  }
}

/**
 * Check if a file or directory exists (synchronous)
 * 
 * @param {string} filePath - Path to check
 * @returns {boolean} True if exists
 */
function fileExistsSync(filePath) {
  try {
    return fs.existsSync(filePath);
  } catch (error) {
    return false;
  }
}

/**
 * Safely read a JSON file
 * 
 * @param {string} filePath - Path to JSON file
 * @param {*} defaultValue - Default value if file doesn't exist or is invalid
 * @returns {Promise<*>} Parsed JSON or default value
 */
async function readJsonFile(filePath, defaultValue = null) {
  try {
    if (!await fileExists(filePath)) {
      return defaultValue;
    }
    return await fs.readJson(filePath);
  } catch (error) {
    console.error(`Error reading JSON file ${filePath}:`, error.message);
    return defaultValue;
  }
}

/**
 * Safely write a JSON file
 * 
 * @param {string} filePath - Path to JSON file
 * @param {*} data - Data to write
 * @param {Object} options - Write options
 * @returns {Promise<boolean>} True if successful
 */
async function writeJsonFile(filePath, data, options = { spaces: 2 }) {
  try {
    await fs.ensureDir(path.dirname(filePath));
    await fs.writeJson(filePath, data, options);
    return true;
  } catch (error) {
    console.error(`Error writing JSON file ${filePath}:`, error.message);
    return false;
  }
}

/**
 * Safely read a text file
 * 
 * @param {string} filePath - Path to file
 * @param {string} encoding - File encoding (default: 'utf8')
 * @param {string} defaultValue - Default value if file doesn't exist
 * @returns {Promise<string>} File contents or default value
 */
async function readTextFile(filePath, encoding = 'utf8', defaultValue = '') {
  try {
    if (!await fileExists(filePath)) {
      return defaultValue;
    }
    return await fs.readFile(filePath, encoding);
  } catch (error) {
    console.error(`Error reading text file ${filePath}:`, error.message);
    return defaultValue;
  }
}

/**
 * Safely write a text file
 * 
 * @param {string} filePath - Path to file
 * @param {string} content - Content to write
 * @param {string} encoding - File encoding (default: 'utf8')
 * @returns {Promise<boolean>} True if successful
 */
async function writeTextFile(filePath, content, encoding = 'utf8') {
  try {
    await fs.ensureDir(path.dirname(filePath));
    await fs.writeFile(filePath, content, encoding);
    return true;
  } catch (error) {
    console.error(`Error writing text file ${filePath}:`, error.message);
    return false;
  }
}

/**
 * Ensure a directory exists, create if it doesn't
 * 
 * @param {string} dirPath - Directory path
 * @returns {Promise<boolean>} True if successful
 */
async function ensureDirectory(dirPath) {
  try {
    await fs.ensureDir(dirPath);
    return true;
  } catch (error) {
    console.error(`Error ensuring directory ${dirPath}:`, error.message);
    return false;
  }
}

/**
 * Safely delete a file
 * 
 * @param {string} filePath - Path to file
 * @returns {Promise<boolean>} True if successful or file doesn't exist
 */
async function deleteFile(filePath) {
  try {
    if (await fileExists(filePath)) {
      await fs.remove(filePath);
    }
    return true;
  } catch (error) {
    console.error(`Error deleting file ${filePath}:`, error.message);
    return false;
  }
}

/**
 * Safely copy a file
 * 
 * @param {string} source - Source file path
 * @param {string} destination - Destination file path
 * @param {boolean} overwrite - Whether to overwrite existing file
 * @returns {Promise<boolean>} True if successful
 */
async function copyFile(source, destination, overwrite = true) {
  try {
    if (!await fileExists(source)) {
      console.error(`Source file does not exist: ${source}`);
      return false;
    }
    
    if (!overwrite && await fileExists(destination)) {
      console.error(`Destination file already exists: ${destination}`);
      return false;
    }
    
    await fs.ensureDir(path.dirname(destination));
    await fs.copy(source, destination, { overwrite });
    return true;
  } catch (error) {
    console.error(`Error copying file from ${source} to ${destination}:`, error.message);
    return false;
  }
}

/**
 * Safely move a file
 * 
 * @param {string} source - Source file path
 * @param {string} destination - Destination file path
 * @param {boolean} overwrite - Whether to overwrite existing file
 * @returns {Promise<boolean>} True if successful
 */
async function moveFile(source, destination, overwrite = true) {
  try {
    if (!await fileExists(source)) {
      console.error(`Source file does not exist: ${source}`);
      return false;
    }
    
    await fs.ensureDir(path.dirname(destination));
    await fs.move(source, destination, { overwrite });
    return true;
  } catch (error) {
    console.error(`Error moving file from ${source} to ${destination}:`, error.message);
    return false;
  }
}

/**
 * Get file size in bytes
 * 
 * @param {string} filePath - Path to file
 * @returns {Promise<number>} File size in bytes, or -1 if error
 */
async function getFileSize(filePath) {
  try {
    if (!await fileExists(filePath)) {
      return -1;
    }
    const stats = await fs.stat(filePath);
    return stats.size;
  } catch (error) {
    console.error(`Error getting file size for ${filePath}:`, error.message);
    return -1;
  }
}

/**
 * Get file extension
 * 
 * @param {string} filePath - Path to file
 * @returns {string} File extension (lowercase, without dot)
 */
function getFileExtension(filePath) {
  return path.extname(filePath).toLowerCase().replace('.', '');
}

/**
 * Get file name without extension
 * 
 * @param {string} filePath - Path to file
 * @returns {string} File name without extension
 */
function getFileNameWithoutExtension(filePath) {
  const fileName = path.basename(filePath);
  const ext = path.extname(fileName);
  return fileName.slice(0, -ext.length);
}

/**
 * List files in a directory
 * 
 * @param {string} dirPath - Directory path
 * @param {Object} options - Options
 * @param {boolean} options.recursive - List recursively
 * @param {string[]} options.extensions - Filter by extensions (e.g., ['.js', '.json'])
 * @returns {Promise<string[]>} Array of file paths
 */
async function listFiles(dirPath, options = {}) {
  try {
    if (!await fileExists(dirPath)) {
      return [];
    }
    
    const files = [];
    const items = await fs.readdir(dirPath);
    
    for (const item of items) {
      const itemPath = path.join(dirPath, item);
      const stats = await fs.stat(itemPath);
      
      if (stats.isDirectory() && options.recursive) {
        const subFiles = await listFiles(itemPath, options);
        files.push(...subFiles);
      } else if (stats.isFile()) {
        if (options.extensions) {
          const ext = path.extname(item).toLowerCase();
          if (options.extensions.includes(ext)) {
            files.push(itemPath);
          }
        } else {
          files.push(itemPath);
        }
      }
    }
    
    return files;
  } catch (error) {
    console.error(`Error listing files in ${dirPath}:`, error.message);
    return [];
  }
}

/**
 * Create a backup of a file
 * 
 * @param {string} filePath - Path to file
 * @param {string} backupSuffix - Suffix for backup file (default: '.backup')
 * @returns {Promise<string|null>} Backup file path or null if failed
 */
async function createBackup(filePath, backupSuffix = '.backup') {
  try {
    if (!await fileExists(filePath)) {
      console.error(`File does not exist: ${filePath}`);
      return null;
    }
    
    const backupPath = filePath + backupSuffix;
    await fs.copy(filePath, backupPath, { overwrite: true });
    return backupPath;
  } catch (error) {
    console.error(`Error creating backup of ${filePath}:`, error.message);
    return null;
  }
}

module.exports = {
  fileExists,
  fileExistsSync,
  readJsonFile,
  writeJsonFile,
  readTextFile,
  writeTextFile,
  ensureDirectory,
  deleteFile,
  copyFile,
  moveFile,
  getFileSize,
  getFileExtension,
  getFileNameWithoutExtension,
  listFiles,
  createBackup
};
