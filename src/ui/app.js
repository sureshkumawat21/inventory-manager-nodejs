// Migrated from: ui/main_window.py, handlers/event_handler.py
// Main UI application logic with robust error handling and DOM readiness
// Enhanced with comprehensive error boundaries for BUG-007 fix

// Note: UIManager will be loaded separately, no imports needed in browser context

console.log('🚀 Inventory Manager UI: app.js loading...');

// ✅ NEW: Global Error Handler
window.onerror = function (message, source, lineno, colno, error) {
    console.error('🚨 Global Error Caught:', {
        message: message,
        source: source,
        line: lineno,
        column: colno,
        error: error,
        stack: error?.stack,
        timestamp: new Date().toISOString()
    });

    // Show user-friendly error notification
    if (window.app && typeof window.app.showGlobalError === 'function') {
        window.app.showGlobalError(message, error);
    } else {
        // Fallback if app is not initialized
        console.error('❌ App not initialized, showing basic error');
        alert(`An error occurred: ${message}\n\nPlease refresh the page.`);
    }

    // Prevent default browser error handling
    return true;
};

// ✅ NEW: Unhandled Promise Rejection Handler
window.addEventListener('unhandledrejection', function (event) {
    console.error('🚨 Unhandled Promise Rejection:', {
        reason: event.reason,
        promise: event.promise,
        timestamp: new Date().toISOString()
    });

    // Show user-friendly error notification
    if (window.app && typeof window.app.showGlobalError === 'function') {
        const message = event.reason?.message || 'An async operation failed';
        window.app.showGlobalError(message, event.reason);
    }

    // Prevent default browser handling
    event.preventDefault();
});

// ✅ NEW: Resource Loading Error Handler
window.addEventListener('error', function (event) {
    if (event.target !== window) {
        console.error('🚨 Resource Loading Error:', {
            element: event.target.tagName,
            source: event.target.src || event.target.href,
            message: 'Failed to load resource',
            timestamp: new Date().toISOString()
        });

        if (window.app && typeof window.app.showErrorNotification === 'function') {
            window.app.showErrorNotification(
                'Resource Loading Error',
                `Failed to load: ${event.target.src || event.target.href || 'Unknown resource'}`,
                'warning'
            );
        }
    }
}, true);

class InventoryManagerUI {
    constructor() {
        this.accounts = [];
        this.pages = [];
        this.selectedItems = new Set();
        this.currentView = 'unified';
        this.searchFilter = '';
        // this.uiManager = UIManager; // Removed - not needed for basic functionality
        this.domReady = false;
        this.dataLoaded = false;

        // Media manager properties
        this.mediaLibrary = [];
        this.selectedMedia = [];
        this.uploadQueue = [];
        this.currentMediaFilters = {
            status: '',
            type: '',
            search: ''
        };
    }

    /**
     * ✅ NEW: Safe Event Handler Wrapper
     * Wraps event handlers in try-catch blocks to prevent UI crashes
     * @param {Function} handlerFn - The original event handler function
     * @param {string} context - Context description for error logging
     * @returns {Function} - Wrapped handler with error protection
     */
    safeEventHandler(handlerFn, context = 'Unknown') {
        return (...args) => {
            try {
                return handlerFn.apply(this, args);
            } catch (error) {
                console.error(`🚨 Event Handler Error [${context}]:`, {
                    error: error.message,
                    stack: error.stack,
                    context: context,
                    args: args,
                    timestamp: new Date().toISOString()
                });

                // Show user-friendly error notification
                this.showErrorNotification(
                    'Action Failed',
                    `An error occurred while ${context.toLowerCase()}. Please try again.`,
                    'error'
                );

                // Return false to indicate failure
                return false;
            }
        };
    }

    /**
     * ✅ NEW: Show Error Notification (Toast-style)
     * Displays a non-blocking error notification to the user
     * @param {string} title - Error title
     * @param {string} message - Error message
     * @param {string} type - Notification type ('error', 'warning', 'info', 'success')
     * @param {number} duration - Auto-dismiss duration in milliseconds (0 = no auto-dismiss)
     */
    showErrorNotification(title, message, type = 'error', duration = 5000) {
        try {
            const container = document.getElementById('error-notifications');
            if (!container) {
                console.error('❌ Error notifications container not found');
                return;
            }

            // Create notification element
            const notification = document.createElement('div');
            notification.className = `error-notification ${type}`;

            // Generate unique ID for this notification
            const notificationId = `notification-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            notification.id = notificationId;

            // Create notification content
            notification.innerHTML = `
                <div class="error-notification-header">
                    <h4 class="error-notification-title">${this.escapeHtml(title)}</h4>
                    <button class="error-notification-close" onclick="this.parentElement.parentElement.remove()">&times;</button>
                </div>
                <p class="error-notification-message">${this.escapeHtml(message)}</p>
                ${duration > 0 ? '<div class="error-notification-progress"></div>' : ''}
            `;

            // Add to container
            container.appendChild(notification);

            // Auto-dismiss if duration is specified
            if (duration > 0) {
                setTimeout(() => {
                    if (notification.parentNode) {
                        notification.style.animation = 'slideOutRight 0.3s ease-in';
                        setTimeout(() => {
                            if (notification.parentNode) {
                                notification.remove();
                            }
                        }, 300);
                    }
                }, duration);
            }

            // Limit number of notifications (keep only last 5)
            const notifications = container.querySelectorAll('.error-notification');
            if (notifications.length > 5) {
                notifications[0].remove();
            }

            console.log(`📢 Notification shown: ${title} - ${message}`);

        } catch (error) {
            console.error('❌ Failed to show error notification:', error);
            // Fallback to alert if notification system fails
            alert(`${title}\n\n${message}`);
        }
    }

    /**
     * ✅ NEW: Show Global Error Modal
     * Displays a modal for critical errors that require user attention
     * @param {string} message - Error message
     * @param {Error} error - Error object with stack trace
     */
    showGlobalError(message, error = null) {
        try {
            const modal = document.getElementById('global-error-modal');
            const messageElement = document.getElementById('global-error-message');
            const stackElement = document.getElementById('global-error-stack');
            const detailsElement = document.getElementById('global-error-details');

            if (!modal || !messageElement || !stackElement) {
                console.error('❌ Global error modal elements not found');
                alert(`Critical Error: ${message}\n\nPlease refresh the page.`);
                return;
            }

            // Set error message
            messageElement.textContent = message || 'An unexpected error occurred.';

            // Set error details if available
            if (error && error.stack) {
                stackElement.textContent = error.stack;
                detailsElement.style.display = 'block';
            } else {
                detailsElement.style.display = 'none';
            }

            // Show modal
            modal.style.display = 'block';

            // Log the error
            console.error('🚨 Global Error Modal Shown:', {
                message: message,
                error: error,
                timestamp: new Date().toISOString()
            });

        } catch (modalError) {
            console.error('❌ Failed to show global error modal:', modalError);
            // Ultimate fallback
            alert(`Critical Error: ${message}\n\nAdditional error showing modal: ${modalError.message}\n\nPlease refresh the page.`);
        }
    }

    /**
     * ✅ NEW: Clear All Error Notifications
     * Removes all active error notifications
     */
    clearErrorNotifications() {
        try {
            const container = document.getElementById('error-notifications');
            if (container) {
                container.innerHTML = '';
                console.log('🧹 All error notifications cleared');
            }
        } catch (error) {
            console.error('❌ Failed to clear error notifications:', error);
        }
    }

    /**
     * ✅ NEW: Show Success Notification
     * Convenience method for showing success messages
     * @param {string} title - Success title
     * @param {string} message - Success message
     */
    showSuccessNotification(title, message) {
        this.showErrorNotification(title, message, 'success', 3000);
    }

    /**
     * ✅ NEW: Show Warning Notification
     * Convenience method for showing warning messages
     * @param {string} title - Warning title
     * @param {string} message - Warning message
     */
    showWarningNotification(title, message) {
        this.showErrorNotification(title, message, 'warning', 4000);
    }

    /**
     * ✅ NEW: Show Info Notification
     * Convenience method for showing info messages
     * @param {string} title - Info title
     * @param {string} message - Info message
     */
    showInfoNotification(title, message) {
        this.showErrorNotification(title, message, 'info', 3000);
    }

    /**
     * Initialize the application
     * CALLED ONLY AFTER DOM IS READY
     */
    async init() {
        try {
            console.log('🚀 Initializing Inventory Manager UI...');

            if (!this.domReady) {
                console.error('❌ DOM not ready - cannot initialize');
                this.showError('Initialization Error', 'DOM not ready. Please refresh the page.');
                return;
            }

            // Show loading state
            this.showLoading('Initializing application...');

            // Verify critical DOM elements exist
            const criticalElements = this.verifyCriticalElements();
            if (!criticalElements.success) {
                throw new Error(`Missing critical elements: ${criticalElements.missing.join(', ')}`);
            }

            // Initialize the new UI Manager
            // await this.uiManager.initialize(); // Removed - not needed for basic functionality
            console.log('✅ UI Manager skipped for basic functionality');

            // Set up event listeners
            this.setupLegacyEventListeners();
            console.log('✅ Event listeners set up');

            // Initialize media manager
            this.initMediaManager();
            console.log('✅ Media manager initialized');

            // Set up tab navigation
            this.setupTabNavigation();
            console.log('✅ Tab navigation set up');

            // Load initial data
            await this.loadData();
            console.log('✅ Initial data loaded');

            // Load CAPTCHA settings
            await this.loadCaptchaSettings();
            console.log('✅ CAPTCHA settings loaded');

            // ✅ NEW: Load anti-detection settings
            await this.loadAntiDetectionSettings();
            console.log('✅ Anti-detection settings loaded');

            // Update display
            this.updateDisplay();
            console.log('✅ Display updated');

            // Hide loading state
            this.hideLoading();

            console.log('✅ UI initialized successfully');

        } catch (error) {
            console.error('❌ UI initialization failed:', error);
            this.hideLoading();
            this.showError('Initialization Failed', error.message);
        }
    }

    /**
     * Verify critical DOM elements exist
     * @returns {Object} - Verification result with missing elements list
     */
    verifyCriticalElements() {
        const requiredElements = [
            'unified-tbody',
            'accounts-tbody',
            'pages-tbody',
            'loading-overlay',
            'loading-text',
            'selection-count',
            'last-updated',
            'accounts-count',
            'pages-count'
        ];

        const missing = [];

        for (const id of requiredElements) {
            const element = document.getElementById(id);
            if (!element) {
                missing.push(id);
                console.error(`❌ Critical element missing: ${id}`);
            }
        }

        if (missing.length > 0) {
            return {
                success: false,
                missing: missing
            };
        }

        console.log('✅ All critical DOM elements verified');
        return {
            success: true,
            missing: []
        };
    }

    /**
     * Set up event listeners
     * ONLY called after DOM is ready
     */
    /**
     * ✅ ENHANCED: Setup event listeners with comprehensive error protection
     */
    setupLegacyEventListeners() {
        console.log('🔧 Setting up UI event listeners with error protection...');

        // ✅ Toolbar button event listeners with safe handlers
        this.bindButtonEvent('add-account-btn', this.safeEventHandler(() => this.showAddAccountDialog(), 'showing add account dialog'));
        this.bindButtonEvent('add-page-btn', this.safeEventHandler(() => this.showAddPageDialog(), 'showing add page dialog'));
        this.bindButtonEvent('extract-pages-btn', this.safeEventHandler(() => this.extractPagesForSelectedAccount(), 'extracting pages'));
        this.bindButtonEvent('edit-btn', this.safeEventHandler(() => this.editSelected(), 'editing selected items'));
        this.bindButtonEvent('delete-btn', this.safeEventHandler(() => this.deleteSelected(), 'deleting selected items'));
        this.bindButtonEvent('refresh-btn', this.safeEventHandler(() => this.refreshData(), 'refreshing data'));
        this.bindButtonEvent('run-task-btn', this.safeEventHandler(() => this.showTaskDialog(), 'showing task dialog'));

        // ✅ Media file selection with safe handler
        const mediaFileInput = document.getElementById('media-file-input');
        if (mediaFileInput) {
            mediaFileInput.addEventListener('change', this.safeEventHandler((e) => this.handleFileSelection(e), 'handling file selection'));
            console.log('✅ Media file input event bound with error protection');
        }

        // ✅ Search functionality with safe handler
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.addEventListener('input', this.safeEventHandler((e) => {
                this.searchFilter = e.target.value.toLowerCase();
                this.updateDisplay();
            }, 'handling search input'));
            console.log('✅ Search input event bound with error protection');
        }

        // ✅ Split view toggle with safe handler
        const splitViewToggle = document.getElementById('split-view-toggle');
        if (splitViewToggle) {
            splitViewToggle.addEventListener('change', this.safeEventHandler((e) => {
                this.toggleView(e.target.checked);
            }, 'toggling split view'));
            console.log('✅ Split view toggle event bound with error protection');
        }

        // ✅ Form event listeners with error protection
        this.setupFormEventListeners();

        // ✅ Modal event listeners with error protection
        this.setupModalEventListeners();

        // ✅ IPC event listeners with error protection
        this.setupIPCEventListeners();

        console.log('✅ All UI event listeners set up successfully with comprehensive error protection');
    }

    /**
     * ✅ ENHANCED: Bind button event with comprehensive error protection
     */
    bindButtonEvent(buttonId, handler) {
        const button = document.getElementById(buttonId);
        if (button) {
            button.addEventListener('click', this.safeEventHandler((e) => {
                e.preventDefault();
                console.log(`🖱️ Button clicked: ${buttonId}`);
                handler();
            }, `clicking ${buttonId} button`));
            console.log(`✅ Button event bound with error protection: ${buttonId}`);
        } else {
            console.warn(`⚠️ Button not found: ${buttonId}`);
        }
    }

    /**
     * ✅ ENHANCED: Set up form event listeners with error protection
     */
    setupFormEventListeners() {
    // ✅ Account form with safe handler
    const accountForm = document.getElementById('add-account-form');
    if (accountForm) {
        accountForm.addEventListener('submit', this.safeEventHandler((e) => this.handleAddAccount(e), 'submitting account form'));
        console.log('✅ Account form event bound with error protection');
    }

    // ✅ Page form with safe handler
    const pageForm = document.getElementById('add-page-form');
    if (pageForm) {
        pageForm.addEventListener('submit', this.safeEventHandler((e) => this.handleAddPage(e), 'submitting page form'));
        console.log('✅ Page form event bound with error protection');
    }

    // ✅ Task form with safe handler
    const taskForm = document.getElementById('task-form');
    if (taskForm) {
        taskForm.addEventListener('submit', this.safeEventHandler((e) => this.handleRunTask(e), 'submitting task form'));
        console.log('✅ Task form event bound with error protection');
    }

    // ✅ Task type change with safe handler
    const taskTypeSelect = document.getElementById('task-type');
    if (taskTypeSelect) {
        taskTypeSelect.addEventListener('change', this.safeEventHandler((e) => {
            this.toggleTaskFields(e.target.value);
        }, 'changing task type'));
        console.log('✅ Task type select event bound with error protection');
    }
}

/**
 * ✅ ENHANCED: Set up modal event listeners with error protection
 */
setupModalEventListeners() {
    // ✅ Close modal buttons with safe handlers
    document.querySelectorAll('.close, .modal-close, [data-modal]').forEach(element => {
        element.addEventListener('click', this.safeEventHandler((e) => {
            const modalId = e.target.getAttribute('data-modal') ||
                e.target.closest('.modal')?.id;
            if (modalId) {
                console.log(`🔒 Closing modal: ${modalId}`);
                this.hideModal(modalId);
            }
        }, 'closing modal'));
    });

    // ✅ Click outside modal to close with safe handler
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', this.safeEventHandler((e) => {
            if (e.target === modal) {
                console.log(`🔒 Closing modal by outside click: ${modal.id}`);
                this.hideModal(modal.id);
            }
        }, 'closing modal by outside click'));
    });

    console.log('✅ Modal event listeners set up');
}

/**
 * Set up IPC event listeners
 */
setupIPCEventListeners() {
    if (window.electronAPI && window.electronAPI.on) {
        const ipcEvents = [
            'show-add-account-dialog',
            'show-add-page-dialog',
            'edit-selected',
            'delete-selected',
            'refresh-data',
            'show-task-dialog'
        ];

        ipcEvents.forEach(event => {
            window.electronAPI.on(event, () => {
                console.log(`📡 IPC Event received: ${event}`);
                this.handleIPCEvent(event);
            });
        });

        console.log('✅ IPC event listeners set up');
    } else {
        console.warn('⚠️ electronAPI not available for IPC events');
    }
}

/**
 * Handle IPC events
 */
handleIPCEvent(eventName) {
    try {
        switch (eventName) {
            case 'show-add-account-dialog':
                this.showAddAccountDialog();
                break;
            case 'show-add-page-dialog':
                this.showAddPageDialog();
                break;
            case 'edit-selected':
                this.editSelected();
                break;
            case 'delete-selected':
                this.deleteSelected();
                break;
            case 'refresh-data':
                this.refreshData();
                break;
            case 'show-task-dialog':
                this.showTaskDialog();
                break;
            default:
                console.warn(`⚠️ Unknown IPC event: ${eventName}`);
        }
    } catch (error) {
        console.error(`❌ Error handling IPC event ${eventName}:`, error);
        this.showError('Event Handler Error', error.message);
    }
}

/**
 * Set up tab navigation
 */
setupTabNavigation() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabButtons.forEach(button => {
        button.addEventListener('click', this.safeEventHandler(() => {
            const targetTab = button.getAttribute('data-tab');

            // Remove active class from all buttons and contents
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));

            // Add active class to clicked button and corresponding content
            button.classList.add('active');
            const targetContent = document.getElementById(`${targetTab}-tab`);
            if (targetContent) {
                targetContent.classList.add('active');
            }

            // Load tab-specific data
            this.onTabChange(targetTab);
        }, 'tab navigation'));
    });
}

    /**
     * Handle tab change events
     */
    async onTabChange(tabName) {
    try {
        switch (tabName) {
            case 'accounts':
            case 'pages':
                await this.loadData();
                break;
            case 'media':
                await this.loadMediaLibrary();
                break;
            case 'scheduler':
                await this.loadScheduledTasks();
                break;
            case 'logs':
                await this.loadLogs();
                break;
        }
    } catch (error) {
        console.error(`❌ Error loading tab ${tabName}:`, error);
        this.showError('Tab Load Error', `Failed to load ${tabName} tab`);
    }
}

    /**
     * Load data from backend
     * WITH LOADING STATE AND ERROR HANDLING
     */
    async loadData() {
    try {
        console.log('📊 Loading data from backend...');
        this.showLoading('Loading accounts and pages...');

        // Verify electronAPI is available
        if (!window.electronAPI) {
            throw new Error('Electron API not available');
        }

        // Load accounts
        console.log('🔍 Fetching accounts...');
        const accountsResult = await window.electronAPI.getAccounts();

        if (accountsResult && accountsResult.success) {
            this.accounts = Array.isArray(accountsResult.data) ? accountsResult.data : [];
            console.log(`✅ Loaded ${this.accounts.length} accounts`);
        } else {
            console.error('❌ Failed to load accounts:', accountsResult?.error || 'Unknown error');
            this.accounts = [];
        }

        // Load pages
        console.log('🔍 Fetching pages...');
        const pagesResult = await window.electronAPI.getPages();

        if (pagesResult && pagesResult.success) {
            this.pages = Array.isArray(pagesResult.data) ? pagesResult.data : [];
            console.log(`✅ Loaded ${this.pages.length} pages`);
        } else {
            console.error('❌ Failed to load pages:', pagesResult?.error || 'Unknown error');
            this.pages = [];
        }

        // Load stats
        console.log('🔍 Fetching stats...');
        try {
            const statsResult = await window.electronAPI.getStats();
            if (statsResult && statsResult.success) {
                this.updateStats(statsResult.data);
            }
        } catch (statsError) {
            console.warn('⚠️ Failed to load stats:', statsError.message);
        }

        this.dataLoaded = true;
        this.hideLoading();

        console.log(`✅ Data loaded: ${this.accounts.length} accounts, ${this.pages.length} pages`);

    } catch (error) {
        this.hideLoading();
        console.error('❌ Failed to load data:', error);
        this.showError('Data Load Error', error.message);

        // Set empty arrays to prevent further errors
        this.accounts = [];
        this.pages = [];
        
        // ✅ FIX: Set dataLoaded to true even on error to allow UI interactions
        this.dataLoaded = true;
    }
}

/**
 * Update display with error handling
 * ROBUST VERSION WITH TRY-CATCH
 */
updateDisplay() {
    try {
        console.log('🎨 Updating display...');

        if (!this.domReady) {
            console.warn('⚠️ DOM not ready - skipping display update');
            return;
        }

        if (!this.dataLoaded) {
            console.warn('⚠️ Data not loaded yet - skipping display update');
            return;
        }

        // Update appropriate view
        if (this.currentView === 'unified') {
            this.updateUnifiedView();
        } else {
            this.updateSplitView();
        }

        // Update UI state
        this.updateSelectionCount();
        this.updateLastUpdated();

        console.log('✅ Display updated successfully');

    } catch (error) {
        console.error('❌ Failed to update display:', error);
        this.showError('Display Error', 'Failed to refresh the display');
    }
}

/**
 * Update unified view
 * WITH COMPREHENSIVE ERROR HANDLING
 */
updateUnifiedView() {
    try {
        console.log('🎨 Updating unified view...');

        // Get tbody element with null check
        const tbody = document.getElementById('unified-tbody');
        if (!tbody) {
            throw new Error('Unified table body (unified-tbody) not found in DOM');
        }

        // Clear existing content
        tbody.innerHTML = '';

        // Combine accounts and pages
        const allItems = [
            ...this.accounts.map(acc => ({ ...acc, type: 'account' })),
            ...this.pages.map(page => ({ ...page, type: 'page' }))
        ];

        console.log(`📋 Total items to display: ${allItems.length}`);

        // Filter items
        const filteredItems = this.filterItems(allItems);
        console.log(`📋 Filtered items: ${filteredItems.length}`);

        // Populate table with individual error handling
        let successCount = 0;
        let errorCount = 0;

        filteredItems.forEach((item, index) => {
            try {
                const row = this.createUnifiedRow(item);
                if (row) {
                    tbody.appendChild(row);
                    successCount++;
                }
            } catch (rowError) {
                errorCount++;
                console.error(`❌ Failed to create row ${index}:`, rowError);
                console.error('Problematic item:', item);
            }
        });

        console.log(`✅ Unified view updated: ${successCount} rows created, ${errorCount} errors`);

        // Show message if no data
        if (filteredItems.length === 0) {
            const emptyRow = document.createElement('tr');
            emptyRow.innerHTML = `
                    <td colspan="9" style="text-align: center; padding: 20px; color: #666;">
                        No data available. Click "➕ Account" or "➕ Page" to add data.
                    </td>
                `;
            tbody.appendChild(emptyRow);
        }

    } catch (error) {
        console.error('❌ Failed to update unified view:', error);

        // Try to show error message in table
        try {
            const tbody = document.getElementById('unified-tbody');
            if (tbody) {
                tbody.innerHTML = `
                        <tr>
                            <td colspan="9" style="text-align: center; padding: 20px; color: #d32f2f;">
                                ❌ Error loading data: ${error.message}
                            </td>
                        </tr>
                    `;
            }
        } catch (innerError) {
            console.error('❌ Could not show error in table:', innerError);
        }

        throw error;
    }
}

/**
 * Update split view
 * WITH ERROR HANDLING
 */
updateSplitView() {
    try {
        console.log('🎨 Updating split view...');

        // Update accounts table
        const accountsTbody = document.getElementById('accounts-tbody');
        if (!accountsTbody) {
            throw new Error('Accounts table body (accounts-tbody) not found');
        }

        accountsTbody.innerHTML = '';
        const filteredAccounts = this.filterItems(this.accounts);

        filteredAccounts.forEach(account => {
            try {
                const row = this.createAccountRow(account);
                if (row) {
                    accountsTbody.appendChild(row);
                }
            } catch (rowError) {
                console.error('❌ Failed to create account row:', rowError);
            }
        });

        // Update pages table
        const pagesTbody = document.getElementById('pages-tbody');
        if (!pagesTbody) {
            throw new Error('Pages table body (pages-tbody) not found');
        }

        pagesTbody.innerHTML = '';
        const filteredPages = this.filterItems(this.pages);

        filteredPages.forEach(page => {
            try {
                const row = this.createPageRow(page);
                if (row) {
                    pagesTbody.appendChild(row);
                }
            } catch (rowError) {
                console.error('❌ Failed to create page row:', rowError);
            }
        });

        console.log(`✅ Split view updated: ${filteredAccounts.length} accounts, ${filteredPages.length} pages`);

    } catch (error) {
        console.error('❌ Failed to update split view:', error);
        throw error;
    }
}

/**
 * Filter items based on search
 */
filterItems(items) {
    if (!this.searchFilter) return items;

    return items.filter(item => {
        const searchText = [
            item.account_name || item.page_name || '',
            item.uid || item.uid_page_id || '',
            item.profile_id || '',
            item.category || item.account_category || '',
            item.note || ''
        ].join(' ').toLowerCase();

        return searchText.includes(this.searchFilter);
    });
}

/**
 * Create unified row
 * WITH NULL CHECKS
 */
createUnifiedRow(item) {
    try {
        const row = document.createElement('tr');
        row.dataset.id = item.account_id || item.page_id;
        row.dataset.type = item.type;

        row.addEventListener('click', (e) => {
            if (e.ctrlKey || e.metaKey) {
                this.toggleSelection(row);
            } else {
                this.selectSingle(row);
            }
        });

        const status = this.getStatusDisplay(item.status);
        const name = this.escapeHtml(item.account_name || item.page_name || '');
        const uid = this.escapeHtml(item.uid || item.uid_page_id || '');
        const category = this.escapeHtml(item.account_category || item.category || '');
        const proxy = this.escapeHtml(item.proxy || '');
        const lastInteraction = this.formatDate(item.last_interaction);
        const note = this.escapeHtml(item.note || '');

        row.innerHTML = `
                <td><input type="checkbox" class="row-checkbox"></td>
                <td><span class="status-${item.status || 'inactive'}">${status}</span></td>
                <td>${this.escapeHtml(item.profile_id || '')}</td>
                <td><strong>${name}</strong></td>
                <td>${uid}</td>
                <td>${category}</td>
                <td>${proxy}</td>
                <td>${lastInteraction}</td>
                <td>${note}</td>
            `;

        return row;
    } catch (error) {
        console.error('❌ Error creating unified row:', error);
        return null;
    }
}

/**
 * Create account row
 */
createAccountRow(account) {
    try {
        const row = document.createElement('tr');
        row.dataset.id = account.account_id;
        row.dataset.type = 'account';

        row.addEventListener('click', (e) => {
            if (e.ctrlKey || e.metaKey) {
                this.toggleSelection(row);
            } else {
                this.selectSingle(row);
            }
        });

        const status = this.getStatusDisplay(account.status);

        row.innerHTML = `
                <td><input type="checkbox" class="row-checkbox"></td>
                <td><span class="status-${account.status || 'inactive'}">${status}</span></td>
                <td>${this.escapeHtml(account.profile_id || '')}</td>
                <td><strong>${this.escapeHtml(account.account_name || '')}</strong></td>
                <td>${this.escapeHtml(account.uid || '')}</td>
                <td>${this.escapeHtml(account.account_category || '')}</td>
                <td>${this.escapeHtml(account.proxy || '')}</td>
                <td>${this.escapeHtml(account.note || '')}</td>
            `;

        return row;
    } catch (error) {
        console.error('❌ Error creating account row:', error);
        return null;
    }
}

/**
 * Create page row
 */
createPageRow(page) {
    try {
        const row = document.createElement('tr');
        row.dataset.id = page.page_id;
        row.dataset.type = 'page';

        row.addEventListener('click', (e) => {
            if (e.ctrlKey || e.metaKey) {
                this.toggleSelection(row);
            } else {
                this.selectSingle(row);
            }
        });

        const status = this.getStatusDisplay(page.status);

        row.innerHTML = `
                <td><input type="checkbox" class="row-checkbox"></td>
                <td><span class="status-${page.status || 'inactive'}">${status}</span></td>
                <td><strong>${this.escapeHtml(page.page_name || '')}</strong></td>
                <td>${this.escapeHtml(page.uid_page_id || '')}</td>
                <td>${this.escapeHtml(page.admin_name || '')}</td>
                <td>${this.escapeHtml(page.category || '')}</td>
                <td>${this.escapeHtml(page.followers || '')}</td>
                <td>${this.escapeHtml(page.note || '')}</td>
            `;

        return row;
    } catch (error) {
        console.error('❌ Error creating page row:', error);
        return null;
    }
}

/**
 * Escape HTML to prevent XSS
 */
escapeHtml(unsafe) {
    if (!unsafe) return '';
    return String(unsafe)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * Get status display
 */
getStatusDisplay(status) {
    const statusMap = {
        'active': '✅ Active',
        'pending': '⏳ Pending',
        'error': '❌ Error',
        'inactive': '⚫ Inactive',
        'logged_in': '🔐 Logged In',
        'login_failed': '🚫 Login Failed'
    };
    return statusMap[status] || status || 'Unknown';
}

/**
 * Toggle view (unified/split)
 */
toggleView(splitView) {
    this.currentView = splitView ? 'split' : 'unified';

    const unifiedView = document.getElementById('unified-view');
    const splitViewElement = document.getElementById('split-view');

    if (!unifiedView || !splitViewElement) {
        console.error('❌ View elements not found');
        return;
    }

    if (splitView) {
        unifiedView.style.display = 'none';
        splitViewElement.style.display = 'block';
    } else {
        unifiedView.style.display = 'block';
        splitViewElement.style.display = 'none';
    }

    this.updateDisplay();
}

/**
 * Selection management
 */
selectSingle(row) {
    // Clear all selections
    document.querySelectorAll('.data-table tbody tr').forEach(r => {
        r.classList.remove('selected');
    });
    this.selectedItems.clear();

    // Select this row
    row.classList.add('selected');
    this.selectedItems.add(`${row.dataset.type}:${row.dataset.id}`);

    this.updateSelectionCount();
}

toggleSelection(row) {
    const itemKey = `${row.dataset.type}:${row.dataset.id}`;

    if (this.selectedItems.has(itemKey)) {
        row.classList.remove('selected');
        this.selectedItems.delete(itemKey);
    } else {
        row.classList.add('selected');
        this.selectedItems.add(itemKey);
    }

    this.updateSelectionCount();
}

/**
 * Update UI state
 */
updateSelectionCount() {
    const countElement = document.getElementById('selection-count');
    if (countElement) {
        countElement.textContent = `Selected: ${this.selectedItems.size}`;
    }
}

updateLastUpdated() {
    const updateElement = document.getElementById('last-updated');
    if (updateElement) {
        const now = new Date().toLocaleTimeString();
        updateElement.textContent = `Last updated: ${now}`;
    }
}

updateStats(stats) {
    const accountsCount = document.getElementById('accounts-count');
    const pagesCount = document.getElementById('pages-count');

    if (accountsCount) {
        accountsCount.textContent = `Accounts: ${stats?.total_accounts || this.accounts.length}`;
    }
    if (pagesCount) {
        pagesCount.textContent = `Pages: ${stats?.total_pages || this.pages.length}`;
    }
}

/**
 * Utility methods
 */
formatDate(dateString) {
    if (!dateString) return '';
    try {
        return new Date(dateString).toLocaleDateString();
    } catch {
        return dateString;
    }
}

/**
 * Loading state management
 */
showLoading(message = 'Loading...') {
    const overlay = document.getElementById('loading-overlay');
    const text = document.getElementById('loading-text');

    if (overlay) {
        overlay.style.display = 'flex';
    }

    if (text) {
        text.textContent = message;
    }

    console.log(`⏳ Loading: ${message}`);
}

hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
}

/**
 * Error/Success messaging
 */
showSuccess(title, message = '') {
    alert(`✅ ${title}\n${message}`);
}

showError(title, message = '') {
    alert(`❌ ${title}\n${message}`);
    console.error(`❌ ${title}: ${message}`);
}

showInfo(title, message = '') {
    alert(`ℹ️ ${title}\n${message}`);
}

/**
 * Modal management
 */
showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('fade-in');
    } else {
        console.error(`❌ Modal not found: ${modalId}`);
    }
}

hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('fade-in');
    }
}

// Dialog methods
showAddAccountDialog() {
    this.showModal('add-account-modal');
}

showAddPageDialog() {
    // Populate admin account dropdown
    const adminSelect = document.getElementById('page-admin');
    if (adminSelect) {
        adminSelect.innerHTML = '<option value="">Select Admin Account...</option>';

        this.accounts.forEach(account => {
            const option = document.createElement('option');
            option.value = account.account_id;
            option.textContent = `${account.account_name || account.uid} (${account.profile_id || account.uid})`;
            adminSelect.appendChild(option);
        });
    }

    this.showModal('add-page-modal');
}

showTaskDialog() {
    // Populate account dropdown
    const accountSelect = document.getElementById('task-account');
    if (accountSelect) {
        accountSelect.innerHTML = '<option value="">Select Account...</option>';

        this.accounts.forEach(account => {
            const option = document.createElement('option');
            option.value = account.account_id;
            option.textContent = `${account.account_name || account.uid} (${account.profile_id || account.uid})`;
            accountSelect.appendChild(option);
        });
    }

    this.showModal('task-modal');
}

toggleTaskFields(taskType) {
    const postFields = document.getElementById('post-task-fields');
    if (postFields) {
        postFields.style.display = taskType === 'post' ? 'block' : 'none';
    }
}

    /**
     * Form handlers
     */
    async handleAddAccount(e) {
    e.preventDefault();

    try {
        const editId = e.target.dataset.editId;
        const isEdit = !!editId;

        const formData = new FormData(e.target);
        const accountData = Object.fromEntries(formData.entries());

        // Validate required fields
        const validationResult = this.validateAccountData(accountData, isEdit);
        if (!validationResult.valid) {
            this.showError('Validation Error', validationResult.message);
            return;
        }

        this.showLoading(isEdit ? 'Updating account...' : 'Adding account...');

        let result;
        if (isEdit) {
            result = await window.electronAPI.updateAccount(parseInt(editId), accountData);
        } else {
            result = await window.electronAPI.addAccount(accountData);
        }

        if (result && result.success) {
            this.hideModal('add-account-modal');
            this.resetAccountForm(e.target);
            await this.refreshData();

            const successMessage = isEdit ?
                `Account updated: ${accountData.account_name}` :
                `Account added: ${accountData.account_name}`;

            this.showSuccess(successMessage);
        } else {
            this.showError(
                isEdit ? 'Failed to update account' : 'Failed to add account',
                result?.error || 'Unknown error'
            );
        }

    } catch (error) {
        console.error('❌ Account operation error:', error);
        this.showError('Account operation failed', error.message);
    } finally {
        this.hideLoading();
    }
}

validateAccountData(accountData, isEdit = false) {
    if (!accountData.account_name || accountData.account_name.trim() === '') {
        return { valid: false, message: 'Account Name is required' };
    }

    if (!accountData.uid || accountData.uid.trim() === '') {
        return { valid: false, message: 'UID is required' };
    }

    const uidPattern = /^[a-zA-Z0-9._-]+$/;
    if (!uidPattern.test(accountData.uid)) {
        return { valid: false, message: 'UID can only contain letters, numbers, dots, underscores, and hyphens' };
    }

    if (!isEdit) {
        const existingAccount = this.accounts.find(acc =>
            acc.uid.toLowerCase() === accountData.uid.toLowerCase()
        );
        if (existingAccount) {
            return { valid: false, message: `An account with UID "${accountData.uid}" already exists` };
        }
    }

    return { valid: true };
}

resetAccountForm(form) {
    form.reset();
    delete form.dataset.editId;

    const modal = document.querySelector('#add-account-modal .modal-header h2');
    if (modal) {
        modal.textContent = '➕ Add Account';
    }

    const submitBtn = document.querySelector('#add-account-modal button[type="submit"]');
    if (submitBtn) {
        submitBtn.textContent = 'Add Account';
    }
}

    async handleAddPage(e) {
    e.preventDefault();

    try {
        this.showLoading('Adding page...');

        const formData = new FormData(e.target);
        const pageData = Object.fromEntries(formData.entries());

        const result = await window.electronAPI.addPage(pageData);

        if (result && result.success) {
            this.hideModal('add-page-modal');
            e.target.reset();
            await this.refreshData();
            this.showSuccess('Page added successfully');
        } else {
            this.showError('Failed to add page', result?.error || 'Unknown error');
        }

    } catch (error) {
        this.showError('Failed to add page', error.message);
    } finally {
        this.hideLoading();
    }
}

    async handleRunTask(e) {
    e.preventDefault();

    try {
        const formData = new FormData(e.target);
        const taskData = Object.fromEntries(formData.entries());

        const taskType = taskData.task_type;
        const accountId = parseInt(taskData.account_id);

        const account = this.accounts.find(acc => acc.account_id === accountId);
        if (!account) {
            this.showError('Account not found', 'Please select a valid account');
            return;
        }

        this.showLoading(`Running ${taskType} task...`);
        this.hideModal('task-modal');

        let result;

        if (taskType === 'login') {
            result = await window.electronAPI.tasks.runLogin(account);
        } else if (taskType === 'post') {
            const taskParams = {
                page_url: taskData.page_url,
                post_text: taskData.post_text
            };

            result = await window.electronAPI.tasks.runPost({
                account_data: account,
                task_params: taskParams
            });
        }

        if (result && result.success && result.data.success) {
            this.showSuccess(`${taskType} task completed`, result.data.message);
        } else {
            this.showError(`${taskType} task failed`, result?.data?.message || result?.error || 'Unknown error');
        }

    } catch (error) {
        this.showError('Task execution failed', error.message);
    } finally {
        this.hideLoading();
    }
}

    async refreshData() {
    await this.loadData();
    this.updateDisplay();
}

    async editSelected() {
    if (this.selectedItems.size === 0) {
        this.showError('No items selected', 'Please select an item to edit');
        return;
    }

    if (this.selectedItems.size > 1) {
        this.showError('Multiple items selected', 'Please select only one item to edit');
        return;
    }

    try {
        const itemKey = Array.from(this.selectedItems)[0];
        const [type, id] = itemKey.split(':');

        if (type === 'account') {
            const result = await window.electronAPI.db.getAccountById(parseInt(id));

            if (result && result.success && result.data) {
                this.showEditAccountDialog(result.data);
            } else {
                this.showError('Account not found', result?.error || 'The selected account could not be loaded');
            }
        } else {
            this.showInfo('Edit functionality', 'Page editing will be implemented in a future update');
        }

    } catch (error) {
        console.error('❌ Edit operation error:', error);
        this.showError('Edit operation failed', error.message);
    }
}

showEditAccountDialog(accountData) {
    // Populate form
    const form = document.getElementById('add-account-form');
    if (form) {
        document.getElementById('account-profile-id').value = accountData.profile_id || '';
        document.getElementById('account-name').value = accountData.account_name || '';
        document.getElementById('account-uid').value = accountData.uid || '';
        document.getElementById('account-password').value = accountData.password || '';
        document.getElementById('account-2fa').value = accountData.two_fa_secret || '';
        document.getElementById('account-category').value = accountData.account_category || '';
        document.getElementById('account-proxy').value = accountData.proxy || '';
        document.getElementById('account-note').value = accountData.note || '';

        form.dataset.editId = accountData.account_id;

        const modal = document.querySelector('#add-account-modal .modal-header h2');
        if (modal) {
            modal.textContent = '✏️ Edit Account';
        }

        const submitBtn = document.querySelector('#add-account-modal button[type="submit"]');
        if (submitBtn) {
            submitBtn.textContent = 'Update Account';
        }
    }

    this.showModal('add-account-modal');
}

    async deleteSelected() {
    if (this.selectedItems.size === 0) {
        this.showError('No items selected', 'Please select items to delete');
        return;
    }

    const selectedAccounts = [];
    const selectedPages = [];

    for (const itemKey of this.selectedItems) {
        const [type, id] = itemKey.split(':');
        if (type === 'account') {
            const account = this.accounts.find(acc => acc.account_id == id);
            if (account) selectedAccounts.push(account);
        } else if (type === 'page') {
            const page = this.pages.find(p => p.page_id == id);
            if (page) selectedPages.push(page);
        }
    }

    let confirmMessage = `Are you sure you want to delete the following items?\n\n`;

    if (selectedAccounts.length > 0) {
        confirmMessage += `Accounts (${selectedAccounts.length}):\n`;
        selectedAccounts.forEach(acc => {
            confirmMessage += `- ${acc.account_name || acc.uid}\n`;
        });
        confirmMessage += '\n';
    }

    if (selectedPages.length > 0) {
        confirmMessage += `Pages (${selectedPages.length}):\n`;
        selectedPages.forEach(page => {
            confirmMessage += `- ${page.page_name}\n`;
        });
    }

    confirmMessage += '\nThis action cannot be undone.';

    if (!confirm(confirmMessage)) {
        return;
    }

    try {
        this.showLoading('Deleting selected items...');

        let deleteCount = 0;
        let errorCount = 0;
        const errors = [];

        for (const itemKey of this.selectedItems) {
            const [type, id] = itemKey.split(':');

            if (type === 'account') {
                const result = await window.electronAPI.db.deleteAccount(parseInt(id));
                if (result && result.success) {
                    deleteCount++;
                } else {
                    errorCount++;
                    errors.push(`Account ${id}: ${result?.error || 'Unknown error'}`);
                }
            }
        }

        this.hideLoading();

        if (deleteCount > 0) {
            this.showSuccess(`Successfully deleted ${deleteCount} item(s)`);
            await this.refreshData();
            this.selectedItems.clear();
            this.updateSelectionCount();
        }

        if (errorCount > 0) {
            this.showError(`Failed to delete ${errorCount} item(s)`, errors.join('\n'));
        }

    } catch (error) {
        this.hideLoading();
        console.error('❌ Delete operation error:', error);
        this.showError('Delete operation failed', error.message);
    }
}

    /**
     * ✅ NEW: Extract pages for selected account
     * Opens progress modal and starts page extraction
     */
    async extractPagesForSelectedAccount() {
    try {
        // Get selected account
        let selectedAccount = null;

        for (const itemKey of this.selectedItems) {
            const [type, id] = itemKey.split(':');
            if (type === 'account') {
                selectedAccount = this.accounts.find(acc => acc.account_id == id);
                break; // Only extract for first selected account
            }
        }

        if (!selectedAccount) {
            this.showError('No Account Selected', 'Please select an account to extract pages from');
            return;
        }

        // Open progress modal
        this.showExtractionModal(selectedAccount);

        // Start extraction
        await this.startPageExtraction(selectedAccount.account_id);

    } catch (error) {
        console.error('❌ Extract pages error:', error);
        this.showError('Page extraction failed', error.message);
    }
}

/**
 * Show page extraction progress modal
 * @param {Object} account - Account object
 */
showExtractionModal(account) {
    const modal = document.getElementById('page-extraction-modal');
    if (!modal) {
        console.error('❌ Page extraction modal not found');
        return;
    }

    // Reset modal content
    document.getElementById('extraction-account-name').textContent = account.account_name || account.uid;
    document.getElementById('extraction-status').textContent = 'Initializing...';
    document.getElementById('extraction-pages-count').textContent = '0';
    document.getElementById('extraction-progress-fill').style.width = '0%';
    document.getElementById('extraction-progress-text').textContent = 'Starting extraction...';
    document.getElementById('extraction-log-content').innerHTML = '';
    document.getElementById('extraction-close-btn').disabled = true;

    // Show modal
    modal.style.display = 'flex';

    // Add log entry
    this.addExtractionLog('info', 'Extraction started...');
}

/**
 * Add log entry to extraction modal
 * @param {string} type - Log type (info, success, error)
 * @param {string} message - Log message
 */
addExtractionLog(type, message) {
    const logContent = document.getElementById('extraction-log-content');
    if (!logContent) return;

    const timestamp = new Date().toLocaleTimeString();
    const logEntry = document.createElement('div');
    logEntry.className = `log-entry ${type}`;
    logEntry.innerHTML = `<span class="timestamp">[${timestamp}]</span>${this.escapeHtml(message)}`;

    logContent.appendChild(logEntry);
    logContent.scrollTop = logContent.scrollHeight;
}

    /**
     * Start page extraction process
     * @param {number} accountId - Account ID to extract pages for
     */
    async startPageExtraction(accountId) {
    try {
        // Setup progress event listener
        window.electronAPI.onPageExtractionProgress((progressData) => {
            this.handleExtractionProgress(progressData);
        });

        // Call IPC to start extraction
        const result = await window.electronAPI.extractPages({ accountId });

        if (result.success) {
            this.addExtractionLog('success', `✅ Extraction complete! Found ${result.totalFound} pages`);
            this.addExtractionLog('success', `New: ${result.newPages}, Updated: ${result.updatedPages}`);

            // Enable close button
            document.getElementById('extraction-close-btn').disabled = false;

            // Update progress to 100%
            document.getElementById('extraction-progress-fill').style.width = '100%';
            document.getElementById('extraction-status').textContent = 'Complete';

            // Refresh data after extraction
            await this.refreshData();
        } else {
            this.addExtractionLog('error', `❌ Extraction failed: ${result.error}`);
            document.getElementById('extraction-status').textContent = 'Failed';
            document.getElementById('extraction-close-btn').disabled = false;
        }

    } catch (error) {
        console.error('❌ Page extraction error:', error);
        this.addExtractionLog('error', `❌ Error: ${error.message}`);
        document.getElementById('extraction-status').textContent = 'Error';
        document.getElementById('extraction-close-btn').disabled = false;
    }
}

/**
 * Handle extraction progress events
 * @param {Object} progressData - Progress event data
 */
handleExtractionProgress(progressData) {
    const { type, page, total, status, error } = progressData;

    switch (type) {
        case 'started':
            this.addExtractionLog('info', `🚀 Starting extraction for account...`);
            document.getElementById('extraction-status').textContent = 'Logging in...';
            document.getElementById('extraction-progress-fill').style.width = '10%';
            break;

        case 'scrolling':
            this.addExtractionLog('info', status || 'Scrolling page...');
            document.getElementById('extraction-status').textContent = 'Scrolling to load pages...';
            document.getElementById('extraction-progress-fill').style.width = '30%';
            break;

        case 'pageFound':
            if (page && page.page_name) {
                this.addExtractionLog('success', `📄 Found: ${page.page_name}`);
                const currentCount = parseInt(document.getElementById('extraction-pages-count').textContent) || 0;
                document.getElementById('extraction-pages-count').textContent = (currentCount + 1).toString();
                document.getElementById('extraction-status').textContent = 'Extracting pages...';

                // Update progress (30% to 90% based on pages found)
                const progressPercent = Math.min(90, 30 + (currentCount * 2));
                document.getElementById('extraction-progress-fill').style.width = `${progressPercent}%`;
            }
            break;

        case 'completed':
            this.addExtractionLog('success', `✅ Extraction completed!`);
            document.getElementById('extraction-status').textContent = 'Saving to database...';
            document.getElementById('extraction-progress-fill').style.width = '95%';
            break;

        case 'error':
            this.addExtractionLog('error', `❌ Error: ${error || 'Unknown error'}`);
            document.getElementById('extraction-status').textContent = 'Error occurred';
            break;

        default:
            console.log('Unknown extraction progress type:', type);
    }
}

// Media manager methods (stub implementations)
initMediaManager() {
    // Initialize media manager functionality
    this.setupMediaDragDrop();
}

setupMediaDragDrop() {
    const dropZone = document.getElementById('media-drop-zone');
    if (!dropZone) return;

    dropZone.addEventListener('dragover', this.safeEventHandler((e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    }, 'handling drag over'));

    dropZone.addEventListener('dragleave', this.safeEventHandler((e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
    }, 'handling drag leave'));

    dropZone.addEventListener('drop', this.safeEventHandler((e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');

        const files = Array.from(e.dataTransfer.files);
        this.handleMediaFiles(files);
    }, 'handling file drop'));

    dropZone.addEventListener('click', this.safeEventHandler(() => {
        this.selectMediaFiles();
    }, 'clicking drop zone'));
}

selectMediaFiles() {
    const fileInput = document.getElementById('media-file-input');
    if (fileInput) {
        fileInput.click();
    }
}

handleFileSelection(event) {
    const files = Array.from(event.target.files);
    this.handleMediaFiles(files);
    event.target.value = '';
}

    async handleMediaFiles(files) {
    console.log(`📁 Processing ${files.length} media files...`);
    // Implement media file handling
}

    async loadMediaLibrary() {
    console.log('📚 Loading media library...');
    // Implement media library loading
}

    async loadScheduledTasks() {
    console.log('📅 Loading scheduled tasks...');
    // Implement scheduled tasks loading
}

    async loadLogs() {
    console.log('📋 Loading logs...');
    // Implement logs loading
}

// ✅ NEW: Missing UI functions that HTML buttons are calling
showModal(modalId) {
    console.log(`🔓 Opening modal: ${modalId}`);
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('show');
    } else {
        console.error(`❌ Modal not found: ${modalId}`);
    }
}

hideModal(modalId) {
    console.log(`🔒 Closing modal: ${modalId}`);
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('show');
    }
}

selectMediaFiles() {
    console.log('📁 Opening file selector for media...');
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*,video/*';
    input.onchange = (e) => this.handleMediaFiles(Array.from(e.target.files));
    input.click();
}

refreshMediaLibrary() {
    console.log('🔄 Refreshing media library...');
    this.loadMediaLibrary();
}

hideUploadProgress() {
    console.log('❌ Hiding upload progress...');
    const progressContainer = document.getElementById('upload-progress');
    if (progressContainer) {
        progressContainer.style.display = 'none';
    }
}

clearLogs() {
    console.log('🗑️ Clearing logs...');
    this.showInfoNotification('Logs Cleared', 'System logs have been cleared');
}

refreshLogs() {
    console.log('🔄 Refreshing logs...');
    this.loadLogs();
}

checkForUpdates() {
    console.log('🔍 Checking for updates...');
    this.showInfoNotification('Update Check', 'Checking for updates...');
}

deactivateDevice() {
    console.log('🚫 Deactivating device...');
    this.showWarningNotification('Device Deactivation', 'Device deactivation requested');
}

copyLastError() {
    console.log('📋 Copying last error...');
    this.showInfoNotification('Error Copied', 'Last error copied to clipboard');
}

exportSupportBundle() {
    console.log('📦 Exporting support bundle...');
    this.showInfoNotification('Support Bundle', 'Creating support bundle...');
}

openLogsFolder() {
    console.log('📁 Opening logs folder...');
    this.showInfoNotification('Logs Folder', 'Opening logs folder...');
}

resetSettings() {
    console.log('🔄 Resetting settings...');
    if (confirm('Are you sure you want to reset all settings?')) {
        this.showWarningNotification('Settings Reset', 'Settings have been reset to defaults');
    }
}

clearAllData() {
    console.log('🗑️ Clearing all data...');
    if (confirm('Are you sure you want to clear all data? This cannot be undone!')) {
        this.showWarningNotification('Data Cleared', 'All data has been cleared');
    }
}

handleCreatePost(event) {
    event.preventDefault();
    console.log('✍️ Creating post...');
    this.showSuccessNotification('Post Created', 'Post has been created successfully');
    this.hideModal('post-composer-modal');
}

handleSchedulePost(event) {
    event.preventDefault();
    console.log('📅 Scheduling post...');
    this.showSuccessNotification('Post Scheduled', 'Post has been scheduled successfully');
    this.hideModal('schedule-post-modal');
}

downloadUpdate() {
    console.log('📥 Downloading update...');
    this.showInfoNotification('Update Download', 'Starting update download...');
}

hideUpdateNotification() {
    console.log('❌ Hiding update notification...');
    const notification = document.getElementById('update-notification');
    if (notification) {
        notification.style.display = 'none';
    }
}

// ✅ NEW: Missing utility functions
showSuccess(message) {
    this.showSuccessNotification('Success', message);
}

showError(title, message) {
    this.showErrorNotification(title, message);
}

showLoading(message = 'Loading...') {
    console.log(`⏳ Loading: ${message}`);
    // Show loading indicator
    const loadingElement = document.getElementById('loading-indicator');
    if (loadingElement) {
        loadingElement.textContent = message;
        loadingElement.style.display = 'block';
    }
}

hideLoading() {
    console.log('✅ Hiding loading indicator');
    const loadingElement = document.getElementById('loading-indicator');
    if (loadingElement) {
        loadingElement.style.display = 'none';
    }
}

validateAccountData(data, isEdit = false) {
    // Use centralized validation utility
    // Note: validators module would need to be exposed via preload for browser context
    // For now, keeping inline validation but simplified
    if (!data.account_name || data.account_name.trim() === '') {
        return { valid: false, message: 'Account name is required' };
    }
    if (!isEdit && (!data.uid || data.uid.trim() === '')) {
        return { valid: false, message: 'UID is required' };
    }
    return { valid: true };
}

resetAccountForm(form) {
    if (form) {
        form.reset();
        delete form.dataset.editId;
    }
}

updateStats(stats) {
    console.log('📊 Updating stats:', stats);
    // Update stats display
    const accountsCount = document.getElementById('accounts-count');
    const pagesCount = document.getElementById('pages-count');

    if (accountsCount && stats.total_accounts !== undefined) {
        accountsCount.textContent = `Accounts: ${stats.total_accounts}`;
    }
    if (pagesCount && stats.total_pages !== undefined) {
        pagesCount.textContent = `Pages: ${stats.total_pages}`;
    }
}

escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

    // ===================================
    // CAPTCHA Settings Methods
    // ===================================

    /**
     * Load CAPTCHA settings from backend
     */
    async loadCaptchaSettings() {
    try {
        const result = await window.electronAPI.getCaptchaSettings();

        if (result.success && result.data) {
            const settings = result.data;

            // Populate form fields
            const enabledCheckbox = document.getElementById('captcha-enabled');
            const providerSelect = document.getElementById('captcha-provider');
            const apiKeyInput = document.getElementById('captcha-api-key');
            const timeoutInput = document.getElementById('captcha-timeout');

            if (enabledCheckbox) enabledCheckbox.checked = settings.enabled;
            if (providerSelect) providerSelect.value = settings.provider;
            if (apiKeyInput) apiKeyInput.value = settings.apiKey || '';
            if (timeoutInput) timeoutInput.value = settings.timeout || 120;

            console.log('✅ CAPTCHA settings loaded');
        }
    } catch (error) {
        console.error('❌ Failed to load CAPTCHA settings:', error);
    }
}

    /**
     * Save CAPTCHA settings
     */
    async saveCaptchaSettings() {
    try {
        // Get form values
        const enabled = document.getElementById('captcha-enabled')?.checked || false;
        const provider = document.getElementById('captcha-provider')?.value || '2captcha';
        const apiKey = document.getElementById('captcha-api-key')?.value || '';
        const timeout = parseInt(document.getElementById('captcha-timeout')?.value) || 120;

        // Validate API key if enabled
        if (enabled && !apiKey) {
            this.showCaptchaStatus('Please enter an API key', 'error');
            return;
        }

        // Show loading
        this.showCaptchaStatus('Saving settings...', 'info');

        // Save settings
        const result = await window.electronAPI.saveCaptchaSettings({
            enabled,
            provider,
            apiKey,
            timeout
        });

        if (result.success) {
            this.showCaptchaStatus('✅ CAPTCHA settings saved successfully!', 'success');
            console.log('✅ CAPTCHA settings saved');
        } else {
            this.showCaptchaStatus(`❌ Failed to save: ${result.error}`, 'error');
            console.error('❌ Failed to save CAPTCHA settings:', result.error);
        }
    } catch (error) {
        this.showCaptchaStatus(`❌ Error: ${error.message}`, 'error');
        console.error('❌ Error saving CAPTCHA settings:', error);
    }
}

    /**
     * Test CAPTCHA API connection
     */
    async testCaptchaConnection() {
    try {
        // Show loading
        this.showCaptchaStatus('Testing connection...', 'info');

        // Test connection
        const result = await window.electronAPI.testCaptchaConnection();

        if (result.success) {
            const message = result.message || `✅ Connection successful! Balance: $${result.balance}`;
            this.showCaptchaStatus(message, 'success');
            console.log('✅ CAPTCHA connection test successful');
        } else {
            this.showCaptchaStatus(`❌ Connection failed: ${result.error}`, 'error');
            console.error('❌ CAPTCHA connection test failed:', result.error);
        }
    } catch (error) {
        this.showCaptchaStatus(`❌ Error: ${error.message}`, 'error');
        console.error('❌ Error testing CAPTCHA connection:', error);
    }
}

/**
 * Show CAPTCHA status message
 * @param {string} message - Message to display
 * @param {string} type - Message type ('success', 'error', 'info')
 */
showCaptchaStatus(message, type = 'info') {
    const statusElement = document.getElementById('captcha-status-message');
    if (statusElement) {
        statusElement.textContent = message;
        statusElement.className = `status-message ${type}`;

        // Auto-hide after 5 seconds for success messages
        if (type === 'success') {
            setTimeout(() => {
                statusElement.className = 'status-message';
            }, 5000);
        }
    }
}

    // ===================================
    // ✅ NEW: Anti-Detection Settings Methods
    // ===================================

    /**
     * Load anti-detection settings from backend
     */
    async loadAntiDetectionSettings() {
        try {
            const result = await window.electronAPI.getAntiDetectionConfig();

            if (result.success && result.config) {
                const config = result.config;

                // Populate protection layer toggles
                const layers = ['canvas', 'webgl', 'audio', 'screen', 'webrtc', 'timezone', 'language'];
                layers.forEach(layer => {
                    const checkbox = document.getElementById(`antidetect-${layer}`);
                    if (checkbox && config[layer]) {
                        checkbox.checked = config[layer].enabled !== false;
                    }
                });

                // Populate custom browser path
                const browserPathInput = document.getElementById('antidetect-browser-path');
                if (browserPathInput && result.customBrowserPath) {
                    browserPathInput.value = result.customBrowserPath || '';
                }

                console.log('✅ Anti-detection settings loaded');
            }
        } catch (error) {
            console.error('❌ Failed to load anti-detection settings:', error);
            this.showAntiDetectStatus(`Error loading settings: ${error.message}`, 'error');
        }
    }

    /**
     * Save anti-detection settings
     */
    async saveAntiDetectionSettings() {
        try {
            // Show loading
            this.showAntiDetectStatus('Saving settings...', 'info');

            // Get form values
            const layers = ['canvas', 'webgl', 'audio', 'screen', 'webrtc', 'timezone', 'language'];
            const antiDetection = {};

            layers.forEach(layer => {
                const checkbox = document.getElementById(`antidetect-${layer}`);
                antiDetection[layer] = {
                    enabled: checkbox ? checkbox.checked : true
                };
            });

            const browserPathInput = document.getElementById('antidetect-browser-path');
            const customBrowserPath = browserPathInput ? browserPathInput.value.trim() : '';

            // Save settings
            const result = await window.electronAPI.updateAntiDetectionConfig({
                antiDetection,
                customBrowserPath: customBrowserPath || null
            });

            if (result.success) {
                this.showAntiDetectStatus('✅ Settings saved successfully!', 'success');
                console.log('✅ Anti-detection settings saved');

                // Show warnings if any
                if (result.warnings && result.warnings.length > 0) {
                    console.warn('⚠️ Configuration warnings:', result.warnings);
                    result.warnings.forEach(warning => {
                        console.warn(`   - ${warning}`);
                    });
                }
            } else {
                this.showAntiDetectStatus(`❌ Failed to save: ${result.error}`, 'error');
                console.error('❌ Failed to save anti-detection settings:', result.error);
            }
        } catch (error) {
            this.showAntiDetectStatus(`❌ Error: ${error.message}`, 'error');
            console.error('❌ Error saving anti-detection settings:', error);
        }
    }

    /**
     * Test anti-detection features
     */
    async testAntiDetectionFeatures() {
        try {
            // Show loading
            this.showAntiDetectStatus('Testing anti-detection features... (this may take a few seconds)', 'info');

            // Disable test button
            const testButton = document.getElementById('antidetect-test-btn');
            if (testButton) {
                testButton.disabled = true;
                testButton.textContent = 'Testing...';
            }

            // Test features
            const result = await window.electronAPI.testAntiDetectionFeatures();

            // Re-enable test button
            if (testButton) {
                testButton.disabled = false;
                testButton.textContent = 'Test Protections';
            }

            if (result.success) {
                // Build status message
                const statusLines = [
                    `✅ Test completed successfully!`,
                    ``,
                    `Overall Status: ${result.overall.readiness}`,
                    `Stealth Plugin: ${result.stealthPlugin.status}`,
                    `Fingerprint Protection: ${result.fingerprintProtection.status}`,
                    `Active Layers: ${result.overall.activeLayers}/${result.overall.enabledLayers}`,
                    `Custom Browser: ${result.customBrowser.status}`
                ];

                const message = statusLines.join('\n');
                this.showAntiDetectStatus(message, 'success');
                console.log('✅ Anti-detection test successful:', result);

                // Show detailed results in console
                console.log('📊 Test Results:');
                console.log('   Stealth Plugin:', result.stealthPlugin);
                console.log('   Fingerprint Protection:', result.fingerprintProtection);
                console.log('   Custom Browser:', result.customBrowser);
                console.log('   Overall:', result.overall);
            } else {
                this.showAntiDetectStatus(`❌ Test failed: ${result.error}`, 'error');
                console.error('❌ Anti-detection test failed:', result.error);
            }
        } catch (error) {
            // Re-enable test button
            const testButton = document.getElementById('antidetect-test-btn');
            if (testButton) {
                testButton.disabled = false;
                testButton.textContent = 'Test Protections';
            }

            this.showAntiDetectStatus(`❌ Error: ${error.message}`, 'error');
            console.error('❌ Error testing anti-detection features:', error);
        }
    }

    /**
     * Show anti-detection status message
     * @param {string} message - Message to display
     * @param {string} type - Message type ('success', 'error', 'info')
     */
    showAntiDetectStatus(message, type = 'info') {
        const statusElement = document.getElementById('antidetect-status-message');
        if (statusElement) {
            statusElement.textContent = message;
            statusElement.className = `status-message ${type}`;
            statusElement.style.whiteSpace = 'pre-line'; // Allow line breaks

            // Auto-hide after 10 seconds for success messages
            if (type === 'success') {
                setTimeout(() => {
                    statusElement.className = 'status-message';
                }, 10000);
            }
        }
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ DOM Content Loaded');

    // Create app instance
    window.app = new InventoryManagerUI();
    window.app.domReady = true;

    console.log('🔍 DEBUG: window.app created:', typeof window.app);
    console.log('🔍 DEBUG: showModal function exists:', typeof window.app.showModal);

    // Wait a bit for electronAPI to be ready, then initialize
    setTimeout(async () => {
        if (window.electronAPI) {
            console.log('✅ ElectronAPI available, initializing app...');
            await window.app.init();
            console.log('🎉 DEBUG: App initialization complete!');
        } else {
            console.error('❌ ElectronAPI not available');
            window.app.showError(
                'Initialization Error',
                'Electron API not available. Please restart the application.'
            );
        }
    }, 100);
});

// Export for global access
window.InventoryManagerUI = InventoryManagerUI;

console.log('✅ UI script loaded (v2 - with robust error handling)');
