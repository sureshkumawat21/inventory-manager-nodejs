// MediaService Validation Test
// Tests MediaService class compilation and basic functionality

import MediaService from '../services/MediaService.js';
import { logger } from '../utils/logger.js';

class MediaServiceValidation {
  constructor() {
    this.testResults = [];
  }

  async runValidation() {
    try {
      console.log('🧪 Starting MediaService validation...');
      
      // Test 1: Class instantiation
      await this.testClassInstantiation();
      
      // Test 2: Method existence
      await this.testMethodExistence();
      
      // Test 3: File format validation
      await this.testFileFormatValidation();
      
      // Test 4: Data validation
      await this.testDataValidation();
      
      // Generate report
      const report = this.generateReport();
      console.log('✅ MediaService validation completed');
      
      return report;
    } catch (error) {
      console.error(`❌ MediaService validation failed: ${error.message}`);
      throw error;
    }
  }

  async testClassInstantiation() {
    try {
      console.log('📊 Testing MediaService class instantiation...');
      
      const mediaService = new MediaService();
      
      if (mediaService instanceof MediaService) {
        this.addTestResult('Class Instantiation', 'PASS', 'MediaService instantiated successfully');
      } else {
        this.addTestResult('Class Instantiation', 'FAIL', 'MediaService instantiation failed');
      }
      
      // Test properties
      if (mediaService.tableName === 'media_library') {
        this.addTestResult('Table Name', 'PASS', 'Correct table name set');
      } else {
        this.addTestResult('Table Name', 'FAIL', `Expected 'media_library', got '${mediaService.tableName}'`);
      }
      
      if (mediaService.primaryKey === 'id') {
        this.addTestResult('Primary Key', 'PASS', 'Correct primary key set');
      } else {
        this.addTestResult('Primary Key', 'FAIL', `Expected 'id', got '${mediaService.primaryKey}'`);
      }
      
    } catch (error) {
      this.addTestResult('Class Instantiation', 'FAIL', error.message);
    }
  }

  async testMethodExistence() {
    try {
      console.log('🔧 Testing MediaService method existence...');
      
      const mediaService = new MediaService();
      const requiredMethods = [
        'uploadMedia',
        'getMediaById',
        'listMedia',
        'deleteMedia',
        'restoreMedia',
        'updateStatus',
        'generateThumbnail',
        'extractMetadata',
        'getFileType',
        'validateFileFormat',
        'scheduleMediaPosting'
      ];
      
      for (const method of requiredMethods) {
        if (typeof mediaService[method] === 'function') {
          this.addTestResult(`Method ${method}`, 'PASS', 'Method exists and is callable');
        } else {
          this.addTestResult(`Method ${method}`, 'FAIL', 'Method missing or not callable');
        }
      }
      
    } catch (error) {
      this.addTestResult('Method Existence', 'FAIL', error.message);
    }
  }

  async testFileFormatValidation() {
    try {
      console.log('📁 Testing file format validation...');
      
      const mediaService = new MediaService();
      
      // Test supported image formats
      const imageFormats = ['.jpg', '.jpeg', '.png', '.gif'];
      for (const format of imageFormats) {
        const result = mediaService.validateFileFormat(`test${format}`);
        if (result.isSupported && result.type === 'image') {
          this.addTestResult(`Image Format ${format}`, 'PASS', 'Format recognized as supported image');
        } else {
          this.addTestResult(`Image Format ${format}`, 'FAIL', 'Format not recognized correctly');
        }
      }
      
      // Test supported video formats
      const videoFormats = ['.mp4', '.mov', '.avi'];
      for (const format of videoFormats) {
        const result = mediaService.validateFileFormat(`test${format}`);
        if (result.isSupported && result.type === 'video') {
          this.addTestResult(`Video Format ${format}`, 'PASS', 'Format recognized as supported video');
        } else {
          this.addTestResult(`Video Format ${format}`, 'FAIL', 'Format not recognized correctly');
        }
      }
      
      // Test unsupported format
      const unsupportedResult = mediaService.validateFileFormat('test.txt');
      if (!unsupportedResult.isSupported) {
        this.addTestResult('Unsupported Format', 'PASS', 'Unsupported format correctly rejected');
      } else {
        this.addTestResult('Unsupported Format', 'FAIL', 'Unsupported format incorrectly accepted');
      }
      
    } catch (error) {
      this.addTestResult('File Format Validation', 'FAIL', error.message);
    }
  }

  async testDataValidation() {
    try {
      console.log('✅ Testing data validation...');
      
      const mediaService = new MediaService();
      
      // Test valid data
      const validData = {
        filename: 'test.jpg',
        original_filename: 'original.jpg',
        filepath: '/path/to/file.jpg',
        type: 'image',
        size: 1024000
      };
      
      const validResult = await mediaService.validateData(validData);
      if (validResult.isValid) {
        this.addTestResult('Valid Data', 'PASS', 'Valid data accepted');
      } else {
        this.addTestResult('Valid Data', 'FAIL', `Valid data rejected: ${validResult.errors.join(', ')}`);
      }
      
      // Test invalid data (missing required fields)
      const invalidData = {
        filename: 'test.jpg'
        // Missing other required fields
      };
      
      const invalidResult = await mediaService.validateData(invalidData);
      if (!invalidResult.isValid && invalidResult.errors.length > 0) {
        this.addTestResult('Invalid Data', 'PASS', 'Invalid data correctly rejected');
      } else {
        this.addTestResult('Invalid Data', 'FAIL', 'Invalid data incorrectly accepted');
      }
      
      // Test file size validation
      const oversizedData = {
        ...validData,
        size: 5 * 1024 * 1024 * 1024 // 5GB - over limit
      };
      
      const oversizedResult = await mediaService.validateData(oversizedData);
      if (!oversizedResult.isValid) {
        this.addTestResult('File Size Validation', 'PASS', 'Oversized file correctly rejected');
      } else {
        this.addTestResult('File Size Validation', 'FAIL', 'Oversized file incorrectly accepted');
      }
      
    } catch (error) {
      this.addTestResult('Data Validation', 'FAIL', error.message);
    }
  }

  addTestResult(testName, status, message) {
    this.testResults.push({
      test: testName,
      status: status,
      message: message,
      timestamp: new Date().toISOString()
    });
    
    const statusIcon = status === 'PASS' ? '✅' : '❌';
    console.log(`${statusIcon} ${testName}: ${message}`);
  }

  generateReport() {
    const passed = this.testResults.filter(r => r.status === 'PASS').length;
    const failed = this.testResults.filter(r => r.status === 'FAIL').length;
    const total = this.testResults.length;

    return {
      summary: {
        total,
        passed,
        failed,
        successRate: total > 0 ? Math.round((passed / total) * 100) : 0
      },
      results: this.testResults,
      timestamp: new Date().toISOString()
    };
  }
}

// Run validation if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const validation = new MediaServiceValidation();
  validation.runValidation()
    .then(report => {
      console.log('\n📊 MediaService Validation Report:');
      console.log(`Total Tests: ${report.summary.total}`);
      console.log(`Passed: ${report.summary.passed}`);
      console.log(`Failed: ${report.summary.failed}`);
      console.log(`Success Rate: ${report.summary.successRate}%`);
      
      if (report.summary.failed > 0) {
        console.log('\n❌ Failed Tests:');
        report.results
          .filter(r => r.status === 'FAIL')
          .forEach(r => console.log(`  - ${r.test}: ${r.message}`));
      }
      
      process.exit(report.summary.failed > 0 ? 1 : 0);
    })
    .catch(error => {
      console.error('❌ Validation execution failed:', error);
      process.exit(1);
    });
}

export { MediaServiceValidation };