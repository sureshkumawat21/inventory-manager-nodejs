#!/usr/bin/env node
// Release Management Script for Inventory Manager Pro
// Handles version bumping, changelog generation, and release preparation

import fs from 'fs-extra';
import path from 'path';
import { execSync } from 'child_process';
import { VersionManager } from './update-version.js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class ReleaseManager {
  constructor() {
    this.rootDir = path.join(__dirname, '..');
    this.versionManager = new VersionManager();
  }

  /**
   * Create a new release
   */
  async createRelease(type = 'patch', changelog = []) {
    try {
      console.log('🚀 Starting release process...');

      // Increment version
      const newVersion = await this.versionManager.incrementVersion(type);
      console.log(`📈 Version incremented to: ${newVersion}`);

      // Generate changelog
      if (changelog.length > 0) {
        await this.versionManager.createChangelog(changelog);
        console.log('📝 Changelog updated');
      }

      // Update version.json
      await this.versionManager.updateVersionFile({
        changelog: changelog
      });
      console.log('📄 Version file updated');

      // Commit changes
      await this.commitChanges(newVersion);

      // Create git tag
      await this.createGitTag(newVersion);

      // Build release
      await this.buildRelease();

      // Update version.json with build artifacts
      await this.updateVersionWithArtifacts();

      console.log(`✅ Release ${newVersion} created successfully!`);
      console.log('📦 Build artifacts are ready in dist/ directory');
      console.log('🏷️ Git tag created - push with: git push origin --tags');

      return {
        success: true,
        version: newVersion,
        artifacts: await this.getArtifacts()
      };

    } catch (error) {
      console.error('❌ Release creation failed:', error);
      throw error;
    }
  }

  /**
   * Commit version changes
   */
  async commitChanges(version) {
    try {
      execSync('git add package.json version.json CHANGELOG.md', { cwd: this.rootDir });
      execSync(`git commit -m "chore: release v${version}"`, { cwd: this.rootDir });
      console.log(`📝 Changes committed for v${version}`);
    } catch (error) {
      console.warn('⚠️ Git commit failed (may already be committed):', error.message);
    }
  }

  /**
   * Create git tag
   */
  async createGitTag(version) {
    try {
      execSync(`git tag -a v${version} -m "Release v${version}"`, { cwd: this.rootDir });
      console.log(`🏷️ Git tag v${version} created`);
    } catch (error) {
      console.warn('⚠️ Git tag creation failed (may already exist):', error.message);
    }
  }

  /**
   * Build release artifacts
   */
  async buildRelease() {
    try {
      console.log('🔨 Building release artifacts...');
      
      // Clean previous builds
      const distDir = path.join(this.rootDir, 'dist');
      if (await fs.pathExists(distDir)) {
        await fs.remove(distDir);
      }

      // Install dependencies
      execSync('npm ci', { cwd: this.rootDir, stdio: 'inherit' });

      // Run tests
      execSync('npm test', { cwd: this.rootDir, stdio: 'inherit' });

      // Build application
      execSync('npm run build:prod', { cwd: this.rootDir, stdio: 'inherit' });

      console.log('✅ Build completed successfully');

    } catch (error) {
      console.error('❌ Build failed:', error);
      throw error;
    }
  }

  /**
   * Update version.json with build artifact information
   */
  async updateVersionWithArtifacts() {
    try {
      const artifacts = await this.getArtifacts();
      
      if (artifacts.length > 0) {
        const setupFile = artifacts.find(a => a.name.includes('Setup.exe'));
        
        if (setupFile) {
          await this.versionManager.updateVersionFile({
            updateSize: setupFile.size,
            checksums: {
              sha256: await this.calculateChecksum(setupFile.path, 'sha256'),
              md5: await this.calculateChecksum(setupFile.path, 'md5')
            }
          });
          
          console.log('📊 Version file updated with artifact checksums');
        }
      }

    } catch (error) {
      console.warn('⚠️ Failed to update version with artifacts:', error.message);
    }
  }

  /**
   * Get build artifacts
   */
  async getArtifacts() {
    try {
      const distDir = path.join(this.rootDir, 'dist');
      
      if (!await fs.pathExists(distDir)) {
        return [];
      }

      const files = await fs.readdir(distDir);
      const artifacts = [];

      for (const file of files) {
        const filePath = path.join(distDir, file);
        const stats = await fs.stat(filePath);
        
        if (stats.isFile()) {
          artifacts.push({
            name: file,
            path: filePath,
            size: stats.size,
            sizeFormatted: this.formatFileSize(stats.size)
          });
        }
      }

      return artifacts;

    } catch (error) {
      console.error('❌ Failed to get artifacts:', error);
      return [];
    }
  }

  /**
   * Calculate file checksum
   */
  async calculateChecksum(filePath, algorithm = 'sha256') {
    try {
      const crypto = require('crypto');
      const fileBuffer = await fs.readFile(filePath);
      return crypto.createHash(algorithm).update(fileBuffer).digest('hex');
    } catch (error) {
      console.error(`❌ Checksum calculation failed: ${error.message}`);
      return 'unknown';
    }
  }

  /**
   * Format file size for display
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Prepare release notes
   */
  async prepareReleaseNotes(version, changelog) {
    const releaseNotes = `# Release v${version}

## What's New

${changelog.map(item => `- ${item}`).join('\n')}

## Download

- **Windows Installer**: [InventoryManagerPro-${version}-Setup.exe](https://github.com/raghukumawat/inventory-manager-pro/releases/download/v${version}/InventoryManagerPro-${version}-Setup.exe)
- **Windows Portable**: [InventoryManagerPro-${version}-portable.exe](https://github.com/raghukumawat/inventory-manager-pro/releases/download/v${version}/InventoryManagerPro-${version}-portable.exe)

## System Requirements

- Windows 10 or later (64-bit recommended)
- 4GB RAM minimum (8GB recommended)
- 2GB available disk space
- Internet connection for updates and license validation

## Installation

1. Download the installer for your platform
2. Run the installer and follow the setup wizard
3. Launch Inventory Manager Pro from Start Menu or Desktop
4. Complete the initial setup and license activation

## Support

- 📧 Email: support@inventorymanager.pro
- 🌐 Website: https://inventorymanager.pro
- 📚 Documentation: https://docs.inventorymanager.pro

---

**Full Changelog**: https://github.com/raghukumawat/inventory-manager-pro/compare/v${this.getPreviousVersion(version)}...v${version}
`;

    const releaseNotesPath = path.join(this.rootDir, `release-notes-v${version}.md`);
    await fs.writeFile(releaseNotesPath, releaseNotes);
    
    console.log(`📄 Release notes created: ${releaseNotesPath}`);
    return releaseNotesPath;
  }

  /**
   * Get previous version for changelog comparison
   */
  getPreviousVersion(currentVersion) {
    const parts = currentVersion.split('.').map(Number);
    
    if (parts[2] > 0) {
      parts[2]--;
    } else if (parts[1] > 0) {
      parts[1]--;
      parts[2] = 9;
    } else if (parts[0] > 0) {
      parts[0]--;
      parts[1] = 9;
      parts[2] = 9;
    }
    
    return parts.join('.');
  }

  /**
   * Validate release readiness
   */
  async validateRelease() {
    const issues = [];

    // Check if git is clean
    try {
      const status = execSync('git status --porcelain', { cwd: this.rootDir, encoding: 'utf8' });
      if (status.trim()) {
        issues.push('Git working directory is not clean');
      }
    } catch (error) {
      issues.push('Git status check failed');
    }

    // Check if tests pass
    try {
      execSync('npm test', { cwd: this.rootDir, stdio: 'pipe' });
    } catch (error) {
      issues.push('Tests are failing');
    }

    // Check if package.json is valid
    try {
      const packageData = await fs.readJson(path.join(this.rootDir, 'package.json'));
      if (!packageData.version) {
        issues.push('Package.json missing version');
      }
    } catch (error) {
      issues.push('Package.json is invalid');
    }

    return {
      ready: issues.length === 0,
      issues: issues
    };
  }
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const releaseManager = new ReleaseManager();
  const command = process.argv[2];

  switch (command) {
    case 'create':
      const type = process.argv[3] || 'patch';
      const changelog = process.argv.slice(4);
      
      releaseManager.validateRelease()
        .then(validation => {
          if (!validation.ready) {
            console.error('❌ Release validation failed:');
            validation.issues.forEach(issue => console.error(`  - ${issue}`));
            process.exit(1);
          }
          return releaseManager.createRelease(type, changelog);
        })
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
      break;

    case 'validate':
      releaseManager.validateRelease()
        .then(validation => {
          if (validation.ready) {
            console.log('✅ Release validation passed');
            process.exit(0);
          } else {
            console.error('❌ Release validation failed:');
            validation.issues.forEach(issue => console.error(`  - ${issue}`));
            process.exit(1);
          }
        });
      break;

    case 'artifacts':
      releaseManager.getArtifacts()
        .then(artifacts => {
          console.log('📦 Build Artifacts:');
          artifacts.forEach(artifact => {
            console.log(`  - ${artifact.name} (${artifact.sizeFormatted})`);
          });
        });
      break;

    default:
      console.log('Usage: node release.js [create|validate|artifacts] [options]');
      console.log('');
      console.log('Commands:');
      console.log('  create [patch|minor|major] [changelog...]  Create a new release');
      console.log('  validate                                   Validate release readiness');
      console.log('  artifacts                                  List build artifacts');
      console.log('');
      console.log('Examples:');
      console.log('  node release.js create patch "Fixed login bug" "Added new feature"');
      console.log('  node release.js create minor "Major UI update"');
      console.log('  node release.js validate');
      process.exit(1);
  }
}

export { ReleaseManager };