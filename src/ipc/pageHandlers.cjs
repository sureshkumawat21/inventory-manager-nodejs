// IPC Handlers for Page Operations
// Handles page extraction, management, and synchronization

/**
 * Create page handlers
 * @param {Object} dependencies - Required services and managers
 * @returns {Object} - Map of IPC channel names to handlers
 */
function createPageHandlers(dependencies) {
  const { db, browserManager, accountService, pageService, logger, DataSanitizer } = dependencies;

  return {
    /**
     * Extract pages for a specific account
     * Uses PageExtractor class to automatically discover pages
     */
    'extract-pages': async (event, { accountId }) => {
      try {
        logger.info(`🔍 IPC: extract-pages requested for account ${accountId}`);

        // Validate input
        if (!accountId) {
          return DataSanitizer.sanitizeIpcResponse({
            success: false,
            error: 'Account ID is required'
          });
        }

        // Get account data
        const account = await db.getAccountByIdDecrypted(accountId);
        if (!account) {
          return DataSanitizer.sanitizeIpcResponse({
            success: false,
            error: 'Account not found'
          });
        }

        // Dynamically import PageExtractor (ES module)
        const PageExtractorModule = await import('../automation/pageExtractor.js');
        const PageExtractor = PageExtractorModule.default;

        // Create extractor instance
        const extractor = new PageExtractor(browserManager, pageService);

        // Forward progress events to renderer
        extractor.on('started', (data) => {
          event.sender.send('page-extraction-progress', {
            type: 'started',
            ...data
          });
        });

        extractor.on('scrolling', (data) => {
          event.sender.send('page-extraction-progress', {
            type: 'scrolling',
            ...data
          });
        });

        extractor.on('pageFound', (data) => {
          event.sender.send('page-extraction-progress', {
            type: 'pageFound',
            ...data
          });
        });

        extractor.on('completed', (data) => {
          event.sender.send('page-extraction-progress', {
            type: 'completed',
            ...data
          });
        });

        extractor.on('error', (data) => {
          event.sender.send('page-extraction-progress', {
            type: 'error',
            ...data
          });
        });

        // Start extraction
        const result = await extractor.extractPages(account);

        return DataSanitizer.sanitizeIpcResponse(result);

      } catch (error) {
        logger.error(`❌ extract-pages error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    },

    /**
     * Extract pages for multiple accounts (bulk operation)
     */
    'extract-pages-bulk': async (event, { accountIds }) => {
      try {
        logger.info(`🔍 IPC: extract-pages-bulk requested for ${accountIds.length} accounts`);

        if (!accountIds || accountIds.length === 0) {
          return DataSanitizer.sanitizeIpcResponse({
            success: false,
            error: 'At least one account ID is required'
          });
        }

        const results = [];

        // Process each account sequentially
        for (const accountId of accountIds) {
          try {
            // Get account data
            const account = await db.getAccountByIdDecrypted(accountId);
            if (!account) {
              results.push({
                accountId,
                success: false,
                error: 'Account not found'
              });
              continue;
            }

            // Dynamically import PageExtractor
            const PageExtractorModule = await import('../automation/pageExtractor.js');
            const PageExtractor = PageExtractorModule.default;

            // Create extractor instance
            const extractor = new PageExtractor(browserManager, pageService);

            // Forward events with account ID
            extractor.on('pageFound', (data) => {
              event.sender.send('page-extraction-progress', {
                type: 'pageFound',
                accountId,
                ...data
              });
            });

            // Extract pages
            const result = await extractor.extractPages(account);
            results.push({
              accountId,
              ...result
            });

            // Small delay between accounts to avoid rate limiting
            await new Promise(resolve => setTimeout(resolve, 2000));

          } catch (error) {
            logger.error(`❌ Error extracting pages for account ${accountId}: ${error.message}`);
            results.push({
              accountId,
              success: false,
              error: error.message
            });
          }
        }

        return DataSanitizer.sanitizeIpcResponse({
          success: true,
          results,
          totalAccounts: accountIds.length,
          successCount: results.filter(r => r.success).length,
          failureCount: results.filter(r => !r.success).length
        });

      } catch (error) {
        logger.error(`❌ extract-pages-bulk error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }
  };
}

module.exports = { createPageHandlers };
