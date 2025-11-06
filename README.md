# Inventory Manager Pro

A powerful desktop application for managing Facebook accounts, pages, and automated tasks with advanced anti-detection capabilities.

## 🚀 Features

### Core Functionality
- **Account Management**: Store and manage multiple Facebook accounts with encrypted credentials
- **Page Management**: Track and organize Facebook pages with detailed metadata
- **Media Library**: Centralized media storage and management system
- **Task Scheduler**: Automate repetitive tasks with flexible scheduling
- **Import/Export**: Bulk data operations with CSV support

### Advanced Features
- **Anti-Detection System**: Advanced browser fingerprinting and anti-bot detection
  - Canvas fingerprint spoofing
  - WebGL fingerprint randomization
  - Audio context manipulation
  - Font fingerprint masking
  - Hardware concurrency spoofing
  - Timezone and locale randomization

- **Browser Automation**: Powered by Playwright for reliable automation
  - Stealth mode operation
  - Profile management
  - Session persistence
  - Cookie management

- **Security Features**:
  - AES-256 encryption for sensitive data
  - Secure credential storage
  - Audit logging
  - Data sanitization

### User Interface
- **Modern UI**: Clean, responsive interface built with HTML/CSS/JavaScript
- **Real-time Updates**: Live data synchronization
- **Error Handling**: Comprehensive error boundaries and user notifications
- **Dark Mode Support**: Eye-friendly interface

## 🛠️ Tech Stack

### Core Technologies
- **Electron**: Cross-platform desktop application framework
- **Node.js**: JavaScript runtime
- **SQLite**: Embedded database with better-sqlite3
- **Playwright**: Browser automation library

### Key Libraries
- **fs-extra**: Enhanced file system operations
- **csv-parser/csv-writer**: CSV data handling
- **crypto**: Encryption and security
- **Jest**: Testing framework

### Architecture
- **Main Process**: Electron main process (Node.js)
- **Renderer Process**: UI layer (HTML/CSS/JS)
- **IPC Communication**: Secure inter-process communication
- **Service Layer**: Business logic and data management

## 📋 Prerequisites

- **Node.js**: Version 16.x or higher
- **npm**: Version 7.x or higher
- **Operating System**: Windows 10/11, macOS 10.15+, or Linux

## 🚀 Getting Started

### Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd InventoryManager_Node
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Install Playwright browsers** (required for automation):
   ```bash
   npx playwright install chromium
   ```

### Running the Application

#### Development Mode
```bash
npm start
```

This will:
- Start the Electron application
- Enable hot-reload for development
- Open DevTools automatically

#### Production Build
```bash
npm run build
```

This creates distributable packages in the `dist/` directory.

### Running Tests

#### Run all tests
```bash
npm test
```

#### Run tests without coverage
```bash
npm test -- --no-coverage
```

#### Run specific test suite
```bash
npm test -- src/utils/__tests__/validators.test.cjs
```

#### Run tests in watch mode
```bash
npm test -- --watch
```

## 📁 Project Structure

```
InventoryManager_Node/
├── src/
│   ├── main.cjs                 # Electron main process entry point
│   ├── automation/              # Browser automation scripts
│   │   └── pageExtractor.js    # Page extraction logic
│   ├── browser/                 # Browser management
│   │   └── browserManager.js   # Browser lifecycle management
│   ├── db/                      # Database layer
│   │   ├── db.js               # Base database operations
│   │   └── EnhancedDatabase.js # Extended database features
│   ├── ipc/                     # IPC handlers
│   │   ├── index.cjs           # IPC handler registration
│   │   ├── accountHandlers.cjs # Account operations
│   │   ├── pageHandlers.cjs    # Page operations
│   │   ├── configHandlers.cjs  # Configuration management
│   │   └── ...                 # Other handlers
│   ├── services/                # Business logic layer
│   │   ├── BaseService.js      # Base service class
│   │   ├── AccountService.js   # Account business logic
│   │   ├── PageService.js      # Page business logic
│   │   └── MediaService.js     # Media business logic
│   ├── ui/                      # Renderer process
│   │   ├── index.html          # Main UI template
│   │   ├── app.js              # UI application logic
│   │   └── styles.css          # Application styles
│   ├── utils/                   # Utility functions
│   │   ├── validators.cjs      # Input validation
│   │   ├── formatters.cjs      # Data formatting
│   │   ├── fileHelpers.cjs     # File operations
│   │   ├── logger.js           # Logging system
│   │   ├── config.js           # Configuration management
│   │   ├── secureData.js       # Encryption utilities
│   │   └── fingerprintSpoofer.cjs # Anti-detection
│   └── validation/              # Input validation layer
│       ├── schemas.cjs         # Joi validation schemas
│       └── middleware.cjs      # Validation middleware
├── __tests__/                   # Test files
│   ├── utils/                  # Utility tests
│   ├── services/               # Service tests
│   └── ipc/                    # IPC handler tests
├── data/                        # Application data
│   ├── inventory.db            # SQLite database
│   ├── browser_profiles/       # Browser profile storage
│   └── media/                  # Media file storage
├── logs/                        # Application logs
├── jest.config.cjs             # Jest configuration
├── package.json                # Project dependencies
└── README.md                   # This file
```

## 🔧 Configuration

### Application Settings
Settings are stored in `data/settings.json` and can be modified through the UI:

- **Database Path**: Location of SQLite database
- **Browser Profiles**: Directory for browser profile storage
- **Media Storage**: Directory for media files
- **Logging Level**: Control log verbosity
- **CAPTCHA Settings**: Configure CAPTCHA solving service

### Anti-Detection Configuration
Configure anti-detection features in the Settings tab:

- **Enable/Disable**: Toggle anti-detection features
- **Fingerprint Randomization**: Control fingerprint spoofing
- **Timezone**: Set timezone for browser sessions
- **Locale**: Configure browser locale
- **User Agent**: Customize user agent strings

## 📊 Database Schema

The application uses SQLite with the following main tables:

- **accounts**: Facebook account information
- **pages**: Facebook page data
- **scheduled_tasks**: Automated task definitions
- **task_logs**: Task execution history
- **media_library**: Media file metadata
- **recycle_bin**: Soft-deleted records
- **app_settings**: Application configuration
- **audit_log**: Security audit trail

## 🔒 Security

### Data Encryption
- Sensitive data (passwords, tokens) encrypted with AES-256
- Encryption keys stored securely in system keychain
- Database file permissions restricted

### Best Practices
- Never commit sensitive data to version control
- Regularly backup your database
- Use strong passwords for accounts
- Keep the application updated

## 🧪 Testing

The project includes comprehensive test coverage:

- **231 tests** across all modules
- **100% pass rate**
- **~1.7s** execution time

### Test Categories
- **Utility Tests** (158 tests): Validators, formatters, file helpers
- **Service Tests** (34 tests): Business logic validation
- **IPC Handler Tests** (39 tests): Communication layer

## 📝 Development

### Adding a New Feature

1. **Define Requirements**: Create a spec in `.kiro/specs/`
2. **Implement Service**: Add business logic in `src/services/`
3. **Create IPC Handler**: Add handler in `src/ipc/`
4. **Update UI**: Modify `src/ui/app.js` and `index.html`
5. **Write Tests**: Add tests in `__tests__/`
6. **Update Documentation**: Document the feature

### Code Style
- Use ESLint for code linting
- Follow existing code patterns
- Write descriptive commit messages
- Add JSDoc comments for functions

### Debugging
- Use Chrome DevTools (F12 in app)
- Check logs in `logs/` directory
- Enable verbose logging in settings
- Use `console.log` for debugging

## 🐛 Troubleshooting

### Common Issues

**Application won't start**
- Check Node.js version: `node --version`
- Reinstall dependencies: `npm install`
- Clear cache: `npm cache clean --force`

**Database errors**
- Check database file permissions
- Verify database path in settings
- Try backing up and recreating database

**Browser automation fails**
- Reinstall Playwright: `npx playwright install chromium`
- Check browser profile permissions
- Verify anti-detection settings

**Tests failing**
- Clear Jest cache: `npm test -- --clearCache`
- Check Node.js version compatibility
- Verify all dependencies installed

## 📚 Additional Documentation

- **[ARCHITECTURE.md](ARCHITECTURE.md)**: Detailed architecture guide
- **[PERFORMANCE_OPTIMIZATION.md](PERFORMANCE_OPTIMIZATION.md)**: Performance analysis
- **[ANTIDETECTION_FEATURE_GUIDE.md](ANTIDETECTION_FEATURE_GUIDE.md)**: Anti-detection documentation
- **[PHASE_5_COMPLETE.md](PHASE_5_COMPLETE.md)**: Testing documentation

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Write/update tests
5. Submit a pull request

## 📄 License

[Your License Here]

## 🙏 Acknowledgments

- Electron team for the framework
- Playwright team for automation tools
- better-sqlite3 for database performance
- All contributors and testers

## 📞 Support

For issues, questions, or suggestions:
- Open an issue on GitHub
- Check existing documentation
- Review troubleshooting guide

---

**Version**: 2.0.0  
**Last Updated**: 2024  
**Status**: Production Ready ✅
