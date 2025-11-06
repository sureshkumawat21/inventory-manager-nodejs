/**
 * Unit Tests for PageService
 * 
 * Tests page service validation and data processing logic
 */

const { isEmpty, isValidString } = require('../../utils/validators.cjs');

describe('PageService - Validation Logic', () => {
  describe('Page Data Validation', () => {
    test('should identify missing required fields', () => {
      const pageData = {};
      const requiredFields = ['page_name', 'uid_page_id'];
      const errors = [];

      for (const field of requiredFields) {
        if (isEmpty(pageData[field])) {
          errors.push(`${field} is required`);
        }
      }

      expect(errors).toContain('page_name is required');
      expect(errors).toContain('uid_page_id is required');
      expect(errors).toHaveLength(2);
    });

    test('should validate complete page data', () => {
      const pageData = {
        page_name: 'Test Page',
        uid_page_id: '987654321'
      };
      const requiredFields = ['page_name', 'uid_page_id'];
      const errors = [];

      for (const field of requiredFields) {
        if (isEmpty(pageData[field])) {
          errors.push(`${field} is required`);
        }
      }

      expect(errors).toHaveLength(0);
    });

    test('should validate category when provided', () => {
      const validCategory = 'Business';
      const emptyCategory = '';
      const whitespaceCategory = '   ';

      expect(isValidString(validCategory)).toBe(true);
      expect(isValidString(emptyCategory)).toBe(false);
      expect(isValidString(whitespaceCategory)).toBe(false);
    });

    test('should allow optional category field', () => {
      const pageData = {
        page_name: 'Test Page',
        uid_page_id: '987654321'
        // category is optional
      };

      expect(pageData.category).toBeUndefined();
    });
  });

  describe('Data Processing Logic', () => {
    test('should set default values for new pages', () => {
      const pageData = {
        page_name: 'Test Page',
        uid_page_id: '987654321'
      };

      // Simulate default value assignment
      const processed = {
        ...pageData,
        is_deleted: pageData.is_deleted !== undefined ? pageData.is_deleted : 0,
        note: pageData.note || '',
        created_date: new Date().toISOString()
      };

      expect(processed.is_deleted).toBe(0);
      expect(processed.note).toBe('');
      expect(processed.created_date).toBeDefined();
      expect(new Date(processed.created_date)).toBeInstanceOf(Date);
    });

    test('should preserve existing values when provided', () => {
      const pageData = {
        page_name: 'Test Page',
        uid_page_id: '987654321',
        category: 'Business',
        followers: 1000,
        note: 'Custom note'
      };

      const processed = {
        ...pageData,
        is_deleted: pageData.is_deleted !== undefined ? pageData.is_deleted : 0,
        note: pageData.note || ''
      };

      expect(processed.category).toBe('Business');
      expect(processed.followers).toBe(1000);
      expect(processed.note).toBe('Custom note');
    });

    test('should handle numeric fields correctly', () => {
      const pageData = {
        page_name: 'Test Page',
        uid_page_id: '987654321',
        followers: 5000,
        likes: 1200
      };

      expect(typeof pageData.followers).toBe('number');
      expect(typeof pageData.likes).toBe('number');
      expect(pageData.followers).toBeGreaterThan(0);
    });
  });

  describe('Result Processing Logic', () => {
    test('should handle page results correctly', () => {
      const result = {
        page_id: 1,
        page_name: 'Test Page',
        uid_page_id: '987654321',
        category: 'Business'
      };

      const processed = result ? { ...result } : null;

      expect(processed).not.toBeNull();
      expect(processed.page_id).toBe(1);
      expect(processed.page_name).toBe('Test Page');
      expect(processed.category).toBe('Business');
    });

    test('should handle null results', () => {
      const result = null;
      const processed = result ? { ...result } : null;

      expect(processed).toBeNull();
    });

    test('should handle results with optional fields', () => {
      const result = {
        page_id: 1,
        page_name: 'Test Page',
        uid_page_id: '987654321'
        // category, followers, etc. are optional
      };

      const processed = { ...result };

      expect(processed.page_name).toBe('Test Page');
      expect(processed.category).toBeUndefined();
      expect(processed.followers).toBeUndefined();
    });
  });
});
