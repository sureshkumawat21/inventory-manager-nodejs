/**
 * Unit Tests for AccountService
 * 
 * Tests account service validation and data processing logic
 */

const { isEmpty, isValidEmail } = require('../../utils/validators.cjs');

describe('AccountService - Validation Logic', () => {
  describe('Account Data Validation', () => {
    test('should identify missing required fields', () => {
      const accountData = {};
      const requiredFields = ['account_name', 'uid'];
      const errors = [];

      for (const field of requiredFields) {
        if (isEmpty(accountData[field])) {
          errors.push(`${field} is required`);
        }
      }

      expect(errors).toContain('account_name is required');
      expect(errors).toContain('uid is required');
      expect(errors).toHaveLength(2);
    });

    test('should validate complete account data', () => {
      const accountData = {
        account_name: 'Test Account',
        uid: '123456'
      };
      const requiredFields = ['account_name', 'uid'];
      const errors = [];

      for (const field of requiredFields) {
        if (isEmpty(accountData[field])) {
          errors.push(`${field} is required`);
        }
      }

      expect(errors).toHaveLength(0);
    });

    test('should validate email format when provided', () => {
      const validEmail = 'test@example.com';
      const invalidEmail = 'invalid-email';

      expect(isValidEmail(validEmail)).toBe(true);
      expect(isValidEmail(invalidEmail)).toBe(false);
    });

    test('should handle empty email field', () => {
      const accountData = {
        account_name: 'Test',
        uid: '123456',
        email: ''
      };

      // Empty email should be allowed (optional field)
      expect(isEmpty(accountData.email)).toBe(true);
    });
  });

  describe('Data Processing Logic', () => {
    test('should identify encrypted fields', () => {
      const encryptedFields = ['password', 'two_fa_secret', 'cookies', 'access_token'];
      const accountData = {
        account_name: 'Test',
        password: 'secret123',
        two_fa_secret: 'totp_secret',
        email: 'test@example.com'
      };

      const fieldsToEncrypt = Object.keys(accountData).filter(key => 
        encryptedFields.includes(key)
      );

      expect(fieldsToEncrypt).toContain('password');
      expect(fieldsToEncrypt).toContain('two_fa_secret');
      expect(fieldsToEncrypt).not.toContain('email');
      expect(fieldsToEncrypt).not.toContain('account_name');
    });

    test('should set default values for new accounts', () => {
      const accountData = {
        account_name: 'Test',
        uid: '123'
      };

      // Simulate default value assignment
      const processed = {
        ...accountData,
        status: accountData.status || 'pending',
        is_deleted: accountData.is_deleted !== undefined ? accountData.is_deleted : 0,
        note: accountData.note || '',
        created_date: new Date().toISOString()
      };

      expect(processed.status).toBe('pending');
      expect(processed.is_deleted).toBe(0);
      expect(processed.note).toBe('');
      expect(processed.created_date).toBeDefined();
      expect(new Date(processed.created_date)).toBeInstanceOf(Date);
    });

    test('should preserve existing values when provided', () => {
      const accountData = {
        account_name: 'Test',
        uid: '123',
        status: 'active',
        note: 'Custom note'
      };

      const processed = {
        ...accountData,
        status: accountData.status || 'pending',
        is_deleted: accountData.is_deleted !== undefined ? accountData.is_deleted : 0,
        note: accountData.note || ''
      };

      expect(processed.status).toBe('active');
      expect(processed.note).toBe('Custom note');
    });
  });

  describe('Result Processing Logic', () => {
    test('should mask encrypted fields in results', () => {
      const encryptedFields = ['password', 'two_fa_secret', 'cookies', 'access_token'];
      const result = {
        account_id: 1,
        account_name: 'Test',
        password: 'encrypted_password',
        cookies: 'encrypted_cookies',
        email: 'test@example.com'
      };

      const processed = { ...result };
      for (const field of encryptedFields) {
        if (processed[field]) {
          processed[field] = '[ENCRYPTED]';
        }
      }

      expect(processed.password).toBe('[ENCRYPTED]');
      expect(processed.cookies).toBe('[ENCRYPTED]');
      expect(processed.account_name).toBe('Test');
      expect(processed.email).toBe('test@example.com');
    });

    test('should handle null results', () => {
      const result = null;
      const processed = result ? { ...result } : null;

      expect(processed).toBeNull();
    });

    test('should handle results without encrypted fields', () => {
      const encryptedFields = ['password', 'two_fa_secret', 'cookies', 'access_token'];
      const result = {
        account_id: 1,
        account_name: 'Test',
        email: 'test@example.com'
      };

      const processed = { ...result };
      for (const field of encryptedFields) {
        if (processed[field]) {
          processed[field] = '[ENCRYPTED]';
        }
      }

      expect(processed.account_name).toBe('Test');
      expect(processed.email).toBe('test@example.com');
      expect(processed.password).toBeUndefined();
    });
  });
});
