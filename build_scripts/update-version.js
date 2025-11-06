#!/usr/bin/env node
// Version Management Script for Inventory Manager Pro
// Automatically updates version.json with build information

import fs from 'fs-extra';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class VersionManager {
  constructor() {
    this.rootDir = path.join(__dirname, '..');
    this.versionFile = path.join(this.rootDir, 'version.json');
    this.packageFile = path.join(this.rootDir, 'package.json');
  }

  /**
   * Update version.json with current build information
   */
  async updateVersionFile(options = {}) {
    try {
      console.log('📝 Updating version.json...');

      // Read current package.json
      const packageData = await fs.readJson(this.packageFile);
      const currentVersion = packageData.version;

      // Read existing version.json or create new one
      let versionData = {};
      if (await fs.pathExists(this.versionFile)) {
        versionData = await fs.readJson(this.versionFile);
      }

      // Update version information
      const updatedVersionData = {
        ...versionData,
        version: currentVersion,
        releaseDate: new Date().toISOString(),
        downloadUrl: options.downloadUrl || this.generateDownloadUrl(currentVersion),
        releaseNotes: options.releaseNotes || this.generateReleaseNotesUrl(currentVersion),
        ...options
      };

      // Calculate checksums if build files exist
      await this.updateChecksums(updatedVersionData);

      // Write updated version.json
      await fs.writeJson(this.versionFile, updatedVersionData, { spaces: 2 });

      console.log(`✅ Version file updated: v${currentVersion}`);
      return updatedVersionData;

    } catch (error) {
      console.error('❌ Failed to update version file:', error);
      throw error;
    }
  }

  /**
   * Calculate and update file checksums
   */
  async updateChecksums(versionData) {
    const distDir = path.join(this.rootDir, 'dist');
    
    if (!await fs.pathExists(distDir)) {
      console.log('⚠️ Dist directory not found, skipping checksum calculation');
      return;
    }

    try {
      const files = await fs.readdir(distDir);
      const setupFile = files.find(f => f.includes('Setup.exe'));
      const portableFile = files.find(f => f.includes('portable'));

      if (setupFile) {
        const setupPath = path.join(distDir, setupFile);
        const setupStats = await fs.stat(setupPath);
        const setupChecksum = await this.calculateChecksum(setupPath);

        versionData.checksums = {
          sha256: setupChecksum.sha256,
          md5: setupChecksum.md5
        };

        versionData.updateSize = setupStats.size;

        // Update platform-specific information
        if (versionData.platforms && versionData.platforms.win32) {
          if (setupFile.includes('x64')) {
            versionData.platforms.win32.x64.size = setupStats.size;
            versionData.platforms.win32.x64.checksum = setupChecksum.sha256;
          } else if (setupFile.includes('ia32')) {
            versionData.platforms.win32.ia32.size = setupStats.size;
            versionData.platforms.win32.ia32.checksum = setupChecksum.sha256;
          }
        }

        console.log(`📊 Checksums calculated for ${setupFile}`);
      }

    } catch (error) {
      console.warn('⚠️ Failed to calculate checksums:', error.message);
    }
  }

  /**
   * Calculate file checksum
   */
  async calculateChecksum(filePath) {
    const fileBuffer = await fs.readFile(filePath);
    
    return {
      sha256: crypto.createHash('sha256').update(fileBuffer).digest('hex'),
      md5: crypto.createHash('md5').update(fileBuffer).digest('hex')
    };
  }

  /**
   * Generate download URL for version
   */
  generateDownloadUrl(version) {
    return `https://github.com/raghukumawat/inventory-manager-pro/releases/download/v${version}/InventoryManagerPro-${version}-Setup.exe`;
  }

  /**
   * Generate release notes URL
   */
  generateReleaseNotesUrl(version) {
    return `https://github.com/raghukumawat/inventory-manager-pro/releases/tag/v${version}`;
  }

  /**
   * Increment version number
   */
  async incrementVersion(type = 'patch') {
    try {
      const packageData = await fs.readJson(this.packageFile);
      const currentVersion = packageData.version;
      const versionParts = currentVersion.split('.').map(Number);

      switch (type) {
        case 'major':
          versionParts[0]++;
          versionParts[1] = 0;
          versionParts[2] = 0;
          break;
        case 'minor':
          versionParts[1]++;
          versionParts[2] = 0;
          break;
        case 'patch':
        default:
          versionParts[2]++;
          break;
      }

      const newVersion = versionParts.join('.');
      packageData.version = newVersion;

      await fs.writeJson(this.packageFile, packageData, { spaces: 2 });

      console.log(`🔢 Version incremented: ${currentVersion} → ${newVersion}`);
      return newVersion;

    } catch (error) {
      console.error('❌ Failed to increment version:', error);
      throw error;
    }
  }

  /**
   * Create release changelog
   */
  async createChangelog(changes) {
    const changelogPath = path.join(this.rootDir, 'CHANGELOG.md');
    const packageData = await fs.readJson(this.packageFile);
    const version = packageData.version;
    const date = new Date().toISOString().split('T')[0];

    const changelogEntry = `
## [${version}] - ${date}

${changes.map(change => `- ${change}`).join('\n')}
`;

    let existingChangelog = '';
    if (await fs.pathExists(changelogPath)) {
      existingChangelog = await fs.readFile(changelogPath, 'utf8');
    } else {
      existingChangelog = '# Changelog\n\nAll notable changes to Inventory Manager Pro will be documented in this file.\n';
    }

    const updatedChangelog = existingChangelog.replace(
      '# Changelog\n\nAll notable changes to Inventory Manager Pro will be documented in this file.\n',
      `# Changelog\n\nAll notable changes to Inventory Manager Pro will be documented in this file.\n${changelogEntry}`
    );

    await fs.writeFile(changelogPath, updatedChangelog);
    console.log(`📝 Changelog updated for v${version}`);

    return changelogEntry;
  }
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const versionManager = new VersionManager();
  const command = process.argv[2];
  const options = {};

  // Parse command line arguments
  for (let i = 3; i < process.argv.length; i += 2) {
    const key = process.argv[i]?.replace('--', '');
    const value = process.argv[i + 1];
    if (key && value) {
      options[key] = value;
    }
  }

  switch (command) {
    case 'update':
      versionManager.updateVersionFile(options)
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
      break;
    case 'increment':
      const type = options.type || 'patch';
      versionManager.incrementVersion(type)
        .then(() => versionManager.updateVersionFile(options))
        .then(() => process.exit(0))
        .catch(() => process.exit(1));
      break;
    default:
      console.log('Usage: node update-version.js [update|increment] [options]');
      console.log('Options:');
      console.log('  --type [major|minor|patch]  Version increment type');
      console.log('  --downloadUrl <url>         Custom download URL');
      console.log('  --releaseNotes <url>        Custom release notes URL');
      process.exit(1);
  }
}

export { VersionManager };