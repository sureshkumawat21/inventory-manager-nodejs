// Electron Forge Configuration for Inventory Manager Pro
// Professional packaging configuration with NSIS installer support

const path = require('path');

module.exports = {
  packagerConfig: {
    name: 'Inventory Manager Pro',
    executableName: 'InventoryManagerPro',
    icon: './assets/icon',
    appBundleId: 'com.raghukumawat.inventorymanagerpro',
    appVersion: process.env.npm_package_version || '1.1.0',
    appCopyright: 'Copyright © 2024 Raghu Kumawat',
    win32metadata: {
      CompanyName: 'Raghu Kumawat',
      FileDescription: 'Professional Facebook automation and social media management tool',
      ProductName: 'Inventory Manager Pro',
      InternalName: 'InventoryManagerPro',
      OriginalFilename: 'InventoryManagerPro.exe',
      RequestedExecutionLevel: 'asInvoker'
    },
    ignore: [
      /^\/\.vscode/,
      /^\/\.git/,
      /^\/\.gitignore/,
      /^\/\.editorconfig/,
      /^\/README\.md/,
      /^\/docs/,
      /^\/test/,
      /^\/coverage/,
      /^\/\.nyc_output/,
      /^\/\.cache/,
      /node_modules\/.*\/test/,
      /node_modules\/.*\/tests/,
      /node_modules\/.*\/\.git/,
      /\.map$/
    ],
    extraResource: [
      './assets'
    ]
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        name: 'InventoryManagerPro',
        setupExe: 'InventoryManagerPro-Setup.exe',
        setupIcon: './assets/icon.ico',
        loadingGif: './assets/loading.gif',
        iconUrl: 'https://inventorymanager.pro/icon.ico',
        setupMsi: 'InventoryManagerPro-Setup.msi',
        certificateFile: process.env.CERTIFICATE_FILE,
        certificatePassword: process.env.CERTIFICATE_PASSWORD,
        signWithParams: process.env.SIGN_PARAMS || '/a /f "certificate.p12" /p "password" /fd sha256 /tr "http://timestamp.digicert.com" /td sha256',
        remoteReleases: 'https://github.com/raghukumawat/inventory-manager-pro'
      }
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin', 'linux']
    },
    {
      name: '@electron-forge/maker-deb',
      config: {
        maintainer: 'Raghu Kumawat',
        homepage: 'https://inventorymanager.pro'
      }
    },
    {
      name: '@electron-forge/maker-rpm',
      config: {
        maintainer: 'Raghu Kumawat',
        homepage: 'https://inventorymanager.pro'
      }
    }
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {}
    }
  ],
  publishers: [
    {
      name: '@electron-forge/publisher-github',
      config: {
        repository: {
          owner: 'raghukumawat',
          name: 'inventory-manager-pro'
        },
        prerelease: false,
        draft: true
      }
    }
  ],
  buildIdentifier: process.env.IS_BETA ? 'beta' : 'prod'
};