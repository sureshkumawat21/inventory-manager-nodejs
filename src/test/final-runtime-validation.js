// Final Runtime Validation Test
// Comprehensive Electron app validation with proper error handling

import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class FinalRuntimeValidation {
    constructor() {
        this.results = [];
        this.consoleOutput = [];
        this.startTime = Date.now();
        this.electronProcess = null;
    }

    async runValidation() {
        console.log('🚀 Final Runtime Validation Starting...\n');
        
        try {
            await this.testElectronLaunch();
            this.analyzeRuntimeBehavior();
            this.generateReport();
        } catch (error) {
            console.error('❌ Validation failed:', error);
            this.addResult('Runtime Validation', false, error.message);
        } finally {
            await this.cleanup();
        }
        
        return this.getResults();
    }

    async testElectronLaunch() {
        console.log('🔧 Testing Electron application launch...');
        
        return new Promise((resolve, reject) => {
            this.electronProcess = spawn('npx', ['electron', '.'], {
                cwd: path.join(__dirname, '../..'),
                stdio: ['pipe', 'pipe', 'pipe'],
                env: {
                    ...process.env,
                    NODE_ENV: 'development',
                    ELECTRON_ENABLE_LOGGING: '1'
                }
            });

            let outputReceived = false;
            let initializationDetected = false;
            let errorOccurred = false;

            this.electronProcess.stdout.on('data', (data) => {
                outputReceived = true;
                const output = data.toString();
                this.consoleOutput.push({
                    type: 'stdout',
                    message: output,
                    timestamp: Date.now()
                });
                
                console.log('📤 OUT:', output.trim());
                
                if (output.includes('Application ready') || 
                    output.includes('✅') || 
                    output.includes('IPC handlers registered') ||
                    output.includes('Main window created')) {
                    initializationDetected = true;
                }
            });

            this.electronProcess.stderr.on('data', (data) => {
                const output = data.toString();
                this.consoleOutput.push({
                    type: 'stderr',
                    message: output,
                    timestamp: Date.now()
                });
                
                console.log('📥 ERR:', output.trim());
                
                if (output.includes('Error:') || output.includes('TypeError:')) {
                    errorOccurred = true;
                }
            });

            this.electronProcess.on('error', (error) => {
                console.error('❌ Electron launch failed:', error.message);
                this.addResult('Electron Launch', false, `Launch failed: ${error.message}`);
                reject(error);
            });

            this.electronProcess.on('exit', (code) => {
                console.log(`🔚 Electron process exited with code: ${code}`);
            });

            setTimeout(() => {
                if (outputReceived && initializationDetected && !errorOccurred) {
                    this.addResult('Electron Launch', true, 'Electron launched and initialized successfully');
                } else if (outputReceived && !errorOccurred) {
                    this.addResult('Electron Launch', true, 'Electron launched but initialization unclear');
                } else if (errorOccurred) {
                    this.addResult('Electron Launch', false, 'Electron launched but errors occurred');
                } else {
                    this.addResult('Electron Launch', false, 'No output received from Electron');
                }
                
                resolve();
            }, 15000);
        });
    }

    analyzeRuntimeBehavior() {
        console.log('🔍 Analyzing runtime behavior...');
        
        const coreComponents = {
            'Database System': {
                indicators: ['Database connected successfully', 'Database is ready', '📊 Database Status'],
                critical: true
            },
            'IPC Communication': {
                indicators: ['IPC handlers registered', 'Setting up IPC', '🔧 Setting up IPC'],
                critical: true
            },
            'Main Window': {
                indicators: ['Main window created', 'Creating main window', '🖥️ Creating main window'],
                critical: true
            },
            'Application Ready': {
                indicators: ['Application ready', '🚀 Application ready'],
                critical: true
            },
            'Preload Script': {
                indicators: ['Preload script loaded', 'contextBridge', 'electronAPI'],
                critical: false
            },
            'UI System': {
                indicators: ['UI initialized', 'setupTabNavigation', 'UIManager'],
                critical: false
            }
        };

        Object.entries(coreComponents).forEach(([component, config]) => {
            const detected = this.consoleOutput.some(log => 
                config.indicators.some(indicator => 
                    log.message.includes(indicator)
                )
            );
            
            this.addResult(component, detected, 
                detected ? 'Component detected and functional' : 
                config.critical ? 'CRITICAL: Component not detected' : 'Component not detected');
        });

        const criticalErrors = this.consoleOutput.filter(log => 
            log.type === 'stderr' && (
                log.message.includes('TypeError:') ||
                log.message.includes('ReferenceError:') ||
                log.message.includes('SyntaxError:') ||
                log.message.includes('Cannot read properties')
            )
        );

        this.addResult('Critical Errors', criticalErrors.length === 0, 
            criticalErrors.length === 0 ? 'No critical errors detected' : 
            `${criticalErrors.length} critical errors found`);

        const initializationTime = this.getInitializationTime();
        this.addResult('Initialization Speed', initializationTime < 10000, 
            `Initialization took ${Math.round(initializationTime / 1000)}s`);

        const readyMessages = this.consoleOutput.filter(log => 
            log.message.includes('Application ready')
        ).length;

        if (readyMessages > 1) {
            this.addResult('Instance Management', false, 
                `Multiple instances detected (${readyMessages} ready messages)`);
        } else if (readyMessages === 1) {
            this.addResult('Instance Management', true, 
                'Single instance running correctly');
        } else {
            this.addResult('Instance Management', false, 
                'No ready message detected');
        }
    }

    getInitializationTime() {
        const firstOutput = this.consoleOutput[0];
        const readyMessage = this.consoleOutput.find(log => 
            log.message.includes('Application ready')
        );
        
        if (firstOutput && readyMessage) {
            return readyMessage.timestamp - firstOutput.timestamp;
        }
        
        return Date.now() - this.startTime;
    }

    generateReport() {
        console.log('📊 Generating comprehensive runtime report...');
        
        const passed = this.results.filter(r => r.success).length;
        const total = this.results.length;
        const successRate = total > 0 ? (passed / total * 100).toFixed(1) : 0;
        
        const report = {
            timestamp: new Date().toISOString(),
            duration: Date.now() - this.startTime,
            successRate: parseFloat(successRate),
            passed,
            total,
            results: this.results,
            consoleOutputCount: this.consoleOutput.length,
            initializationTime: this.getInitializationTime(),
            criticalIssues: this.getCriticalIssues(),
            recommendations: this.getRecommendations(),
            runtimeHealth: this.getRuntimeHealth()
        };

        const reportPath = path.join(__dirname, '../../FINAL_RUNTIME_VALIDATION_REPORT.md');
        const reportContent = this.formatReport(report);
        
        fs.writeFileSync(reportPath, reportContent);
        console.log(`📄 Report saved to: ${reportPath}`);
        
        this.printSummary(report);
        
        return report;
    }

    formatReport(report) {
        return `# Final Runtime Validation Report

## 📊 Executive Summary
- **Timestamp:** ${report.timestamp}
- **Test Duration:** ${Math.round(report.duration / 1000)}s
- **Initialization Time:** ${Math.round(report.initializationTime / 1000)}s
- **Overall Success Rate:** ${report.successRate}%
- **Tests Passed:** ${report.passed}/${report.total}
- **Runtime Health:** ${report.runtimeHealth}

## 🧪 Detailed Test Results
### ✅ Passed Tests (${report.results.filter(r => r.success).length})
${report.results.filter(r => r.success).map(r => `- **${r.test}**: ${r.details}`).join('\n')}

### ❌ Failed Tests (${report.results.filter(r => !r.success).length})
${report.results.filter(r => !r.success).map(r => `- **${r.test}**: ${r.details}`).join('\n')}

## 🚨 Critical Issues
${report.criticalIssues.length > 0 ? report.criticalIssues.map(i => `- ${i}`).join('\n') : 'No critical issues detected'}

## 💡 Recommendations
${report.recommendations.map(r => `- ${r}`).join('\n')}

## 📋 Runtime Analysis
- **Console Output Entries:** ${report.consoleOutputCount}
- **Error Entries:** ${this.consoleOutput.filter(l => l.type === 'stderr').length}
- **Initialization Messages:** ${this.consoleOutput.filter(l => l.message.includes('ready') || l.message.includes('✅')).length}
- **Performance:** ${report.initializationTime < 10000 ? 'Good' : 'Slow'} (${Math.round(report.initializationTime / 1000)}s)

## 🔍 Key Findings
${this.getKeyFindings().map(f => `- ${f}`).join('\n')}
`;
    }

    getCriticalIssues() {
        const issues = [];
        
        const criticalComponents = ['Database System', 'IPC Communication', 'Main Window', 'Application Ready'];
        const failedCritical = this.results.filter(r => 
            criticalComponents.includes(r.test) && !r.success
        );
        
        failedCritical.forEach(failure => {
            issues.push(`🚨 CRITICAL: ${failure.test} - ${failure.details}`);
        });
        
        const criticalErrors = this.consoleOutput.filter(log => 
            log.type === 'stderr' && (
                log.message.includes('TypeError:') ||
                log.message.includes('Cannot read properties')
            )
        );
        
        if (criticalErrors.length > 0) {
            issues.push(`🚨 CRITICAL: ${criticalErrors.length} JavaScript errors in runtime`);
        }
        
        return issues;
    }

    getRecommendations() {
        const recommendations = [];
        const passed = this.results.filter(r => r.success).length;
        const total = this.results.length;
        const successRate = (passed / total * 100);
        
        if (successRate >= 90) {
            recommendations.push('🎉 EXCELLENT - Application runtime is production-ready');
        } else if (successRate >= 75) {
            recommendations.push('✅ GOOD - Application runtime is stable with minor issues');
        } else if (successRate >= 50) {
            recommendations.push('⚠️ FAIR - Application has significant runtime issues requiring attention');
        } else {
            recommendations.push('❌ POOR - Application has critical runtime problems requiring immediate fixes');
        }
        
        const failedTests = this.results.filter(r => !r.success);
        failedTests.forEach(test => {
            if (test.test === 'Database System') {
                recommendations.push('🔧 URGENT: Fix database connection and initialization');
            } else if (test.test === 'IPC Communication') {
                recommendations.push('🔧 URGENT: Review and fix IPC handler registration');
            } else if (test.test === 'Main Window') {
                recommendations.push('🔧 URGENT: Check Electron main window creation process');
            } else if (test.test === 'Critical Errors') {
                recommendations.push('🔧 HIGH: Resolve JavaScript errors in runtime');
            }
        });
        
        return recommendations;
    }

    getRuntimeHealth() {
        const passed = this.results.filter(r => r.success).length;
        const total = this.results.length;
        const successRate = (passed / total * 100);
        const criticalIssues = this.getCriticalIssues().length;
        
        if (criticalIssues > 0) {
            return '🚨 CRITICAL';
        } else if (successRate >= 90) {
            return '🎉 EXCELLENT';
        } else if (successRate >= 75) {
            return '✅ GOOD';
        } else if (successRate >= 50) {
            return '⚠️ FAIR';
        } else {
            return '❌ POOR';
        }
    }

    getKeyFindings() {
        const findings = [];
        
        const successfulComponents = this.results.filter(r => r.success).length;
        findings.push(`✅ ${successfulComponents}/${this.results.length} components working correctly`);
        
        const criticalIssues = this.getCriticalIssues().length;
        if (criticalIssues > 0) {
            findings.push(`🚨 ${criticalIssues} critical issues require immediate attention`);
        }
        
        const initTime = this.getInitializationTime();
        if (initTime < 5000) {
            findings.push('⚡ Fast initialization time - excellent performance');
        } else if (initTime > 15000) {
            findings.push('🐌 Slow initialization time - performance optimization needed');
        }
        
        const errorCount = this.consoleOutput.filter(l => 
            l.type === 'stderr' && l.message.includes('Error')).length;
        if (errorCount === 0) {
            findings.push('✅ No runtime errors detected - stable execution');
        } else {
            findings.push(`❌ ${errorCount} runtime errors detected - debugging required`);
        }
        
        return findings;
    }

    printSummary(report) {
        console.log('\n' + '='.repeat(70));
        console.log('📊 FINAL RUNTIME VALIDATION SUMMARY');
        console.log('='.repeat(70));
        console.log(`Duration: ${Math.round(report.duration / 1000)}s`);
        console.log(`Initialization: ${Math.round(report.initializationTime / 1000)}s`);
        console.log(`Success Rate: ${report.successRate}%`);
        console.log(`Tests Passed: ${report.passed}/${report.total}`);
        console.log(`Runtime Health: ${report.runtimeHealth}`);
        console.log(`Critical Issues: ${report.criticalIssues.length}`);
        console.log('='.repeat(70));
        
        if (report.runtimeHealth.includes('EXCELLENT')) {
            console.log('🎉 OUTSTANDING - Application is production-ready!');
        } else if (report.runtimeHealth.includes('GOOD')) {
            console.log('✅ SOLID - Application is stable with minor issues');
        } else if (report.runtimeHealth.includes('FAIR')) {
            console.log('⚠️ NEEDS WORK - Application has significant issues');
        } else {
            console.log('❌ CRITICAL - Application has major problems requiring immediate fixes');
        }
    }

    async cleanup() {
        console.log('🧹 Cleaning up Electron process...');
        
        if (this.electronProcess && !this.electronProcess.killed) {
            console.log('🔚 Terminating Electron process...');
            
            this.electronProcess.kill('SIGTERM');
            
            await this.sleep(3000);
            
            if (!this.electronProcess.killed) {
                console.log('🔪 Force killing Electron process...');
                this.electronProcess.kill('SIGKILL');
            }
        }
    }

    addResult(testName, success, details) {
        this.results.push({
            test: testName,
            success,
            details,
            timestamp: new Date().toISOString()
        });
        
        const status = success ? '✅' : '❌';
        console.log(`${status} ${testName}: ${details}`);
    }

    getResults() {
        const passed = this.results.filter(r => r.success).length;
        const total = this.results.length;
        const successRate = total > 0 ? (passed / total * 100) : 0;
        const criticalIssues = this.getCriticalIssues().length;
        
        return {
            success: successRate >= 75 && criticalIssues === 0,
            passed,
            total,
            successRate,
            criticalIssues,
            runtimeHealth: this.getRuntimeHealth(),
            details: `${passed}/${total} tests passed (${successRate.toFixed(1)}%) - ${this.getRuntimeHealth()}`
        };
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Run validation if executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const validation = new FinalRuntimeValidation();
    validation.runValidation()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 Final Runtime Validation PASSED!');
                console.log(`✅ ${result.passed}/${result.total} tests passed`);
                console.log(`🏥 Runtime Health: ${result.runtimeHealth}`);
                process.exit(0);
            } else {
                console.log('\n💥 Final Runtime Validation FAILED!');
                console.log(`❌ Only ${result.passed}/${result.total} tests passed`);
                console.log(`🚨 Critical Issues: ${result.criticalIssues}`);
                console.log(`🏥 Runtime Health: ${result.runtimeHealth}`);
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\n💥 Validation execution failed:', error);
            process.exit(1);
        });
}

export default FinalRuntimeValidation;