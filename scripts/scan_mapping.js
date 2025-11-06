// Migration mapping scanner - documents Python->Node file equivalents
// Produces mapping file for manual review and TODO tracking

import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class MigrationMapper {
  constructor() {
    this.pythonPath = path.join(__dirname, '..', '..', 'InventoryManager_python');
    this.nodePath = path.join(__dirname, '..');
    this.mapping = {
      migrated_files: [],
      missing_files: [],
      partial_implementations: [],
      manual_todos: [],
      file_mappings: {}
    };
  }

  async generateMapping() {
    try {
      console.log('🔍 Scanning Python->Node migration mapping...');
      
      // Scan Python files
      await this.scanPythonFiles();
      
      // Scan Node files
      await this.scanNodeFiles();
      
      // Generate mapping analysis
      this.analyzeMapping();
      
      // Save mapping file
      await this.saveMappingFile();
      
      console.log('✅ Migration mapping completed');
      
    } catch (error) {
      console.error('❌ Mapping generation failed:', error.message);
      throw error;
    }
  }

  async scanPythonFiles() {
    console.log('📂 Scanning Python files...');
    
    const pythonFiles = await this.findPythonFiles(this.pythonPath);
    
    for (const file of pythonFiles) {
      const relativePath = path.relative(this.pythonPath, file);
      const category = this.categorizeFile(relativePath);
      
      this.mapping.file_mappings[relativePath] = {
        python_path: relativePath,
        node_path: null,
        category,
        status: 'not_migrated',
        priority: this.getPriority(relativePath, category),
        description: await this.getFileDescription(file)
      };
    }
    
    console.log(`📊 Found ${pythonFiles.length} Python files`);
  }

  async scanNodeFiles() {
    console.log('📂 Scanning Node files...');
    
    const nodeFiles = await this.findNodeFiles(this.nodePath);
    
    for (const file of nodeFiles) {
      const relativePath = path.relative(this.nodePath, file);
      
      // Try to find corresponding Python file
      const pythonEquivalent = await this.findPythonEquivalent(file);
      
      if (pythonEquivalent) {
        const pythonRelative = path.relative(this.pythonPath, pythonEquivalent);
        
        if (this.mapping.file_mappings[pythonRelative]) {
          this.mapping.file_mappings[pythonRelative].node_path = relativePath;
          this.mapping.file_mappings[pythonRelative].status = 'migrated';
        }
      }
    }
    
    console.log(`📊 Found ${nodeFiles.length} Node files`);
  }

  analyzeMapping() {
    console.log('🔍 Analyzing migration status...');
    
    for (const [pythonPath, mapping] of Object.entries(this.mapping.file_mappings)) {
      if (mapping.status === 'migrated') {
        this.mapping.migrated_files.push({
          python_file: pythonPath,
          node_file: mapping.node_path,
          category: mapping.category,
          priority: mapping.priority
        });
      } else {
        this.mapping.missing_files.push({
          python_file: pythonPath,
          category: mapping.category,
          priority: mapping.priority,
          description: mapping.description
        });
      }
    }

    // Add known partial implementations
    this.mapping.partial_implementations = [
      {
        file: 'src/ui/app.js',
        description: 'Basic UI implemented, missing advanced features like column settings, bulk operations',
        missing_features: ['Column settings dialog', 'Bulk edit operations', 'Advanced filtering', 'Export/import']
      },
      {
        file: 'src/browser/login.js',
        description: 'Login automation implemented, CAPTCHA handling needs manual intervention',
        missing_features: ['Automatic CAPTCHA solving', 'Advanced 2FA handling', 'Session persistence optimization']
      },
      {
        file: 'src/tasks/pagePoster.js',
        description: 'Basic posting implemented, media upload needs enhancement',
        missing_features: ['Advanced media upload', 'Post scheduling', 'Bulk posting', 'Post templates']
      }
    ];

    // Add manual TODOs
    this.mapping.manual_todos = [
      {
        category: 'Security',
        task: 'Migrate existing Fernet-encrypted data to AES-256-GCM',
        priority: 'high',
        files: ['src/utils/secureData.js'],
        description: 'Python version uses Fernet encryption, Node version uses AES-256-GCM. Need migration utility.'
      },
      {
        category: 'UI',
        task: 'Implement advanced table features',
        priority: 'medium',
        files: ['src/ui/app.js', 'src/ui/styles.css'],
        description: 'Column resizing, sorting, filtering, and custom layouts need implementation.'
      },
      {
        category: 'Browser',
        task: 'Enhance anti-detection measures',
        priority: 'high',
        files: ['src/browser/browserManager.js'],
        description: 'Add more sophisticated fingerprint masking and behavior randomization.'
      },
      {
        category: 'Tasks',
        task: 'Implement media processing pipeline',
        priority: 'medium',
        files: ['src/media/'],
        description: 'Video/image processing, yt-dlp integration, ffmpeg wrapper needed.'
      },
      {
        category: 'Scheduling',
        task: 'Implement cron-based scheduling',
        priority: 'medium',
        files: ['src/tasks/scheduler.js'],
        description: 'Advanced scheduling with cron expressions, recurring tasks, and queue management.'
      },
      {
        category: 'Testing',
        task: 'Expand test coverage',
        priority: 'low',
        files: ['src/test/'],
        description: 'Add unit tests, integration tests, and end-to-end testing scenarios.'
      }
    ];

    console.log(`✅ Analysis complete:`);
    console.log(`   📁 Migrated: ${this.mapping.migrated_files.length} files`);
    console.log(`   ❌ Missing: ${this.mapping.missing_files.length} files`);
    console.log(`   ⚠️ Partial: ${this.mapping.partial_implementations.length} files`);
    console.log(`   📋 TODOs: ${this.mapping.manual_todos.length} items`);
  }

  async saveMappingFile() {
    const mappingFile = path.join(this.nodePath, 'MIGRATION_MAPPING.json');
    
    const output = {
      generated: new Date().toISOString(),
      summary: {
        total_python_files: Object.keys(this.mapping.file_mappings).length,
        migrated_files: this.mapping.migrated_files.length,
        missing_files: this.mapping.missing_files.length,
        partial_implementations: this.mapping.partial_implementations.length,
        manual_todos: this.mapping.manual_todos.length
      },
      migration_status: {
        migrated_files: this.mapping.migrated_files,
        missing_files: this.mapping.missing_files.sort((a, b) => {
          const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
          return priorityOrder[b.priority] - priorityOrder[a.priority];
        }),
        partial_implementations: this.mapping.partial_implementations,
        manual_todos: this.mapping.manual_todos.sort((a, b) => {
          const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
          return priorityOrder[b.priority] - priorityOrder[a.priority];
        })
      },
      detailed_mappings: this.mapping.file_mappings
    };
    
    await fs.writeJson(mappingFile, output, { spaces: 2 });
    console.log(`📄 Mapping saved to: ${mappingFile}`);
  }

  async findPythonFiles(dir) {
    const files = [];
    
    const scan = async (currentDir) => {
      const items = await fs.readdir(currentDir);
      
      for (const item of items) {
        const fullPath = path.join(currentDir, item);
        const stat = await fs.stat(fullPath);
        
        if (stat.isDirectory()) {
          // Skip certain directories
          if (!['__pycache__', '.git', 'node_modules', 'browser_profiles'].includes(item)) {
            await scan(fullPath);
          }
        } else if (item.endsWith('.py')) {
          files.push(fullPath);
        }
      }
    };
    
    await scan(dir);
    return files;
  }

  async findNodeFiles(dir) {
    const files = [];
    
    const scan = async (currentDir) => {
      const items = await fs.readdir(currentDir);
      
      for (const item of items) {
        const fullPath = path.join(currentDir, item);
        const stat = await fs.stat(fullPath);
        
        if (stat.isDirectory()) {
          // Skip certain directories
          if (!['node_modules', '.git', 'logs'].includes(item)) {
            await scan(fullPath);
          }
        } else if (item.endsWith('.js') && !item.includes('.min.')) {
          files.push(fullPath);
        }
      }
    };
    
    await scan(dir);
    return files;
  }

  async findPythonEquivalent(nodeFile) {
    try {
      const content = await fs.readFile(nodeFile, 'utf8');
      
      // Look for migration comment
      const migrationMatch = content.match(/\/\/ Migrated from: (.+)/);
      if (migrationMatch) {
        const pythonPath = path.join(this.pythonPath, migrationMatch[1]);
        if (await fs.pathExists(pythonPath)) {
          return pythonPath;
        }
      }
      
      return null;
    } catch {
      return null;
    }
  }

  categorizeFile(filePath) {
    if (filePath.includes('ui/') || filePath.includes('dialogs/')) return 'ui';
    if (filePath.includes('browser/') || filePath.includes('automation/')) return 'browser';
    if (filePath.includes('database/')) return 'database';
    if (filePath.includes('tasks/') || filePath.includes('workers/')) return 'tasks';
    if (filePath.includes('utils/')) return 'utils';
    if (filePath.includes('handlers/')) return 'handlers';
    if (filePath.includes('services/') || filePath.includes('repositories/')) return 'services';
    if (filePath.includes('test')) return 'tests';
    if (filePath === 'main.py') return 'entry';
    return 'other';
  }

  getPriority(filePath, category) {
    // High priority files
    if (filePath === 'main.py') return 'high';
    if (filePath.includes('main_window.py')) return 'high';
    if (filePath.includes('login_automator.py')) return 'high';
    if (filePath.includes('browser_manager.py')) return 'high';
    if (filePath.includes('connection.py')) return 'high';
    if (filePath.includes('operations.py')) return 'high';
    
    // Medium priority
    if (category === 'ui') return 'medium';
    if (category === 'browser') return 'medium';
    if (category === 'database') return 'medium';
    if (category === 'tasks') return 'medium';
    
    // Low priority
    return 'low';
  }

  async getFileDescription(filePath) {
    try {
      const content = await fs.readFile(filePath, 'utf8');
      const lines = content.split('\n').slice(0, 10);
      
      // Look for description in comments
      for (const line of lines) {
        if (line.includes('#') && (line.includes('description') || line.includes('purpose') || line.length > 20)) {
          return line.replace(/^#\s*/, '').trim();
        }
      }
      
      // Fallback to first substantial comment
      for (const line of lines) {
        if (line.startsWith('#') && line.length > 10) {
          return line.replace(/^#\s*/, '').trim();
        }
      }
      
      return 'No description available';
    } catch {
      return 'Could not read file';
    }
  }
}

// Run the mapper
const mapper = new MigrationMapper();
mapper.generateMapping().catch(error => {
  console.error('❌ Mapping generation failed:', error.message);
  process.exit(1);
});