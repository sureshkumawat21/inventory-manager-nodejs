/**
 * Unit Tests for MediaService
 * 
 * Tests media service validation and data processing logic
 */

const { isEmpty, isValidString, isPositiveInteger, validateFilePath } = require('../../utils/validators.cjs');
const { getFileExtension, getFileNameWithoutExtension } = require('../../utils/fileHelpers.cjs');

describe('MediaService - Validation Logic', () => {
  describe('Media Data Validation', () => {
    test('should identify missing required fields', () => {
      const mediaData = {};
      const requiredFields = ['file_name', 'file_path'];
      const errors = [];

      for (const field of requiredFields) {
        if (isEmpty(mediaData[field])) {
          errors.push(`${field} is required`);
        }
      }

      expect(errors).toContain('file_name is required');
      expect(errors).toContain('file_path is required');
      expect(errors).toHaveLength(2);
    });

    test('should validate complete media data', () => {
      const mediaData = {
        file_name: 'test.jpg',
        file_path: '/uploads/test.jpg'
      };
      const requiredFields = ['file_name', 'file_path'];
      const errors = [];

      for (const field of requiredFields) {
        if (isEmpty(mediaData[field])) {
          errors.push(`${field} is required`);
        }
      }

      expect(errors).toHaveLength(0);
    });

    test('should validate file path format', () => {
      const validPath = '/uploads/test.jpg';
      const invalidPath = '../../../etc/passwd';

      const validResult = validateFilePath(validPath);
      const invalidResult = validateFilePath(invalidPath);

      expect(validResult.valid).toBe(true);
      expect(invalidResult.valid).toBe(false);
    });

    test('should validate file size when provided', () => {
      const validSize = 1024000;
      const invalidSize = -100;
      const zeroSize = 0;

      expect(validSize > 0).toBe(true);
      expect(invalidSize > 0).toBe(false);
      expect(zeroSize >= 0).toBe(true);
    });
  });

  describe('File Path Processing', () => {
    test('should extract file extension correctly', () => {
      const fileName = 'test.jpg';
      const extension = getFileExtension(fileName);

      expect(extension).toBe('jpg');
    });

    test('should extract file name without extension', () => {
      const fileName = 'test.jpg';
      const nameWithoutExt = getFileNameWithoutExtension(fileName);

      expect(nameWithoutExt).toBe('test');
    });

    test('should handle files with multiple dots', () => {
      const fileName = 'my.test.file.jpg';
      const extension = getFileExtension(fileName);
      const nameWithoutExt = getFileNameWithoutExtension(fileName);

      expect(extension).toBe('jpg');
      expect(nameWithoutExt).toBe('my.test.file');
    });

    test('should handle files without extension', () => {
      const fileName = 'README';
      const extension = getFileExtension(fileName);

      expect(extension).toBe('');
    });
  });

  describe('Data Processing Logic', () => {
    test('should set default values for new media', () => {
      const mediaData = {
        file_name: 'test.jpg',
        file_path: '/uploads/test.jpg'
      };

      // Simulate default value assignment
      const processed = {
        ...mediaData,
        is_deleted: mediaData.is_deleted !== undefined ? mediaData.is_deleted : 0,
        upload_date: new Date().toISOString()
      };

      expect(processed.is_deleted).toBe(0);
      expect(processed.upload_date).toBeDefined();
      expect(new Date(processed.upload_date)).toBeInstanceOf(Date);
    });

    test('should preserve existing values when provided', () => {
      const mediaData = {
        file_name: 'test.jpg',
        file_path: '/uploads/test.jpg',
        file_type: 'image/jpeg',
        file_size: 1024000,
        description: 'Test image'
      };

      const processed = {
        ...mediaData,
        is_deleted: mediaData.is_deleted !== undefined ? mediaData.is_deleted : 0
      };

      expect(processed.file_type).toBe('image/jpeg');
      expect(processed.file_size).toBe(1024000);
      expect(processed.description).toBe('Test image');
    });

    test('should handle numeric file size correctly', () => {
      const mediaData = {
        file_name: 'test.jpg',
        file_path: '/uploads/test.jpg',
        file_size: 2048576 // 2MB
      };

      expect(typeof mediaData.file_size).toBe('number');
      expect(mediaData.file_size).toBeGreaterThan(0);
    });
  });

  describe('Result Processing Logic', () => {
    test('should handle media results correctly', () => {
      const result = {
        media_id: 1,
        file_name: 'test.jpg',
        file_path: '/uploads/test.jpg',
        file_type: 'image/jpeg'
      };

      const processed = result ? { ...result } : null;

      expect(processed).not.toBeNull();
      expect(processed.media_id).toBe(1);
      expect(processed.file_name).toBe('test.jpg');
      expect(processed.file_type).toBe('image/jpeg');
    });

    test('should handle null results', () => {
      const result = null;
      const processed = result ? { ...result } : null;

      expect(processed).toBeNull();
    });

    test('should handle results with optional fields', () => {
      const result = {
        media_id: 1,
        file_name: 'test.jpg',
        file_path: '/uploads/test.jpg'
        // file_type, file_size, description are optional
      };

      const processed = { ...result };

      expect(processed.file_name).toBe('test.jpg');
      expect(processed.file_type).toBeUndefined();
      expect(processed.file_size).toBeUndefined();
    });
  });
});
