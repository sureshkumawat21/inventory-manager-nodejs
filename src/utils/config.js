// Migrated from: utils/config_settings.py, settings.json, browser_config.json
// Configuration management with same structure as Python version

import fs from 'fs-extra';
import path from 'path';
import { logger } from './logger.js';
import { pathManager } from './pathManager.cjs';

class ConfigManager {
  constructor() {
    // Initialize with fallback paths, will be updated in initialize()
    this.pythonProjectPath = path.join(process.cwd(), '..', 'InventoryManager_python');
    this.settingsPath = path.join(this.pythonProjectPath, 'settings.json');
    this.browserConfigPath = path.join(this.pythonProjectPath, 'browser_config.json');
    
    this.settings = null;
    this.browserConfig = null;
    this.defaultSettings = this.getDefaultSettings();
    this.defaultBrowserConfig = this.getDefaultBrowserConfig();
  }

  async initialize() {
    try {
      // Update paths if path manager is available
      this.updatePaths();
      
      await this.loadSettings();
      await this.loadBrowserConfig();
      logger.info('✅ Configuration manager initialized');
      return true;
    } catch (error) {
      logger.error(`❌ Failed to initialize config manager: ${error.message}`);
      throw error;
    }
  }

  /**
   * Update paths using path manager if available
   */
  updatePaths() {
    try {
      if (pathManager.initialized) {
        this.settingsPath = pathManager.get('settings');
        this.browserConfigPath = pathManager.get('browserConfig');
        
        // Also try legacy paths as fallback
        const legacyPaths = pathManager.getLegacyPaths();
        if (legacyPaths) {
          this.pythonProjectPath = legacyPaths.database ? path.dirname(legacyPaths.database) : this.pythonProjectPath;
        }
      }
    } catch (error) {
      // Path manager not available, use fallback paths
      logger.debug('Using fallback config paths');
    }
  }

  async loadSettings() {
    try {
      if (await fs.pathExists(this.settingsPath)) {
        this.settings = await fs.readJson(this.settingsPath);
        logger.info('✅ Loaded settings from Python project');
      } else {
        this.settings = this.defaultSettings;
        await this.saveSettings();
        logger.info('✅ Created default settings');
      }
    } catch (error) {
      logger.error(`❌ Failed to load settings: ${error.message}`);
      this.settings = this.defaultSettings;
    }
  }

  async loadBrowserConfig() {
    try {
      if (await fs.pathExists(this.browserConfigPath)) {
        this.browserConfig = await fs.readJson(this.browserConfigPath);
        logger.info('✅ Loaded browser config from Python project');
      } else {
        this.browserConfig = this.defaultBrowserConfig;
        await this.saveBrowserConfig();
        logger.info('✅ Created default browser config');
      }
    } catch (error) {
      logger.error(`❌ Failed to load browser config: ${error.message}`);
      this.browserConfig = this.defaultBrowserConfig;
    }
  }

  async saveSettings() {
    try {
      await fs.writeJson(this.settingsPath, this.settings, { spaces: 2 });
      logger.info('✅ Settings saved');
    } catch (error) {
      logger.error(`❌ Failed to save settings: ${error.message}`);
    }
  }

  async saveBrowserConfig() {
    try {
      await fs.writeJson(this.browserConfigPath, this.browserConfig, { spaces: 2 });
      logger.info('✅ Browser config saved');
    } catch (error) {
      logger.error(`❌ Failed to save browser config: ${error.message}`);
    }
  }

  getDefaultSettings() {
    return {
      backup: {
        enabled: true,
        folder: "backups",
        interval_minutes: 30,
        max_files: 10
      },
      appearance: {
        font_size: 10,
        row_height: 25,
        use_zebra_striping: false,
        show_grid: true,
        compact_mode: false
      },
      captcha: {
        provider: "2Captcha",
        api_key: "YOUR_API_KEY_HERE",
        enabled: true,
        polling_interval: 5,
        timeout: 180
      },
      general_config: {
        threading: {
          chrome_open_threads: 15,
          hidden_check_threads: 20
        },
        login: {
          login_type: "cookies_then_credentials",
          web_login: "www",
          auto_retrieve_cookies: true,
          close_after_login: true
        },
        other_settings: {
          check_wall_before_running: false,
          check_page_information: false,
          reactivate_page_when: false
        },
        browser: {
          browser_type: "chrome",
          browser_path: "Chrome_v123/chrome.exe",
          opening_time_arrive: 25,
          opening_time_timeout: 30,
          use_profiles: true,
          profiles_path: "browser_profiles",
          hide_browser: false,
          disable_images: false,
          window_ratio: {
            width: 4,
            height: 2
          },
          typing_speed: "normal",
          browser_api: "http://localhost:1010"
        },
        proxy: {
          skip_ip_check: false,
          ip_change_delay_seconds: 0,
          ip_change_count: 1,
          ip_change_method: "proxy"
        },
        autorun: {
          enabled: false,
          action: "turn_off",
          interval_value: 1,
          interval_unit: "minute",
          repeat_count: 1
        }
      }
    };
  }

  getDefaultBrowserConfig() {
    return {
      chrome_executable_path: "Chrome_v123/chrome.exe",
      profiles_base_path: "browser_profiles",
      default_user_agents: [
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.6312.123 Safari/537.36",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.6312.122 Safari/537.36",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.6312.121 Safari/537.36"
      ],
      anti_detection_flags: [
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-popup-blocking",
        "--disable-background-timer-throttling",
        "--disable-features=TranslateUI",
        "--disable-infobars",
        "--disable-blink-features=AutomationControlled",
        "--disable-dev-shm-usage",
        "--no-sandbox"
      ],
      extension_paths: [],
      default_viewport: {
        width: 1366,
        height: 768
      },
      browser_window: {
        width: 1200,
        height: 800,
        zoom_level: 0.5
      },
      cookie_encryption_key: null,
      max_concurrent_sessions: 5,
      session_timeout_minutes: 120,
      // ✅ NEW: Anti-detection configuration
      anti_detection: {
        canvas: { 
          enabled: true,
          noiseLevel: 0.1
        },
        webgl: { 
          enabled: true,
          vendor: null,
          renderer: null
        },
        audio: { 
          enabled: true,
          variationLevel: 0.01
        },
        screen: { 
          enabled: true,
          width: null,
          height: null
        },
        webrtc: { 
          enabled: true
        },
        timezone: { 
          enabled: true,
          timezone: null
        },
        language: { 
          enabled: true,
          language: null
        }
      }
    };
  }

  // Getter methods for easy access
  get(path, defaultValue = null) {
    const keys = path.split('.');
    let current = this.settings;
    
    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        return defaultValue;
      }
    }
    
    return current;
  }

  getBrowser(path, defaultValue = null) {
    const keys = path.split('.');
    let current = this.browserConfig;
    
    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        return defaultValue;
      }
    }
    
    return current;
  }

  // Setter methods
  set(path, value) {
    const keys = path.split('.');
    const lastKey = keys.pop();
    let current = this.settings;
    
    for (const key of keys) {
      if (!(key in current) || typeof current[key] !== 'object') {
        current[key] = {};
      }
      current = current[key];
    }
    
    current[lastKey] = value;
  }

  setBrowser(path, value) {
    const keys = path.split('.');
    const lastKey = keys.pop();
    let current = this.browserConfig;
    
    for (const key of keys) {
      if (!(key in current) || typeof current[key] !== 'object') {
        current[key] = {};
      }
      current = current[key];
    }
    
    current[lastKey] = value;
  }

  // Convenience methods for common settings
  getLoginType() {
    return this.get('general_config.login.login_type', 'cookies_then_credentials');
  }

  getWebLogin() {
    return this.get('general_config.login.web_login', 'www');
  }

  getChromeThreads() {
    return this.get('general_config.threading.chrome_open_threads', 15);
  }

  getBrowserPath() {
    return this.getBrowser('chrome_executable_path', 'Chrome_v123/chrome.exe');
  }

  getProfilesPath() {
    return this.getBrowser('profiles_base_path', 'browser_profiles');
  }

  getUserAgents() {
    return this.getBrowser('default_user_agents', []);
  }

  getAntiDetectionFlags() {
    return this.getBrowser('anti_detection_flags', []);
  }

  getMaxConcurrentSessions() {
    return this.getBrowser('max_concurrent_sessions', 5);
  }

  // Facebook URLs based on web_login setting
  getFacebookUrls() {
    return {
      'www': 'https://www.facebook.com',
      'm.fb': 'https://m.facebook.com',
      'mbasic': 'https://mbasic.facebook.com'
    };
  }

  getFacebookUrl() {
    const webLogin = this.getWebLogin();
    const urls = this.getFacebookUrls();
    return urls[webLogin] || urls['www'];
  }

  /**
   * ✅ NEW: Validate anti-detection configuration
   * @param {Object} config - Anti-detection config to validate
   * @returns {Object} - Validation result with errors and warnings
   */
  validateAntiDetectionConfig(config) {
    const result = {
      valid: true,
      errors: [],
      warnings: [],
      normalized: {}
    };

    // Define expected structure
    const expectedLayers = ['canvas', 'webgl', 'audio', 'screen', 'webrtc', 'timezone', 'language'];
    
    // Check if config exists
    if (!config || typeof config !== 'object') {
      result.errors.push('Anti-detection config must be an object');
      result.valid = false;
      result.normalized = this.getDefaultBrowserConfig().anti_detection;
      return result;
    }

    // Validate each layer
    for (const layer of expectedLayers) {
      if (!(layer in config)) {
        result.warnings.push(`Missing ${layer} configuration, using defaults`);
        result.normalized[layer] = this.getDefaultBrowserConfig().anti_detection[layer];
        continue;
      }

      const layerConfig = config[layer];
      
      // Check if layer config is an object
      if (typeof layerConfig !== 'object' || layerConfig === null) {
        result.errors.push(`${layer} configuration must be an object`);
        result.valid = false;
        result.normalized[layer] = this.getDefaultBrowserConfig().anti_detection[layer];
        continue;
      }

      // Check if enabled property exists
      if (!('enabled' in layerConfig)) {
        result.warnings.push(`${layer}.enabled not specified, defaulting to true`);
        layerConfig.enabled = true;
      }

      // Validate enabled is boolean
      if (typeof layerConfig.enabled !== 'boolean') {
        result.errors.push(`${layer}.enabled must be a boolean`);
        result.valid = false;
        layerConfig.enabled = true;
      }

      // Layer-specific validation
      switch (layer) {
        case 'canvas':
          if ('noiseLevel' in layerConfig) {
            if (typeof layerConfig.noiseLevel !== 'number' || layerConfig.noiseLevel < 0 || layerConfig.noiseLevel > 1) {
              result.warnings.push(`${layer}.noiseLevel should be between 0 and 1, using default`);
              layerConfig.noiseLevel = 0.1;
            }
          }
          break;

        case 'webgl':
          if ('vendor' in layerConfig && layerConfig.vendor !== null && typeof layerConfig.vendor !== 'string') {
            result.warnings.push(`${layer}.vendor should be a string or null, using default`);
            layerConfig.vendor = null;
          }
          if ('renderer' in layerConfig && layerConfig.renderer !== null && typeof layerConfig.renderer !== 'string') {
            result.warnings.push(`${layer}.renderer should be a string or null, using default`);
            layerConfig.renderer = null;
          }
          break;

        case 'audio':
          if ('variationLevel' in layerConfig) {
            if (typeof layerConfig.variationLevel !== 'number' || layerConfig.variationLevel < 0 || layerConfig.variationLevel > 1) {
              result.warnings.push(`${layer}.variationLevel should be between 0 and 1, using default`);
              layerConfig.variationLevel = 0.01;
            }
          }
          break;

        case 'screen':
          if ('width' in layerConfig && layerConfig.width !== null) {
            if (typeof layerConfig.width !== 'number' || layerConfig.width < 800 || layerConfig.width > 3840) {
              result.warnings.push(`${layer}.width should be between 800 and 3840, using random`);
              layerConfig.width = null;
            }
          }
          if ('height' in layerConfig && layerConfig.height !== null) {
            if (typeof layerConfig.height !== 'number' || layerConfig.height < 600 || layerConfig.height > 2160) {
              result.warnings.push(`${layer}.height should be between 600 and 2160, using random`);
              layerConfig.height = null;
            }
          }
          break;

        case 'timezone':
          if ('timezone' in layerConfig && layerConfig.timezone !== null && typeof layerConfig.timezone !== 'string') {
            result.warnings.push(`${layer}.timezone should be a string or null, using random`);
            layerConfig.timezone = null;
          }
          break;

        case 'language':
          if ('language' in layerConfig && layerConfig.language !== null && typeof layerConfig.language !== 'string') {
            result.warnings.push(`${layer}.language should be a string or null, using random`);
            layerConfig.language = null;
          }
          break;
      }

      result.normalized[layer] = layerConfig;
    }

    return result;
  }

  /**
   * ✅ NEW: Get validated anti-detection configuration
   * @returns {Object} - Validated and normalized anti-detection config
   */
  getAntiDetectionConfig() {
    const config = this.getBrowser('anti_detection');
    
    if (!config) {
      logger.debug('No anti-detection config found, using defaults');
      return this.getDefaultBrowserConfig().anti_detection;
    }

    const validation = this.validateAntiDetectionConfig(config);
    
    // Log validation results
    if (validation.errors.length > 0) {
      logger.warn('⚠️ Anti-detection config validation errors:');
      validation.errors.forEach(error => logger.warn(`   - ${error}`));
    }
    
    if (validation.warnings.length > 0) {
      logger.debug('Anti-detection config warnings:');
      validation.warnings.forEach(warning => logger.debug(`   - ${warning}`));
    }

    return validation.normalized;
  }

  /**
   * ✅ NEW: Validate custom browser executable path
   * @param {string} executablePath - Path to browser executable
   * @returns {Object} - Validation result
   */
  async validateBrowserExecutable(executablePath) {
    const result = {
      valid: false,
      exists: false,
      path: executablePath,
      error: null
    };

    if (!executablePath) {
      result.error = 'No executable path provided';
      return result;
    }

    try {
      // Check if path exists
      result.exists = await fs.pathExists(executablePath);
      
      if (!result.exists) {
        result.error = 'Executable file not found';
        return result;
      }

      // Check if it's a file (not a directory)
      const stats = await fs.stat(executablePath);
      if (!stats.isFile()) {
        result.error = 'Path is not a file';
        return result;
      }

      // Check if it's an executable (has .exe extension on Windows)
      if (process.platform === 'win32' && !executablePath.toLowerCase().endsWith('.exe')) {
        result.error = 'File is not an executable (.exe)';
        return result;
      }

      result.valid = true;
      return result;

    } catch (error) {
      result.error = error.message;
      return result;
    }
  }

  /**
   * ✅ NEW: Get configuration schema documentation
   * @returns {Object} - Configuration schema with descriptions
   */
  getAntiDetectionSchema() {
    return {
      canvas: {
        enabled: 'boolean - Enable canvas fingerprint protection',
        noiseLevel: 'number (0-1) - Amount of noise to add to canvas rendering'
      },
      webgl: {
        enabled: 'boolean - Enable WebGL fingerprint protection',
        vendor: 'string|null - Custom WebGL vendor or null for random',
        renderer: 'string|null - Custom WebGL renderer or null for random'
      },
      audio: {
        enabled: 'boolean - Enable audio fingerprint protection',
        variationLevel: 'number (0-1) - Amount of variation to add to audio context'
      },
      screen: {
        enabled: 'boolean - Enable screen resolution spoofing',
        width: 'number|null - Custom screen width (800-3840) or null for random',
        height: 'number|null - Custom screen height (600-2160) or null for random'
      },
      webrtc: {
        enabled: 'boolean - Enable WebRTC blocking to prevent IP leaks'
      },
      timezone: {
        enabled: 'boolean - Enable timezone spoofing',
        timezone: 'string|null - Custom timezone (e.g., "America/New_York") or null for random'
      },
      language: {
        enabled: 'boolean - Enable language spoofing',
        language: 'string|null - Custom language (e.g., "en-US") or null for random'
      }
    };
  }
}

// Export singleton instance
export const config = new ConfigManager();
export default config;