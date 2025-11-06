#!/usr/bin/env node
// Quick validation script for Electron scheme fixes
const fs = require('fs');
const path = require('path');

console.log('🔍 Validating Electron Scheme Fixes...\n');

const checks = [
  {
    name: 'Protocol Registration in main.cjs',
    check: () => {
      const mainContent = fs.readFileSync('main.cjs', 'utf8');
      return mainContent.includes('registerSchemesAsPrivileged') && 
             mainContent.includes('scheme: \'electron\'');
    }
  },
  {
    name: 'Dynamic Imports in main.cjs',
    check: () => {
      const mainContent = fs.readFileSync('main.cjs', 'utf8');
      return mainContent.includes('await import(') && 
             mainContent.includes('autoUpdaterService') &&
             mainContent.includes('licenseManager');
    }
  },
  {
    name: 'Protocol Handler in main.cjs',
    check: () => {
      const mainContent = fs.readFileSync('main.cjs', 'utf8');
      return mainContent.includes('protocol.handle(\'electron\'');
    }
  },
  {
    name: 'UPDATE_MANAGER.js Dynamic Wrapper',
    check: () => {
      const updateContent = fs.readFileSync('UPDATE_MANAGER.js', 'utf8');
      return updateContent.includes('initializeUpdater') && 
             updateContent.includes('await import(');
    }
  },
  {
    name: 'LICENSE_MANAGER.js Dynamic Wrapper',
    check: () => {
      const licenseContent = fs.readFileSync('LICENSE_MANAGER.js', 'utf8');
      return licenseContent.includes('initializeLicense') && 
             licenseContent.includes('await import(');
    }
  },
  {
    name: 'LOG_MANAGER.js Dynamic Wrapper',
    check: () => {
      const logContent = fs.readFileSync('LOG_MANAGER.js', 'utf8');
      return logContent.includes('initializeLogger') && 
             logContent.includes('await import(');
    }
  },
  {
    name: 'No Static ESM Imports in Manager Files',
    check: () => {
      const updateContent = fs.readFileSync('UPDATE_MANAGER.js', 'utf8');
      const licenseContent = fs.readFileSync('LICENSE_MANAGER.js', 'utf8');
      const logContent = fs.readFileSync('LOG_MANAGER.js', 'utf8');
      
      return !updateContent.includes('import {') &&
             !licenseContent.includes('import {') &&
             !logContent.includes('import {');
    }
  }
];

let passed = 0;
let failed = 0;

checks.forEach(check => {
  try {
    if (check.check()) {
      console.log(`✅ ${check.name}`);
      passed++;
    } else {
      console.log(`❌ ${check.name}`);
      failed++;
    }
  } catch (error) {
    console.log(`❌ ${check.name} - Error: ${error.message}`);
    failed++;
  }
});

console.log(`\n📊 Validation Results:`);
console.log(`   ✅ Passed: ${passed}`);
console.log(`   ❌ Failed: ${failed}`);
console.log(`   📈 Success Rate: ${Math.round((passed / (passed + failed)) * 100)}%`);

if (failed === 0) {
  console.log('\n🎉 All fixes validated successfully!');
  console.log('🚀 Ready to test with: npm start');
} else {
  console.log('\n⚠️  Some fixes need attention. Please review the failed checks.');
}

process.exit(failed > 0 ? 1 : 0);