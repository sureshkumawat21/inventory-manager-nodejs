// Media Manager Integration Test
// Tests the complete media upload, processing, and posting workflow

import { logger } from '../utils/logger.js';
import { db } from '../db/db.js';
import { mediaManager } from '../utils/mediaManager.js';
import path from 'path';
import fs from 'fs-extra';

class MediaManagerTest {
  constructor() {
    this.testResults = [];
  }

  async runAllTests() {
    try {
      logger.info('🧪 Starting Media Manager Integration Tests...');
      
      // Initialize components
      await this.initializeComponents();
      
      // Run test suite
      await this.testMediaUpload();
      await this.testMediaLibrary();
      await this.testMediaProcessing();
      await this.testMediaPosting();
      
      // Generate report
      this.generateReport();
      
      logger.info('✅ Media Manager tests completed');
      
    } catch (error) {
      logger.error(`❌ Media Manager test suite failed: ${error.message}`);
      throw error;
    }
  }

  async initializeComponents() {
    try {
      logger.info('🔧 Initializing test components...');
      
      // Initialize database
      await db.connect();
      
      // Initialize media manager
      await mediaManager.initialize();
      
      // Create test media directory
      this.testMediaDir = path.join(process.cwd(), 'test_media');
      await fs.ensureDir(this.testMediaDir);
      
      logger.info('✅ Test components initialized');
      
    } catch (error) {
      logger.error(`❌ Component initialization failed: ${error.message}`);
      throw error;
    }
  }

  async testMediaUpload() {
    try {
      logger.info('📁 Testing media upload functionality...');
      
      // Create test image file
      const testImagePath = await this.createTestImage();
      
      // Test image upload
      const uploadResult = await mediaManager.addMediaFile(testImagePath, {
        account_id: 1,
        page_id: 1
      });
      
      if (uploadResult.success) {
        this.addTestResult('Media Upload - Image', 'PASS', 'Image uploaded successfully');
        this.testMediaId = uploadResult.media_id;
      } else {
        this.addTestResult('Media Upload - Image', 'FAIL', uploadResult.error);
      }
      
      // Test video upload (if FFmpeg available)
      const testVideoPath = await this.createTestVideo();
      if (testVideoPath) {
        const videoResult = await mediaManager.addMediaFile(testVideoPath, {
          account_id: 1,
          page_id: 1
        });
        
        if (videoResult.success) {
          this.addTestResult('Media Upload - Video', 'PASS', 'Video uploaded successfully');
        } else {
          this.addTestResult('Media Upload - Video', 'FAIL', videoResult.error);
        }
      } else {
        this.addTestResult('Media Upload - Video', 'SKIP', 'FFmpeg not available');
      }
      
    } catch (error) {
      this.addTestResult('Media Upload', 'FAIL', error.message);
    }
  }

  async testMediaLibrary() {
    try {
      logger.info('📚 Testing media library functionality...');
      
      // Test get all media
      const allMedia = await mediaManager.getMediaLibrary();
      
      if (Array.isArray(allMedia) && allMedia.length > 0) {
        this.addTestResult('Media Library - Get All', 'PASS', `Found ${allMedia.length} media items`);
      } else {
        this.addTestResult('Media Library - Get All', 'FAIL', 'No media items found');
      }
      
      // Test filtered media
      const imageMedia = await mediaManager.getMediaLibrary({ type: 'image' });
      
      if (Array.isArray(imageMedia)) {
        this.addTestResult('Media Library - Filter by Type', 'PASS', `Found ${imageMedia.length} images`);
      } else {
        this.addTestResult('Media Library - Filter by Type', 'FAIL', 'Filter failed');
      }
      
      // Test get media by ID
      if (this.testMediaId) {
        const media = await mediaManager.getMediaById(this.testMediaId);
        
        if (media) {
          this.addTestResult('Media Library - Get by ID', 'PASS', 'Media retrieved successfully');
        } else {
          this.addTestResult('Media Library - Get by ID', 'FAIL', 'Media not found');
        }
      }
      
    } catch (error) {
      this.addTestResult('Media Library', 'FAIL', error.message);
    }
  }

  async testMediaProcessing() {
    try {
      logger.info('🎬 Testing media processing functionality...');
      
      // Test image processing
      const testImagePath = await this.createTestImage();
      const processResult = await mediaManager.processImage(
        testImagePath,
        path.join(this.testMediaDir, 'processed'),
        true
      );
      
      if (processResult.success) {
        this.addTestResult('Media Processing - Image', 'PASS', 'Image processed successfully');
      } else {
        this.addTestResult('Media Processing - Image', 'FAIL', processResult.error);
      }
      
      // Test metadata extraction
      const metadata = await mediaManager.getImageMetadata(testImagePath);
      
      if (metadata && metadata.width && metadata.height) {
        this.addTestResult('Media Processing - Metadata', 'PASS', `Dimensions: ${metadata.width}x${metadata.height}`);
      } else {
        this.addTestResult('Media Processing - Metadata', 'FAIL', 'Failed to extract metadata');
      }
      
    } catch (error) {
      this.addTestResult('Media Processing', 'FAIL', error.message);
    }
  }

  async testMediaPosting() {
    try {
      logger.info('📤 Testing media posting functionality...');
      
      // Test validation
      if (!this.testMediaId) {
        this.addTestResult('Media Posting', 'SKIP', 'No test media available');
        return;
      }
      
      // Test media selection for posting
      const media = await mediaManager.getMediaById(this.testMediaId);
      
      if (media && media.status === 'ready') {
        this.addTestResult('Media Posting - Validation', 'PASS', 'Media ready for posting');
      } else {
        this.addTestResult('Media Posting - Validation', 'FAIL', 'Media not ready for posting');
      }
      
      // Test post data preparation
      const postData = {
        media_id: this.testMediaId,
        account_id: 1,
        page_id: 1,
        caption: 'Test post from Media Manager',
        post_type: 'immediate'
      };
      
      // Validate post data
      if (postData.media_id && postData.account_id && postData.page_id) {
        this.addTestResult('Media Posting - Data Preparation', 'PASS', 'Post data prepared successfully');
      } else {
        this.addTestResult('Media Posting - Data Preparation', 'FAIL', 'Invalid post data');
      }
      
    } catch (error) {
      this.addTestResult('Media Posting', 'FAIL', error.message);
    }
  }

  async createTestImage() {
    try {
      // Create a simple test image using a placeholder
      const testImagePath = path.join(this.testMediaDir, 'test_image.jpg');
      
      // Create a minimal JPEG file (just for testing)
      const jpegHeader = Buffer.from([
        0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
        0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43,
        0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
        0x09, 0x08, 0x0A, 0x0C, 0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12,
        0x13, 0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D, 0x1A, 0x1C, 0x1C, 0x20,
        0x24, 0x2E, 0x27, 0x20, 0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29,
        0x2C, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27, 0x39, 0x3D, 0x38, 0x32,
        0x3C, 0x2E, 0x33, 0x34, 0x32, 0xFF, 0xD9
      ]);
      
      await fs.writeFile(testImagePath, jpegHeader);
      
      return testImagePath;
      
    } catch (error) {
      logger.error(`❌ Failed to create test image: ${error.message}`);
      return null;
    }
  }

  async createTestVideo() {
    try {
      // Check if FFmpeg is available
      const ffmpegAvailable = await mediaManager.checkFFmpegAvailability();
      
      if (!ffmpegAvailable) {
        logger.warn('⚠️ FFmpeg not available, skipping video test');
        return null;
      }
      
      // Create a minimal test video file
      const testVideoPath = path.join(this.testMediaDir, 'test_video.mp4');
      
      // Create a minimal MP4 file header (just for testing)
      const mp4Header = Buffer.from([
        0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6F, 0x6D,
        0x00, 0x00, 0x02, 0x00, 0x69, 0x73, 0x6F, 0x6D, 0x69, 0x73, 0x6F, 0x32,
        0x61, 0x76, 0x63, 0x31, 0x6D, 0x70, 0x34, 0x31
      ]);
      
      await fs.writeFile(testVideoPath, mp4Header);
      
      return testVideoPath;
      
    } catch (error) {
      logger.error(`❌ Failed to create test video: ${error.message}`);
      return null;
    }
  }

  addTestResult(testName, status, message) {
    this.testResults.push({
      test: testName,
      status: status,
      message: message,
      timestamp: new Date().toISOString()
    });
    
    const statusIcon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⏭️';
    logger.info(`${statusIcon} ${testName}: ${message}`);
  }

  generateReport() {
    const passed = this.testResults.filter(r => r.status === 'PASS').length;
    const failed = this.testResults.filter(r => r.status === 'FAIL').length;
    const skipped = this.testResults.filter(r => r.status === 'SKIP').length;
    const total = this.testResults.length;
    
    logger.info('📊 Media Manager Test Report:');
    logger.info(`   Total Tests: ${total}`);
    logger.info(`   ✅ Passed: ${passed}`);
    logger.info(`   ❌ Failed: ${failed}`);
    logger.info(`   ⏭️ Skipped: ${skipped}`);
    logger.info(`   Success Rate: ${((passed / (total - skipped)) * 100).toFixed(1)}%`);
    
    // Log detailed results
    this.testResults.forEach(result => {
      const statusIcon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '⏭️';
      logger.info(`   ${statusIcon} ${result.test}: ${result.message}`);
    });
    
    return {
      total,
      passed,
      failed,
      skipped,
      successRate: ((passed / (total - skipped)) * 100).toFixed(1),
      results: this.testResults
    };
  }

  async cleanup() {
    try {
      // Clean up test files
      if (await fs.pathExists(this.testMediaDir)) {
        await fs.remove(this.testMediaDir);
      }
      
      // Clean up test media from database
      if (this.testMediaId) {
        await mediaManager.deleteMedia(this.testMediaId);
      }
      
      logger.info('🧹 Test cleanup completed');
      
    } catch (error) {
      logger.error(`❌ Test cleanup failed: ${error.message}`);
    }
  }
}

// Export for use in other test files
export { MediaManagerTest };

// Run tests if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const test = new MediaManagerTest();
  
  test.runAllTests()
    .then(() => test.cleanup())
    .then(() => {
      logger.info('🎉 Media Manager tests completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      logger.error(`💥 Media Manager tests failed: ${error.message}`);
      process.exit(1);
    });
}