/**
 * Advanced Fingerprint Spoofing Utility
 * 
 * Provides comprehensive browser fingerprint protection to avoid detection
 * by anti-bot systems like Facebook's. Implements multiple layers of protection
 * including canvas, WebGL, audio, screen, and WebRTC fingerprinting.
 * 
 * These scripts are injected before page load to ensure protection is active
 * before any detection scripts can run.
 * 
 * ✅ ENHANCED: Session-based consistency - fingerprints remain consistent within a session
 * ✅ ENHANCED: Realistic value ranges - updated with modern hardware profiles
 * ✅ ENHANCED: Proxy-aware spoofing - matches timezone/language to proxy location
 */

// ✅ NEW: Session-based fingerprint cache
const sessionFingerprints = new Map();

/**
 * ✅ NEW: Get or generate fingerprint values for a session
 * @param {string} sessionId - Unique session identifier
 * @param {Object} config - Configuration options
 * @param {Object} proxyInfo - Proxy information for location-aware spoofing
 * @returns {Object} - Consistent fingerprint values for the session
 */
function getSessionFingerprint(sessionId, config = {}, proxyInfo = null) {
  // Check if we already have a fingerprint for this session
  if (sessionFingerprints.has(sessionId)) {
    return sessionFingerprints.get(sessionId);
  }

  // Generate new fingerprint for this session
  const fingerprint = generateFingerprintValues(config, proxyInfo);
  
  // Cache it for consistency
  sessionFingerprints.set(sessionId, fingerprint);
  
  return fingerprint;
}

/**
 * ✅ NEW: Generate fingerprint values
 * @param {Object} config - Configuration options
 * @param {Object} proxyInfo - Proxy information
 * @returns {Object} - Generated fingerprint values
 */
function generateFingerprintValues(config = {}, proxyInfo = null) {
  // ✅ ENHANCED: Modern, realistic screen resolutions (2020-2024)
  const commonResolutions = [
    { width: 1920, height: 1080, colorDepth: 24, name: 'Full HD' },
    { width: 2560, height: 1440, colorDepth: 24, name: '2K QHD' },
    { width: 1366, height: 768, colorDepth: 24, name: 'HD' },
    { width: 1536, height: 864, colorDepth: 24, name: 'HD+' },
    { width: 1600, height: 900, colorDepth: 24, name: 'HD+' },
    { width: 1440, height: 900, colorDepth: 24, name: 'WXGA+' },
    { width: 1680, height: 1050, colorDepth: 24, name: 'WSXGA+' },
    { width: 3840, height: 2160, colorDepth: 24, name: '4K UHD' },
    { width: 2880, height: 1800, colorDepth: 24, name: 'Retina' },
    { width: 1280, height: 720, colorDepth: 24, name: 'HD Ready' }
  ];

  // ✅ ENHANCED: Modern GPU vendors and renderers (2020-2024)
  const webglProfiles = [
    { vendor: 'Intel Inc.', renderer: 'Intel(R) UHD Graphics 630' },
    { vendor: 'Intel Inc.', renderer: 'Intel(R) Iris(R) Xe Graphics' },
    { vendor: 'NVIDIA Corporation', renderer: 'NVIDIA GeForce RTX 3060' },
    { vendor: 'NVIDIA Corporation', renderer: 'NVIDIA GeForce GTX 1660' },
    { vendor: 'NVIDIA Corporation', renderer: 'NVIDIA GeForce RTX 2060' },
    { vendor: 'AMD', renderer: 'AMD Radeon RX 6600' },
    { vendor: 'AMD', renderer: 'AMD Radeon RX 5700' },
    { vendor: 'Google Inc. (Intel)', renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0)' },
    { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0)' },
    { vendor: 'Apple Inc.', renderer: 'Apple M1' },
    { vendor: 'Apple Inc.', renderer: 'Apple M2' }
  ];

  // ✅ ENHANCED: Realistic hardware specs
  const hardwareConcurrency = [4, 6, 8, 12, 16][Math.floor(Math.random() * 5)];
  const deviceMemory = [4, 8, 16, 32][Math.floor(Math.random() * 4)];

  // ✅ NEW: Proxy-aware timezone and language selection
  let timezone, language, timezoneOffset;
  
  if (proxyInfo && proxyInfo.location) {
    // Match timezone and language to proxy location
    const locationMapping = getLocationMapping(proxyInfo.location);
    timezone = locationMapping.timezone;
    language = locationMapping.language;
    timezoneOffset = locationMapping.offset;
  } else {
    // Use random but realistic values
    const timezoneData = getRandomTimezone();
    timezone = timezoneData.timezone;
    language = timezoneData.language;
    timezoneOffset = timezoneData.offset;
  }

  // Select random values from realistic ranges
  const resolution = config.screen?.width && config.screen?.height
    ? { width: config.screen.width, height: config.screen.height, colorDepth: 24 }
    : commonResolutions[Math.floor(Math.random() * commonResolutions.length)];

  const webglProfile = config.webgl?.vendor && config.webgl?.renderer
    ? { vendor: config.webgl.vendor, renderer: config.webgl.renderer }
    : webglProfiles[Math.floor(Math.random() * webglProfiles.length)];

  return {
    screen: resolution,
    webgl: webglProfile,
    hardware: {
      concurrency: hardwareConcurrency,
      memory: deviceMemory
    },
    locale: {
      timezone,
      language,
      timezoneOffset
    },
    canvas: {
      noiseSeed: Math.random() // Consistent noise for this session
    },
    audio: {
      variationSeed: Math.random() // Consistent variation for this session
    }
  };
}

/**
 * ✅ NEW: Get location-based timezone and language mapping
 * @param {string} location - Location code (e.g., 'US', 'UK', 'DE')
 * @returns {Object} - Timezone and language for location
 */
function getLocationMapping(location) {
  const mappings = {
    'US': { timezone: 'America/New_York', language: 'en-US', offset: -300 },
    'US-PST': { timezone: 'America/Los_Angeles', language: 'en-US', offset: -480 },
    'US-CST': { timezone: 'America/Chicago', language: 'en-US', offset: -360 },
    'US-MST': { timezone: 'America/Denver', language: 'en-US', offset: -420 },
    'UK': { timezone: 'Europe/London', language: 'en-GB', offset: 0 },
    'GB': { timezone: 'Europe/London', language: 'en-GB', offset: 0 },
    'DE': { timezone: 'Europe/Berlin', language: 'de-DE', offset: 60 },
    'FR': { timezone: 'Europe/Paris', language: 'fr-FR', offset: 60 },
    'ES': { timezone: 'Europe/Madrid', language: 'es-ES', offset: 60 },
    'IT': { timezone: 'Europe/Rome', language: 'it-IT', offset: 60 },
    'CA': { timezone: 'America/Toronto', language: 'en-CA', offset: -300 },
    'AU': { timezone: 'Australia/Sydney', language: 'en-AU', offset: 600 },
    'JP': { timezone: 'Asia/Tokyo', language: 'ja-JP', offset: 540 },
    'CN': { timezone: 'Asia/Shanghai', language: 'zh-CN', offset: 480 },
    'IN': { timezone: 'Asia/Kolkata', language: 'en-IN', offset: 330 },
    'BR': { timezone: 'America/Sao_Paulo', language: 'pt-BR', offset: -180 },
    'MX': { timezone: 'America/Mexico_City', language: 'es-MX', offset: -360 },
    'NL': { timezone: 'Europe/Amsterdam', language: 'nl-NL', offset: 60 },
    'SE': { timezone: 'Europe/Stockholm', language: 'sv-SE', offset: 60 },
    'NO': { timezone: 'Europe/Oslo', language: 'no-NO', offset: 60 }
  };

  return mappings[location.toUpperCase()] || getRandomTimezone();
}

/**
 * ✅ NEW: Get random timezone with matching language
 * @returns {Object} - Random timezone, language, and offset
 */
function getRandomTimezone() {
  const timezones = [
    { timezone: 'America/New_York', language: 'en-US', offset: -300 },
    { timezone: 'America/Chicago', language: 'en-US', offset: -360 },
    { timezone: 'America/Los_Angeles', language: 'en-US', offset: -480 },
    { timezone: 'America/Denver', language: 'en-US', offset: -420 },
    { timezone: 'Europe/London', language: 'en-GB', offset: 0 },
    { timezone: 'Europe/Paris', language: 'fr-FR', offset: 60 },
    { timezone: 'Europe/Berlin', language: 'de-DE', offset: 60 },
    { timezone: 'Asia/Tokyo', language: 'ja-JP', offset: 540 },
    { timezone: 'Australia/Sydney', language: 'en-AU', offset: 600 },
    { timezone: 'America/Toronto', language: 'en-CA', offset: -300 }
  ];

  return timezones[Math.floor(Math.random() * timezones.length)];
}

/**
 * ✅ NEW: Clear cached fingerprint for a session
 * @param {string} sessionId - Session identifier
 */
function clearSessionFingerprint(sessionId) {
  sessionFingerprints.delete(sessionId);
}

/**
 * ✅ NEW: Clear all cached fingerprints
 */
function clearAllFingerprints() {
  sessionFingerprints.clear();
}

/**
 * ✅ ENHANCED: Generate canvas fingerprint protection script with consistent noise
 * Adds random noise to canvas rendering to prevent fingerprinting
 * 
 * @param {Object} options - Configuration options
 * @param {boolean} options.enabled - Whether canvas protection is enabled
 * @param {number} options.noiseSeed - Consistent noise seed for session
 * @returns {string} JavaScript code to inject
 */
function getCanvasProtection(options = { enabled: true }) {
  if (!options.enabled) return '';
  
  // ✅ NEW: Use consistent noise seed for session
  const noiseSeed = options.noiseSeed || Math.random();
  
  return `
    // Canvas Fingerprint Protection (Session-Consistent)
    (function() {
      const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
      const originalToBlob = HTMLCanvasElement.prototype.toBlob;
      const originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;
      
      // ✅ ENHANCED: Use consistent noise based on session seed
      const noiseSeed = ${noiseSeed};
      const addNoise = (data) => {
        const noise = noiseSeed * 0.1;
        for (let i = 0; i < data.length; i += 4) {
          data[i] = Math.min(255, data[i] + Math.floor(noise * 10));
          data[i + 1] = Math.min(255, data[i + 1] + Math.floor(noise * 10));
          data[i + 2] = Math.min(255, data[i + 2] + Math.floor(noise * 10));
        }
        return data;
      };
      
      // Override toDataURL
      HTMLCanvasElement.prototype.toDataURL = function(...args) {
        const context = this.getContext('2d');
        if (context) {
          const imageData = context.getImageData(0, 0, this.width, this.height);
          addNoise(imageData.data);
          context.putImageData(imageData, 0, 0);
        }
        return originalToDataURL.apply(this, args);
      };
      
      // Override getImageData
      CanvasRenderingContext2D.prototype.getImageData = function(...args) {
        const imageData = originalGetImageData.apply(this, args);
        addNoise(imageData.data);
        return imageData;
      };
    })();
  `;
}

/**
 * ✅ ENHANCED: Generate WebGL fingerprint protection script with consistent values
 * Spoofs WebGL vendor and renderer information
 * 
 * @param {Object} options - Configuration options
 * @param {boolean} options.enabled - Whether WebGL protection is enabled
 * @param {string} options.vendor - Vendor string (from session fingerprint)
 * @param {string} options.renderer - Renderer string (from session fingerprint)
 * @returns {string} JavaScript code to inject
 */
function getWebGLProtection(options = { enabled: true }) {
  if (!options.enabled) return '';
  
  // ✅ ENHANCED: Use provided vendor/renderer (should come from session fingerprint)
  const vendor = options.vendor || 'Intel Inc.';
  const renderer = options.renderer || 'Intel(R) UHD Graphics 630';
  
  return `
    // WebGL Fingerprint Protection (Session-Consistent)
    (function() {
      const getParameter = WebGLRenderingContext.prototype.getParameter;
      WebGLRenderingContext.prototype.getParameter = function(parameter) {
        if (parameter === 37445) {
          return '${vendor}';
        }
        if (parameter === 37446) {
          return '${renderer}';
        }
        return getParameter.apply(this, arguments);
      };
      
      // Also override WebGL2
      if (typeof WebGL2RenderingContext !== 'undefined') {
        const getParameter2 = WebGL2RenderingContext.prototype.getParameter;
        WebGL2RenderingContext.prototype.getParameter = function(parameter) {
          if (parameter === 37445) {
            return '${vendor}';
          }
          if (parameter === 37446) {
            return '${renderer}';
          }
          return getParameter2.apply(this, arguments);
        };
      }
    })();
  `;
}

/**
 * Generate Audio fingerprint protection script
 * Adds slight variations to AudioContext to prevent fingerprinting
 * 
 * @param {Object} options - Configuration options
 * @param {boolean} options.enabled - Whether audio protection is enabled
 * @returns {string} JavaScript code to inject
 */
function getAudioProtection(options = { enabled: true }) {
  if (!options.enabled) return '';
  
  return `
    // Audio Fingerprint Protection
    (function() {
      const audioContext = window.AudioContext || window.webkitAudioContext;
      if (!audioContext) return;
      
      const originalCreateAnalyser = audioContext.prototype.createAnalyser;
      const originalCreateOscillator = audioContext.prototype.createOscillator;
      
      // Add noise to audio analysis
      audioContext.prototype.createAnalyser = function() {
        const analyser = originalCreateAnalyser.apply(this, arguments);
        const originalGetFloatFrequencyData = analyser.getFloatFrequencyData;
        
        analyser.getFloatFrequencyData = function(array) {
          originalGetFloatFrequencyData.apply(this, arguments);
          for (let i = 0; i < array.length; i++) {
            array[i] += Math.random() * 0.01 - 0.005;
          }
        };
        
        return analyser;
      };
      
      // Add slight variation to oscillator frequency
      audioContext.prototype.createOscillator = function() {
        const oscillator = originalCreateOscillator.apply(this, arguments);
        const originalFrequency = oscillator.frequency;
        
        Object.defineProperty(oscillator, 'frequency', {
          get: function() {
            const freq = originalFrequency.value;
            return {
              ...originalFrequency,
              value: freq + (Math.random() * 0.001 - 0.0005)
            };
          }
        });
        
        return oscillator;
      };
    })();
  `;
}

/**
 * ✅ ENHANCED: Generate screen resolution spoofing script with consistent values
 * Uses common, realistic screen configurations
 * 
 * @param {Object} options - Configuration options
 * @param {boolean} options.enabled - Whether screen protection is enabled
 * @param {number} options.width - Screen width (from session fingerprint)
 * @param {number} options.height - Screen height (from session fingerprint)
 * @param {number} options.colorDepth - Color depth (from session fingerprint)
 * @returns {string} JavaScript code to inject
 */
function getScreenProtection(options = { enabled: true }) {
  if (!options.enabled) return '';
  
  // ✅ ENHANCED: Use provided resolution (should come from session fingerprint)
  const width = options.width || 1920;
  const height = options.height || 1080;
  const colorDepth = options.colorDepth || 24;
  
  return `
    // Screen Resolution & Color Depth Protection (Session-Consistent)
    (function() {
      Object.defineProperty(window.screen, 'width', {
        get: () => ${width}
      });
      
      Object.defineProperty(window.screen, 'height', {
        get: () => ${height}
      });
      
      Object.defineProperty(window.screen, 'availWidth', {
        get: () => ${width}
      });
      
      Object.defineProperty(window.screen, 'availHeight', {
        get: () => ${height - 40}
      });
      
      Object.defineProperty(window.screen, 'colorDepth', {
        get: () => ${colorDepth}
      });
      
      Object.defineProperty(window.screen, 'pixelDepth', {
        get: () => ${colorDepth}
      });
    })();
  `;
}

/**
 * Generate WebRTC IP leak protection script
 * Disables WebRTC to prevent local IP address leakage
 * 
 * @param {Object} options - Configuration options
 * @param {boolean} options.enabled - Whether WebRTC protection is enabled
 * @returns {string} JavaScript code to inject
 */
function getWebRTCProtection(options = { enabled: true }) {
  if (!options.enabled) return '';
  
  return `
    // WebRTC IP Leak Protection
    (function() {
      // Disable getUserMedia
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia = undefined;
      }
      
      if (navigator.getUserMedia) {
        navigator.getUserMedia = undefined;
      }
      
      // Disable RTCPeerConnection
      if (window.RTCPeerConnection) {
        window.RTCPeerConnection = undefined;
      }
      
      if (window.webkitRTCPeerConnection) {
        window.webkitRTCPeerConnection = undefined;
      }
      
      if (window.mozRTCPeerConnection) {
        window.mozRTCPeerConnection = undefined;
      }
    })();
  `;
}

/**
 * ✅ ENHANCED: Generate timezone spoofing script with proxy-aware values
 * Spoofs timezone based on configuration or proxy location
 * 
 * @param {Object} options - Configuration options
 * @param {boolean} options.enabled - Whether timezone protection is enabled
 * @param {string} options.timezone - Timezone (from session fingerprint, proxy-aware)
 * @param {number} options.offset - Timezone offset in minutes (from session fingerprint)
 * @returns {string} JavaScript code to inject
 */
function getTimezoneProtection(options = { enabled: true }) {
  if (!options.enabled) return '';
  
  // ✅ ENHANCED: Use provided timezone and offset (should come from session fingerprint)
  const timezone = options.timezone || 'America/New_York';
  const offset = options.offset !== undefined ? options.offset : -300;
  
  return `
    // Timezone Protection (Session-Consistent, Proxy-Aware)
    (function() {
      const originalDateTimeFormat = Intl.DateTimeFormat;
      Intl.DateTimeFormat = function(...args) {
        if (args.length === 0 || !args[0]) {
          args[0] = 'en-US';
        }
        if (!args[1]) {
          args[1] = {};
        }
        args[1].timeZone = '${timezone}';
        return new originalDateTimeFormat(...args);
      };
      
      Intl.DateTimeFormat.prototype = originalDateTimeFormat.prototype;
      Intl.DateTimeFormat.supportedLocalesOf = originalDateTimeFormat.supportedLocalesOf;
      
      // Override getTimezoneOffset with correct offset
      const originalGetTimezoneOffset = Date.prototype.getTimezoneOffset;
      Date.prototype.getTimezoneOffset = function() {
        return ${offset};
      };
    })();
  `;
}

/**
 * ✅ ENHANCED: Generate language spoofing script with proxy-aware values
 * Spoofs browser language settings
 * 
 * @param {Object} options - Configuration options
 * @param {boolean} options.enabled - Whether language protection is enabled
 * @param {string} options.language - Language (from session fingerprint, proxy-aware)
 * @returns {string} JavaScript code to inject
 */
function getLanguageProtection(options = { enabled: true }) {
  if (!options.enabled) return '';
  
  // ✅ ENHANCED: Use provided language (should come from session fingerprint)
  const language = options.language || 'en-US';
  
  return `
    // Language Protection (Session-Consistent, Proxy-Aware)
    (function() {
      Object.defineProperty(navigator, 'language', {
        get: () => '${language}'
      });
      
      Object.defineProperty(navigator, 'languages', {
        get: () => ['${language}', '${language.split('-')[0]}']
      });
    })();
  `;
}

/**
 * ✅ ENHANCED: Generate complete fingerprint protection script with session consistency
 * Combines all protection methods based on configuration
 * 
 * @param {Object} config - Configuration object
 * @param {string} sessionId - Session identifier for consistency (optional)
 * @param {Object} proxyInfo - Proxy information for location-aware spoofing (optional)
 * @returns {string} Complete JavaScript code to inject
 */
function generateFingerprintProtection(config = {}, sessionId = null, proxyInfo = null) {
  const scripts = [];
  
  // ✅ NEW: Get or generate session-based fingerprint values
  let fingerprint = null;
  if (sessionId) {
    fingerprint = getSessionFingerprint(sessionId, config, proxyInfo);
  }
  
  // ✅ ENHANCED: Add each protection layer with session-consistent values
  if (fingerprint) {
    // Use session fingerprint values
    scripts.push(getCanvasProtection({
      enabled: config.canvas?.enabled !== false,
      noiseSeed: fingerprint.canvas.noiseSeed
    }));
    
    scripts.push(getWebGLProtection({
      enabled: config.webgl?.enabled !== false,
      vendor: fingerprint.webgl.vendor,
      renderer: fingerprint.webgl.renderer
    }));
    
    scripts.push(getAudioProtection({
      enabled: config.audio?.enabled !== false
    }));
    
    scripts.push(getScreenProtection({
      enabled: config.screen?.enabled !== false,
      width: fingerprint.screen.width,
      height: fingerprint.screen.height,
      colorDepth: fingerprint.screen.colorDepth
    }));
    
    scripts.push(getWebRTCProtection({
      enabled: config.webrtc?.enabled !== false
    }));
    
    scripts.push(getTimezoneProtection({
      enabled: config.timezone?.enabled !== false,
      timezone: fingerprint.locale.timezone,
      offset: fingerprint.locale.timezoneOffset
    }));
    
    scripts.push(getLanguageProtection({
      enabled: config.language?.enabled !== false,
      language: fingerprint.locale.language
    }));
  } else {
    // Fallback to original behavior (no session consistency)
    scripts.push(getCanvasProtection(config.canvas || { enabled: true }));
    scripts.push(getWebGLProtection(config.webgl || { enabled: true }));
    scripts.push(getAudioProtection(config.audio || { enabled: true }));
    scripts.push(getScreenProtection(config.screen || { enabled: true }));
    scripts.push(getWebRTCProtection(config.webrtc || { enabled: true }));
    scripts.push(getTimezoneProtection(config.timezone || { enabled: true }));
    scripts.push(getLanguageProtection(config.language || { enabled: true }));
  }
  
  // Combine all scripts
  return scripts.filter(s => s.length > 0).join('\n\n');
}

module.exports = {
  getCanvasProtection,
  getWebGLProtection,
  getAudioProtection,
  getScreenProtection,
  getWebRTCProtection,
  getTimezoneProtection,
  getLanguageProtection,
  generateFingerprintProtection,
  getSessionFingerprint,
  clearSessionFingerprint,
  clearAllFingerprints,
  generateFingerprintValues,
  getLocationMapping,
  getRandomTimezone
};
