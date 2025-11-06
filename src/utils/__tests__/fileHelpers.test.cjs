/**
 * Unit Tests for File Helper Utilities
 * 
 * Comprehensive test coverage for file system operations
 */

const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const {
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
  getFileNameWithoutExtension
} = require('../fileHelpers.cjs');

// Test directory setup
const TEST_DIR = path.join(os.tmpdir(), 'filehelpers-test-' + Date.now());

beforeAll(async () => {
  await fs.ensureDir(TEST_DIR);
});

afterAll(async () => {
  await fs.remove(TEST_DIR);
});

describe('fileExists', () => {
  test('should return true for existing file', async () => {
    const testFile = path.join(TEST_DIR, 'exists-test.txt');
    await fs.writeFile(testFile, 'test');
    expect(await fileExists(testFile)).toBe(true);
  });

  test('should return false for non-existing file', async () => {
    const testFile = path.join(TEST_DIR, 'does-not-exist.txt');
    expect(await fileExists(testFile)).toBe(false);
  });

  test('should return true for existing directory', async () => {
    expect(await fileExists(TEST_DIR)).toBe(true);
  });
});

describe('fileExistsSync', () => {
  test('should return true for existing file', () => {
    const testFile = path.join(TEST_DIR, 'sync-exists-test.txt');
    fs.writeFileSync(testFile, 'test');
    expect(fileExistsSync(testFile)).toBe(true);
  });

  test('should return false for non-existing file', () => {
    const testFile = path.join(TEST_DIR, 'sync-does-not-exist.txt');
    expect(fileExistsSync(testFile)).toBe(false);
  });
});

describe('readJsonFile', () => {
  test('should read valid JSON file', async () => {
    const testFile = path.join(TEST_DIR, 'test.json');
    const testData = { name: 'test', value: 123 };
    await fs.writeJson(testFile, testData);
    
    const result = await readJsonFile(testFile);
    expect(result).toEqual(testData);
  });

  test('should return default value for non-existing file', async () => {
    const testFile = path.join(TEST_DIR, 'non-existing.json');
    const defaultValue = { default: true };
    
    const result = await readJsonFile(testFile, defaultValue);
    expect(result).toEqual(defaultValue);
  });

  test('should return null as default when no default provided', async () => {
    const testFile = path.join(TEST_DIR, 'non-existing2.json');
    const result = await readJsonFile(testFile);
    expect(result).toBeNull();
  });

  test('should return default value for invalid JSON', async () => {
    const testFile = path.join(TEST_DIR, 'invalid.json');
    await fs.writeFile(testFile, 'not valid json{');
    
    const result = await readJsonFile(testFile, { error: true });
    expect(result).toEqual({ error: true });
  });
});

describe('writeJsonFile', () => {
  test('should write JSON file successfully', async () => {
    const testFile = path.join(TEST_DIR, 'write-test.json');
    const testData = { name: 'test', value: 456 };
    
    const result = await writeJsonFile(testFile, testData);
    expect(result).toBe(true);
    
    const written = await fs.readJson(testFile);
    expect(written).toEqual(testData);
  });

  test('should create directory if it does not exist', async () => {
    const testFile = path.join(TEST_DIR, 'subdir', 'nested', 'test.json');
    const testData = { nested: true };
    
    const result = await writeJsonFile(testFile, testData);
    expect(result).toBe(true);
    expect(await fileExists(testFile)).toBe(true);
  });

  test('should handle write errors gracefully', async () => {
    // Try to write to an invalid path
    const testFile = '\0invalid\0path.json';
    const result = await writeJsonFile(testFile, {});
    expect(result).toBe(false);
  });
});

describe('readTextFile', () => {
  test('should read text file successfully', async () => {
    const testFile = path.join(TEST_DIR, 'text-test.txt');
    const testContent = 'Hello, World!';
    await fs.writeFile(testFile, testContent);
    
    const result = await readTextFile(testFile);
    expect(result).toBe(testContent);
  });

  test('should return default value for non-existing file', async () => {
    const testFile = path.join(TEST_DIR, 'non-existing.txt');
    const result = await readTextFile(testFile, 'utf8', 'default content');
    expect(result).toBe('default content');
  });

  test('should return empty string as default', async () => {
    const testFile = path.join(TEST_DIR, 'non-existing2.txt');
    const result = await readTextFile(testFile);
    expect(result).toBe('');
  });
});

describe('writeTextFile', () => {
  test('should write text file successfully', async () => {
    const testFile = path.join(TEST_DIR, 'write-text-test.txt');
    const testContent = 'Test content';
    
    const result = await writeTextFile(testFile, testContent);
    expect(result).toBe(true);
    
    const written = await fs.readFile(testFile, 'utf8');
    expect(written).toBe(testContent);
  });

  test('should create directory if needed', async () => {
    const testFile = path.join(TEST_DIR, 'text-subdir', 'test.txt');
    const result = await writeTextFile(testFile, 'content');
    expect(result).toBe(true);
  });
});

describe('ensureDirectory', () => {
  test('should create directory if it does not exist', async () => {
    const testDir = path.join(TEST_DIR, 'new-directory');
    const result = await ensureDirectory(testDir);
    expect(result).toBe(true);
    expect(await fileExists(testDir)).toBe(true);
  });

  test('should succeed if directory already exists', async () => {
    const result = await ensureDirectory(TEST_DIR);
    expect(result).toBe(true);
  });

  test('should create nested directories', async () => {
    const testDir = path.join(TEST_DIR, 'level1', 'level2', 'level3');
    const result = await ensureDirectory(testDir);
    expect(result).toBe(true);
    expect(await fileExists(testDir)).toBe(true);
  });
});

describe('deleteFile', () => {
  test('should delete existing file', async () => {
    const testFile = path.join(TEST_DIR, 'delete-test.txt');
    await fs.writeFile(testFile, 'test');
    
    const result = await deleteFile(testFile);
    expect(result).toBe(true);
    expect(await fileExists(testFile)).toBe(false);
  });

  test('should succeed for non-existing file', async () => {
    const testFile = path.join(TEST_DIR, 'non-existing-delete.txt');
    const result = await deleteFile(testFile);
    expect(result).toBe(true);
  });

  test('should delete directory', async () => {
    const testDir = path.join(TEST_DIR, 'delete-dir');
    await fs.ensureDir(testDir);
    
    const result = await deleteFile(testDir);
    expect(result).toBe(true);
    expect(await fileExists(testDir)).toBe(false);
  });
});

describe('copyFile', () => {
  test('should copy file successfully', async () => {
    const source = path.join(TEST_DIR, 'copy-source.txt');
    const dest = path.join(TEST_DIR, 'copy-dest.txt');
    await fs.writeFile(source, 'copy test');
    
    const result = await copyFile(source, dest);
    expect(result).toBe(true);
    expect(await fileExists(dest)).toBe(true);
    
    const content = await fs.readFile(dest, 'utf8');
    expect(content).toBe('copy test');
  });

  test('should return false for non-existing source', async () => {
    const source = path.join(TEST_DIR, 'non-existing-source.txt');
    const dest = path.join(TEST_DIR, 'dest.txt');
    
    const result = await copyFile(source, dest);
    expect(result).toBe(false);
  });

  test('should overwrite by default', async () => {
    const source = path.join(TEST_DIR, 'overwrite-source.txt');
    const dest = path.join(TEST_DIR, 'overwrite-dest.txt');
    await fs.writeFile(source, 'new content');
    await fs.writeFile(dest, 'old content');
    
    const result = await copyFile(source, dest);
    expect(result).toBe(true);
    
    const content = await fs.readFile(dest, 'utf8');
    expect(content).toBe('new content');
  });

  test('should not overwrite when overwrite is false', async () => {
    const source = path.join(TEST_DIR, 'no-overwrite-source.txt');
    const dest = path.join(TEST_DIR, 'no-overwrite-dest.txt');
    await fs.writeFile(source, 'new content');
    await fs.writeFile(dest, 'old content');
    
    const result = await copyFile(source, dest, false);
    expect(result).toBe(false);
    
    const content = await fs.readFile(dest, 'utf8');
    expect(content).toBe('old content');
  });
});

describe('moveFile', () => {
  test('should move file successfully', async () => {
    const source = path.join(TEST_DIR, 'move-source.txt');
    const dest = path.join(TEST_DIR, 'move-dest.txt');
    await fs.writeFile(source, 'move test');
    
    const result = await moveFile(source, dest);
    expect(result).toBe(true);
    expect(await fileExists(source)).toBe(false);
    expect(await fileExists(dest)).toBe(true);
  });

  test('should return false for non-existing source', async () => {
    const source = path.join(TEST_DIR, 'non-existing-move.txt');
    const dest = path.join(TEST_DIR, 'move-dest2.txt');
    
    const result = await moveFile(source, dest);
    expect(result).toBe(false);
  });
});

describe('getFileSize', () => {
  test('should return correct file size', async () => {
    const testFile = path.join(TEST_DIR, 'size-test.txt');
    const content = 'Hello, World!'; // 13 bytes
    await fs.writeFile(testFile, content);
    
    const size = await getFileSize(testFile);
    expect(size).toBe(13);
  });

  test('should return -1 for non-existing file', async () => {
    const testFile = path.join(TEST_DIR, 'non-existing-size.txt');
    const size = await getFileSize(testFile);
    expect(size).toBe(-1);
  });

  test('should return 0 for empty file', async () => {
    const testFile = path.join(TEST_DIR, 'empty-size.txt');
    await fs.writeFile(testFile, '');
    
    const size = await getFileSize(testFile);
    expect(size).toBe(0);
  });
});

describe('getFileExtension', () => {
  test('should return correct extension', () => {
    expect(getFileExtension('file.txt')).toBe('txt');
    expect(getFileExtension('file.json')).toBe('json');
    expect(getFileExtension('/path/to/file.js')).toBe('js');
  });

  test('should return lowercase extension', () => {
    expect(getFileExtension('file.TXT')).toBe('txt');
    expect(getFileExtension('file.JSON')).toBe('json');
  });

  test('should return empty string for no extension', () => {
    expect(getFileExtension('file')).toBe('');
    expect(getFileExtension('/path/to/file')).toBe('');
  });

  test('should handle multiple dots', () => {
    expect(getFileExtension('file.tar.gz')).toBe('gz');
    expect(getFileExtension('my.file.name.txt')).toBe('txt');
  });
});

describe('getFileNameWithoutExtension', () => {
  test('should return filename without extension', () => {
    expect(getFileNameWithoutExtension('file.txt')).toBe('file');
    expect(getFileNameWithoutExtension('/path/to/file.json')).toBe('file');
  });

  test('should handle files without extension', () => {
    expect(getFileNameWithoutExtension('file')).toBe(''); // No extension means empty result
    expect(getFileNameWithoutExtension('/path/to/file')).toBe(''); // No extension means empty result
  });

  test('should handle multiple dots', () => {
    expect(getFileNameWithoutExtension('file.tar.gz')).toBe('file.tar');
    expect(getFileNameWithoutExtension('my.file.name.txt')).toBe('my.file.name');
  });

  test('should handle paths', () => {
    expect(getFileNameWithoutExtension('C:\\Users\\test\\file.txt')).toBe('file');
    expect(getFileNameWithoutExtension('/home/user/file.txt')).toBe('file');
  });
});
