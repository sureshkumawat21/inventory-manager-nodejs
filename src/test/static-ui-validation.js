// Static UI Validation
// Validates UI components and IPC setup without launching Electron

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class StaticUIValidator {
    constructor() {
        this.validationResults = [];
        this.uiComponents = [];
        this.ipcChannels = [];
        this.errors = [];
    }

    async runValidation() {
        console.log('🔍 Starting Static UI Validation...\n');
        
        try {
            // Validate file structure
            await this.validateFileStructure();
            
            // Validate preload script
            await this.validatePreloadScript();
            
            // Validate main process IPC handlers
            await this.validateMainProcessIPC();
            
            // Validate UI event binding
            await this.validateUIEventBinding();
            
            // Validate HTML structure
            await this.validateHTMLStructure();
            
            // Validate CSS and styling
            await this.validateCSSAndStyling();
            
            // Generate report
            this.generateReport();
            
        } catch (error) {
            console.error('❌ Validation failed:', error);
            this.addResult('Static Validation', false, `Validation failed: ${error.message}`);
        }
        
        return this.getOverallResult();
    }

    async validateFileStructure() {
        console.log('📁 Validating file structure...');
        
        const requiredFiles = [
            'src/ui/preload.js',
            'src/ui/app.js',
            'src/ui/index.html',
            'src/ui/styles.css',
            'src/ui/split-view.css',
            'src/main.js',
            'main.cjs',
            'src/services/ServiceManager.js',
            'src/ui/UIManager.js'
        ];
        
        for (const file of requiredFiles) {
            const filePath = path.join(__dirname, '../../', file);
            if (fs.existsSync(filePath)) {
                this.addResult(`File Structure: ${file}`, true, 'File exists');
            } else {
                this.addResult(`File Structure: ${file}`, false, 'File missing');
            }
        }
    }

    async validatePreloadScript() {
        console.log('🔧 Validating preload script...');
        
        try {
            const preloadPath = path.join(__dirname, '../ui/preload.js');
            const preloadContent = fs.readFileSync(preloadPath, 'utf8');
            
            // Check for contextBridge
            if (preloadContent.includes('contextBridge.exposeInMainWorld')) {
                this.addResult('Preload: ContextBridge', true, 'ContextBridge exposure found');
            } else {
                this.addResult('Preload: ContextBridge', false, 'ContextBridge exposure missing');
            }
            
            // Check for debug logging
            if (preloadContent.includes('debugIPC')) {
                this.addResult('Preload: Debug Logging', true, 'Debug logging function found');
            } else {
                this.addResult('Preload: Debug Logging', false, 'Debug logging function missing');
            }
            
            // Check for service exposures
            const services = ['accounts', 'pages', 'media', 'scheduler', 'settings', 'logs'];
            services.forEach(service => {
                if (preloadContent.includes(`${service}:`)) {
                    this.addResult(`Preload Service: ${service}`, true, 'Service exposed');
                } else {
                    this.addResult(`Preload Service: ${service}`, false, 'Service not exposed');
                }
            });
            
            // Check for IPC method coverage
            const ipcMethods = ['create', 'update', 'delete', 'getAll', 'getById', 'search'];
            let methodCount = 0;
            ipcMethods.forEach(method => {
                if (preloadContent.includes(method)) {
                    methodCount++;
                }
            });
            
            this.addResult('Preload: IPC Methods', methodCount >= 4, 
                `${methodCount}/${ipcMethods.length} IPC methods found`);
            
        } catch (error) {
            this.addResult('Preload Script Validation', false, error.message);
        }
    }

    async validateMainProcessIPC() {
        console.log('📡 Validating main process IPC handlers...');
        
        try {
            const mainPath = path.join(__dirname, '../main.js');
            const mainContent = fs.readFileSync(mainPath, 'utf8');
            
            // Check for IPC handler setup
            if (mainContent.includes('ipcMain.handle')) {
                this.addResult('Main: IPC Handlers', true, 'IPC handlers found');
            } else {
                this.addResult('Main: IPC Handlers', false, 'IPC handlers missing');
            }
            
            // Check for specific IPC channels
            const expectedChannels = [
                'db-get-accounts',
                'db-add-account',
                'db-update-account',
                'db-delete-account',
                'scheduler-schedule-post',
                'media-upload'
            ];
            
            expectedChannels.forEach(channel => {
                if (mainContent.includes(`'${channel}'`)) {
                    this.addResult(`IPC Channel: ${channel}`, true, 'Handler found');
                    this.ipcChannels.push({ channel, status: 'active' });
                } else {
                    this.addResult(`IPC Channel: ${channel}`, false, 'Handler missing');
                    this.ipcChannels.push({ channel, status: 'missing' });
                }
            });
            
            // Check for debug logging in IPC
            if (mainContent.includes('console.log') && mainContent.includes('IPC')) {
                this.addResult('Main: IPC Debug Logging', true, 'IPC debug logging found');
            } else {
                this.addResult('Main: IPC Debug Logging', false, 'IPC debug logging missing');
            }
            
        } catch (error) {
            this.addResult('Main Process IPC Validation', false, error.message);
        }
    }

    async validateUIEventBinding() {
        console.log('🖱️ Validating UI event binding...');
        
        try {
            const appPath = path.join(__dirname, '../ui/app.js');
            const appContent = fs.readFileSync(appPath, 'utf8');
            
            // Check for event listener setup methods
            const setupMethods = [
                'setupLegacyEventListeners',
                'setupFormEventListeners', 
                'setupModalEventListeners',
                'setupIPCEventListeners'
            ];
            
            setupMethods.forEach(method => {
                if (appContent.includes(method)) {
                    this.addResult(`Event Setup: ${method}`, true, 'Setup method found');
                } else {
                    this.addResult(`Event Setup: ${method}`, false, 'Setup method missing');
                }
            });
            
            // Check for button event binding
            const buttons = [
                'add-account-btn',
                'add-page-btn',
                'edit-btn',
                'delete-btn',
                'refresh-btn',
                'run-task-btn'
            ];
            
            buttons.forEach(buttonId => {
                if (appContent.includes(`'${buttonId}'`) || appContent.includes(`"${buttonId}"`)) {
                    this.addResult(`Button Binding: ${buttonId}`, true, 'Button binding found');
                    this.uiComponents.push({ id: buttonId, status: 'functional' });
                } else {
                    this.addResult(`Button Binding: ${buttonId}`, false, 'Button binding missing');
                    this.uiComponents.push({ id: buttonId, status: 'non-responsive' });
                }
            });
            
            // Check for form handlers
            const formHandlers = [
                'handleAddAccount',
                'handleAddPage',
                'handleRunTask',
                'handleCreatePost'
            ];
            
            formHandlers.forEach(handler => {
                if (appContent.includes(handler)) {
                    this.addResult(`Form Handler: ${handler}`, true, 'Form handler found');
                } else {
                    this.addResult(`Form Handler: ${handler}`, false, 'Form handler missing');
                }
            });
            
            // Check for visual feedback methods
            const feedbackMethods = ['showLoading', 'hideLoading', 'showSuccess', 'showError'];
            let feedbackCount = 0;
            feedbackMethods.forEach(method => {
                if (appContent.includes(method)) {
                    feedbackCount++;
                }
            });
            
            this.addResult('Visual Feedback', feedbackCount >= 3, 
                `${feedbackCount}/${feedbackMethods.length} feedback methods found`);
            
        } catch (error) {
            this.addResult('UI Event Binding Validation', false, error.message);
        }
    }

    async validateHTMLStructure() {
        console.log('📄 Validating HTML structure...');
        
        try {
            const htmlPath = path.join(__dirname, '../ui/index.html');
            const htmlContent = fs.readFileSync(htmlPath, 'utf8');
            
            // Check for required UI elements
            const requiredElements = [
                'add-account-btn',
                'add-page-btn',
                'edit-btn',
                'delete-btn',
                'refresh-btn',
                'run-task-btn',
                'split-view-toggle',
                'unified-view',
                'split-view'
            ];
            
            requiredElements.forEach(elementId => {
                if (htmlContent.includes(`id="${elementId}"`)) {
                    this.addResult(`HTML Element: ${elementId}`, true, 'Element found');
                } else {
                    this.addResult(`HTML Element: ${elementId}`, false, 'Element missing');
                }
            });
            
            // Check for modal structures
            const modals = [
                'add-account-modal',
                'add-page-modal',
                'task-modal',
                'media-preview-modal'
            ];
            
            modals.forEach(modalId => {
                if (htmlContent.includes(`id="${modalId}"`)) {
                    this.addResult(`Modal: ${modalId}`, true, 'Modal found');
                } else {
                    this.addResult(`Modal: ${modalId}`, false, 'Modal missing');
                }
            });
            
            // Check for form structures
            const forms = [
                'add-account-form',
                'add-page-form',
                'task-form'
            ];
            
            forms.forEach(formId => {
                if (htmlContent.includes(`id="${formId}"`)) {
                    this.addResult(`Form: ${formId}`, true, 'Form found');
                } else {
                    this.addResult(`Form: ${formId}`, false, 'Form missing');
                }
            });
            
            // Check for script loading
            if (htmlContent.includes('app.js')) {
                this.addResult('HTML: Script Loading', true, 'App script loaded');
            } else {
                this.addResult('HTML: Script Loading', false, 'App script not loaded');
            }
            
        } catch (error) {
            this.addResult('HTML Structure Validation', false, error.message);
        }
    }

    async validateCSSAndStyling() {
        console.log('🎨 Validating CSS and styling...');
        
        try {
            // Check main CSS file
            const cssPath = path.join(__dirname, '../ui/styles.css');
            if (fs.existsSync(cssPath)) {
                this.addResult('CSS: Main Stylesheet', true, 'Main CSS file exists');
            } else {
                this.addResult('CSS: Main Stylesheet', false, 'Main CSS file missing');
            }
            
            // Check split view CSS
            const splitCssPath = path.join(__dirname, '../ui/split-view.css');
            if (fs.existsSync(splitCssPath)) {
                this.addResult('CSS: Split View Stylesheet', true, 'Split view CSS exists');
                
                // Check split view CSS content
                const splitCssContent = fs.readFileSync(splitCssPath, 'utf8');
                const cssClasses = [
                    'split-layout',
                    'split-panel',
                    'view-container',
                    'loading-overlay'
                ];
                
                cssClasses.forEach(cssClass => {
                    if (splitCssContent.includes(cssClass)) {
                        this.addResult(`CSS Class: ${cssClass}`, true, 'CSS class found');
                    } else {
                        this.addResult(`CSS Class: ${cssClass}`, false, 'CSS class missing');
                    }
                });
                
            } else {
                this.addResult('CSS: Split View Stylesheet', false, 'Split view CSS missing');
            }
            
            // Check HTML CSS inclusion
            const htmlPath = path.join(__dirname, '../ui/index.html');
            const htmlContent = fs.readFileSync(htmlPath, 'utf8');
            
            if (htmlContent.includes('split-view.css')) {
                this.addResult('CSS: Split View Inclusion', true, 'Split view CSS included in HTML');
            } else {
                this.addResult('CSS: Split View Inclusion', false, 'Split view CSS not included in HTML');
            }
            
        } catch (error) {
            this.addResult('CSS Validation', false, error.message);
        }
    }

    generateReport() {
        console.log('\n📊 Generating Static UI Validation Report...');
        
        const report = {
            timestamp: new Date().toISOString(),
            summary: this.getValidationSummary(),
            uiComponents: this.getUIComponentsReport(),
            ipcChannels: this.getIPCChannelsReport(),
            recommendations: this.getRecommendations(),
            detailedResults: this.validationResults
        };

        // Write report to file
        const reportPath = path.join(__dirname, '../../STATIC_UI_VALIDATION_REPORT.md');
        const reportContent = this.formatReportAsMarkdown(report);
        
        fs.writeFileSync(reportPath, reportContent);
        console.log(`📄 Report saved to: ${reportPath}`);
        
        // Print summary to console
        this.printSummary(report);
        
        return report;
    }

    getValidationSummary() {
        const passed = this.validationResults.filter(r => r.success).length;
        const total = this.validationResults.length;
        const successRate = total > 0 ? (passed / total * 100).toFixed(1) : 0;
        
        return {
            totalTests: total,
            passed: passed,
            failed: total - passed,
            successRate: parseFloat(successRate),
            functionalComponents: this.uiComponents.filter(c => c.status === 'functional').length,
            nonResponsiveComponents: this.uiComponents.filter(c => c.status === 'non-responsive').length,
            activeIPCChannels: this.ipcChannels.filter(c => c.status === 'active').length,
            missingIPCChannels: this.ipcChannels.filter(c => c.status === 'missing').length
        };
    }

    getUIComponentsReport() {
        return {
            tested: this.uiComponents.length,
            functional: this.uiComponents.filter(c => c.status === 'functional'),
            nonResponsive: this.uiComponents.filter(c => c.status === 'non-responsive')
        };
    }

    getIPCChannelsReport() {
        return {
            total: this.ipcChannels.length,
            active: this.ipcChannels.filter(c => c.status === 'active'),
            missing: this.ipcChannels.filter(c => c.status === 'missing')
        };
    }

    getRecommendations() {
        const recommendations = [];
        const summary = this.getValidationSummary();
        
        if (summary.nonResponsiveComponents > 0) {
            recommendations.push(`Fix ${summary.nonResponsiveComponents} non-responsive UI components`);
        }
        
        if (summary.missingIPCChannels > 0) {
            recommendations.push(`Add ${summary.missingIPCChannels} missing IPC channel handlers`);
        }
        
        if (summary.successRate < 80) {
            recommendations.push('Overall success rate is below 80% - comprehensive review needed');
        } else if (summary.successRate < 95) {
            recommendations.push('Good success rate but some issues remain - minor fixes needed');
        } else {
            recommendations.push('Excellent success rate - static validation passed');
        }
        
        return recommendations;
    }

    formatReportAsMarkdown(report) {
        return `# Static UI Validation Report

## 📊 Summary
- **Timestamp:** ${report.timestamp}
- **Success Rate:** ${report.summary.successRate}%
- **Tests Passed:** ${report.summary.passed}/${report.summary.totalTests}

## 🖱️ UI Components Analysis
- **Total Tested:** ${report.uiComponents.tested}
- **Functional:** ${report.summary.functionalComponents}
- **Non-Responsive:** ${report.summary.nonResponsiveComponents}

### Functional Components
${report.uiComponents.functional.map(c => `- ✅ ${c.id}`).join('\n')}

### Non-Responsive Components  
${report.uiComponents.nonResponsive.map(c => `- ❌ ${c.id}`).join('\n')}

## 📡 IPC Channels Analysis
- **Total Channels:** ${report.ipcChannels.total}
- **Active:** ${report.summary.activeIPCChannels}
- **Missing:** ${report.summary.missingIPCChannels}

### Active Channels
${report.ipcChannels.active.map(c => `- ✅ ${c.channel}`).join('\n')}

### Missing Channels
${report.ipcChannels.missing.map(c => `- ❌ ${c.channel}`).join('\n')}

## 💡 Recommendations
${report.recommendations.map(r => `- ${r}`).join('\n')}

## 📝 Detailed Test Results
${report.detailedResults.map(r => `- ${r.success ? '✅' : '❌'} ${r.test}: ${r.details}`).join('\n')}
`;
    }

    printSummary(report) {
        console.log('\n' + '='.repeat(70));
        console.log('📊 STATIC UI VALIDATION SUMMARY');
        console.log('='.repeat(70));
        console.log(`Success Rate: ${report.summary.successRate}%`);
        console.log(`Tests Passed: ${report.summary.passed}/${report.summary.totalTests}`);
        console.log(`Functional UI Components: ${report.summary.functionalComponents}/${report.uiComponents.tested}`);
        console.log(`Active IPC Channels: ${report.summary.activeIPCChannels}/${report.ipcChannels.total}`);
        console.log('='.repeat(70));
        
        if (report.summary.successRate >= 95) {
            console.log('🎉 EXCELLENT - Static validation passed with flying colors!');
        } else if (report.summary.successRate >= 80) {
            console.log('✅ GOOD - Static validation mostly successful');
        } else if (report.summary.successRate >= 60) {
            console.log('⚠️ FAIR - Static validation shows some issues');
        } else {
            console.log('❌ POOR - Static validation reveals major problems');
        }
    }

    addResult(testName, success, details) {
        this.validationResults.push({
            test: testName,
            success,
            details,
            timestamp: new Date().toISOString()
        });
        
        const status = success ? '✅' : '❌';
        console.log(`${status} ${testName}: ${details}`);
    }

    getOverallResult() {
        const passed = this.validationResults.filter(r => r.success).length;
        const total = this.validationResults.length;
        const successRate = total > 0 ? (passed / total * 100) : 0;
        
        return {
            success: successRate >= 75,
            passed,
            total,
            successRate,
            functionalComponents: this.uiComponents.filter(c => c.status === 'functional').length,
            totalComponents: this.uiComponents.length,
            activeChannels: this.ipcChannels.filter(c => c.status === 'active').length,
            totalChannels: this.ipcChannels.length,
            details: `${passed}/${total} tests passed (${successRate.toFixed(1)}%)`
        };
    }
}

// Run validation if this file is executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const validator = new StaticUIValidator();
    validator.runValidation()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 Static UI Validation PASSED!');
                process.exit(0);
            } else {
                console.log('\n💥 Static UI Validation FAILED!');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\n💥 Validation execution failed:', error);
            process.exit(1);
        });
}

export default StaticUIValidator;