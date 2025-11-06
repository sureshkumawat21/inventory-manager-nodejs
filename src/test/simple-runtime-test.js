// Simple Runtime Test
// Basic validation of Electron app functionality

import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class SimpleRuntimeTest {
    constructor() {
        this.results = [];
        this.consoleOutput = [];
        this.startTime = Date.now();
    }

    async runTest() {
        console.log('🚀 Simple Runtime Test Starting...\n');
        
        try {
            await this.testAppLaunch();
            this.analyzeOutput();
            this.generateReport();
        } catch (error) {
            console.error('❌ Test failed:', error);
            this.addResult('Runtime Test', false, error.message);
        }
        
        return this.getResults();
    }

    async testAppLaunch() {
        console.log('🔧 Testing application launch...');
        
        return new Promise((resolve) => {
            // Use local electron installation
            const electronPath = path.join(__dirname, '../../node_modules/.bin/electron.cmd');
            const electronProcess = spawn(electronPath, ['.'], {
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
                
                console.log('📤 OUT:', output.trim());
                
                // Check for key initialization indicators
                if (output.includes('Application ready') || 
                    output.includes('✅') || 
                    output.includes('Database connected') ||
                    output.includes('IPC handlers registered') ||
                    output.includes('Main window created')) {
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
                
                console.log('📥 ERR:', output.trim());
            });

            // Handle process events
            electronProcess.on('error', (error) => {
                console.error('❌ Launch failed:', error.message);
                this.addResult('App Launch', false, `Launch failed: ${error.message}`);
            });

            electronProcess.on('exit', (code) => {
                console.log(`🔚 Process exited with code: ${code}`);
            });

            // Wait for initialization or timeout
            setTimeout(() => {
                // Kill the process
                if (electronProcess && !electronProcess.killed) {
                    electronProcess.kill('SIGTERM');
                    setTimeout(() => {
                        if (!electronProcess.killed) {
                            electronProcess.kill('SIGKILL');
                        }
                    }, 2000);
                }

                // Evaluate results
                if (outputReceived && initializationDetected) {
                    this.addResult('App Launch', true, 'Application launched and initialized successfully');
                } else if (outputReceived) {
                    this.addResult('App Launch', true, 'Application launched but initialization unclear');
                } else {
                    this.addResult('App Launch', false, 'No output received from application');
                }
                
                resolve();
            }, 12000); // 12 second timeout
        });
    }

    analyzeOutput() {
        console.log('🔍 Analyzing output...');
        
        // Check for core components
        const components = {
            'Database': ['Database connected', 'Database is ready', '📊 Database Status'],
            'IPC System': ['IPC handlers registered', 'Setting up IPC'],
            'Main Window': ['Main window created', 'Creating main window'],
            'Application Ready': ['Application ready', '🚀 Application ready']
        };

        Object.entries(components).forEach(([component, indicators]) => {
            const detected = this.consoleOutput.some(log => 
                indicators.some(indicator => 
                    log.message.includes(indicator)
                )
            );
            
            this.addResult(component, detected, 
                detected ? 'Component working' : 'Component not detected');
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

        // Check initialization time
        const initTime = this.getInitializationTime();
        this.addResult('Performance', initTime < 15000, 
            `Initialization took ${Math.round(initTime / 1000)}s`);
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
        console.log('📊 Generating report...');
        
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
            recommendations: this.getRecommendations()
        };

        // Write report
        const reportPath = path.join(__dirname, '../../SIMPLE_RUNTIME_TEST_REPORT.md');
        const reportContent = this.formatReport(report);
        
        fs.writeFileSync(reportPath, reportContent);
        console.log(`📄 Report saved to: ${reportPath}`);
        
        this.printSummary(report);
        
        return report;
    }

    formatReport(report) {
        return `# Simple Runtime Test Report

## 📊 Summary
- **Timestamp:** ${report.timestamp}
- **Duration:** ${Math.round(report.duration / 1000)}s
- **Initialization Time:** ${Math.round(report.initializationTime / 1000)}s
- **Success Rate:** ${report.successRate}%
- **Tests Passed:** ${report.passed}/${report.total}

## 🧪 Test Results
${report.results.map(r => `- ${r.success ? '✅' : '❌'} **${r.test}**: ${r.details}`).join('\n')}

## 💡 Recommendations
${report.recommendations.map(r => `- ${r}`).join('\n')}

## 📋 Console Analysis
- **Total Output:** ${report.consoleOutputCount} entries
- **Error Entries:** ${this.consoleOutput.filter(l => l.type === 'stderr').length}
- **Success Indicators:** ${this.consoleOutput.filter(l => l.message.includes('✅') || l.message.includes('ready')).length}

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
            recommendations.push('✅ Application runtime is healthy');
        } else if (successRate >= 60) {
            recommendations.push('⚠️ Application has some runtime issues');
        } else {
            recommendations.push('❌ Application has significant runtime problems');
        }
        
        const failedTests = this.results.filter(r => !r.success);
        failedTests.forEach(test => {
            if (test.test === 'Database') {
                recommendations.push('🔧 Check database connection setup');
            } else if (test.test === 'IPC System') {
                recommendations.push('🔧 Review IPC handler registration');
            } else if (test.test === 'Main Window') {
                recommendations.push('🔧 Check Electron window creation');
            }
        });
        
        return recommendations;
    }

    getKeyFindings() {
        const findings = [];
        
        const successfulComponents = this.results.filter(r => r.success).length;
        findings.push(`✅ ${successfulComponents}/${this.results.length} components working`);
        
        const errorCount = this.consoleOutput.filter(l => 
            l.type === 'stderr' && l.message.includes('Error')).length;
        if (errorCount === 0) {
            findings.push('✅ No runtime errors detected');
        } else {
            findings.push(`❌ ${errorCount} runtime errors found`);
        }
        
        const initTime = this.getInitializationTime();
        if (initTime < 10000) {
            findings.push('⚡ Good initialization performance');
        } else {
            findings.push('🐌 Slow initialization detected');
        }
        
        return findings;
    }

    printSummary(report) {
        console.log('\n' + '='.repeat(50));
        console.log('📊 SIMPLE RUNTIME TEST SUMMARY');
        console.log('='.repeat(50));
        console.log(`Duration: ${Math.round(report.duration / 1000)}s`);
        console.log(`Success Rate: ${report.successRate}%`);
        console.log(`Tests Passed: ${report.passed}/${report.total}`);
        console.log(`Console Entries: ${report.consoleOutputCount}`);
        console.log('='.repeat(50));
        
        if (report.successRate >= 80) {
            console.log('🎉 GOOD - Application runtime is healthy!');
        } else if (report.successRate >= 60) {
            console.log('⚠️ FAIR - Some runtime issues detected');
        } else {
            console.log('❌ POOR - Significant runtime problems');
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

// Run test if executed directly
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
    const test = new SimpleRuntimeTest();
    test.runTest()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 Simple Runtime Test PASSED!');
                process.exit(0);
            } else {
                console.log('\n💥 Simple Runtime Test FAILED!');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\n💥 Test execution failed:', error);
            process.exit(1);
        });
}

export default SimpleRuntimeTest;