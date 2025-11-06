/**
 * Account IPC Handlers
 * 
 * Handles all account-related IPC communication between renderer and main process.
 * Includes CRUD operations, pagination, and browser profile management.
 */

const { validateSingleParam, validateTwoParams } = require('../validation/middleware.cjs');
const schemas = require('../validation/schemas.cjs');

/**
 * Create account handlers with dependencies
 * 
 * @param {Object} deps - Dependencies
 * @param {Object} deps.db - Database instance
 * @param {Object} deps.logger - Logger instance
 * @param {Object} deps.DataSanitizer - Data sanitizer utility
 * @param {Function} deps.createBrowserProfile - Browser profile creation function
 * @param {Function} deps.cleanupBrowserProfile - Browser profile cleanup function
 * @returns {Object} Account handlers
 */
function createAccountHandlers(deps) {
  const { db, logger, DataSanitizer, createBrowserProfile, cleanupBrowserProfile } = deps;

  return {
    /**
     * Get all accounts with pagination
     */
    'db-get-accounts': validateSingleParam(async (_, options = {}) => {
      try {
        logger.info('🔍 IPC: Getting accounts from database with options:', options);
        const result = await db.getAllAccounts(options);
        logger.info(`📊 IPC: Retrieved ${result.data ? result.data.length : 0} accounts (page ${result.page}/${result.totalPages})`);

        // Sanitize the paginated data
        const sanitizedData = DataSanitizer.sanitizeDbRows(result.data);
        const response = { 
          success: true, 
          data: sanitizedData,
          pagination: {
            totalCount: result.totalCount,
            page: result.page,
            totalPages: result.totalPages,
            limit: result.limit,
            offset: result.offset,
            hasNextPage: result.hasNextPage,
            hasPrevPage: result.hasPrevPage
          }
        };

        const finalResponse = DataSanitizer.sanitizeIpcResponse(response);

        // Verify the response is serializable
        if (!DataSanitizer.isSerializable(finalResponse)) {
          logger.error('❌ IPC: Response is not serializable');
          return { success: false, error: 'Response serialization failed', data: [], pagination: null };
        }

        return finalResponse;
      } catch (error) {
        logger.error(`❌ IPC db-get-accounts error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: [],
          pagination: null
        });
      }
    }, schemas.general.accountsPagination),

    /**
     * Add new account
     */
    'db-add-account': validateSingleParam(async (_, accountData) => {
      try {
        logger.info('➕ IPC: Adding new account', accountData.account_name || accountData.uid);
        const result = await db.addAccount(accountData);

        if (result.success) {
          // Create browser profile folder
          await createBrowserProfile(accountData.uid || accountData.account_name);
          logger.info(`✅ Account added successfully: ${accountData.account_name} (${accountData.uid})`);
        }

        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ IPC db-add-account error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }, schemas.account.addAccount),

    /**
     * Update existing account
     */
    'db-update-account': validateTwoParams(async (_, accountId, updateData) => {
      try {
        logger.info('✏️ IPC: Updating account', accountId);
        const result = await db.updateAccount(accountId, updateData);

        if (result.success) {
          logger.info('✏️ Account updated successfully');
        }

        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ IPC db-update-account error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }, schemas.patterns.positiveInteger, schemas.account.updateAccount.extract('updateData')),

    /**
     * Delete account
     */
    'db-delete-account': validateSingleParam(async (_, accountId) => {
      try {
        logger.info('🗑️ IPC: Deleting account', accountId);

        // Get account details before deletion for cleanup
        const account = await db.getAccountById(accountId);

        const result = await db.deleteAccount(accountId);

        if (result.success && account) {
          // Clean up browser profile folder
          await cleanupBrowserProfile(account.uid || account.account_name);
          logger.info('🗑️ Account deleted successfully');
        }

        return DataSanitizer.sanitizeIpcResponse(result);
      } catch (error) {
        logger.error(`❌ IPC db-delete-account error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message
        });
      }
    }, schemas.patterns.positiveInteger),

    /**
     * Get account by ID
     */
    'db-get-account-by-id': validateSingleParam(async (_, accountId) => {
      try {
        const account = await db.getAccountByIdDecrypted(accountId);
        const sanitizedAccount = DataSanitizer.sanitizeDbRows(account);
        const response = { success: true, data: sanitizedAccount };
        return DataSanitizer.sanitizeIpcResponse(response);
      } catch (error) {
        logger.error(`❌ IPC db-get-account-by-id error: ${error.message}`);
        return DataSanitizer.sanitizeIpcResponse({
          success: false,
          error: error.message,
          data: null
        });
      }
    }, schemas.patterns.positiveInteger)
  };
}

module.exports = { createAccountHandlers };
