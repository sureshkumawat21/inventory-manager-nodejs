// Runtime Readiness Validation
// Validates that the application is ready for runtime testing

import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class RuntimeReadinessValidator {
    constructor() {
        this.validationResults = [];
        this.readinessScore = 0;
        this.maxScore = 0;
    }

    async validateReadiness() {
        console.log('🔍 Validating Runtime Readiness...\n');
        
        try {
            // Core file validation
            await this.validateCoreFiles();
            
            // Dependency validation
            await this.validateDependencies();
            
            // Configuration validation
            await this.validateConfiguration();
            
            // Integration validation
            await this.validateIntegration();
            
            // Generate readiness report
            this.generateReadinessReport();
            
        } catch (error) {
            console.error('❌ Validation failed:', error);
            this.addResult('Runtime Readiness', false, error.message, 0);
        }
        
        return this.getReadinessResult();
    }

    async validateCoreFiles() {
        console.log('📁 Validating core files...');
        
        const coreFiles = [
            { path: 'main.cjs', weight: 10, description: 'Main Electron entry point' },
            { path: 'src/main.js', weight: 8, description: 'Application main process' },
            { path: 'src/ui/preload.js', weight: 9, description: 'Preload script with IPC' },
            { path: 'src/ui/app.js', weight: 9, description: 'UI application logic' },
            { path: 'src/ui/index.html', weight: 7, description: 'Main UI template' },
            { path: 'src/services/ServiceManager.js', weight: 8, description: 'Service coordination' },
            { path: 'src/ui/UIManager.js', weight: 8, description: 'UI management system' }
        ];
        
        for (const file of coreFiles) {
            const filePath = path.join(__dirname, '../../', file.path);
            if (fs.existsSync(filePath)) {
                this.addResult(`Core File: ${file.path}`, true, file.description, file.weight);
            } else {
                this.addResult(`Core File: ${file.path}`, false, `Missing: ${file.description}`, 0);
            }
        }
    }

    async validateDependencies() {
        console.log('📦 Validating dependencies...');
        
        try {
            const packagePath = path.join(__dirname, '../../package.json');
            const packageContent = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
            
            const criticalDeps = [
                { name: 'electron', weight: 10, description: 'Electron framework' },
                { name: 'better-sqlite3', weight: 8, description: 'Database driver' },
                { name: 'winston', weight: 5, description: 'Logging system' }
            ];
            
            for (const dep of criticalDeps) {
                if (packageContent.dependencies && packageContent.dependencies[dep.name]) {
                    this.addResult(`Dependency: ${dep.name}`, true, dep.description, dep.weight);
                } else {
                    this.addResult(`Dependency: ${dep.name}`, false, `Missing: ${dep.description}`, 0);
                }
            }
            
            // Check for node_modules
            const nodeModulesPath = path.join(__dirname, '../../node_modules');
            if (fs.existsSync(nodeModulesPath)) {
                this.addResult('Node Modules', true, 'Dependencies installed', 5);
            } else {
                this.addResult('Node Modules', false, 'Dependencies not installed', 0);
            }
            
        } catch (error) {
            this.addResult('Package Configuration', false, error.message, 0);
        }
    }

    async validateConfiguration() {
        console.log('⚙️ Validating configuration...');
        
        try {
            // Check main.cjs configuration
            const mainPath = path.join(__dirname, '../../main.cjs');
            const mainContent = fs.readFileSync(mainPath, 'utf8');
            
            if (mainContent.includes('BrowserWindow')) {
                this.addResult('Window Configuration', true, 'BrowserWindow setup found', 7);
            } else {
                this.addResult('Window Configuration', false, 'BrowserWindow setup missing', 0);
            }
            
            if (mainContent.includes('preload')) {
                this.addResult('Preload Configuration', true, 'Preload script configured', 8);
            } else {
                this.addResult('Preload Configuration', false, 'Preload script not configured', 0);
            }
            
            // Check package.json main entry
            const packagePath = path.join(__dirname, '../../package.json');
            const packageContent = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
            
            if (packageContent.main === 'main.cjs') {
                this.addResult('Main Entry Point', true, 'Correct main entry configured', 6);
            } else {
                this.addResult('Main Entry Point', false, 'Incorrect main entry', 0);
            }
            
            // Check for start script
            if (packageContent.scripts && packageContent.scripts.start) {
                this.addResult('Start Script', true, 'Start script configured', 5);
            } else {
                this.addResult('Start Script', false, 'Start script missing', 0);
            }
            
        } catch (error) {
            this.addResult('Configuration Validation', false, error.message, 0);
        }
    }

    async validateIntegration() {
        console.log('🔗 Validating integration points...');
        
        try {
            // Check preload-main integration
            const preloadPath = path.join(__dirname, '../ui/preload.js');
            const preloadContent = fs.readFileSync(preloadPath, 'utf8');
            
            if (preloadContent.includes('contextBridge') && preloadContent.includes('electronAPI')) {
                this.addResult('Preload-Main Integration', true, 'ContextBridge properly configured', 9);
            } else {
                this.addResult('Preload-Main Integration', false, 'ContextBridge configuration issue', 0);
            }
            
            // Check UI-preload integration
            const appPath = path.join(__dirname, '../ui/app.js');
            const appContent = fs.readFileSync(appPath, 'utf8');
            
            if (appContent.includes('window.electronAPI')) {
                this.addResult('UI-Preload Integration', true, 'ElectronAPI usage found', 8);
            } else {
                this.addResult('UI-Preload Integration', false, 'ElectronAPI usage missing', 0);
            }
            
            // Check service integration
            if (appContent.includes('uiManager') && appContent.includes('initialize')) {
                this.addResult('Service Integration', true, 'Service manager integration found', 7);
            } else {
                this.addResult('Service Integration', false, 'Service manager integration missing', 0);
            }
            
            // Check IPC channel consistency
            const mainJsPath = path.join(__dirname, '../main.js');
            const mainJsContent = fs.readFileSync(mainJsPath, 'utf8');
            
            const ipcChannels = ['db-get-accounts', 'db-add-account', 'scheduler-schedule-post'];
            let channelCount = 0;
            
            for (const channel of ipcChannels) {
                if (preloadContent.includes(channel) && mainJsContent.includes(channel)) {
                    channelCount++;
                }
            }
            
            if (channelCount >= 2) {
                this.addResult('IPC Channel Consistency', true, `${channelCount}/${ipcChannels.length} channels consistent`, 8);
            } else {
                this.addResult('IPC Channel Consistency', false, `Only ${channelCount}/${ipcChannels.length} channels consistent`, 2);
            }
            
        } catch (error) {
            this.addResult('Integration Validation', false, error.message, 0);
        }
    }

    generateReadinessReport() {
        console.log('\n📊 Generating Runtime Readiness Report...');
        
        const readinessPercentage = this.maxScore > 0 ? (this.readinessScore / this.maxScore * 100).toFixed(1) : 0;
        
        const report = {
            timestamp: new Date().toISOString(),
            readinessScore: this.readinessScore,
            maxScore: this.maxScore,
            readinessPercentage: parseFloat(readinessPercentage),
            status: this.getReadinessStatus(parseFloat(readinessPercentage)),
            results: this.validationResults,
            recommendations: this.getRecommendations(parseFloat(readinessPercentage))
        };

        // Write report
        const reportPath = path.join(__dirname, '../../RUNTIME_READINESS_REPORT.md');
        const reportContent = this.formatReport(report);
        
        fs.writeFileSync(reportPath, reportContent);
        console.log(`📄 Report saved to: ${reportPath}`);
        
        this.printSummary(report);
        
        return report;
    }

    getReadinessStatus(percentage) {
        if (percentage >= 95) return 'EXCELLENT';
        if (percentage >= 85) return 'GOOD';
        if (percentage >= 70) return 'FAIR';
        if (percentage >= 50) return 'POOR';
        return 'CRITICAL';
    }

    getRecommendations(percentage) {
        const recommendations = [];
        
        if (percentage >= 95) {
            recommendations.push('✅ Application is fully ready for runtime testing');
            recommendations.push('✅ All critical components are properly configured');
            recommendations.push('✅ Proceed with confidence to runtime validation');
        } else if (percentage >= 85) {
            recommendations.push('⚠️ Application is mostly ready with minor issues');
            recommendations.push('🔧 Review failed validations and fix minor issues');
            recommendations.push('✅ Safe to proceed with runtime testing');
        } else if (percentage >= 70) {
            recommendations.push('⚠️ Application has some readiness issues');
            recommendations.push('🔧 Fix critical file and configuration issues');
            recommendations.push('⏳ Revalidate before runtime testing');
        } else {
            recommendations.push('❌ Application is not ready for runtime testing');
            recommendations.push('🔧 Fix all critical issues before proceeding');
            recommendations.push('📋 Review all failed validations carefully');
        }
        
        return recommendations;
    }

    formatReport(report) {
        return `# Runtime Readiness Report

## 📊 Readiness Summary
- **Timestamp:** ${report.timestamp}
- **Readiness Score:** ${report.readinessScore}/${report.maxScore}
- **Readiness Percentage:** ${report.readinessPercentage}%
- **Status:** ${report.status}

## 📋 Validation Results
${report.results.map(r => `- ${r.success ? '✅' : '❌'} ${r.test}: ${r.details} (Weight: ${r.weight})`).join('\n')}

## 💡 Recommendations
${report.recommendations.map(r => `${r}`).join('\n')}

## 🎯 Runtime Testing Readiness
${report.readinessPercentage >= 85 ? 
  '✅ **READY FOR RUNTIME TESTING**\nThe application meets all critical requirements for runtime validation.' :
  '❌ **NOT READY FOR RUNTIME TESTING**\nCritical issues must be resolved before proceeding with runtime validation.'
}
`;
    }

    printSummary(report) {
        console.log('\n' + '='.repeat(70));
        console.log('📊 RUNTIME READINESS SUMMARY');
        console.log('='.repeat(70));
        console.log(`Readiness Score: ${report.readinessScore}/${report.maxScore}`);
        console.log(`Readiness Percentage: ${report.readinessPercentage}%`);
        console.log(`Status: ${report.status}`);
        console.log('='.repeat(70));
        
        const statusEmoji = {
            'EXCELLENT': '🎉',
            'GOOD': '✅',
            'FAIR': '⚠️',
            'POOR': '❌',
            'CRITICAL': '🚨'
        };
        
        console.log(`${statusEmoji[report.status]} ${report.status} - ${report.recommendations[0]}`);
    }

    addResult(testName, success, details, weight) {
        this.validationResults.push({
            test: testName,
            success,
            details,
            weight,
            timestamp: new Date().toISOString()
        });
        
        this.maxScore += weight;
        if (success) {
            this.readinessScore += weight;
        }
        
        const status = success ? '✅' : '❌';
        console.log(`${status} ${testName}: ${details} (${weight}pts)`);
    }

    getReadinessResult() {
        const readinessPercentage = this.maxScore > 0 ? (this.readinessScore / this.maxScore * 100) : 0;
        
        return {
            ready: readinessPercentage >= 85,
            score: this.readinessScore,
            maxScore: this.maxScore,
            percentage: readinessPercentage,
            status: this.getReadinessStatus(readinessPercentage),
            details: `${this.readinessScore}/${this.maxScore} points (${readinessPercentage.toFixed(1)}%)`
        };
    }
}

// Run validation if executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const validator = new RuntimeReadinessValidator();
    validator.validateReadiness()
        .then(result => {
            if (result.ready) {
                console.log('\n🎉 Runtime Readiness Validation PASSED!');
                console.log('✅ Application is ready for runtime testing');
                process.exit(0);
            } else {
                console.log('\n💥 Runtime Readiness Validation FAILED!');
                console.log('❌ Application is not ready for runtime testing');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\n💥 Validation execution failed:', error);
            process.exit(1);
        });
}

export default RuntimeReadinessValidator;