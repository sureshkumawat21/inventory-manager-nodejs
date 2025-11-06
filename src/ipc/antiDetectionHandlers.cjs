/**
 * Anti-Detection IPC Handlers
 * 
 * Provides IPC handlers for managing anti-detection configuration and testing.
 * Allows UI to control protection layers, test features, and view status.
 */

const { ipcMain } = require('electron');

// Dependencies will be passed in
let config, browserManager, logger;

/**
 * Get current anti-detection configuration
 * Returns the validated configuration with all protection layers
 */
async function handleGetAntiDetectionConfig(event) {
  try {
    logger.info('📋 IPC: Getting anti-detection configuration');
    
    // Get validated configuration
    const antiDetectionConfig = config.getAntiDetectionConfig();
    
    // Get custom browser path
    const customBrowserPath = config.getBrowser('chrome_executable_path');
    
    // Get configuration schema for UI
    const schema = config.getAntiDetectionSchema();
    
    const response = {
      success: true,
      config: antiDetectionConfig,
      customBrowserPath,
      schema,
      timestamp: new Date().toISOString()
    };
    
    logger.info('✅ IPC: Anti-detection config retrieved successfully');
    return response;
    
  } catch (error) {
    logger.error(`❌ IPC: Failed to get anti-detection config: ${error.message}`);
    return {
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * Update anti-detection configuration
 * Validates and saves new configuration settings
 */
async function handleUpdateAntiDetectionConfig(event, newConfig) {
  try {
    logger.info('💾 IPC: Updating anti-detection configuration');
    logger.debug(`   New config: ${JSON.stringify(newConfig, null, 2)}`);
    
    // Validate the new configuration
    const validation = config.validateAntiDetectionConfig(newConfig.antiDetection);
    
    if (!validation.valid) {
      logger.warn('⚠️ IPC: Configuration validation failed');
      return {
        success: false,
        error: 'Configuration validation failed',
        errors: validation.errors,
        warnings: validation.warnings,
        timestamp: new Date().toISOString()
      };
    }
    
    // Update browser config with validated anti-detection settings
    config.setBrowser('anti_detection', validation.normalized);
    
    // Update custom browser path if provided
    if (newConfig.customBrowserPath !== undefined) {
      // Validate browser executable if path is provided
      if (newConfig.customBrowserPath) {
        const execValidation = await config.validateBrowserExecutable(newConfig.customBrowserPath);
        
        if (!execValidation.valid) {
          logger.warn(`⚠️ IPC: Custom browser path validation failed: ${execValidation.error}`);
          return {
            success: false,
            error: `Invalid browser executable: ${execValidation.error}`,
            timestamp: new Date().toISOString()
          };
        }
      }
      
      config.setBrowser('chrome_executable_path', newConfig.customBrowserPath);
    }
    
    // Save configuration
    await config.saveBrowserConfig();
    
    logger.info('✅ IPC: Anti-detection configuration updated successfully');
    
    return {
      success: true,
      config: validation.normalized,
      warnings: validation.warnings,
      message: 'Configuration updated successfully',
      timestamp: new Date().toISOString()
    };
    
  } catch (error) {
    logger.error(`❌ IPC: Failed to update anti-detection config: ${error.message}`);
    return {
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * Test anti-detection features
 * Launches a test browser and verifies all protection layers are active
 */
async function handleTestAntiDetectionFeatures(event) {
  try {
    logger.info('🧪 IPC: Testing anti-detection features');
    
    // Get current configuration
    const antiDetectionConfig = config.getAntiDetectionConfig();
    
    // Count enabled layers
    const enabledLayers = Object.keys(antiDetectionConfig).filter(
      layer => antiDetectionConfig[layer]?.enabled
    );
    
    logger.info(`   Testing ${enabledLayers.length} protection layers: ${enabledLayers.join(', ')}`);
    
    // Launch a test browser session
    logger.info('   Launching test browser...');
    
    const testAccount = {
      account_id: 'test',
      account_name: 'Anti-Detection Test',
      uid: 'test_' + Date.now(),
      profile_id: 'test_profile'
    };
    
    const launchResult = await browserManager.launchAccountBrowser(testAccount, {
      headless: false
    });
    
    if (!launchResult.success) {
      logger.error('   ❌ Test browser launch failed');
      return {
        success: false,
        error: 'Failed to launch test browser',
        details: launchResult.error,
        timestamp: new Date().toISOString()
      };
    }
    
    logger.info('   ✅ Test browser launched successfully');
    
    // Get session with anti-detection status
    const session = browserManager.getSession(launchResult.sessionId);
    
    if (!session || !session.antiDetection) {
      // Close test browser
      await browserManager.closeSession(launchResult.sessionId);
      
      return {
        success: false,
        error: 'Anti-detection status not available',
        timestamp: new Date().toISOString()
      };
    }
    
    // Extract test results
    const testResults = {
      success: true,
      stealthPlugin: {
        active: session.antiDetection.stealthPlugin,
        status: session.antiDetection.stealthPlugin ? 'Active' : 'Inactive',
        checks: session.antiDetection.verificationReport?.checks || {}
      },
      fingerprintProtection: {
        active: session.antiDetection.fingerprintProtection,
        status: session.antiDetection.fingerprintProtection ? 'Active' : 'Inactive',
        layers: session.antiDetection.protectionLayers || [],
        layerCount: session.antiDetection.protectionLayers?.length || 0
      },
      customBrowser: {
        active: session.antiDetection.customBrowser,
        status: session.antiDetection.customBrowser ? 'Using Custom' : 'Using Default',
        path: browserManager.chromeExecutablePath || 'Default Playwright Browser'
      },
      overall: {
        allActive: session.antiDetection.stealthPlugin && session.antiDetection.fingerprintProtection,
        readiness: session.antiDetection.stealthPlugin && session.antiDetection.fingerprintProtection ? 'Ready' : 'Degraded',
        enabledLayers: enabledLayers.length,
        activeLayers: session.antiDetection.protectionLayers?.length || 0
      },
      summary: session.antiDetection.summary,
      timestamp: new Date().toISOString()
    };
    
    logger.info('   📊 Test Results:');
    logger.info(`      Stealth Plugin: ${testResults.stealthPlugin.status}`);
    logger.info(`      Fingerprint Protection: ${testResults.fingerprintProtection.status}`);
    logger.info(`      Active Layers: ${testResults.overall.activeLayers}/${testResults.overall.enabledLayers}`);
    logger.info(`      Overall Status: ${testResults.overall.readiness}`);
    
    // Close test browser after a short delay
    setTimeout(async () => {
      try {
        await browserManager.closeSession(launchResult.sessionId);
        logger.info('   🔄 Test browser closed');
      } catch (error) {
        logger.error(`   ❌ Failed to close test browser: ${error.message}`);
      }
    }, 3000); // 3 second delay to allow user to see the browser
    
    logger.info('✅ IPC: Anti-detection test completed successfully');
    
    return testResults;
    
  } catch (error) {
    logger.error(`❌ IPC: Anti-detection test failed: ${error.message}`);
    logger.error(`   Stack: ${error.stack}`);
    
    return {
      success: false,
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * Get anti-detection status for all active sessions
 * Returns status information for monitoring
 */
async function handleGetAntiDetectionStatus(event) {
  try {
    logger.info('📊 IPC: Getting anti-detection status');
    
    const sessions = browserManager.getAllSessions();
    const sessionStatuses = sessions.map(session => ({
      sessionId: session.sessionId,
      accountName: session.accountData?.account_name || session.accountData?.uid,
      antiDetection: {
        stealthPlugin: session.antiDetection?.stealthPlugin || false,
        fingerprintProtection: session.antiDetection?.fingerprintProtection || false,
        customBrowser: session.antiDetection?.customBrowser || false,
        protectionLayers: session.antiDetection?.protectionLayers || [],
        readiness: session.antiDetection?.summary?.overall?.readiness || 'Unknown'
      },
      startTime: session.startTime,
      status: session.status
    }));
    
    const overallStatus = {
      totalSessions: sessions.length,
      activeSessions: sessions.filter(s => s.status === 'active').length,
      protectedSessions: sessions.filter(s => s.antiDetection?.stealthPlugin && s.antiDetection?.fingerprintProtection).length
    };
    
    logger.info(`✅ IPC: Status retrieved for ${sessions.length} session(s)`);
    
    return {
      success: true,
      sessions: sessionStatuses,
      overall: overallStatus,
      timestamp: new Date().toISOString()
    };
    
  } catch (error) {
    logger.error(`❌ IPC: Failed to get anti-detection status: ${error.message}`);
    return {
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
}

/**
 * Register all anti-detection IPC handlers
 * @param {Object} deps - Dependencies (config, browserManager, logger)
 */
function registerAntiDetectionHandlers(deps) {
  // Set module-level dependencies
  config = deps.config;
  browserManager = deps.browserManager;
  logger = deps.logger;
  
  logger.info('🔧 Registering anti-detection IPC handlers');
  
  ipcMain.handle('get-anti-detection-config', handleGetAntiDetectionConfig);
  ipcMain.handle('update-anti-detection-config', handleUpdateAntiDetectionConfig);
  ipcMain.handle('test-anti-detection-features', handleTestAntiDetectionFeatures);
  ipcMain.handle('get-anti-detection-status', handleGetAntiDetectionStatus);
  
  logger.info('✅ Anti-detection IPC handlers registered');
}

module.exports = {
  registerAntiDetectionHandlers,
  handleGetAntiDetectionConfig,
  handleUpdateAntiDetectionConfig,
  handleTestAntiDetectionFeatures,
  handleGetAntiDetectionStatus
};
