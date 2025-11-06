// UI Manager
// Handles all UI interactions and connects them to the service layer

import serviceManager from '../services/ServiceManager.js';
import { logger } from '../utils/logger.js';

class UIManager {
  constructor() {
    this.currentTab = 'accounts';
    this.selectedItems = new Set();
    this.isLoading = false;
    this.currentData = {
      accounts: [],
      pages: [],
      media: [],
      tasks: [],
      logs: []
    };
    this.filters = {
      accounts: {},
      pages: {},
      media: {}
    };
  }

  async initialize() {
    try {
      logger.info('🎨 Initializing UI Manager...');
      
      // Initialize service manager first
      await serviceManager.initialize();
      
      // Setup event listeners
      this.setupEventListeners();
      
      // Load initial data
      await this.loadInitialData();
      
      // Setup UI enhancements
      this.setupUIEnhancements();
      
      logger.info('✅ UI Manager initialized successfully');
      return { success: true };
    } catch (error) {
      logger.error(`❌ Failed to initialize UI Manager: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  setupEventListeners() {
    // Toolbar buttons
    this.bindEvent('add-account-btn', 'click', () => this.showAddAccountDialog());
    this.bindEvent('add-page-btn', 'click', () => this.showAddPageDialog());
    this.bindEvent('edit-btn', 'click', () => this.editSelected());
    this.bindEvent('delete-btn', 'click', () => this.deleteSelected());
    this.bindEvent('refresh-btn', 'click', () => this.refreshCurrentTab());
    this.bindEvent('run-task-btn', 'click', () => this.showTaskDialog());
    
    // Tab navigation
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        const tabName = e.target.getAttribute('data-tab');
        this.switchTab(tabName);
      });
    });

    // Form submissions
    this.bindEvent('add-account-form', 'submit', (e) => this.handleAddAccount(e));
    this.bindEvent('add-page-form', 'submit', (e) => this.handleAddPage(e));
    this.bindEvent('task-form', 'submit', (e) => this.handleRunTask(e));
    this.bindEvent('schedule-post-form', 'submit', (e) => this.handleSchedulePost(e));
    
    // Search functionality
    this.bindEvent('search-input', 'input', (e) => this.handleSearch(e));
    
    // File upload for media
    this.setupFileUpload();
    
    // Modal close buttons
    document.querySelectorAll('.modal .close, .modal-close').forEach(closeBtn => {
      closeBtn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal');
        if (modal) {
          this.hideModal(modal.id);
        }
      });
    });

    // Click outside modal to close
    document.querySelectorAll('.modal').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          this.hideModal(modal.id);
        }
      });
    });

    // Table row selection
    this.setupTableSelection();
  }

  bindEvent(elementId, event, handler) {
    const element = document.getElementById(elementId);
    if (element) {
      element.addEventListener(event, handler);
    } else {
      logger.warn(`⚠️ Element with ID '${elementId}' not found`);
    }
  }

  async loadInitialData() {
    try {
      this.showLoading('Loading initial data...');
      
      // Load accounts by default
      await this.loadAccounts();
      
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError('Failed to load initial data', error.message);
    }
  }

  async switchTab(tabName) {
    try {
      // Update active tab
      document.querySelectorAll('.tab-btn').forEach(tab => {
        tab.classList.remove('active');
      });
      document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
      
      // Update content area
      document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
      });
      document.getElementById(`${tabName}-tab`).classList.add('active');
      
      this.currentTab = tabName;
      
      // Load data for the selected tab
      await this.loadTabData(tabName);
      
      // Update toolbar buttons based on tab
      this.updateToolbarForTab(tabName);
      
    } catch (error) {
      this.showError('Failed to switch tab', error.message);
    }
  }

  async loadTabData(tabName) {
    try {
      this.showLoading(`Loading ${tabName}...`);
      
      switch (tabName) {
        case 'accounts':
          await this.loadAccounts();
          break;
        case 'pages':
          await this.loadPages();
          break;
        case 'media':
          await this.loadMedia();
          break;
        case 'scheduler':
          await this.loadTasks();
          break;
        case 'logs':
          await this.loadLogs();
          break;
        case 'settings':
          await this.loadSettings();
          break;
        default:
          logger.warn(`Unknown tab: ${tabName}`);
      }
      
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError(`Failed to load ${tabName}`, error.message);
    }
  }

  async loadAccounts() {
    try {
      const accounts = await serviceManager.getAllAccounts(this.filters.accounts);
      this.currentData.accounts = accounts;
      this.renderAccountsTable(accounts);
      this.updateStatusBar(`${accounts.length} accounts loaded`);
      this.updateHeaderStats();
    } catch (error) {
      this.showError('Failed to load accounts', error.message);
    }
  }

  async loadPages() {
    try {
      const pages = await serviceManager.getAllPages(this.filters.pages);
      this.currentData.pages = pages;
      this.renderPagesTable(pages);
      this.updateStatusBar(`${pages.length} pages loaded`);
      this.updateHeaderStats();
    } catch (error) {
      this.showError('Failed to load pages', error.message);
    }
  }

  async loadMedia() {
    try {
      const mediaResult = await serviceManager.listMedia(this.filters.media);
      if (mediaResult.success) {
        this.currentData.media = mediaResult.data;
        this.renderMediaGrid(mediaResult.data);
        this.updateStatusBar(`${mediaResult.count || mediaResult.data.length} media files loaded`);
      } else {
        throw new Error(mediaResult.error);
      }
    } catch (error) {
      this.showError('Failed to load media', error.message);
    }
  }

  async loadTasks() {
    try {
      const tasks = await serviceManager.listTasks();
      this.currentData.tasks = tasks;
      this.renderScheduledPosts(tasks);
      this.updateStatusBar(`${tasks.length} tasks loaded`);
    } catch (error) {
      this.showError('Failed to load tasks', error.message);
    }
  }

  async loadLogs() {
    try {
      // This would connect to a LogService when implemented
      const logs = [];
      this.currentData.logs = logs;
      this.renderLogsContent(logs);
      this.updateStatusBar(`${logs.length} log entries loaded`);
    } catch (error) {
      this.showError('Failed to load logs', error.message);
    }
  }

  async loadSettings() {
    try {
      // Load settings from the database
      this.renderSettingsPanel();
      this.updateStatusBar('Settings loaded');
    } catch (error) {
      this.showError('Failed to load settings', error.message);
    }
  }

  renderAccountsTable(accounts) {
    const tableBody = document.querySelector('#accounts-table-body');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';
    
    accounts.forEach(account => {
      const row = document.createElement('tr');
      row.setAttribute('data-id', account.account_id);
      row.innerHTML = `
        <td><input type="checkbox" class="row-select" data-id="${account.account_id}"></td>
        <td>${account.account_name}</td>
        <td>${account.uid}</td>
        <td>${account.account_category || ''}</td>
        <td><span class="status-badge status-${account.status}">${account.status}</span></td>
        <td>${account.last_login ? new Date(account.last_login).toLocaleDateString() : 'Never'}</td>
        <td>
          <button class="btn btn-sm btn-primary" onclick="uiManager.editAccount(${account.account_id})">Edit</button>
          <button class="btn btn-sm btn-danger" onclick="uiManager.deleteAccount(${account.account_id})">Delete</button>
        </td>
      `;
      
      // Add click handler for row selection
      row.addEventListener('click', (e) => {
        if (e.target.type !== 'checkbox' && !e.target.classList.contains('btn')) {
          const checkbox = row.querySelector('.row-select');
          checkbox.checked = !checkbox.checked;
          this.handleRowSelection(checkbox);
        }
      });
      
      // Add checkbox handler
      const checkbox = row.querySelector('.row-select');
      checkbox.addEventListener('change', (e) => {
        this.handleRowSelection(e.target);
      });
      
      tableBody.appendChild(row);
    });
  }

  renderPagesTable(pages) {
    const tableBody = document.querySelector('#pages-table-body');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';
    
    pages.forEach(page => {
      const row = document.createElement('tr');
      row.setAttribute('data-id', page.page_id);
      row.innerHTML = `
        <td><input type="checkbox" class="row-select" data-id="${page.page_id}"></td>
        <td>${page.page_name}</td>
        <td>${page.uid_page_id || ''}</td>
        <td>${page.category || ''}</td>
        <td>${page.linked_account_name || ''}</td>
        <td><span class="status-badge status-${page.status}">${page.status}</span></td>
        <td>
          <button class="btn btn-sm btn-primary" onclick="uiManager.editPage(${page.page_id})">Edit</button>
          <button class="btn btn-sm btn-danger" onclick="uiManager.deletePage(${page.page_id})">Delete</button>
        </td>
      `;
      
      // Add click handler for row selection
      row.addEventListener('click', (e) => {
        if (e.target.type !== 'checkbox' && !e.target.classList.contains('btn')) {
          const checkbox = row.querySelector('.row-select');
          checkbox.checked = !checkbox.checked;
          this.handleRowSelection(checkbox);
        }
      });
      
      // Add checkbox handler
      const checkbox = row.querySelector('.row-select');
      checkbox.addEventListener('change', (e) => {
        this.handleRowSelection(e.target);
      });
      
      tableBody.appendChild(row);
    });
  }

  renderMediaGrid(mediaFiles) {
    const mediaGrid = document.getElementById('media-grid');
    if (!mediaGrid) return;
    
    mediaGrid.innerHTML = '';
    
    if (mediaFiles.length === 0) {
      mediaGrid.innerHTML = '<div class="no-media">No media files found</div>';
      return;
    }
    
    mediaFiles.forEach(media => {
      const mediaItem = document.createElement('div');
      mediaItem.className = 'media-item';
      mediaItem.setAttribute('data-id', media.id);
      
      const isImage = media.type && media.type.startsWith('image/');
      const isVideo = media.type && media.type.startsWith('video/');
      
      mediaItem.innerHTML = `
        <div class="media-thumbnail">
          ${isImage ? `<img src="${media.file_path}" alt="${media.original_filename}">` : 
            isVideo ? `<video><source src="${media.file_path}"></video>` : 
            '<div class="file-icon">📄</div>'}
        </div>
        <div class="media-info">
          <div class="media-filename">${media.original_filename}</div>
          <div class="media-size">${this.formatFileSize(media.size)}</div>
          <div class="media-status">
            <span class="status-badge status-${media.status}">${media.status}</span>
          </div>
        </div>
        <div class="media-actions">
          <button class="btn btn-sm btn-primary" onclick="uiManager.previewMedia(${media.id})">Preview</button>
          <button class="btn btn-sm btn-danger" onclick="uiManager.deleteMediaFile(${media.id})">Delete</button>
        </div>
      `;
      
      mediaGrid.appendChild(mediaItem);
    });
  }

  renderScheduledPosts(tasks) {
    const scheduledPosts = document.getElementById('scheduled-posts');
    if (!scheduledPosts) return;
    
    scheduledPosts.innerHTML = '';
    
    if (tasks.length === 0) {
      scheduledPosts.innerHTML = '<div class="no-tasks">No scheduled posts found</div>';
      return;
    }
    
    tasks.forEach(task => {
      const taskItem = document.createElement('div');
      taskItem.className = 'scheduled-post-item';
      taskItem.setAttribute('data-id', task.task_id);
      
      taskItem.innerHTML = `
        <div class="post-header">
          <div class="post-info">
            <h4>${task.page_name || 'Unknown Page'}</h4>
            <p class="post-account">${task.account_name || 'Unknown Account'}</p>
          </div>
          <div class="post-status">
            <span class="status-badge status-${task.status}">${task.status}</span>
          </div>
        </div>
        <div class="post-content">
          <p>${task.post_text || 'No content'}</p>
        </div>
        <div class="post-schedule">
          <div class="schedule-time">
            📅 ${new Date(task.scheduled_time).toLocaleString()}
          </div>
          <div class="post-actions">
            <button class="btn btn-sm btn-success" onclick="uiManager.runTaskNow(${task.task_id})" 
                    ${task.status === 'running' ? 'disabled' : ''}>
              ${task.status === 'running' ? 'Running...' : 'Run Now'}
            </button>
            <button class="btn btn-sm btn-warning" onclick="uiManager.editTask(${task.task_id})">Edit</button>
            <button class="btn btn-sm btn-danger" onclick="uiManager.deleteTask(${task.task_id})">Delete</button>
          </div>
        </div>
      `;
      
      scheduledPosts.appendChild(taskItem);
    });
  }

  renderLogsContent(logs) {
    const logsContent = document.getElementById('logs-content');
    if (!logsContent) return;
    
    logsContent.innerHTML = '';
    
    if (logs.length === 0) {
      logsContent.innerHTML = '<div class="no-logs">No logs found</div>';
      return;
    }
    
    // This would render actual log entries
  }

  renderSettingsPanel() {
    // Settings are already in the HTML, just update values
    this.updateSettingsValues();
  }

  updateSettingsValues() {
    // Update version info
    const versionElements = document.querySelectorAll('#app-version, #current-version');
    versionElements.forEach(el => {
      if (el) el.textContent = '1.1.0';
    });
    
    // Update other settings as needed
  }

  handleRowSelection(checkbox) {
    const id = checkbox.getAttribute('data-id');
    
    if (checkbox.checked) {
      this.selectedItems.add(id);
    } else {
      this.selectedItems.delete(id);
    }
    
    this.updateToolbarButtons();
    this.updateSelectionCount();
  }

  updateToolbarButtons() {
    const hasSelection = this.selectedItems.size > 0;
    
    const editBtn = document.getElementById('edit-btn');
    const deleteBtn = document.getElementById('delete-btn');
    
    if (editBtn) editBtn.disabled = !hasSelection;
    if (deleteBtn) deleteBtn.disabled = !hasSelection;
  }

  updateSelectionCount() {
    const selectionCount = document.getElementById('selection-count');
    if (selectionCount) {
      selectionCount.textContent = `Selected: ${this.selectedItems.size}`;
    }
  }

  updateToolbarForTab(tabName) {
    const addAccountBtn = document.getElementById('add-account-btn');
    const addPageBtn = document.getElementById('add-page-btn');
    
    // Show/hide buttons based on current tab
    if (addAccountBtn) addAccountBtn.style.display = tabName === 'accounts' ? 'inline-block' : 'none';
    if (addPageBtn) addPageBtn.style.display = tabName === 'pages' ? 'inline-block' : 'none';
  }

  updateHeaderStats() {
    const accountsCount = document.getElementById('accounts-count');
    const pagesCount = document.getElementById('pages-count');
    
    if (accountsCount) accountsCount.textContent = `Accounts: ${this.currentData.accounts.length}`;
    if (pagesCount) pagesCount.textContent = `Pages: ${this.currentData.pages.length}`;
  }

  setupTableSelection() {
    // Select all checkbox
    const selectAllAccounts = document.getElementById('select-all-accounts');
    if (selectAllAccounts) {
      selectAllAccounts.addEventListener('change', (e) => {
        const checkboxes = document.querySelectorAll('#accounts-table .row-select');
        checkboxes.forEach(checkbox => {
          checkbox.checked = e.target.checked;
          this.handleRowSelection(checkbox);
        });
      });
    }

    const selectAllPages = document.getElementById('select-all-pages');
    if (selectAllPages) {
      selectAllPages.addEventListener('change', (e) => {
        const checkboxes = document.querySelectorAll('#pages-table .row-select');
        checkboxes.forEach(checkbox => {
          checkbox.checked = e.target.checked;
          this.handleRowSelection(checkbox);
        });
      });
    }
  }

  setupFileUpload() {
    const fileInput = document.getElementById('media-file-input');
    const dropZone = document.getElementById('media-drop-zone');
    
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        this.handleFileUpload(e.target.files);
      });
    }
    
    if (dropZone) {
      dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
      });
      
      dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
      });
      
      dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        this.handleFileUpload(e.dataTransfer.files);
      });
    }
  }

  async handleFileUpload(files) {
    try {
      if (!files || files.length === 0) return;
      
      this.showLoading('Uploading files...');
      
      for (const file of files) {
        // Validate file format
        const validation = serviceManager.validateFileFormat(file.name);
        if (!validation.isSupported) {
          this.showError('Unsupported file format', `File ${file.name} is not supported`);
          continue;
        }
        
        // Create temporary file path (in real implementation, you'd handle file properly)
        const tempPath = URL.createObjectURL(file);
        
        const result = await serviceManager.uploadMedia(tempPath, {
          account_id: null,
          page_id: null
        });
        
        if (result.success) {
          this.showSuccess('File uploaded', `${file.name} uploaded successfully`);
        } else {
          this.showError('Upload failed', result.error);
        }
      }
      
      // Refresh media list
      if (this.currentTab === 'media') {
        await this.loadMedia();
      }
      
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError('Upload failed', error.message);
    }
  }

  // Modal Management
  showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.style.display = 'block';
      document.body.classList.add('modal-open');
    }
  }

  hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.style.display = 'none';
      document.body.classList.remove('modal-open');
    }
  }

  // Dialog Methods
  showAddAccountDialog() {
    this.showModal('add-account-modal');
  }

  showAddPageDialog() {
    // Populate account dropdown
    this.populateAccountDropdown();
    this.showModal('add-page-modal');
  }

  showTaskDialog() {
    this.populateTaskAccountDropdown();
    this.showModal('task-modal');
  }

  async populateAccountDropdown() {
    try {
      const accounts = await serviceManager.getAllAccounts();
      const select = document.getElementById('page-admin');
      if (select) {
        select.innerHTML = '<option value="">Select Account...</option>';
        accounts.forEach(account => {
          const option = document.createElement('option');
          option.value = account.account_id;
          option.textContent = `${account.account_name} (${account.uid})`;
          select.appendChild(option);
        });
      }
    } catch (error) {
      this.showError('Failed to load accounts', error.message);
    }
  }

  async populateTaskAccountDropdown() {
    try {
      const accounts = await serviceManager.getAllAccounts();
      const select = document.getElementById('task-account');
      if (select) {
        select.innerHTML = '<option value="">Select Account...</option>';
        accounts.forEach(account => {
          const option = document.createElement('option');
          option.value = account.account_id;
          option.textContent = `${account.account_name} (${account.uid})`;
          select.appendChild(option);
        });
      }
    } catch (error) {
      this.showError('Failed to load accounts', error.message);
    }
  }

  // Form Handlers
  async handleAddAccount(e) {
    e.preventDefault();
    
    try {
      this.showLoading('Creating account...');
      
      const formData = new FormData(e.target);
      const accountData = {
        profile_id: formData.get('profile_id'),
        account_name: formData.get('account_name'),
        uid: formData.get('uid'),
        password: formData.get('password'),
        account_category: formData.get('account_category'),
        status: 'active',
        proxy: formData.get('proxy'),
        two_fa_secret: formData.get('two_fa_secret'),
        note: formData.get('note')
      };
      
      const result = await serviceManager.createAccount(accountData);
      
      if (result.success) {
        this.hideModal('add-account-modal');
        this.showSuccess('Account created', 'Account created successfully');
        e.target.reset();
        await this.loadAccounts();
      } else {
        this.showError('Failed to create account', result.error);
      }
      
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError('Failed to create account', error.message);
    }
  }

  async handleAddPage(e) {
    e.preventDefault();
    
    try {
      this.showLoading('Creating page...');
      
      const formData = new FormData(e.target);
      const pageData = {
        page_name: formData.get('page_name'),
        uid_page_id: formData.get('uid_page_id'),
        category: formData.get('category'),
        linked_account_id: formData.get('linked_account_id'),
        status: 'active',
        posts_per_day: 1,
        note: formData.get('note')
      };
      
      const result = await serviceManager.createPage(pageData);
      
      if (result.success) {
        this.hideModal('add-page-modal');
        this.showSuccess('Page created', 'Page created successfully');
        e.target.reset();
        await this.loadPages();
      } else {
        this.showError('Failed to create page', result.error);
      }
      
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError('Failed to create page', error.message);
    }
  }

  async handleRunTask(e) {
    e.preventDefault();
    
    try {
      this.showLoading('Running task...');
      
      const formData = new FormData(e.target);
      const taskType = formData.get('task_type');
      const accountId = formData.get('account_id');
      
      if (taskType === 'login') {
        // Run login test
        const result = await serviceManager.scheduleTask({
          task_type: 'login_test',
          account_id: accountId,
          scheduled_time: new Date().toISOString()
        });
        
        if (result.success) {
          // Run immediately
          await serviceManager.runTaskNow(result.task_id);
          this.showSuccess('Task started', 'Login test has been started');
        } else {
          this.showError('Failed to start task', result.error);
        }
      } else if (taskType === 'post') {
        // Schedule post
        const pageUrl = formData.get('page_url');
        const postText = formData.get('post_text');
        
        const result = await serviceManager.schedulePost({
          account_id: accountId,
          page_id: null, // Would need to resolve from URL
          post_text: postText,
          scheduled_time: new Date().toISOString()
        });
        
        if (result.success) {
          await serviceManager.runTaskNow(result.task_id);
          this.showSuccess('Task started', 'Post task has been started');
        } else {
          this.showError('Failed to start task', result.error);
        }
      }
      
      this.hideModal('task-modal');
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError('Failed to run task', error.message);
    }
  }

  async handleSchedulePost(e) {
    e.preventDefault();
    
    try {
      this.showLoading('Scheduling post...');
      
      const formData = new FormData(e.target);
      const postData = {
        account_id: formData.get('account_id'),
        page_id: formData.get('page_id'),
        post_text: formData.get('post_text'),
        scheduled_time: formData.get('scheduled_time')
      };
      
      const result = await serviceManager.schedulePost(postData);
      
      if (result.success) {
        this.hideModal('schedule-post-modal');
        this.showSuccess('Post scheduled', 'Post scheduled successfully');
        e.target.reset();
        if (this.currentTab === 'scheduler') {
          await this.loadTasks();
        }
      } else {
        this.showError('Failed to schedule post', result.error);
      }
      
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError('Failed to schedule post', error.message);
    }
  }

  async editSelected() {
    if (this.selectedItems.size === 0) {
      this.showError('No selection', 'Please select items to edit');
      return;
    }
    
    if (this.selectedItems.size > 1) {
      this.showError('Multiple selection', 'Please select only one item to edit');
      return;
    }
    
    const id = Array.from(this.selectedItems)[0];
    
    try {
      if (this.currentTab === 'accounts') {
        await this.editAccount(id);
      } else if (this.currentTab === 'pages') {
        await this.editPage(id);
      }
    } catch (error) {
      this.showError('Failed to load item for editing', error.message);
    }
  }

  async editAccount(accountId) {
    try {
      const account = await serviceManager.getAccountById(accountId);
      if (account) {
        this.populateAccountForm(account);
        this.showModal('add-account-modal');
      }
    } catch (error) {
      this.showError('Failed to load account', error.message);
    }
  }

  async editPage(pageId) {
    try {
      const page = await serviceManager.getPageById(pageId);
      if (page) {
        this.populatePageForm(page);
        this.showModal('add-page-modal');
      }
    } catch (error) {
      this.showError('Failed to load page', error.message);
    }
  }

  async deleteSelected() {
    if (this.selectedItems.size === 0) {
      this.showError('No selection', 'Please select items to delete');
      return;
    }
    
    const confirmed = confirm(`Are you sure you want to delete ${this.selectedItems.size} item(s)?`);
    if (!confirmed) return;
    
    try {
      this.showLoading('Deleting items...');
      
      const ids = Array.from(this.selectedItems);
      
      if (this.currentTab === 'accounts') {
        const result = await serviceManager.bulkDeleteAccounts(ids, false);
        if (result.success) {
          this.showSuccess('Accounts deleted', `${result.deletedCount} accounts deleted`);
          await this.loadAccounts();
        } else {
          this.showError('Failed to delete accounts', result.error);
        }
      } else if (this.currentTab === 'pages') {
        const result = await serviceManager.bulkDeletePages(ids, false);
        if (result.success) {
          this.showSuccess('Pages deleted', `${result.deletedCount} pages deleted`);
          await this.loadPages();
        } else {
          this.showError('Failed to delete pages', result.error);
        }
      }
      
      this.selectedItems.clear();
      this.updateToolbarButtons();
      this.updateSelectionCount();
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError('Failed to delete items', error.message);
    }
  }

  async deleteAccount(accountId) {
    const confirmed = confirm('Are you sure you want to delete this account?');
    if (!confirmed) return;
    
    try {
      const result = await serviceManager.deleteAccount(accountId, false);
      if (result.success) {
        this.showSuccess('Account deleted', 'Account deleted successfully');
        await this.loadAccounts();
      } else {
        this.showError('Failed to delete account', result.error);
      }
    } catch (error) {
      this.showError('Failed to delete account', error.message);
    }
  }

  async deletePage(pageId) {
    const confirmed = confirm('Are you sure you want to delete this page?');
    if (!confirmed) return;
    
    try {
      const result = await serviceManager.deletePage(pageId, false);
      if (result.success) {
        this.showSuccess('Page deleted', 'Page deleted successfully');
        await this.loadPages();
      } else {
        this.showError('Failed to delete page', result.error);
      }
    } catch (error) {
      this.showError('Failed to delete page', error.message);
    }
  }

  async runTaskNow(taskId) {
    try {
      this.showLoading('Running task...');
      
      const result = await serviceManager.runTaskNow(taskId);
      
      if (result.success) {
        this.showSuccess('Task started', 'Task is now running');
        await this.loadTasks();
      } else {
        this.showError('Failed to run task', result.error);
      }
      
      this.hideLoading();
    } catch (error) {
      this.hideLoading();
      this.showError('Failed to run task', error.message);
    }
  }

  async deleteTask(taskId) {
    const confirmed = confirm('Are you sure you want to delete this task?');
    if (!confirmed) return;
    
    try {
      const result = await serviceManager.deleteTask(taskId);
      if (result.success) {
        this.showSuccess('Task deleted', 'Task deleted successfully');
        await this.loadTasks();
      } else {
        this.showError('Failed to delete task', result.error);
      }
    } catch (error) {
      this.showError('Failed to delete task', error.message);
    }
  }

  async refreshCurrentTab() {
    await this.loadTabData(this.currentTab);
    this.showSuccess('Refreshed', `${this.currentTab} data refreshed`);
    this.updateLastUpdated();
  }

  async handleSearch(e) {
    const searchTerm = e.target.value.trim();
    
    if (searchTerm.length === 0) {
      // Reset to show all data
      await this.loadTabData(this.currentTab);
      return;
    }
    
    if (searchTerm.length < 2) return; // Wait for at least 2 characters
    
    try {
      if (this.currentTab === 'accounts') {
        const results = await serviceManager.searchAccounts(searchTerm);
        this.renderAccountsTable(results);
        this.updateStatusBar(`${results.length} accounts found`);
      } else if (this.currentTab === 'pages') {
        const results = await serviceManager.searchPages(searchTerm);
        this.renderPagesTable(results);
        this.updateStatusBar(`${results.length} pages found`);
      }
    } catch (error) {
      this.showError('Search failed', error.message);
    }
  }

  // Utility Methods
  showLoading(message = 'Loading...') {
    this.isLoading = true;
    const loadingOverlay = document.getElementById('loading-overlay');
    const loadingText = document.getElementById('loading-text');
    
    if (loadingOverlay) {
      loadingOverlay.style.display = 'flex';
    }
    if (loadingText) {
      loadingText.textContent = message;
    }
  }

  hideLoading() {
    this.isLoading = false;
    const loadingOverlay = document.getElementById('loading-overlay');
    if (loadingOverlay) {
      loadingOverlay.style.display = 'none';
    }
  }

  showSuccess(title, message) {
    this.showNotification('success', title, message);
  }

  showError(title, message) {
    this.showNotification('error', title, message);
    logger.error(`${title}: ${message}`);
  }

  showNotification(type, title, message) {
    // Create toast notification
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-header">
        <strong>${title}</strong>
        <button class="toast-close">&times;</button>
      </div>
      <div class="toast-body">${message}</div>
    `;
    
    // Add to page
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.id = 'toast-container';
      toastContainer.className = 'toast-container';
      document.body.appendChild(toastContainer);
    }
    
    toastContainer.appendChild(toast);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 5000);
    
    // Close button handler
    const closeBtn = toast.querySelector('.toast-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      });
    }
  }

  updateStatusBar(message) {
    const statusText = document.getElementById('status-text');
    if (statusText) {
      statusText.textContent = message;
    }
  }

  updateLastUpdated() {
    const lastUpdated = document.getElementById('last-updated');
    if (lastUpdated) {
      lastUpdated.textContent = `Last updated: ${new Date().toLocaleTimeString()}`;
    }
  }

  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  populateAccountForm(account) {
    const form = document.getElementById('add-account-form');
    if (form) {
      form.querySelector('[name="profile_id"]').value = account.profile_id || '';
      form.querySelector('[name="account_name"]').value = account.account_name || '';
      form.querySelector('[name="uid"]').value = account.uid || '';
      form.querySelector('[name="account_category"]').value = account.account_category || '';
      form.querySelector('[name="proxy"]').value = account.proxy || '';
      form.querySelector('[name="note"]').value = account.note || '';
      
      // Set form to edit mode
      form.setAttribute('data-edit-id', account.account_id);
    }
  }

  populatePageForm(page) {
    const form = document.getElementById('add-page-form');
    if (form) {
      form.querySelector('[name="page_name"]').value = page.page_name || '';
      form.querySelector('[name="uid_page_id"]').value = page.uid_page_id || '';
      form.querySelector('[name="category"]').value = page.category || '';
      form.querySelector('[name="linked_account_id"]').value = page.linked_account_id || '';
      form.querySelector('[name="note"]').value = page.note || '';
      
      // Set form to edit mode
      form.setAttribute('data-edit-id', page.page_id);
    }
  }

  setupUIEnhancements() {
    // Add CSS for toast notifications and other UI enhancements
    const style = document.createElement('style');
    style.textContent = `
      .toast-container {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 9999;
      }
      
      .toast {
        background: white;
        border-radius: 4px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        margin-bottom: 10px;
        min-width: 300px;
        animation: slideIn 0.3s ease;
      }
      
      .toast-success {
        border-left: 4px solid #28a745;
      }
      
      .toast-error {
        border-left: 4px solid #dc3545;
      }
      
      .toast-header {
        padding: 10px 15px;
        border-bottom: 1px solid #eee;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      
      .toast-body {
        padding: 10px 15px;
      }
      
      .toast-close {
        background: none;
        border: none;
        font-size: 18px;
        cursor: pointer;
      }
      
      @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      
      .drag-over {
        border: 2px dashed #007bff !important;
        background-color: #f8f9fa !important;
      }
      
      .status-badge {
        padding: 2px 8px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: bold;
        text-transform: uppercase;
      }
      
      .status-active { background: #d4edda; color: #155724; }
      .status-pending { background: #fff3cd; color: #856404; }
      .status-inactive { background: #f8d7da; color: #721c24; }
      .status-error { background: #f5c6cb; color: #721c24; }
      .status-running { background: #cce5ff; color: #004085; }
      .status-completed { background: #d1ecf1; color: #0c5460; }
      .status-failed { background: #f8d7da; color: #721c24; }
      .status-cancelled { background: #e2e3e5; color: #383d41; }
      
      .loading-overlay {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
      }
      
      .loading-content {
        background: white;
        padding: 30px;
        border-radius: 8px;
        text-align: center;
      }
      
      .spinner {
        border: 4px solid #f3f3f3;
        border-top: 4px solid #3498db;
        border-radius: 50%;
        width: 40px;
        height: 40px;
        animation: spin 2s linear infinite;
        margin: 0 auto 20px;
      }
      
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
  }
}

// Create global instance
const uiManager = new UIManager();

// Make it globally available
window.uiManager = uiManager;

export { UIManager, uiManager };
export default uiManager;