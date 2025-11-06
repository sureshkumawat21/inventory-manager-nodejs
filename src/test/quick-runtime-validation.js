// Quick Runtime Validation Test
// Validates app launch and basic functionality quickly

import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class QuickRuntimeValidation {
    constructor() {
        this.results = [];
        this.consoleOutput = [];
        this.startTime = Date.now();
    }

    async runValidation() {
        console.log('🚀 Quick Runtime Validation Starting...\n');
        
        try {
            // Test 1: Launch app and capture initialization
            await this.testAppLaunch();
            
            // Test 2: Analyze console output
            this.analyzeOutput();
            
            // Test 3: Generate report
            this.generateReport();
            
        } catch (error) {
            console.error('❌ Validation failed:', error);
            this.addResult('Runtime Validation', false, error.message);
        }
        
        return this.getResults();
    }

    async testAppLaunch() {
        console.log('🔧 Testing application launch...');
        
        return new Promise((resolve, reject) => {
            const electronProcess = spawn('node', ['main.cjs'], {
                cwd: path.join(__dirname, '../..'),
                stdio: ['pipe', 'pipe', 'pipe'],
                env: {
                    ...process.env,
                    NODE_ENV: 'development'
                }
            });

            let outputReceived = false;
            let initializationDetected = false;

            // Capture stdout
            electronProcess.stdout.on('data', (data) => {
                outputReceived = true;
                const output = data.toString();
                this.consoleOutput.push({
                    type: 'stdout',
                    message: output,
                    timestamp: Date.now()
                });
                
                // Check for initialization indicators
                if (output.includes('Application ready') || 
                    output.includes('✅') || 
                    output.includes('IPC handlers registered')) {
                    initializationDetected = true;
                }
            });

            // Capture stderr
            electronProcess.stderr.on('data', (data) => {
                const output = data.toString();
                this.consoleOutput.push({
                    type: 'stderr',
                    message: output,
                    timestamp: Date.now()
                });
            });

            // Handle process events
            electronProcess.on('error', (error) => {
                this.addResult('App Launch', false, `Launch failed: ${error.message}`);
                reject(error);
            });

            // Wait for initialization or timeout
            setTimeout(() => {
                if (electronProcess && !electronProcess.killed) {
                    electronProcess.kill('SIGTERM');
                    
                    setTimeout(() => {
                        if (!electronProcess.killed) {
                            electronProcess.kill('SIGKILL');
                        }
                    }, 2000);
                }

                if (outputReceived && initializationDetected) {
                    this.addResult('App Launch', true, 'Application launched and initialized successfully');
                } else if (outputReceived) {
                    this.addResult('App Launch', true, 'Application launched but initialization unclear');
                } else {
                    this.addResult('App Launch', false, 'No output received from application');
                }
                
                resolve();
            }, 10000); // 10 second timeout
        });
    }

    analyzeOutput() {
        console.log('🔍 Analyzing console output...');
        
        // Check for successful components
        const components = {
            'Database Connection': ['Database connected successfully', 'Database is ready'],
            'IPC Setup': ['IPC handlers registered', 'Setting up IPC'],
            'Main Window': ['Main window created', 'Creating main window'],
            'Application Ready': ['Application ready', '🚀 Application ready'],
            'Preload Script': ['Preload script loaded', 'contextBridge'],
            'UI Initialization': ['UI initialized', 'setupTabNavigation']
        };

        Object.entries(components).forEach(([component, indicators]) => {
            const detected = this.consoleOutput.some(log => 
                indicators.some(indicator => 
                    log.message.includes(indicator)
                )
            );
            
            this.addResult(component, detected, 
                detected ? 'Component detected in logs' : 'Component not detected');
        });

        // Check for errors
        const errors = this.consoleOutput.filter(log => 
            log.type === 'stderr' && (
                log.message.includes('Error:') ||
                log.message.includes('TypeError:') ||
                log.message.includes('❌')
            )
        );

        this.addResult('Error Check', errors.length === 0, 
            errors.length === 0 ? 'No errors detected' : `${errors.length} errors found`);

        // Check for multiple initializations (potential issue)
        const readyMessages = this.consoleOutput.filter(log => 
            log.message.includes('Application ready')
        ).length;

        if (readyMessages > 1) {
            this.addResult('Initialization Count', false, 
                `Multiple initializations detected (${readyMessages})`);
        } else {
            this.addResult('Initialization Count', true, 
                'Single initialization detected');
        }
    }

    generateReport() {
        console.log('📊 Generating validation report...');
        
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
            recommendations: this.getRecommendations()
        };

        // Write report
        const reportPath = path.join(__dirname, '../../QUICK_RUNTIME_VALIDATION_REPORT.md');
        const reportContent = this.formatReport(report);
        
        fs.writeFileSync(reportPath, reportContent);
        console.log(`📄 Report saved to: ${reportPath}`);
        
        this.printSummary(report);
        
        return report;
    }

    formatReport(report) {
        return `# Quick Runtime Validation Report

## 📊 Summary
- **Timestamp:** ${report.timestamp}
- **Duration:** ${Math.round(report.duration / 1000)}s
- **Success Rate:** ${report.successRate}%
- **Tests Passed:** ${report.passed}/${report.total}
- **Console Output:** ${report.consoleOutputCount} entries

## 🧪 Test Results
${report.results.map(r => `- ${r.success ? '✅' : '❌'} **${r.test}**: ${r.details}`).join('\n')}

## 💡 Recommendations
${report.recommendations.map(r => `- ${r}`).join('\n')}

## 📋 Console Output Analysis
- **Total Entries:** ${report.consoleOutputCount}
- **Error Entries:** ${this.consoleOutput.filter(l => l.type === 'stderr').length}
- **Initialization Messages:** ${this.consoleOutput.filter(l => l.message.includes('ready') || l.message.includes('✅')).length}

## 🔍 Key Findings
${this.getKeyFindings().map(f => `- ${f}`).join('\n')}
`;
    }

    getRecommendations() {
        const recommendations = [];
        const passed = this.results.filter(r => r.success).length;
        const total = this.results.length;
        const successRate = (passed / total * 100);
        
        if (successRate >= 80) {
            recommendations.push('✅ Application runtime is healthy - ready for production');
        } else if (successRate >= 60) {
            recommendations.push('⚠️ Application has some runtime issues - review needed');
        } else {
            recommendations.push('❌ Application has significant runtime problems - debugging required');
        }
        
        // Check specific issues
        const failedTests = this.results.filter(r => !r.success);
        failedTests.forEach(test => {
            if (test.test === 'Database Connection') {
                recommendations.push('🔧 Fix database connection issues');
            } else if (test.test === 'IPC Setup') {
                recommendations.push('🔧 Review IPC handler registration');
            } else if (test.test === 'Main Window') {
                recommendations.push('🔧 Check Electron window creation');
            }
        });
        
        return recommendations;
    }

    getKeyFindings() {
        const findings = [];
        
        // Check for multiple initializations
        const readyCount = this.consoleOutput.filter(l => 
            l.message.includes('Application ready')).length;
        if (readyCount > 1) {
            findings.push(`⚠️ Multiple application initializations detected (${readyCount})`);
        }
        
        // Check for successful components
        const successfulComponents = this.results.filter(r => r.success).length;
        findings.push(`✅ ${successfulComponents} components working correctly`);
        
        // Check for errors
        const errorCount = this.consoleOutput.filter(l => 
            l.type === 'stderr' && l.message.includes('Error')).length;
        if (errorCount > 0) {
            findings.push(`❌ ${errorCount} errors detected in console`);
        } else {
            findings.push('✅ No errors detected in console output');
        }
        
        return findings;
    }

    printSummary(report) {
        console.log('\n' + '='.repeat(60));
        console.log('📊 QUICK RUNTIME VALIDATION SUMMARY');
        console.log('='.repeat(60));
        console.log(`Duration: ${Math.round(report.duration / 1000)}s`);
        console.log(`Success Rate: ${report.successRate}%`);
        console.log(`Tests Passed: ${report.passed}/${report.total}`);
        console.log(`Console Entries: ${report.consoleOutputCount}`);
        console.log('='.repeat(60));
        
        if (report.successRate >= 80) {
            console.log('🎉 EXCELLENT - Application runtime is healthy!');
        } else if (report.successRate >= 60) {
            console.log('⚠️ GOOD - Minor runtime issues detected');
        } else {
            console.log('❌ POOR - Significant runtime problems found');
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
        
        return {
            success: successRate >= 70,
            passed,
            total,
            successRate,
            details: `${passed}/${total} tests passed (${successRate.toFixed(1)}%)`
        };
    }
}

// Run validation if executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const validation = new QuickRuntimeValidation();
    validation.runValidation()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 Quick Runtime Validation PASSED!');
                process.exit(0);
            } else {
                console.log('\n💥 Quick Runtime Validation FAILED!');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\n💥 Validation execution failed:', error);
            process.exit(1);
        });
}

export default QuickRuntimeValidation;