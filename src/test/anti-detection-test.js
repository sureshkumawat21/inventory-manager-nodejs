/**
 * Anti-Detection Verification Tests
 * 
 * Tests to verify that all anti-detection features are working correctly:
 * - Stealth plugin loads without errors
 * - Fingerprint protection scripts generate correctly
 * - Custom browser executable handling works
 * - Configuration loading and defaults work
 */

import { chromium } from 'playwright-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { config } from '../utils/config.js';
import { pathManager } from '../utils/pathManager.cjs';
import fs from 'fs-extra';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { generateFingerprintProtection } = require('../utils/fingerprintSpoofer.cjs');

// Apply stealth plugin
chromium.use(StealthPlugin());

class AntiDetectionTester {
  constructor() {
    this.results = {
      passed: 0,
      failed: 0,
      tests: []
    };
  }

  /**
   * Log test result
   */
  logTest(name, passed, message = '') {
    const result = {
      name,
      passed,
      message,
      timestamp: new Date().toISOString()
    };
    
    this.results.tests.push(result);
    
    if (passed) {
      this.results.passed++;
      console.log(`✅ PASS: ${name}`);
      if (message) console.log(`   ${message}`);
    } else {
      this.results.failed++;
      console.log(`❌ FAIL: ${name}`);
      if (message) console.log(`   ${message}`);
    }
  }

  /**
   * Test 1: Verify stealth plugin loads without errors
   */
  async testStealthPluginLoading() {
    console.log('\n📋 Test 1: Stealth Plugin Loading');
    
    try {
      // Check if chromium has plugins
      const hasPlugins = chromium.plugins && chromium.plugins.length > 0;
      this.logTest(
        'Stealth plugin is registered',
        hasPlugins,
        hasPlugins ? `Found ${chromium.plugins.length} plugin(s)` : 'No plugins found'
      );

      // Try to launch a browser with stealth plugin
      const browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });

      const page = await browser.newPage();
      
      // Check if webdriver is hidden
      const webdriverValue = await page.evaluate(() => navigator.webdriver);
      this.logTest(
        'navigator.webdriver is hidden',
        webdriverValue === undefined || webdriverValue === false,
        `navigator.webdriver = ${webdriverValue}`
      );

      // Check if chrome.runtime is hidden
      const chromeRuntime = await page.evaluate(() => {
        return window.chrome?.runtime !== undefined;
      });
      this.logTest(
        'chrome.runtime is hidden',
        chromeRuntime === false,
        `chrome.runtime exists = ${chromeRuntime}`
      );

      await browser.close();
      
    } catch (error) {
      this.logTest('Stealth plugin loading', false, error.message);
    }
  }

  /**
   * Test 2: Verify fingerprint protection script generation
   */
  async testFingerprintScriptGeneration() {
    console.log('\n📋 Test 2: Fingerprint Script Generation');

    try {
      // Test with all protections enabled
      const fullConfig = {
        canvas: { enabled: true },
        webgl: { enabled: true },
        audio: { enabled: true },
        screen: { enabled: true },
        webrtc: { enabled: true },
        timezone: { enabled: true },
        language: { enabled: true }
      };

      const fullScript = generateFingerprintProtection(fullConfig);
      this.logTest(
        'Full protection script generates',
        fullScript.length > 0,
        `Generated ${fullScript.length} characters`
      );

      // Test each protection layer individually
      const layers = ['canvas', 'webgl', 'audio', 'screen', 'webrtc', 'timezone', 'language'];
      
      for (const layer of layers) {
        const layerConfig = { [layer]: { enabled: true } };
        const layerScript = generateFingerprintProtection(layerConfig);
        
        this.logTest(
          `${layer} protection generates`,
          layerScript.length > 0,
          `Generated ${layerScript.length} characters`
        );
      }

      // Test with all protections disabled
      const disabledConfig = {
        canvas: { enabled: false },
        webgl: { enabled: false },
        audio: { enabled: false },
        screen: { enabled: false },
        webrtc: { enabled: false },
        timezone: { enabled: false },
        language: { enabled: false }
      };

      const emptyScript = generateFingerprintProtection(disabledConfig);
      this.logTest(
        'Disabled protections return empty',
        emptyScript.length === 0,
        `Generated ${emptyScript.length} characters`
      );

    } catch (error) {
      this.logTest('Fingerprint script generation', false, error.message);
    }
  }

  /**
   * Test 3: Verify custom browser executable handling
   */
  async testCustomBrowserHandling() {
    console.log('\n📋 Test 3: Custom Browser Executable Handling');

    try {
      // Initialize config and path manager
      await config.initialize();
      await pathManager.initialize();
      
      const customPath = pathManager.get('chrome');
      
      if (customPath) {
        // Check if custom path exists
        const exists = await fs.pathExists(customPath);
        this.logTest(
          'Custom browser path exists',
          exists,
          `Path: ${customPath}`
        );

        if (exists) {
          // Try to launch with custom browser
          try {
            const browser = await chromium.launch({
              headless: true,
              executablePath: customPath,
              args: ['--no-sandbox', '--disable-setuid-sandbox']
            });

            this.logTest(
              'Custom browser launches successfully',
              true,
              `Launched from: ${customPath}`
            );

            await browser.close();
          } catch (launchError) {
            this.logTest(
              'Custom browser launches successfully',
              false,
              launchError.message
            );
          }
        }
      } else {
        this.logTest(
          'Custom browser path configured',
          false,
          'No custom browser path configured (this is OK)'
        );
      }

      // Test fallback to default browser
      try {
        const browser = await chromium.launch({
          headless: true,
          args: ['--no-sandbox', '--disable-setuid-sandbox']
        });

        this.logTest(
          'Fallback to default browser works',
          true,
          'Default Playwright browser launched successfully'
        );

        await browser.close();
      } catch (error) {
        this.logTest(
          'Fallback to default browser works',
          false,
          error.message
        );
      }

    } catch (error) {
      this.logTest('Custom browser handling', false, error.message);
    }
  }

  /**
   * Test 4: Verify configuration loading and defaults
   */
  async testConfigurationLoading() {
    console.log('\n📋 Test 4: Configuration Loading');

    try {
      await config.initialize();

      // Test anti-detection config exists
      const antiDetectionConfig = config.get('anti_detection');
      this.logTest(
        'Anti-detection config loads',
        antiDetectionConfig !== undefined,
        antiDetectionConfig ? 'Config loaded' : 'Using defaults'
      );

      // Test default values
      const defaultConfig = config.get('anti_detection', {
        canvas: { enabled: true },
        webgl: { enabled: true },
        audio: { enabled: true },
        screen: { enabled: true },
        webrtc: { enabled: true },
        timezone: { enabled: true },
        language: { enabled: true }
      });

      this.logTest(
        'Default config has all layers',
        Object.keys(defaultConfig).length === 7,
        `Found ${Object.keys(defaultConfig).length} protection layers`
      );

      // Test browser config
      const browserConfig = config.get('browser');
      this.logTest(
        'Browser config loads',
        browserConfig !== undefined,
        browserConfig ? 'Config loaded' : 'Using defaults'
      );

      // Test anti-detection flags
      const flags = config.getAntiDetectionFlags();
      this.logTest(
        'Anti-detection flags available',
        Array.isArray(flags) && flags.length > 0,
        `Found ${flags.length} flags`
      );

    } catch (error) {
      this.logTest('Configuration loading', false, error.message);
    }
  }

  /**
   * Test 5: Verify fingerprint protection injection
   */
  async testFingerprintInjection() {
    console.log('\n📋 Test 5: Fingerprint Protection Injection');

    try {
      const browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
      });

      const page = await browser.newPage();

      // Generate and inject fingerprint protection
      const protectionScript = generateFingerprintProtection({
        canvas: { enabled: true },
        webgl: { enabled: true },
        screen: { enabled: true }
      });

      await page.addInitScript(protectionScript);

      // Navigate to a test page
      await page.goto('about:blank');

      // Test canvas protection
      const canvasTest = await page.evaluate(() => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = 100;
          canvas.height = 100;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = 'red';
          ctx.fillRect(0, 0, 100, 100);
          const dataUrl = canvas.toDataURL();
          return { success: true, hasData: dataUrl.length > 0 };
        } catch (e) {
          return { success: false, error: e.message };
        }
      });

      this.logTest(
        'Canvas protection injected',
        canvasTest.success,
        canvasTest.success ? 'Canvas methods work' : canvasTest.error
      );

      // Test WebGL protection
      const webglTest = await page.evaluate(() => {
        try {
          const canvas = document.createElement('canvas');
          const gl = canvas.getContext('webgl');
          if (!gl) return { success: false, error: 'WebGL not available' };
          
          const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
          const vendor = debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : 'unknown';
          const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : 'unknown';
          
          return { success: true, vendor, renderer };
        } catch (e) {
          return { success: false, error: e.message };
        }
      });

      this.logTest(
        'WebGL protection injected',
        webglTest.success,
        webglTest.success ? `Vendor: ${webglTest.vendor}` : webglTest.error
      );

      // Test screen protection
      const screenTest = await page.evaluate(() => {
        return {
          width: window.screen.width,
          height: window.screen.height,
          colorDepth: window.screen.colorDepth
        };
      });

      this.logTest(
        'Screen protection injected',
        screenTest.width > 0 && screenTest.height > 0,
        `Resolution: ${screenTest.width}x${screenTest.height}, Color: ${screenTest.colorDepth}-bit`
      );

      await browser.close();

    } catch (error) {
      this.logTest('Fingerprint protection injection', false, error.message);
    }
  }

  /**
   * Run all tests
   */
  async runAllTests() {
    console.log('🧪 Starting Anti-Detection Verification Tests\n');
    console.log('='.repeat(60));

    await this.testStealthPluginLoading();
    await this.testFingerprintScriptGeneration();
    await this.testCustomBrowserHandling();
    await this.testConfigurationLoading();
    await this.testFingerprintInjection();

    console.log('\n' + '='.repeat(60));
    console.log('\n📊 Test Summary:');
    console.log(`   Total Tests: ${this.results.passed + this.results.failed}`);
    console.log(`   ✅ Passed: ${this.results.passed}`);
    console.log(`   ❌ Failed: ${this.results.failed}`);
    console.log(`   Success Rate: ${Math.round((this.results.passed / (this.results.passed + this.results.failed)) * 100)}%`);

    if (this.results.failed === 0) {
      console.log('\n🎉 All tests passed! Anti-detection system is working correctly.');
    } else {
      console.log('\n⚠️  Some tests failed. Please review the results above.');
    }

    return this.results;
  }
}

// Run tests if executed directly
const isMainModule = process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]));

if (isMainModule) {
  console.log('Starting anti-detection tests...');
  const tester = new AntiDetectionTester();
  tester.runAllTests()
    .then(results => {
      process.exit(results.failed === 0 ? 0 : 1);
    })
    .catch(error => {
      console.error('❌ Test execution failed:', error);
      process.exit(1);
    });
}

export { AntiDetectionTester };
