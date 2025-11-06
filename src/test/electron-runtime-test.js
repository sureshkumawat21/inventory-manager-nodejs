// Electron Runtime Test
// Tests the actual Electron application runtime

import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class ElectronRuntimeTest {
    constructor() {
        this.electronProcess = null;
        this.testResults = [];
        this.consoleOutput = [];
        this.startTime = Date.now();
        this.timeout = 30000; // 30 seconds
    }

    async runTest() {
        console.log('🚀 Starting Electron Runtime Test...\n');
        
        try {
            // Launch Electron
            await this.launchElectron();
            
            // Wait for initialization
            await this.waitForInitialization();
            
            // Analyze console output
            this.analyzeConsoleOutput();
            
            // Generate report
            this.generateReport();
            
        } catch (error) {
            console.error('❌ Runtime test failed:', error);
            this.addResult('Runtime Test', false, error.message);
        } finally {
            await this.cleanup();
        }
        
        return this.getOverallResult();
    }

    async launchElectron() {
        console.log('🔧 Launching Electron application...');
        
        return new Promise((resolve, reject) => {
            // Use the main.cjs file directly
            const mainPath = path.join(__dirname, '../../main.cjs');
            
            this.electronProcess = spawn('npx', ['electron', mainPath], {
                cwd: path.join(__dirname, '../..'),
                stdio: ['pipe', 'pipe', 'pipe'],
                env: {
                    ...process.env,
                    NODE_ENV: 'development',
                    ELECTRON_ENABLE_LOGGING: '1'
                }
            });

            let hasOutput = false;

            this.electronProcess.stdout.on('data', (data) => {
                hasOutput = true;
                const output = data.toString();
                this.consoleOutput.push({
                    type: 'stdout',
                    message: output,
                    timestamp: Date.now()
                });
                console.log('📤 OUT:', output.trim());
            });

            this.electronProcess.stderr.on('data', (data) => {
                hasOutput = true;
                const output = data.toString();
                this.consoleOutput.push({
                    type: 'stderr', 
                    message: output,
                    timestamp: Date.now()
                });
                console.log('📥 ERR:', output.trim());
            });

            this.electronProcess.on('error', (error) => {
                console.error('❌ Process error:', error);
                reject(error);
            });

            this.electronProcess.on('exit', (code) => {
                console.log(`🔚 Process exited with code: ${code}`);
            });

            // Wait for process to start
            setTimeout(() => {
                if (this.electronProcess && !this.electronProcess.killed) {
                    this.addResult('Electron Launch', true, 'Process started successfully');
                    resolve();
                } else {
                    reject(new Error('Failed to start Electron process'));
                }
            }, 3000);
        });
    }

    async waitForInitialization() {
        console.log('⏳ Waiting for initialization...');
        
        return new Promise((resolve) => {
            const startWait = Date.now();
            const checkInterval = setInterval(() => {
                // Check for various initialization indicators
                const hasAnyInit = this.consoleOutput.some(log => 
                    log.message.includes('initialized') ||
                    log.message.includes('loaded') ||
                    log.message.includes('✅') ||
                    log.message.includes('ready') ||
                    log.message.includes('started')
                );

                if (hasAnyInit || Date.now() - startWait > 10000) {
                    clearInterval(checkInterval);
                    resolve();
                }
            }, 500);
        });
    }

    analyzeConsoleOutput() {
        console.log('🔍 Analyzing console output...');
        
        // Check for successful initialization
        const initLogs = this.consoleOutput.filter(log => 
            log.message.includes('initialized') || 
            log.message.includes('✅')
        );
        
        this.addResult('Initialization Logs', initLogs.length > 0, 
            `${initLogs.length} initialization messages found`);

        // Check for preload script
        const preloadLogs = this.consoleOutput.filter(log => 
            log.message.includes('Preload') || 
            log.message.includes('preload')
        );
        
        this.addResult('Preload Script', preloadLogs.length > 0, 
            `${preloadLogs.length} preload messages found`);

        // Check for UI initialization
        const uiLogs = this.consoleOutput.filter(log => 
            log.message.includes('UI') || 
            log.message.includes('app.js')
        );
        
        this.addResult('UI Initialization', uiLogs.length > 0, 
            `${uiLogs.length} UI messages found`);

        // Check for service initialization
        const serviceLogs = this.consoleOutput.filter(log => 
            log.message.includes('Service') || 
            log.message.includes('Database') ||
            log.message.includes('Manager')
        );
        
        this.addResult('Service Initialization', serviceLogs.length > 0, 
            `${serviceLogs.length} service messages found`);

        // Check for IPC setup
        const ipcLogs = this.consoleOutput.filter(log => 
            log.message.includes('IPC') || 
            log.message.includes('handlers')
        );
        
        this.addResult('IPC Setup', ipcLogs.length > 0, 
            `${ipcLogs.length} IPC messages found`);

        // Check for errors
        const errorLogs = this.consoleOutput.filter(log => 
            log.type === 'stderr' && (
                log.message.includes('Error') ||
                log.message.includes('error') ||
                log.message.includes('❌')
            )
        );
        
        this.addResult('Error Check', errorLogs.length === 0, 
            errorLogs.length === 0 ? 'No errors found' : `${errorLogs.length} errors found`);

        // Check for window creation
        const windowLogs = this.consoleOutput.filter(log => 
            log.message.includes('window') || 
            log.message.includes('Main window') ||
            log.message.includes('BrowserWindow')
        );
        
        this.addResult('Window Creation', windowLogs.length > 0, 
            `${windowLogs.length} window messages found`);

        // Check for event binding
        const eventLogs = this.consoleOutput.filter(log => 
            log.message.includes('event') || 
            log.message.includes('listener') ||
            log.message.includes('bound')
        );
        
        this.addResult('Event Binding', eventLogs.length > 0, 
            `${eventLogs.length} event messages found`);
    }

    generateReport() {
        console.log('\n📊 Generating Runtime Test Report...');
        
        const report = {
            timestamp: new Date().toISOString(),
            duration: Date.now() - this.startTime,
            summary: this.getSummary(),
            consoleOutput: this.consoleOutput,
            testResults: this.testResults
        };

        // Write report
        const reportPath = path.join(__dirname, '../../ELECTRON_RUNTIME_TEST_REPORT.md');
        const reportContent = this.formatReport(report);
        
        fs.writeFileSync(reportPath, reportContent);
        console.log(`📄 Report saved to: ${reportPath}`);
        
        this.printSummary(report);
        
        return report;
    }

    getSummary() {
        const passed = this.testResults.filter(r => r.success).length;
        const total = this.testResults.length;
        const successRate = total > 0 ? (passed / total * 100).toFixed(1) : 0;
        
        return {
            totalTests: total,
            passed,
            failed: total - passed,
            successRate: parseFloat(successRate),
            totalLogs: this.consoleOutput.length,
            errorLogs: this.consoleOutput.filter(log => log.type === 'stderr').length,
            duration: Date.now() - this.startTime
        };
    }

    formatReport(report) {
        return `# Electron Runtime Test Report

## 📊 Summary
- **Timestamp:** ${report.timestamp}
- **Duration:** ${Math.round(report.duration / 1000)}s
- **Success Rate:** ${report.summary.successRate}%
- **Tests Passed:** ${report.summary.passed}/${report.summary.totalTests}
- **Console Logs:** ${report.summary.totalLogs}
- **Error Logs:** ${report.summary.errorLogs}

## 📝 Test Results
${report.testResults.map(r => `- ${r.success ? '✅' : '❌'} ${r.test}: ${r.details}`).join('\n')}

## 📋 Console Output Analysis
### Initialization Messages
${this.consoleOutput.filter(log => log.message.includes('initialized') || log.message.includes('✅')).map(log => `- ${log.message.trim()}`).join('\n')}

### Error Messages
${this.consoleOutput.filter(log => log.type === 'stderr').map(log => `- ${log.message.trim()}`).join('\n')}

### All Console Output
${this.consoleOutput.map(log => `[${log.type.toUpperCase()}] ${log.message.trim()}`).join('\n')}
`;
    }

    printSummary(report) {
        console.log('\n' + '='.repeat(70));
        console.log('📊 ELECTRON RUNTIME TEST SUMMARY');
        console.log('='.repeat(70));
        console.log(`Duration: ${Math.round(report.duration / 1000)}s`);
        console.log(`Success Rate: ${report.summary.successRate}%`);
        console.log(`Tests Passed: ${report.summary.passed}/${report.summary.totalTests}`);
        console.log(`Console Logs: ${report.summary.totalLogs}`);
        console.log(`Error Logs: ${report.summary.errorLogs}`);
        console.log('='.repeat(70));
        
        if (report.summary.successRate >= 80) {
            console.log('🎉 GOOD - Electron runtime is functioning well!');
        } else if (report.summary.successRate >= 60) {
            console.log('⚠️ FAIR - Electron runtime has some issues');
        } else {
            console.log('❌ POOR - Electron runtime has major problems');
        }
    }

    async cleanup() {
        console.log('🧹 Cleaning up...');
        
        if (this.electronProcess && !this.electronProcess.killed) {
            console.log('🔚 Terminating Electron process...');
            this.electronProcess.kill('SIGTERM');
            
            // Wait for graceful shutdown
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            if (!this.electronProcess.killed) {
                console.log('🔪 Force killing process...');
                this.electronProcess.kill('SIGKILL');
            }
        }
    }

    addResult(testName, success, details) {
        this.testResults.push({
            test: testName,
            success,
            details,
            timestamp: new Date().toISOString()
        });
        
        const status = success ? '✅' : '❌';
        console.log(`${status} ${testName}: ${details}`);
    }

    getOverallResult() {
        const passed = this.testResults.filter(r => r.success).length;
        const total = this.testResults.length;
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
    const test = new ElectronRuntimeTest();
    test.runTest()
        .then(result => {
            if (result.success) {
                console.log('\n🎉 Electron Runtime Test PASSED!');
                process.exit(0);
            } else {
                console.log('\n💥 Electron Runtime Test FAILED!');
                process.exit(1);
            }
        })
        .catch(error => {
            console.error('\n💥 Test execution failed:', error);
            process.exit(1);
        });
}

export default ElectronRuntimeTest;