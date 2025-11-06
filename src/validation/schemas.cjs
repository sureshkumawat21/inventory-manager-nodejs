// Centralized validation schemas for IPC data
// Fixes BUG-005: Missing Input Validation

const Joi = require('joi');

/**
 * Common validation patterns and custom validators
 */
const commonPatterns = {
    // Facebook UID pattern (numeric string, 15-17 digits typically)
    facebookUID: Joi.string().pattern(/^[0-9]{10,20}$/).messages({
        'string.pattern.base': 'Facebook UID must be a numeric string between 10-20 digits'
    }),

    // Account name pattern (alphanumeric, spaces, dots, underscores, hyphens)
    accountName: Joi.string().pattern(/^[a-zA-Z0-9\s._-]+$/).min(1).max(100).messages({
        'string.pattern.base': 'Account name can only contain letters, numbers, spaces, dots, underscores, and hyphens'
    }),

    // Proxy format validation (supports multiple formats)
    proxy: Joi.string().custom((value, helpers) => {
        if (!value || value.trim() === '') {
            return value; // Allow empty proxy
        }

        // Format 1: host:port:username:password
        const colonFormat = /^[a-zA-Z0-9.-]+:\d{1,5}(:[^:]+:[^:]+)?$/;

        // Format 2: protocol://username:password@host:port or protocol://host:port
        const urlFormat = /^(https?|socks[45]?):\/\/([^:@]+:[^:@]+@)?[a-zA-Z0-9.-]+:\d{1,5}$/;

        if (colonFormat.test(value) || urlFormat.test(value)) {
            return value;
        }

        return helpers.error('proxy.invalid');
    }).messages({
        'proxy.invalid': 'Proxy must be in format "host:port:username:password" or "protocol://username:password@host:port"'
    }),

    // Email validation
    email: Joi.string().email().max(255),

    // Password validation (encrypted or plain)
    password: Joi.string().max(1000).allow('', null),

    // 2FA secret validation
    twoFASecret: Joi.string().max(500).allow('', null),

    // JSON string validation
    jsonString: Joi.string().custom((value, helpers) => {
        if (!value || value.trim() === '') {
            return value;
        }

        try {
            JSON.parse(value);
            return value;
        } catch (error) {
            return helpers.error('json.invalid');
        }
    }).messages({
        'json.invalid': 'Must be a valid JSON string'
    }),

    // Positive integer
    positiveInteger: Joi.number().integer().min(1),

    // Non-negative integer
    nonNegativeInteger: Joi.number().integer().min(0),

    // URL validation
    url: Joi.string().uri().max(2000),

    // File path validation (basic)
    filePath: Joi.string().max(500).pattern(/^[^<>:"|?*]+$/).messages({
        'string.pattern.base': 'File path contains invalid characters'
    })
};

/**
 * Account validation schemas
 */
const accountSchemas = {
    // Schema for adding a new account
    addAccount: Joi.object({
        account_name: commonPatterns.accountName.required(),
        uid: commonPatterns.facebookUID.required(),
        password: commonPatterns.password.optional(),
        two_fa_secret: commonPatterns.twoFASecret.optional(),
        proxy: commonPatterns.proxy.optional().allow(''),
        account_category: Joi.string().max(50).optional().allow(''),
        note: Joi.string().max(1000).optional().allow(''),
        profile_id: Joi.string().max(100).optional().allow(''),
        cookies: commonPatterns.jsonString.optional().allow(''),
        access_token: Joi.string().max(1000).optional().allow(''),
        user_agent: Joi.string().max(500).optional().allow(''),
        status: Joi.string().valid('active', 'inactive', 'suspended', 'banned').default('active'),
        last_login: Joi.date().optional(),
        created_at: Joi.date().optional(),
        updated_at: Joi.date().optional()
    }).required(),

    // Schema for updating an existing account
    updateAccount: Joi.object({
        account_id: commonPatterns.positiveInteger.required(),
        updateData: Joi.object({
            account_name: commonPatterns.accountName.optional(),
            uid: commonPatterns.facebookUID.optional(),
            password: commonPatterns.password.optional(),
            two_fa_secret: commonPatterns.twoFASecret.optional(),
            proxy: commonPatterns.proxy.optional().allow(''),
            account_category: Joi.string().max(50).optional().allow(''),
            note: Joi.string().max(1000).optional().allow(''),
            profile_id: Joi.string().max(100).optional().allow(''),
            cookies: commonPatterns.jsonString.optional().allow(''),
            access_token: Joi.string().max(1000).optional().allow(''),
            user_agent: Joi.string().max(500).optional().allow(''),
            status: Joi.string().valid('active', 'inactive', 'suspended', 'banned').optional(),
            last_login: Joi.date().optional(),
            updated_at: Joi.date().optional()
        }).min(1).required() // At least one field must be provided for update
    }).required(),

    // Schema for getting account by ID
    getAccountById: Joi.object({
        account_id: commonPatterns.positiveInteger.required()
    }).required(),

    // Schema for deleting account
    deleteAccount: Joi.object({
        account_id: commonPatterns.positiveInteger.required()
    }).required()
};

/**
 * Page validation schemas
 */
const pageSchemas = {
    // Schema for adding a new page
    addPage: Joi.object({
        page_name: Joi.string().min(1).max(200).required(),
        uid_page_id: commonPatterns.facebookUID.required(),
        linked_account_id: commonPatterns.positiveInteger.required(),
        page_url: commonPatterns.url.optional().allow(''),
        page_category: Joi.string().max(100).optional().allow(''),
        followers: commonPatterns.nonNegativeInteger.optional().default(0),
        page_description: Joi.string().max(1000).optional().allow(''),
        monetization_status: Joi.string().valid('enabled', 'disabled', 'pending', 'unknown').default('unknown'),
        video_schedule: Joi.string().max(100).optional().allow(''),
        reels_schedule: Joi.string().max(100).optional().allow(''),
        photo_schedule: Joi.string().max(100).optional().allow(''),
        status: Joi.string().valid('active', 'inactive', 'suspended', 'banned').default('active'),
        created_at: Joi.date().optional(),
        updated_at: Joi.date().optional()
    }).required(),

    // Schema for updating a page
    updatePage: Joi.object({
        page_id: commonPatterns.positiveInteger.required(),
        updateData: Joi.object({
            page_name: Joi.string().min(1).max(200).optional(),
            uid_page_id: commonPatterns.facebookUID.optional(),
            linked_account_id: commonPatterns.positiveInteger.optional(),
            page_url: commonPatterns.url.optional().allow(''),
            page_category: Joi.string().max(100).optional().allow(''),
            followers: commonPatterns.nonNegativeInteger.optional(),
            page_description: Joi.string().max(1000).optional().allow(''),
            monetization_status: Joi.string().valid('enabled', 'disabled', 'pending', 'unknown').optional(),
            video_schedule: Joi.string().max(100).optional().allow(''),
            reels_schedule: Joi.string().max(100).optional().allow(''),
            photo_schedule: Joi.string().max(100).optional().allow(''),
            status: Joi.string().valid('active', 'inactive', 'suspended', 'banned').optional(),
            updated_at: Joi.date().optional()
        }).min(1).required()
    }).required()
};

/**
 * Task and scheduler validation schemas
 */
const taskSchemas = {
    // Schema for scheduling a post
    schedulePost: Joi.object({
        account_id: commonPatterns.positiveInteger.required(),
        page_id: commonPatterns.positiveInteger.required(),
        post_text: Joi.string().max(5000).required(),
        media_files: Joi.array().items(commonPatterns.filePath).max(10).optional(),
        scheduled_time: Joi.date().min('now').required(),
        page_url: commonPatterns.url.optional(),
        post_type: Joi.string().valid('text', 'photo', 'video', 'reel').default('text'),
        priority: Joi.string().valid('low', 'normal', 'high').default('normal')
    }).required(),

    // Schema for bulk scheduling
    bulkSchedule: Joi.object({
        posts: Joi.array().items(
            Joi.object({
                account_id: commonPatterns.positiveInteger.required(),
                page_id: commonPatterns.positiveInteger.required(),
                post_text: Joi.string().max(5000).required(),
                media_files: Joi.array().items(commonPatterns.filePath).max(10).optional(),
                scheduled_time: Joi.date().min('now').required(),
                page_url: commonPatterns.url.optional(),
                post_type: Joi.string().valid('text', 'photo', 'video', 'reel').default('text')
            })
        ).min(1).max(100).required()
    }).required(),

    // Schema for task operations
    taskOperation: Joi.object({
        task_id: Joi.string().uuid().required(),
        operation: Joi.string().valid('cancel', 'pause', 'resume', 'retry').required()
    }).required(),

    // Schema for login task
    loginTask: Joi.object({
        account_id: commonPatterns.positiveInteger.required(),
        login_type: Joi.string().valid('cookies', 'credentials', 'hybrid').default('hybrid'),
        save_cookies: Joi.boolean().default(true),
        headless: Joi.boolean().default(false)
    }).required()
};

/**
 * Browser and session validation schemas
 */
const browserSchemas = {
    // Schema for browser session operations
    sessionOperation: Joi.object({
        session_id: Joi.string().uuid().required(),
        operation: Joi.string().valid('close', 'refresh', 'screenshot').required()
    }).required(),

    // Schema for launching browser
    launchBrowser: Joi.object({
        account_id: commonPatterns.positiveInteger.required(),
        headless: Joi.boolean().default(false),
        proxy_override: commonPatterns.proxy.optional().allow(''),
        user_agent_override: Joi.string().max(500).optional().allow(''),
        viewport: Joi.object({
            width: Joi.number().integer().min(800).max(3840).default(1366),
            height: Joi.number().integer().min(600).max(2160).default(768)
        }).optional()
    }).required()
};

/**
 * Media management validation schemas
 */
const mediaSchemas = {
    // Schema for media upload
    mediaUpload: Joi.object({
        file_path: commonPatterns.filePath.required(),
        account_id: commonPatterns.positiveInteger.required(),
        page_id: commonPatterns.positiveInteger.optional(),
        media_type: Joi.string().valid('photo', 'video', 'reel').required(),
        title: Joi.string().max(200).optional().allow(''),
        description: Joi.string().max(1000).optional().allow(''),
        tags: Joi.array().items(Joi.string().max(50)).max(20).optional()
    }).required(),

    // Schema for media operations
    mediaOperation: Joi.object({
        media_id: commonPatterns.positiveInteger.required(),
        operation: Joi.string().valid('delete', 'process', 'thumbnail').required()
    }).required(),

    // Schema for media post creation
    createMediaPost: Joi.object({
        account_id: commonPatterns.positiveInteger.required(),
        page_id: commonPatterns.positiveInteger.required(),
        media_ids: Joi.array().items(commonPatterns.positiveInteger).min(1).max(10).required(),
        caption: Joi.string().max(5000).optional().allow(''),
        post_type: Joi.string().valid('immediate', 'scheduled').default('immediate'),
        scheduled_time: Joi.when('post_type', {
            is: 'scheduled',
            then: Joi.date().min('now').required(),
            otherwise: Joi.optional()
        })
    }).required()
};

/**
 * Configuration validation schemas
 */
const configSchemas = {
    // Schema for configuration get/set operations
    configGet: Joi.object({
        path: Joi.string().pattern(/^[a-zA-Z0-9._-]+$/).max(100).required(),
        default_value: Joi.any().optional()
    }).required(),

    configSet: Joi.object({
        path: Joi.string().pattern(/^[a-zA-Z0-9._-]+$/).max(100).required(),
        value: Joi.any().required()
    }).required()
};

/**
 * General validation schemas
 */
const generalSchemas = {
    // ✅ ENHANCED: Schema for pagination with comprehensive options
    pagination: Joi.object({
        limit: Joi.number().integer().min(1).max(1000).default(50),
        offset: Joi.number().integer().min(0).default(0),
        search: Joi.string().max(200).optional().allow(''),
        sortBy: Joi.string().valid('account_id', 'account_name', 'uid', 'status', 'created_at', 'last_login', 'page_id', 'page_name', 'uid_page_id', 'followers').optional(),
        sortOrder: Joi.string().valid('asc', 'desc').default('asc'),
        status: Joi.string().valid('active', 'inactive', 'suspended', 'banned', 'pending').optional().allow(''),
        accountId: Joi.number().integer().min(1).optional()
    }).optional(),

    // ✅ NEW: Schema for accounts pagination
    accountsPagination: Joi.object({
        limit: Joi.number().integer().min(1).max(1000).default(50),
        offset: Joi.number().integer().min(0).default(0),
        search: Joi.string().max(200).optional().allow(''),
        sortBy: Joi.string().valid('account_id', 'account_name', 'uid', 'status', 'created_at', 'last_login').default('account_id'),
        sortOrder: Joi.string().valid('asc', 'desc').default('asc'),
        status: Joi.string().valid('active', 'inactive', 'suspended', 'banned', 'pending').optional().allow('')
    }).optional(),

    // ✅ NEW: Schema for pages pagination
    pagesPagination: Joi.object({
        limit: Joi.number().integer().min(1).max(1000).default(50),
        offset: Joi.number().integer().min(0).default(0),
        search: Joi.string().max(200).optional().allow(''),
        sortBy: Joi.string().valid('page_id', 'page_name', 'uid_page_id', 'followers', 'status', 'created_at').default('page_id'),
        sortOrder: Joi.string().valid('asc', 'desc').default('asc'),
        status: Joi.string().valid('active', 'inactive', 'suspended', 'banned').optional().allow(''),
        accountId: Joi.number().integer().min(1).optional()
    }).optional(),

    // Schema for filters
    filters: Joi.object({
        status: Joi.string().valid('active', 'inactive', 'suspended', 'banned', 'all').optional(),
        category: Joi.string().max(50).optional(),
        date_from: Joi.date().optional(),
        date_to: Joi.date().optional(),
        account_id: commonPatterns.positiveInteger.optional(),
        page_id: commonPatterns.positiveInteger.optional()
    }).optional(),

    // Schema for ID parameter
    idParam: Joi.object({
        id: commonPatterns.positiveInteger.required()
    }).required(),

    // Schema for UUID parameter
    uuidParam: Joi.object({
        uuid: Joi.string().uuid().required()
    }).required()
};

/**
 * Export all schemas organized by category
 */
module.exports = {
    // Schema categories
    account: accountSchemas,
    page: pageSchemas,
    task: taskSchemas,
    browser: browserSchemas,
    media: mediaSchemas,
    config: configSchemas,
    general: generalSchemas,

    // Common patterns for reuse
    patterns: commonPatterns,

    // Joi instance for custom validations
    Joi,

    // Helper function to validate data against a schema
    validate: (data, schema, options = {}) => {
        const defaultOptions = {
            abortEarly: false, // Return all errors, not just the first one
            allowUnknown: false, // Don't allow unknown keys
            stripUnknown: true, // Remove unknown keys from result
            convert: true, // Convert types when possible
            ...options
        };

        return schema.validate(data, defaultOptions);
    },

    // Helper function to create custom error messages
    createErrorMessage: (error) => {
        if (!error || !error.details) {
            return 'Validation failed';
        }

        const messages = error.details.map(detail => {
            const path = detail.path.join('.');
            return `${path}: ${detail.message}`;
        });

        return `Validation failed: ${messages.join(', ')}`;
    }
};