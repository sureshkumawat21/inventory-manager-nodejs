// Menu System Component
// Implements complete menu system from Python version

class MenuSystem {
  constructor(app) {
    this.app = app;
    this.menuItems = new Map();
    this.init();
  }

  init() {
    this.createMenuBar();
    this.setupMenuHandlers();
  }

  createMenuBar() {
    // Create menu bar HTML structure
    const menuBarHTML = `
      <div class="menu-bar">
        <div class="menu-item" data-menu="file">
          <span>File</span>
          <div class="dropdown-menu">
            <div class="menu-option" data-action="import-accounts">Import Accounts</div>
            <div class="menu-option" data-action="export-data">Export Data</div>
            <div class="menu-separator"></div>
            <div class="menu-option" data-action="manual-backup">Manual Backup</div>
            <div class="menu-option" data-action="restore">Restore</div>
            <div class="menu-separator"></div>
            <div class="menu-option" data-action="exit">Exit</div>
          </div>
        </div>
        
        <div class="menu-item" data-menu="edit">
          <span>Edit</span>
          <div class="dropdown-menu">
            <div class="menu-option" data-action="bulk-add-pages">Bulk Add Pages</div>
            <div class="menu-option" data-action="edit-selected">Edit Selected</div>
            <div class="menu-option" data-action="quick-edit">Quick Edit</div>
            <div class="menu-option" data-action="delete-selected">Delete Selected</div>
          </div>
        </div>
      </div>
    `;
    
    // Insert menu bar at the top of the app
    const header = document.querySelector('.app-header');
    header.insertAdjacentHTML('afterend', menuBarHTML);
  }

  setupMenuHandlers() {
    // File menu handlers
    this.registerMenuAction('import-accounts', () => this.showImportAccountsDialog());
    this.registerMenuAction('export-data', () => this.showExportDataDialog());
    this.registerMenuAction('manual-backup', () => this.performManualBackup());
    this.registerMenuAction('restore', () => this.showRestoreDialog());
    this.registerMenuAction('exit', () => this.exitApplication());
    
    // Edit menu handlers
    this.registerMenuAction('bulk-add-pages', () => this.showBulkAddPagesDialog());
    this.registerMenuAction('edit-selected', () => this.app.editSelected());
    this.registerMenuAction('quick-edit', () => this.showQuickEditDialog());
    this.registerMenuAction('delete-selected', () => this.app.deleteSelected());
  }

  registerMenuAction(action, handler) {
    this.menuItems.set(action, handler);
    
    // Add click listener
    const menuOption = document.querySelector(`[data-action="${action}"]`);
    if (menuOption) {
      menuOption.addEventListener('click', handler);
    }
  }
}