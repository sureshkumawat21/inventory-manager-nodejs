/**
 * CAPTCHA Solver Utility
 * 
 * Integrates with 2Captcha and Omocaptcha services to automatically solve
 * reCAPTCHA v2 and hCaptcha challenges during Facebook login automation.
 * 
 * Features:
 * - Automatic CAPTCHA detection (reCAPTCHA v2, hCaptcha)
 * - API integration with 2Captcha/Omocaptcha
 * - Polling mechanism with timeout
 * - Solution injection into webpage
 * - Comprehensive error handling
 * - Retry logic with exponential backoff
 * 
 * @module captchaSolver
 */

import { Solver } from '2captcha';
import { logger } from './logger.js';

/**
 * CaptchaSolver Class
 * 
 * Handles CAPTCHA detection, solving, and injection for browser automation.
 */
class CaptchaSolver {
  /**
   * Create a CaptchaSolver instance
   * 
   * @param {string} apiKey - 2Captcha or Omocaptcha API key
   * @param {Object} options - Configuration options
   * @param {string} options.provider - Service provider ('2captcha' or 'omocaptcha')
   * @param {number} options.timeout - Maximum time to wait for solution (ms)
   * @param {number} options.pollingInterval - How often to check for solution (ms)
   * @param {number} options.maxRetries - Maximum retry attempts
   */
  constructor(apiKey, options = {}) {
    this.apiKey = apiKey;
    this.provider = options.provider || '2captcha';
    this.timeout = options.timeout || 120000; // 120 seconds default
    this.pollingInterval = options.pollingInterval || 5000; // 5 seconds
    this.maxRetries = options.maxRetries || 3;
    
    // Initialize solver
    if (!apiKey) {
      logger.warn('⚠️ CaptchaSolver initialized without API key');
      this.solver = null;
    } else {
      try {
        this.solver = new Solver(apiKey);
        logger.info(`✅ CaptchaSolver initialized with ${this.provider}`);
      } catch (error) {
        logger.error('❌ Failed to initialize CaptchaSolver:', error);
        this.solver = null;
      }
    }
    
    // Error types
    this.errorTypes = {
      NO_API_KEY: 'no_api_key',
      INVALID_API_KEY: 'invalid_api_key',
      INSUFFICIENT_BALANCE: 'insufficient_balance',
      TIMEOUT: 'timeout',
      DETECTION_FAILED: 'detection_failed',
      INJECTION_FAILED: 'injection_failed',
      NETWORK_ERROR: 'network_error',
      UNKNOWN: 'unknown'
    };
  }

  /**
   * Detect CAPTCHA on the page
   * 
   * Checks for reCAPTCHA v2 and hCaptcha elements on the page.
   * 
   * @param {Page} page - Playwright page object
   * @returns {Promise<Object|null>} CAPTCHA info or null if not found
   * @returns {string} return.type - CAPTCHA type ('recaptcha_v2' or 'hcaptcha')
   * @returns {string} return.sitekey - Site key for the CAPTCHA
   * @returns {string} return.pageUrl - Current page URL
   */
  async detectCaptcha(page) {
    try {
      logger.info('🔍 Detecting CAPTCHA on page...');
      
      // Wait a moment for CAPTCHA to load
      await page.waitForTimeout(2000);
      
      // Detect reCAPTCHA v2
      const recaptchaInfo = await this._detectRecaptchaV2(page);
      if (recaptchaInfo) {
        logger.info('✅ Detected reCAPTCHA v2');
        return recaptchaInfo;
      }
      
      // Detect hCaptcha
      const hcaptchaInfo = await this._detectHCaptcha(page);
      if (hcaptchaInfo) {
        logger.info('✅ Detected hCaptcha');
        return hcaptchaInfo;
      }
      
      logger.info('ℹ️ No CAPTCHA detected on page');
      return null;
      
    } catch (error) {
      logger.error('❌ Error detecting CAPTCHA:', error);
      return null;
    }
  }

  /**
   * Detect reCAPTCHA v2
   * 
   * @private
   * @param {Page} page - Playwright page object
   * @returns {Promise<Object|null>} reCAPTCHA info or null
   */
  async _detectRecaptchaV2(page) {
    try {
      // Check for reCAPTCHA iframe
      const recaptchaFrame = await page.$('iframe[src*="recaptcha"]');
      if (!recaptchaFrame) {
        return null;
      }
      
      // Extract site key from multiple possible locations
      const sitekey = await page.evaluate(() => {
        // Method 1: From iframe src
        const iframe = document.querySelector('iframe[src*="recaptcha"]');
        if (iframe) {
          const src = iframe.src || '';
          const match = src.match(/[?&]k=([^&]+)/);
          if (match) return match[1];
        }
        
        // Method 2: From data-sitekey attribute
        const recaptchaDiv = document.querySelector('[data-sitekey]');
        if (recaptchaDiv) {
          return recaptchaDiv.getAttribute('data-sitekey');
        }
        
        // Method 3: From grecaptcha object
        if (window.grecaptcha && window.grecaptcha.enterprise) {
          const clients = window.___grecaptcha_cfg?.clients;
          if (clients) {
            const clientId = Object.keys(clients)[0];
            return clients[clientId]?.sitekey;
          }
        }
        
        return null;
      });
      
      if (!sitekey) {
        logger.warn('⚠️ Found reCAPTCHA iframe but could not extract site key');
        return null;
      }
      
      return {
        type: 'recaptcha_v2',
        sitekey: sitekey,
        pageUrl: page.url()
      };
      
    } catch (error) {
      logger.error('❌ Error detecting reCAPTCHA v2:', error);
      return null;
    }
  }

  /**
   * Detect hCaptcha
   * 
   * @private
   * @param {Page} page - Playwright page object
   * @returns {Promise<Object|null>} hCaptcha info or null
   */
  async _detectHCaptcha(page) {
    try {
      // Check for hCaptcha iframe
      const hcaptchaFrame = await page.$('iframe[src*="hcaptcha"]');
      if (!hcaptchaFrame) {
        return null;
      }
      
      // Extract site key
      const sitekey = await page.evaluate(() => {
        // Method 1: From data-sitekey attribute
        const hcaptchaDiv = document.querySelector('[data-sitekey]');
        if (hcaptchaDiv) {
          return hcaptchaDiv.getAttribute('data-sitekey');
        }
        
        // Method 2: From h-captcha class
        const hcaptchaElement = document.querySelector('.h-captcha');
        if (hcaptchaElement) {
          return hcaptchaElement.getAttribute('data-sitekey');
        }
        
        return null;
      });
      
      if (!sitekey) {
        logger.warn('⚠️ Found hCaptcha iframe but could not extract site key');
        return null;
      }
      
      return {
        type: 'hcaptcha',
        sitekey: sitekey,
        pageUrl: page.url()
      };
      
    } catch (error) {
      logger.error('❌ Error detecting hCaptcha:', error);
      return null;
    }
  }

  /**
   * Solve CAPTCHA using 2Captcha/Omocaptcha API
   * 
   * Submits CAPTCHA to solving service and polls for solution.
   * 
   * @param {Object} captchaInfo - CAPTCHA information from detectCaptcha()
   * @param {number} retryCount - Current retry attempt (internal use)
   * @returns {Promise<string>} Solved CAPTCHA token
   * @throws {Error} If solving fails
   */
  async solve(captchaInfo, retryCount = 0) {
    if (!this.solver) {
      throw new Error('CaptchaSolver not initialized with API key');
    }
    
    if (!captchaInfo || !captchaInfo.type || !captchaInfo.sitekey) {
      throw new Error('Invalid CAPTCHA info provided');
    }
    
    const startTime = Date.now();
    logger.info(`🔄 Solving ${captchaInfo.type} (attempt ${retryCount + 1}/${this.maxRetries})...`);
    
    try {
      let solution;
      
      if (captchaInfo.type === 'recaptcha_v2') {
        // Solve reCAPTCHA v2
        solution = await this.solver.recaptcha({
          googlekey: captchaInfo.sitekey,
          pageurl: captchaInfo.pageUrl
        });
      } else if (captchaInfo.type === 'hcaptcha') {
        // Solve hCaptcha
        solution = await this.solver.hcaptcha({
          sitekey: captchaInfo.sitekey,
          pageurl: captchaInfo.pageUrl
        });
      } else {
        throw new Error(`Unsupported CAPTCHA type: ${captchaInfo.type}`);
      }
      
      const elapsed = Date.now() - startTime;
      logger.info(`✅ CAPTCHA solved successfully in ${(elapsed / 1000).toFixed(1)}s`);
      
      return solution.data;
      
    } catch (error) {
      const errorType = this._classifyError(error);
      logger.error(`❌ CAPTCHA solving failed (${errorType}):`, error.message);
      
      // Handle specific error types
      if (errorType === this.errorTypes.INSUFFICIENT_BALANCE) {
        throw new Error('Insufficient balance in 2Captcha account. Please add funds.');
      }
      
      if (errorType === this.errorTypes.INVALID_API_KEY) {
        throw new Error('Invalid 2Captcha API key. Please check your settings.');
      }
      
      // Retry logic with exponential backoff
      if (retryCount < this.maxRetries - 1) {
        const backoffTime = Math.pow(2, retryCount) * 2000; // 2s, 4s, 8s
        logger.info(`⏳ Retrying in ${backoffTime / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, backoffTime));
        return this.solve(captchaInfo, retryCount + 1);
      }
      
      throw error;
    }
  }

  /**
   * Inject solved CAPTCHA token into the page
   * 
   * @param {Page} page - Playwright page object
   * @param {Object} captchaInfo - CAPTCHA information
   * @param {string} solution - Solved CAPTCHA token
   * @returns {Promise<boolean>} True if injection successful
   */
  async inject(page, captchaInfo, solution) {
    try {
      logger.info(`💉 Injecting ${captchaInfo.type} solution...`);
      
      if (captchaInfo.type === 'recaptcha_v2') {
        await this._injectRecaptcha(page, solution);
      } else if (captchaInfo.type === 'hcaptcha') {
        await this._injectHCaptcha(page, solution);
      } else {
        throw new Error(`Unsupported CAPTCHA type: ${captchaInfo.type}`);
      }
      
      // Wait for injection to take effect
      await page.waitForTimeout(2000);
      
      logger.info('✅ CAPTCHA solution injected successfully');
      return true;
      
    } catch (error) {
      logger.error('❌ Failed to inject CAPTCHA solution:', error);
      throw error;
    }
  }

  /**
   * Inject reCAPTCHA solution
   * 
   * @private
   * @param {Page} page - Playwright page object
   * @param {string} solution - Solved token
   */
  async _injectRecaptcha(page, solution) {
    await page.evaluate((token) => {
      // Set the response in the textarea
      const responseElement = document.getElementById('g-recaptcha-response');
      if (responseElement) {
        responseElement.innerHTML = token;
        responseElement.value = token;
      }
      
      // Trigger callback if exists
      if (window.___grecaptcha_cfg && window.___grecaptcha_cfg.clients) {
        const clients = window.___grecaptcha_cfg.clients;
        const clientId = Object.keys(clients)[0];
        const client = clients[clientId];
        
        if (client && client.callback) {
          client.callback(token);
        }
        
        // Alternative callback trigger
        if (client && client.l && client.l.callback) {
          client.l.callback(token);
        }
      }
      
      // Dispatch event
      const event = new Event('input', { bubbles: true });
      if (responseElement) {
        responseElement.dispatchEvent(event);
      }
    }, solution);
  }

  /**
   * Inject hCaptcha solution
   * 
   * @private
   * @param {Page} page - Playwright page object
   * @param {string} solution - Solved token
   */
  async _injectHCaptcha(page, solution) {
    await page.evaluate((token) => {
      // Set the response in the textarea
      const responseElement = document.querySelector('[name="h-captcha-response"]');
      if (responseElement) {
        responseElement.innerHTML = token;
        responseElement.value = token;
      }
      
      // Set in g-recaptcha-response as well (some sites use this)
      const gResponseElement = document.querySelector('[name="g-recaptcha-response"]');
      if (gResponseElement) {
        gResponseElement.innerHTML = token;
        gResponseElement.value = token;
      }
      
      // Trigger hCaptcha callback
      if (window.hcaptcha) {
        const widgets = document.querySelectorAll('[data-hcaptcha-widget-id]');
        widgets.forEach(widget => {
          const widgetId = widget.getAttribute('data-hcaptcha-widget-id');
          if (widgetId && window.hcaptcha.setResponse) {
            window.hcaptcha.setResponse(widgetId, token);
          }
        });
      }
      
      // Dispatch event
      const event = new Event('input', { bubbles: true });
      if (responseElement) {
        responseElement.dispatchEvent(event);
      }
    }, solution);
  }

  /**
   * Test API connection
   * 
   * Verifies that the API key is valid and has sufficient balance.
   * 
   * @returns {Promise<Object>} Test result
   * @returns {boolean} return.success - Whether test was successful
   * @returns {number} return.balance - Account balance (if available)
   * @returns {string} return.error - Error message (if failed)
   */
  async testConnection() {
    if (!this.solver) {
      return {
        success: false,
        error: 'No API key configured'
      };
    }
    
    try {
      logger.info('🔄 Testing 2Captcha API connection...');
      
      // Get balance to verify API key
      const balance = await this.solver.balance();
      
      logger.info(`✅ API connection successful. Balance: $${balance}`);
      
      return {
        success: true,
        balance: balance,
        message: `Connected successfully. Balance: $${balance}`
      };
      
    } catch (error) {
      const errorType = this._classifyError(error);
      logger.error('❌ API connection test failed:', error.message);
      
      let errorMessage = 'Connection test failed';
      
      if (errorType === this.errorTypes.INVALID_API_KEY) {
        errorMessage = 'Invalid API key. Please check your settings.';
      } else if (errorType === this.errorTypes.NETWORK_ERROR) {
        errorMessage = 'Network error. Please check your internet connection.';
      } else {
        errorMessage = error.message || 'Unknown error occurred';
      }
      
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Classify error type
   * 
   * @private
   * @param {Error} error - Error object
   * @returns {string} Error type
   */
  _classifyError(error) {
    const message = error.message?.toLowerCase() || '';
    
    if (message.includes('invalid') && message.includes('key')) {
      return this.errorTypes.INVALID_API_KEY;
    }
    
    if (message.includes('balance') || message.includes('funds')) {
      return this.errorTypes.INSUFFICIENT_BALANCE;
    }
    
    if (message.includes('timeout')) {
      return this.errorTypes.TIMEOUT;
    }
    
    if (message.includes('network') || message.includes('econnrefused')) {
      return this.errorTypes.NETWORK_ERROR;
    }
    
    return this.errorTypes.UNKNOWN;
  }

  /**
   * Get solver statistics
   * 
   * @returns {Object} Statistics
   */
  getStats() {
    return {
      provider: this.provider,
      timeout: this.timeout,
      pollingInterval: this.pollingInterval,
      maxRetries: this.maxRetries,
      hasApiKey: !!this.apiKey,
      isInitialized: !!this.solver
    };
  }
}

// Export singleton instance
let captchaSolverInstance = null;

/**
 * Initialize CAPTCHA solver with API key
 * 
 * @param {string} apiKey - 2Captcha API key
 * @param {Object} options - Configuration options
 * @returns {CaptchaSolver} Solver instance
 */
export function initializeCaptchaSolver(apiKey, options = {}) {
  captchaSolverInstance = new CaptchaSolver(apiKey, options);
  return captchaSolverInstance;
}

/**
 * Get CAPTCHA solver instance
 * 
 * @returns {CaptchaSolver|null} Solver instance or null if not initialized
 */
export function getCaptchaSolver() {
  return captchaSolverInstance;
}

export { CaptchaSolver };
export default CaptchaSolver;
