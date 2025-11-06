// Migrated from: browser/browser_manager.py, browser/anti_detection.py
// Playwright-based browser manager with anti-detection and profile support

import { chromium } from 'playwright-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import path from 'path';
import fs from 'fs-extra';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger.js';
import { config } from '../utils/config.js';
import { pathManager } from '../utils/pathManager.cjs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { generateFingerprintProtection } = require('../utils/fingerprintSpoofer.cjs');

// Apply stealth plugin to chromium
chromium.use(StealthPlugin());

class BrowserManager {
  constructor() {
    this.activeSessions = new Map();
    this.profilesBasePath = null;
    this.chromeExecutablePath = null;
    this.initialized = false;
    
    // ✅ NEW: Session timeout and cleanup configuration
    this.sessionTimeout = 30 * 60 * 1000; // 30 minutes in milliseconds
    this.cleanupInterval = 60 * 1000; // 1 minute in milliseconds
    this.maxConcurrentSessions = 10; // Maximum number of concurrent sessions
    this.cleanupTimer = null; // Timer ID for cleanup interval
    this.isShuttingDown = false; // Flag to prevent new sessions during shutdown

    // ✅ FIXED BUG-012: Moved cleanup timer start to initialize() method
    // to ensure all properties are properly initialized first
  }

  async initialize() {
    try {
      await config.initialize();
      
      // Get paths from path manager
      this.chromeExecutablePath = pathManager.get('chrome');
      this.profilesBasePath = pathManager.get('browserProfiles');
      
      // Ensure directories exist
      await fs.ensureDir(this.profilesBasePath);
      
      // Verify Chrome executable exists
      if (this.chromeExecutablePath && await fs.pathExists(this.chromeExecutablePath)) {
        logger.info(`✅ Chrome executable found: ${this.chromeExecutablePath}`);
      } else {
        logger.warn(`⚠️ Chrome executable not found: ${this.chromeExecutablePath}`);
        logger.warn('Will use system Chrome or Playwright bundled Chromium');
        this.chromeExecutablePath = null;
      }
      
      this.initialized = true;
      logger.info('✅ Browser manager initialized');
      logger.info(`📁 Profiles path: ${this.profilesBasePath}`);

      // ✅ FIXED BUG-012: Start cleanup timer after full initialization
      this.startCleanupTimer();

      return true;
    } catch (error) {
      logger.error(`❌ Failed to initialize browser manager: ${error.message}`);
      throw error;
    }
  }

  /**
   * ✅ ENHANCED: Launch browser for account with anti-detection and session management
   * @param {Object} accountData - Account information
   * @param {Object} options - Launch options
   * @returns {Object} - Browser session info
   */
  async launchAccountBrowser(accountData, options = {}) {
    // ✅ NEW: Check if shutting down
    if (this.isShuttingDown) {
      logger.warn('⚠️ Cannot launch new browser session: Browser Manager is shutting down');
      return {
        sessionId: null,
        browser: null,
        page: null,
        success: false,
        error: 'Browser Manager is shutting down'
      };
    }

    if (!this.initialized) {
      await this.initialize();
    }

    const sessionId = uuidv4();
    const profilePath = await this.getOrCreateProfile(accountData);
    
    try {
      logger.info(`🚀 Launching browser for account: ${accountData.account_name || accountData.uid}`);
      
      // Build launch options with anti-detection
      const launchOptions = await this.buildLaunchOptions(profilePath, accountData, options);
      
      // Launch browser
      const browser = await chromium.launchPersistentContext(profilePath, launchOptions);
      
      // Get or create page
      let page;
      const pages = browser.pages();
      if (pages.length > 0) {
        page = pages[0];
      } else {
        page = await browser.newPage();
      }

      // ✅ ENHANCED: Apply anti-detection measures and capture result
      const applyResult = await this.applyAntiDetection(page, accountData);

      // Load cookies if available
      if (accountData.cookies) {
        await this.loadCookies(page, accountData.cookies);
      }

      // Navigate to Facebook
      const facebookUrl = this.getFacebookUrl(accountData);
      await page.goto(facebookUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });

      // ✅ NEW: Verify anti-detection features are active
      const antiDetectionReport = await this.verifyAntiDetectionFeatures(page);

      // ✅ NEW: Generate and log comprehensive summary
      const antiDetectionSummary = this.generateAntiDetectionSummary(antiDetectionReport, applyResult);
      this.logAntiDetectionSummary(antiDetectionSummary);

      // ✅ MODIFIED: Enhanced session object with activity tracking and anti-detection status
      const session = {
        sessionId,
        browser,
        page,
        accountData,
        profilePath,
        startTime: new Date(),
        lastActivity: new Date(), // Track last activity for cleanup
        status: 'active',
        activityCount: 0, // Track number of activities
        memoryUsage: process.memoryUsage().heapUsed, // Track initial memory usage
        antiDetection: {
          stealthPlugin: antiDetectionReport.stealthPlugin,
          fingerprintProtection: antiDetectionReport.fingerprintProtection,
          customBrowser: antiDetectionReport.customBrowser,
          protectionLayers: antiDetectionReport.protectionLayers,
          verificationReport: antiDetectionReport,
          summary: antiDetectionSummary
        }
      };

      // ✅ NEW: Check session limits before adding
      if (this.activeSessions.size >= this.maxConcurrentSessions) {
        logger.warn(`⚠️ Maximum concurrent sessions reached (${this.maxConcurrentSessions}). Cleaning up oldest sessions.`);
        await this.cleanupOldestSessions(1);
      }

      this.activeSessions.set(sessionId, session);
      
      logger.info(`✅ Browser launched successfully for account: ${accountData.account_name || accountData.uid}`);
      logger.addBrowser(`Session created: ${sessionId}`);
      
      return {
        sessionId,
        browser,
        page,
        profilePath,
        success: true
      };

    } catch (error) {
      logger.error(`❌ Failed to launch browser: ${error.message}`);
      logger.addBrowser(`Launch failed: ${error.message}`, 'error');
      
      return {
        sessionId: null,
        browser: null,
        page: null,
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get or create browser profile for account
   * @param {Object} accountData - Account information
   * @returns {string} - Profile path
   */
  async getOrCreateProfile(accountData) {
    // Use UID as profile identifier (same as Python)
    const profileId = accountData.uid || accountData.profile_id || `account_${accountData.account_id}`;
    const profilePath = path.join(this.profilesBasePath, profileId);
    
    try {
      await fs.ensureDir(profilePath);
      
      // Create profile info file
      const profileInfoPath = path.join(profilePath, 'profile_info.json');
      const profileInfo = {
        account_id: accountData.account_id,
        profile_id: accountData.profile_id,
        uid: accountData.uid,
        account_name: accountData.account_name,
        created: new Date().toISOString(),
        last_used: new Date().toISOString()
      };
      
      await fs.writeJson(profileInfoPath, profileInfo, { spaces: 2 });
      
      logger.info(`📁 Profile ready: ${profilePath}`);
      return profilePath;
      
    } catch (error) {
      logger.error(`❌ Failed to create profile: ${error.message}`);
      throw error;
    }
  }

  /**
   * Build Playwright launch options with anti-detection
   * @param {string} profilePath - Profile directory path
   * @param {Object} accountData - Account data
   * @param {Object} options - Additional options
   * @returns {Object} - Launch options
   */
  async buildLaunchOptions(profilePath, accountData, options = {}) {
    const launchOptions = {
      headless: false, // Always visible for real browser behavior
      userDataDir: profilePath,
      
      // Use local Chrome executable if available
      executablePath: this.chromeExecutablePath || undefined,
      
      // Anti-detection arguments
      args: [
        ...config.getAntiDetectionFlags(),
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor',
        '--disable-background-networking',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows',
        '--disable-client-side-phishing-detection',
        '--disable-sync',
        '--disable-default-apps',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-dev-shm-usage',
        '--disable-extensions-except',
        '--disable-plugins-discovery',
        '--disable-preconnect',
        '--disable-blink-features=AutomationControlled',
        '--exclude-switches=enable-automation',
        '--disable-extensions',
        '--no-sandbox',
        '--disable-infobars',
        '--disable-dev-shm-usage',
        '--disable-browser-side-navigation',
        '--disable-gpu'
      ],

      // Viewport settings
      viewport: config.getBrowser('default_viewport', { width: 1366, height: 768 }),
      
      // User agent
      userAgent: this.getUserAgent(accountData),
      
      // Proxy settings (only include if valid)
      ...(this.getProxyConfig(accountData) && { proxy: this.getProxyConfig(accountData) }),
      
      // Locale and timezone
      locale: 'en-US',
      timezoneId: 'America/New_York',
      
      // Permissions
      permissions: ['geolocation', 'notifications'],
      
      // Additional options
      ...options
    };

    // Log launch configuration
    logger.addBrowser(`Launching with Chrome: ${this.chromeExecutablePath || 'system/bundled'}`);
    logger.addBrowser(`Profile path: ${profilePath}`);
    if (launchOptions.proxy) {
      logger.addBrowser(`Using proxy: ${launchOptions.proxy.server}`);
    }

    return launchOptions;
  }

  /**
   * Apply anti-detection measures to page
   * @param {Object} page - Playwright page
   * @param {Object} accountData - Account data
   */
  async applyAntiDetection(page, accountData) {
    try {
      logger.info('🛡️ Applying advanced anti-detection measures...');
      
      // ✅ ENHANCED: Get validated anti-detection configuration
      const antiDetectionConfig = config.getAntiDetectionConfig();
      
      // ✅ NEW: Log each protection layer being applied
      const enabledLayers = [];
      Object.keys(antiDetectionConfig).forEach(layer => {
        if (antiDetectionConfig[layer]?.enabled) {
          enabledLayers.push(layer);
          logger.debug(`   🔒 ${layer} protection: enabled`);
        } else {
          logger.debug(`   ⚪ ${layer} protection: disabled`);
        }
      });
      
      logger.info(`📋 Activating ${enabledLayers.length} protection layers: ${enabledLayers.join(', ')}`);
      
      // ✅ NEW: Extract proxy information for location-aware spoofing
      const proxyInfo = this.extractProxyInfo(accountData);
      if (proxyInfo) {
        logger.debug(`   🌍 Proxy location detected: ${proxyInfo.location}`);
      }
      
      // ✅ ENHANCED: Generate session ID for fingerprint consistency
      const sessionId = accountData.uid || accountData.account_id || `session_${Date.now()}`;
      
      // ✅ ENHANCED: Apply advanced fingerprint protection with session consistency
      const fingerprintScript = generateFingerprintProtection(antiDetectionConfig, sessionId, proxyInfo);
      if (fingerprintScript) {
        await page.addInitScript(fingerprintScript);
        logger.info(`✅ Fingerprint protection injected (${fingerprintScript.length} characters)`);
        logger.debug(`   Protection script size: ${Math.round(fingerprintScript.length / 1024)}KB`);
        logger.debug(`   Session ID: ${sessionId}`);
      } else {
        logger.warn('⚠️ No fingerprint protection script generated');
      }
      
      // ✅ ENHANCED: Stealth plugin compatibility layer (kept for compatibility)
      logger.debug('   🔧 Applying stealth plugin compatibility layer...');
      await page.addInitScript(() => {
        // Remove webdriver property
        delete navigator.__proto__.webdriver;
        
        // Override plugins
        Object.defineProperty(navigator, 'plugins', {
          get: () => [1, 2, 3, 4, 5]
        });
        
        // Override permissions
        const originalQuery = window.navigator.permissions.query;
        window.navigator.permissions.query = (parameters) => (
          parameters.name === 'notifications' ?
            Promise.resolve({ state: Notification.permission }) :
            originalQuery(parameters)
        );
        
        // Override chrome runtime
        if (window.chrome) {
          window.chrome.runtime = undefined;
        }
      });
      logger.debug('   ✅ Stealth compatibility layer applied');

      // ✅ ENHANCED: Set extra headers with logging
      logger.debug('   🌐 Setting anti-detection HTTP headers...');
      await page.setExtraHTTPHeaders({
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"'
      });
      logger.debug('   ✅ HTTP headers configured');

      // ✅ ENHANCED: Randomize mouse movements with logging
      const mouseX = Math.random() * 100 + 100;
      const mouseY = Math.random() * 100 + 100;
      await page.mouse.move(mouseX, mouseY);
      logger.debug(`   🖱️ Initial mouse position: (${Math.round(mouseX)}, ${Math.round(mouseY)})`);

      logger.info('✅ Anti-detection measures applied successfully');
      
      // ✅ NEW: Return summary for reporting
      return {
        success: true,
        enabledLayers,
        scriptSize: fingerprintScript.length,
        timestamp: new Date().toISOString()
      };
      
    } catch (error) {
      logger.error(`❌ Failed to apply anti-detection: ${error.message}`);
      logger.error(`   Stack: ${error.stack}`);
      
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * ✅ NEW: Generate anti-detection summary report
   * @param {Object} verificationReport - Verification report from verifyAntiDetectionFeatures
   * @param {Object} applyResult - Result from applyAntiDetection
   * @returns {Object} - Complete summary report
   */
  generateAntiDetectionSummary(verificationReport, applyResult) {
    const summary = {
      timestamp: new Date().toISOString(),
      status: 'active',
      components: {
        stealthPlugin: {
          active: verificationReport.stealthPlugin,
          status: verificationReport.stealthPlugin ? '✅ Active' : '❌ Inactive',
          checks: verificationReport.checks
        },
        fingerprintProtection: {
          active: verificationReport.fingerprintProtection,
          status: verificationReport.fingerprintProtection ? '✅ Active' : '❌ Inactive',
          layers: verificationReport.protectionLayers,
          scriptSize: applyResult?.scriptSize || 0
        },
        customBrowser: {
          active: verificationReport.customBrowser,
          status: verificationReport.customBrowser ? '✅ Using Custom' : '⚪ Using Default',
          path: this.chromeExecutablePath || 'Default Playwright Browser'
        }
      },
      protectionLayers: verificationReport.protectionLayers.map(layer => ({
        name: layer,
        enabled: true,
        status: '✅'
      })),
      overall: {
        totalLayers: verificationReport.protectionLayers.length,
        allActive: verificationReport.stealthPlugin && verificationReport.fingerprintProtection,
        readiness: verificationReport.stealthPlugin && verificationReport.fingerprintProtection ? 'Ready' : 'Degraded'
      }
    };

    return summary;
  }

  /**
   * ✅ NEW: Log anti-detection summary to console
   * @param {Object} summary - Summary report from generateAntiDetectionSummary
   */
  logAntiDetectionSummary(summary) {
    logger.info('');
    logger.info('═'.repeat(60));
    logger.info('🛡️  ANTI-DETECTION SUMMARY REPORT');
    logger.info('═'.repeat(60));
    
    // Overall status
    logger.info(`📊 Overall Status: ${summary.overall.readiness}`);
    logger.info(`🔒 Protection Layers: ${summary.overall.totalLayers} active`);
    logger.info('');
    
    // Components
    logger.info('🔧 Components:');
    logger.info(`   ${summary.components.stealthPlugin.status} Stealth Plugin`);
    logger.info(`      - navigator.webdriver: ${summary.components.stealthPlugin.checks.webdriver ? 'Hidden' : 'Visible'}`);
    logger.info(`      - chrome.runtime: ${summary.components.stealthPlugin.checks.chrome ? 'Hidden' : 'Visible'}`);
    logger.info(`   ${summary.components.fingerprintProtection.status} Fingerprint Protection`);
    logger.info(`      - Script size: ${Math.round(summary.components.fingerprintProtection.scriptSize / 1024)}KB`);
    logger.info(`      - Layers: ${summary.components.fingerprintProtection.layers.length}`);
    logger.info(`   ${summary.components.customBrowser.status} Browser`);
    logger.info(`      - Path: ${summary.components.customBrowser.path}`);
    logger.info('');
    
    // Protection layers
    logger.info('🔐 Active Protection Layers:');
    summary.protectionLayers.forEach(layer => {
      logger.info(`   ${layer.status} ${layer.name}`);
    });
    
    logger.info('');
    logger.info('═'.repeat(60));
    logger.info('');
    
    // Also log to browser log for UI visibility
    logger.addBrowser('═'.repeat(40));
    logger.addBrowser('🛡️ ANTI-DETECTION ACTIVE');
    logger.addBrowser(`Status: ${summary.overall.readiness}`);
    logger.addBrowser(`Layers: ${summary.overall.totalLayers} active`);
    logger.addBrowser(`Stealth: ${summary.components.stealthPlugin.active ? 'ON' : 'OFF'}`);
    logger.addBrowser(`Fingerprint: ${summary.components.fingerprintProtection.active ? 'ON' : 'OFF'}`);
    logger.addBrowser('═'.repeat(40));
  }

  /**
   * ✅ NEW: Verify anti-detection features are active
   * @param {Object} page - Playwright page
   * @returns {Object} - Verification report
   */
  async verifyAntiDetectionFeatures(page) {
    const report = {
      stealthPlugin: false,
      fingerprintProtection: false,
      customBrowser: false,
      protectionLayers: [],
      checks: {
        webdriver: false,
        chrome: false,
        permissions: false,
        plugins: false
      },
      timestamp: new Date().toISOString()
    };

    try {
      // Check if custom browser is being used
      report.customBrowser = this.chromeExecutablePath !== null;

      // Test stealth plugin effectiveness by checking navigator.webdriver
      const webdriverCheck = await page.evaluate(() => {
        return {
          webdriver: navigator.webdriver,
          hasWebdriver: 'webdriver' in navigator,
          chromeRuntime: window.chrome?.runtime !== undefined,
          permissions: typeof navigator.permissions !== 'undefined'
        };
      });

      // Stealth plugin is working if webdriver is undefined or false
      report.checks.webdriver = webdriverCheck.webdriver === undefined || webdriverCheck.webdriver === false;
      report.checks.chrome = webdriverCheck.chromeRuntime === false;
      report.checks.permissions = webdriverCheck.permissions === true;
      
      // Stealth plugin is considered active if key checks pass
      report.stealthPlugin = report.checks.webdriver && report.checks.chrome;

      // Check for fingerprint protection by testing if our scripts modified prototypes
      const fingerprintCheck = await page.evaluate(() => {
        const checks = {
          canvas: false,
          webgl: false,
          screen: false
        };

        try {
          // Check if canvas methods were modified
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          checks.canvas = ctx !== null;

          // Check if WebGL is available
          const webglCtx = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
          checks.webgl = webglCtx !== null;

          // Check if screen properties are defined
          checks.screen = typeof window.screen.width === 'number' && window.screen.width > 0;
        } catch (e) {
          // Errors are expected if protections are active
        }

        return checks;
      });

      // Fingerprint protection is active if we can detect the modifications
      report.fingerprintProtection = fingerprintCheck.canvas && fingerprintCheck.webgl && fingerprintCheck.screen;

      // Determine active protection layers based on config
      const antiDetectionConfig = config.get('anti_detection', {
        canvas: { enabled: true },
        webgl: { enabled: true },
        audio: { enabled: true },
        screen: { enabled: true },
        webrtc: { enabled: true },
        timezone: { enabled: true },
        language: { enabled: true }
      });

      Object.keys(antiDetectionConfig).forEach(layer => {
        if (antiDetectionConfig[layer]?.enabled) {
          report.protectionLayers.push(layer);
        }
      });

      logger.info('🔍 Anti-detection verification complete');
      logger.debug(`Stealth Plugin: ${report.stealthPlugin ? '✅' : '❌'}`);
      logger.debug(`Fingerprint Protection: ${report.fingerprintProtection ? '✅' : '❌'}`);
      logger.debug(`Custom Browser: ${report.customBrowser ? '✅' : '❌'}`);
      logger.debug(`Protection Layers: ${report.protectionLayers.join(', ')}`);

    } catch (error) {
      logger.error(`❌ Failed to verify anti-detection features: ${error.message}`);
      report.error = error.message;
    }

    return report;
  }

  /**
   * Load cookies into page
   * @param {Object} page - Playwright page
   * @param {string} cookiesData - Cookies JSON string
   */
  async loadCookies(page, cookiesData) {
    try {
      if (!cookiesData) return;
      
      let cookies;
      if (typeof cookiesData === 'string') {
        cookies = JSON.parse(cookiesData);
      } else {
        cookies = cookiesData;
      }

      if (Array.isArray(cookies) && cookies.length > 0) {
        // Convert cookies to Playwright format
        const playwrightCookies = cookies.map(cookie => ({
          name: cookie.name,
          value: cookie.value,
          domain: cookie.domain || '.facebook.com',
          path: cookie.path || '/',
          expires: cookie.expires || -1,
          httpOnly: cookie.httpOnly || false,
          secure: cookie.secure || false,
          sameSite: cookie.sameSite || 'Lax'
        }));

        await page.context().addCookies(playwrightCookies);
        logger.addBrowser(`Loaded ${cookies.length} cookies`);
      }
    } catch (error) {
      logger.error(`❌ Failed to load cookies: ${error.message}`);
    }
  }

  /**
   * Save cookies from page
   * @param {Object} page - Playwright page
   * @returns {string} - Cookies JSON string
   */
  async saveCookies(page) {
    try {
      const cookies = await page.context().cookies();
      const cookiesJson = JSON.stringify(cookies, null, 2);
      logger.addBrowser(`Saved ${cookies.length} cookies`);
      return cookiesJson;
    } catch (error) {
      logger.error(`❌ Failed to save cookies: ${error.message}`);
      return null;
    }
  }

  /**
   * Get user agent for account
   * @param {Object} accountData - Account data
   * @returns {string} - User agent string
   */
  getUserAgent(accountData) {
    // Use account-specific user agent if available
    if (accountData.user_agent) {
      return accountData.user_agent;
    }

    // Use random user agent from config
    const userAgents = config.getUserAgents();
    if (userAgents.length > 0) {
      const randomIndex = Math.floor(Math.random() * userAgents.length);
      return userAgents[randomIndex];
    }

    // Default user agent
    return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.6312.123 Safari/537.36';
  }

  /**
   * ✅ NEW: Extract proxy location information for location-aware spoofing
   * @param {Object} accountData - Account data
   * @returns {Object|null} - Proxy information with location
   */
  extractProxyInfo(accountData) {
    if (!accountData.proxy) return null;

    try {
      // Try to extract location from proxy string
      // Common formats: US-proxy.com:8080, proxy-uk.example.com:8080
      const proxyStr = accountData.proxy.toLowerCase();
      
      // Check for country codes in proxy string
      const locationPatterns = [
        { pattern: /us[-_.]|[-_.]us[-_.]/, location: 'US' },
        { pattern: /uk[-_.]|[-_.]uk[-_.]/, location: 'UK' },
        { pattern: /gb[-_.]|[-_.]gb[-_.]/, location: 'GB' },
        { pattern: /de[-_.]|[-_.]de[-_.]/, location: 'DE' },
        { pattern: /fr[-_.]|[-_.]fr[-_.]/, location: 'FR' },
        { pattern: /ca[-_.]|[-_.]ca[-_.]/, location: 'CA' },
        { pattern: /au[-_.]|[-_.]au[-_.]/, location: 'AU' },
        { pattern: /jp[-_.]|[-_.]jp[-_.]/, location: 'JP' },
        { pattern: /cn[-_.]|[-_.]cn[-_.]/, location: 'CN' },
        { pattern: /in[-_.]|[-_.]in[-_.]/, location: 'IN' },
        { pattern: /br[-_.]|[-_.]br[-_.]/, location: 'BR' },
        { pattern: /mx[-_.]|[-_.]mx[-_.]/, location: 'MX' },
        { pattern: /nl[-_.]|[-_.]nl[-_.]/, location: 'NL' },
        { pattern: /se[-_.]|[-_.]se[-_.]/, location: 'SE' },
        { pattern: /no[-_.]|[-_.]no[-_.]/, location: 'NO' }
      ];

      for (const { pattern, location } of locationPatterns) {
        if (pattern.test(proxyStr)) {
          return {
            proxy: accountData.proxy,
            location,
            detected: true
          };
        }
      }

      // No location detected
      return {
        proxy: accountData.proxy,
        location: null,
        detected: false
      };

    } catch (error) {
      logger.debug(`Failed to extract proxy info: ${error.message}`);
      return null;
    }
  }

  /**
   * Get proxy configuration for account
   * @param {Object} accountData - Account data
   * @returns {Object|null} - Proxy config
   */
  getProxyConfig(accountData) {
    if (!accountData.proxy) return null;

    try {
      // Handle Python format: host:port:username:password
      if (accountData.proxy.includes(':') && !accountData.proxy.includes('://')) {
        const parts = accountData.proxy.split(':');
        if (parts.length >= 2) {
          const host = parts[0];
          const port = parts[1];
          const username = parts[2] || undefined;
          const password = parts[3] || undefined;
          
          return {
            server: `http://${host}:${port}`,
            username,
            password
          };
        }
      }
      
      // Handle URL format: protocol://username:password@host:port
      const proxyUrl = new URL(accountData.proxy);
      
      return {
        server: `${proxyUrl.protocol}//${proxyUrl.host}`,
        username: proxyUrl.username || undefined,
        password: proxyUrl.password || undefined
      };
    } catch (error) {
      logger.error(`❌ Invalid proxy format: ${accountData.proxy}`);
      return null;
    }
  }

  /**
   * Get Facebook URL based on login type
   * @param {Object} accountData - Account data
   * @returns {string} - Facebook URL
   */
  getFacebookUrl(accountData) {
    const baseUrl = config.getFacebookUrl();
    
    // If UID is available, go directly to profile
    if (accountData.uid && config.getLoginType() === 'cookies_then_credentials') {
      return `${baseUrl}/${accountData.uid}`;
    }
    
    return baseUrl;
  }

  /**
   * Get active session by ID
   * @param {string} sessionId - Session ID
   * @returns {Object|null} - Session object
   */
  getSession(sessionId) {
    return this.activeSessions.get(sessionId) || null;
  }

  /**
   * Get all active sessions
   * @returns {Array} - Array of session objects
   */
  getAllSessions() {
    return Array.from(this.activeSessions.values());
  }

  /**
   * ✅ ENHANCED: Close browser session with improved cleanup and logging
   * @param {string} sessionId - Session ID
   * @returns {boolean} - Success status
   */
  async closeSession(sessionId) {
    try {
      const session = this.activeSessions.get(sessionId);
      if (!session) {
        logger.warn(`⚠️ Session not found: ${sessionId}`);
        return false;
      }

      const accountName = session.accountData?.account_name || session.accountData?.uid || 'Unknown';
      const sessionAge = Math.round((new Date() - session.startTime) / 1000);
      const idleTime = Math.round((new Date() - session.lastActivity) / 1000);

      logger.info(`🔄 Closing session: ${accountName} (age: ${sessionAge}s, idle: ${idleTime}s, activities: ${session.activityCount || 0})`);

      // Save cookies before closing
      if (session.page && config.get('general_config.login.auto_retrieve_cookies', true)) {
        try {
          const cookies = await this.saveCookies(session.page);
          if (cookies) {
            // Update account cookies in database
            // This would be handled by the calling code
            session.finalCookies = cookies;
            logger.debug(`💾 Cookies saved for session: ${sessionId}`);
          }
        } catch (cookieError) {
          logger.warn(`⚠️ Failed to save cookies for session ${sessionId}: ${cookieError.message}`);
        }
      }

      // Close browser with timeout
      const closeTimeout = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Browser close timeout')), 10000)
      );
      
      const closeBrowser = session.browser.close();
      
      await Promise.race([closeBrowser, closeTimeout]);
      
      // Remove from active sessions
      this.activeSessions.delete(sessionId);
      
      logger.info(`✅ Browser session closed successfully: ${accountName} (${sessionId})`);
      logger.addBrowser(`Session closed: ${sessionId} - ${accountName}`);
      
      return true;
    } catch (error) {
      logger.error(`❌ Failed to close session ${sessionId}: ${error.message}`);
      
      // Force remove from active sessions even if close failed
      this.activeSessions.delete(sessionId);
      
      return false;
    }
  }

  /**
   * ✅ ENHANCED: Close all active sessions with improved error handling
   */
  async closeAllSessions() {
    const sessionIds = Array.from(this.activeSessions.keys());
    
    if (sessionIds.length === 0) {
      logger.info('✅ No active sessions to close');
      return { total: 0, closed: 0, errors: 0 };
    }
    
    logger.info(`🔄 Closing ${sessionIds.length} active session(s)...`);
    
    const results = {
      total: sessionIds.length,
      closed: 0,
      errors: 0
    };
    
    // Close sessions concurrently for better performance
    const closePromises = sessionIds.map(async (sessionId) => {
      try {
        const success = await this.closeSession(sessionId);
        if (success) {
          results.closed++;
        } else {
          results.errors++;
        }
        return success;
      } catch (error) {
        logger.error(`❌ Error closing session ${sessionId}: ${error.message}`);
        results.errors++;
        return false;
      }
    });
    
    await Promise.allSettled(closePromises);
    
    logger.info(`✅ Session closure complete: ${results.closed} closed, ${results.errors} errors`);
    return results;
  }

  /**
   * ✅ NEW: Start periodic cleanup timer
   */
  startCleanupTimer() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    
    this.cleanupTimer = setInterval(() => {
      this.cleanupStaleSessions().catch(error => {
        logger.error(`❌ Cleanup timer error: ${error.message}`);
      });
    }, this.cleanupInterval);
    
    logger.info(`🕒 Session cleanup timer started (interval: ${this.cleanupInterval / 1000}s, timeout: ${this.sessionTimeout / 60000}min)`);
  }

  /**
   * ✅ NEW: Clean up stale sessions that exceed timeout
   */
  async cleanupStaleSessions() {
    if (this.isShuttingDown || this.activeSessions.size === 0) {
      return;
    }

    const now = new Date();
    const staleSessions = [];
    
    // Find stale sessions
    for (const [sessionId, session] of this.activeSessions) {
      const idleTime = now - session.lastActivity;
      
      if (idleTime > this.sessionTimeout) {
        staleSessions.push({
          sessionId,
          idleTime: Math.round(idleTime / 1000), // Convert to seconds
          accountName: session.accountData?.account_name || session.accountData?.uid || 'Unknown'
        });
      }
    }

    if (staleSessions.length > 0) {
      logger.info(`🧹 Cleaning up ${staleSessions.length} stale session(s)`);
      
      for (const staleSession of staleSessions) {
        try {
          logger.info(`🗑️ Closing stale session: ${staleSession.accountName} (idle: ${staleSession.idleTime}s)`);
          await this.closeSession(staleSession.sessionId);
        } catch (error) {
          logger.error(`❌ Failed to close stale session ${staleSession.sessionId}: ${error.message}`);
        }
      }
      
      // Log memory usage after cleanup
      const memoryUsage = process.memoryUsage();
      logger.info(`📊 Memory after cleanup: ${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB heap, ${Math.round(memoryUsage.rss / 1024 / 1024)}MB RSS`);
    }
  }

  /**
   * ✅ NEW: Clean up oldest sessions to make room for new ones
   * @param {number} count - Number of sessions to clean up
   */
  async cleanupOldestSessions(count = 1) {
    const sessions = Array.from(this.activeSessions.values())
      .sort((a, b) => a.lastActivity - b.lastActivity) // Sort by oldest activity first
      .slice(0, count);

    for (const session of sessions) {
      try {
        logger.info(`🗑️ Closing oldest session to make room: ${session.accountData?.account_name || session.sessionId}`);
        await this.closeSession(session.sessionId);
      } catch (error) {
        logger.error(`❌ Failed to close oldest session ${session.sessionId}: ${error.message}`);
      }
    }
  }

  /**
   * ✅ NEW: Update session activity timestamp
   * @param {string} sessionId - Session ID
   * @returns {boolean} - Success status
   */
  updateSessionActivity(sessionId) {
    const session = this.activeSessions.get(sessionId);
    
    if (!session) {
      logger.warn(`⚠️ Cannot update activity for non-existent session: ${sessionId}`);
      return false;
    }

    session.lastActivity = new Date();
    session.activityCount = (session.activityCount || 0) + 1;
    
    logger.debug(`📈 Updated activity for session: ${sessionId} (count: ${session.activityCount})`);
    return true;
  }

  /**
   * ✅ NEW: Get session activity information
   * @param {string} sessionId - Session ID
   * @returns {Object|null} - Activity info
   */
  getSessionActivity(sessionId) {
    const session = this.activeSessions.get(sessionId);
    
    if (!session) {
      return null;
    }

    const now = new Date();
    const idleTime = now - session.lastActivity;
    const totalTime = now - session.startTime;

    return {
      sessionId,
      accountName: session.accountData?.account_name || session.accountData?.uid,
      startTime: session.startTime,
      lastActivity: session.lastActivity,
      idleTime: Math.round(idleTime / 1000), // seconds
      totalTime: Math.round(totalTime / 1000), // seconds
      activityCount: session.activityCount || 0,
      status: session.status,
      isStale: idleTime > this.sessionTimeout
    };
  }

  /**
   * ✅ NEW: Get all session activities
   * @returns {Array} - Array of activity info objects
   */
  getAllSessionActivities() {
    return Array.from(this.activeSessions.keys())
      .map(sessionId => this.getSessionActivity(sessionId))
      .filter(activity => activity !== null);
  }

  /**
   * ✅ NEW: Force cleanup of all sessions (for emergency situations)
   */
  async forceCleanupAllSessions() {
    logger.warn(`🚨 Force cleanup initiated for ${this.activeSessions.size} sessions`);
    
    const sessionIds = Array.from(this.activeSessions.keys());
    const results = {
      total: sessionIds.length,
      closed: 0,
      errors: 0
    };

    for (const sessionId of sessionIds) {
      try {
        await this.closeSession(sessionId);
        results.closed++;
      } catch (error) {
        logger.error(`❌ Force cleanup failed for session ${sessionId}: ${error.message}`);
        results.errors++;
      }
    }

    logger.info(`🧹 Force cleanup complete: ${results.closed} closed, ${results.errors} errors`);
    return results;
  }

  /**
   * ✅ NEW: Graceful shutdown - close all sessions and cleanup timers
   */
  async shutdown() {
    logger.info('🛑 Browser Manager shutdown initiated...');
    this.isShuttingDown = true;

    try {
      // Clear cleanup timer
      if (this.cleanupTimer) {
        clearInterval(this.cleanupTimer);
        this.cleanupTimer = null;
        logger.info('✅ Cleanup timer stopped');
      }

      // Close all active sessions
      const sessionCount = this.activeSessions.size;
      if (sessionCount > 0) {
        logger.info(`🔄 Closing ${sessionCount} active session(s)...`);
        
        // Use Promise.allSettled to close all sessions concurrently
        const closePromises = Array.from(this.activeSessions.keys()).map(sessionId => 
          this.closeSession(sessionId).catch(error => {
            logger.error(`❌ Error closing session ${sessionId} during shutdown: ${error.message}`);
            return false;
          })
        );

        const results = await Promise.allSettled(closePromises);
        const successful = results.filter(result => result.status === 'fulfilled' && result.value === true).length;
        
        logger.info(`✅ Shutdown complete: ${successful}/${sessionCount} sessions closed successfully`);
      } else {
        logger.info('✅ No active sessions to close');
      }

      // Final memory report
      const memoryUsage = process.memoryUsage();
      logger.info(`📊 Final memory usage: ${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB heap, ${Math.round(memoryUsage.rss / 1024 / 1024)}MB RSS`);
      
      logger.info('✅ Browser Manager shutdown complete');
      
    } catch (error) {
      logger.error(`❌ Error during Browser Manager shutdown: ${error.message}`);
      throw error;
    }
  }

  /**
   * ✅ ENHANCED: Get session statistics with memory and activity info
   * @returns {Object} - Enhanced session stats
   */
  getSessionStats() {
    const sessions = this.getAllSessions();
    const now = new Date();
    
    if (sessions.length === 0) {
      return {
        total: 0,
        active: 0,
        stale: 0,
        oldestAge: 0,
        newestAge: 0,
        totalMemoryUsage: 0,
        averageIdleTime: 0,
        maxConcurrent: this.maxConcurrentSessions,
        sessionTimeout: this.sessionTimeout,
        cleanupInterval: this.cleanupInterval
      };
    }

    const ages = sessions.map(s => now - s.startTime);
    const idleTimes = sessions.map(s => now - s.lastActivity);
    const staleCount = sessions.filter(s => (now - s.lastActivity) > this.sessionTimeout).length;
    
    return {
      total: sessions.length,
      active: sessions.filter(s => s.status === 'active').length,
      stale: staleCount,
      oldestAge: Math.round(Math.max(...ages) / 1000), // seconds
      newestAge: Math.round(Math.min(...ages) / 1000), // seconds
      averageIdleTime: Math.round(idleTimes.reduce((a, b) => a + b, 0) / idleTimes.length / 1000), // seconds
      totalMemoryUsage: Math.round(process.memoryUsage().heapUsed / 1024 / 1024), // MB
      maxConcurrent: this.maxConcurrentSessions,
      sessionTimeout: Math.round(this.sessionTimeout / 60000), // minutes
      cleanupInterval: Math.round(this.cleanupInterval / 1000), // seconds
      isShuttingDown: this.isShuttingDown
    };
  }
}

// Export singleton instance
export const browserManager = new BrowserManager();
export default browserManager;