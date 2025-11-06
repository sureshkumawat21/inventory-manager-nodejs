/**
 * Jest Configuration for Inventory Manager Pro
 * 
 * Configured for Node.js/Electron project with CommonJS modules
 */

module.exports = {
  // Test environment
  testEnvironment: 'node',

  // File extensions to consider
  moduleFileExtensions: ['js', 'cjs', 'json'],

  // Test match patterns
  testMatch: [
    '**/__tests__/**/*.test.cjs',
    '**/__tests__/**/*.test.js',
    '**/*.test.cjs',
    '**/*.test.js'
  ],

  // Coverage configuration
  collectCoverage: true,
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  
  // Coverage thresholds
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },

  // Files to collect coverage from
  collectCoverageFrom: [
    'src/utils/**/*.cjs',
    'src/utils/**/*.js',
    '!src/utils/**/*.test.cjs',
    '!src/utils/**/*.test.js',
    '!**/node_modules/**',
    '!**/coverage/**'
  ],

  // Setup files
  setupFilesAfterEnv: [],

  // Module paths
  modulePaths: ['<rootDir>'],

  // Transform files (if needed for ES6)
  transform: {},

  // Ignore patterns
  testPathIgnorePatterns: [
    '/node_modules/',
    '/coverage/',
    '/dist/',
    '/build/'
  ],

  // Verbose output
  verbose: true,

  // Clear mocks between tests
  clearMocks: true,

  // Restore mocks between tests
  restoreMocks: true,

  // Reset mocks between tests
  resetMocks: true,

  // Timeout for tests (in milliseconds)
  testTimeout: 10000,

  // Bail after first test failure (set to false for CI)
  bail: false,

  // Maximum number of workers
  maxWorkers: '50%',

  // Error on deprecated APIs
  errorOnDeprecated: true
};
