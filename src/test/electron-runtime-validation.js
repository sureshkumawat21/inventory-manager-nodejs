// Electron Runtime Validation Test
// Properly launches Electron app and validates runtime functionality

import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class ElectronRuntimeValidation {
    constructor() {
        this.results = [];
        this.consoleOutput = [];
        this.startTime = Date.now();
        this.electronProcess = null;
    }

    async runValidation() {
        console.log('🚀 Electron Runtime Validation Starting...\n');
        
        try {
            // Test 1: Launch Electron app
            await this.testElectronLaunch();
            
            // Test 2: Analyze runtime behavior
            this.analyzeRuntimeBehavior();
            
            // Test 3: Generate comprehensive report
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
            // Try to launch with electron command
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

            // Capture stdout
            this.electronProcess.stdout.on('data', (data) => {
                outputReceived = true;
                const output = data.toString();
                this.consoleOutput.push({
                    type: 'stdout',
                    message: output,
                    timestamp: Date.now()
                });
                
                console.log('📤 OUT:', output.trim());
                
                // Check for initialization indicators
                if (output.includes('Application ready') || 
                    output.includes('✅') || 
                    output.includes('IPC handlers registered') ||
                    output.includes('Main window created')) {
                    initializationDetected = true;
                }
            });

            // Capture stderr
            this.electronProcess.stderr.on('data', (data) => {
                const output = data.toString();
                this.consoleOutput.push({
                    type: 'stderr',
                    message: output,
                    timestamp: Date.now()
                });
                
                console.log('📥 ERR:', output.trim());
                
                // Check for critical errors
                if (output.includes('Error:') || output.includes('TypeError:')) {
                    errorOccurred = true;
                }
            });

            // Handle process events
            this.electronProcess.on('error', (error) => {
                console.error('❌ Electron launch failed:', error.message);
                this.addResult('Electron Launch', false, `Launch failed: ${error.message}`);
                reject(error);
            });

            this.electronProcess.on('exit', (code) => {
                console.log(`🔚 Electron process exited with code: ${code}`);
            });

            // Wait for initialization or timeout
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
            }, 15000); // 15 second timeout\n        });\n    }\n\n    analyzeRuntimeBehavior() {\n        console.log('🔍 Analyzing runtime behavior...');\n        \n        // Core Components Analysis\n        const coreComponents = {\n            'Database System': {\n                indicators: ['Database connected successfully', 'Database is ready', '📊 Database Status'],\n                critical: true\n            },\n            'IPC Communication': {\n                indicators: ['IPC handlers registered', 'Setting up IPC', '🔧 Setting up IPC'],\n                critical: true\n            },\n            'Main Window': {\n                indicators: ['Main window created', 'Creating main window', '🖥️ Creating main window'],\n                critical: true\n            },\n            'Application Ready': {\n                indicators: ['Application ready', '🚀 Application ready'],\n                critical: true\n            },\n            'Preload Script': {\n                indicators: ['Preload script loaded', 'contextBridge', 'electronAPI'],\n                critical: false\n            },\n            'UI System': {\n                indicators: ['UI initialized', 'setupTabNavigation', 'UIManager'],\n                critical: false\n            },\n            'Service Manager': {\n                indicators: ['ServiceManager', 'Service initialized', 'services loaded'],\n                critical: false\n            }\n        };\n\n        Object.entries(coreComponents).forEach(([component, config]) => {\n            const detected = this.consoleOutput.some(log => \n                config.indicators.some(indicator => \n                    log.message.includes(indicator)\n                )\n            );\n            \n            this.addResult(component, detected, \n                detected ? 'Component detected and functional' : \n                config.critical ? 'CRITICAL: Component not detected' : 'Component not detected');\n        });\n\n        // Error Analysis\n        const criticalErrors = this.consoleOutput.filter(log => \n            log.type === 'stderr' && (\n                log.message.includes('TypeError:') ||\n                log.message.includes('ReferenceError:') ||\n                log.message.includes('SyntaxError:') ||\n                log.message.includes('Cannot read properties')\n            )\n        );\n\n        const warnings = this.consoleOutput.filter(log => \n            log.message.includes('Warning:') ||\n            log.message.includes('WARN') ||\n            log.message.includes('⚠️')\n        );\n\n        this.addResult('Critical Errors', criticalErrors.length === 0, \n            criticalErrors.length === 0 ? 'No critical errors detected' : \n            `${criticalErrors.length} critical errors found`);\n\n        this.addResult('Warnings', warnings.length === 0, \n            warnings.length === 0 ? 'No warnings detected' : \n            `${warnings.length} warnings found`);\n\n        // Performance Analysis\n        const initializationTime = this.getInitializationTime();\n        this.addResult('Initialization Speed', initializationTime < 10000, \n            `Initialization took ${Math.round(initializationTime / 1000)}s`);\n\n        // Multiple Instance Check\n        const readyMessages = this.consoleOutput.filter(log => \n            log.message.includes('Application ready')\n        ).length;\n\n        if (readyMessages > 1) {\n            this.addResult('Instance Management', false, \n                `Multiple instances detected (${readyMessages} ready messages)`);\n        } else if (readyMessages === 1) {\n            this.addResult('Instance Management', true, \n                'Single instance running correctly');\n        } else {\n            this.addResult('Instance Management', false, \n                'No ready message detected');\n        }\n    }\n\n    getInitializationTime() {\n        const firstOutput = this.consoleOutput[0];\n        const readyMessage = this.consoleOutput.find(log => \n            log.message.includes('Application ready')\n        );\n        \n        if (firstOutput && readyMessage) {\n            return readyMessage.timestamp - firstOutput.timestamp;\n        }\n        \n        return Date.now() - this.startTime;\n    }\n\n    generateReport() {\n        console.log('📊 Generating comprehensive runtime report...');\n        \n        const passed = this.results.filter(r => r.success).length;\n        const total = this.results.length;\n        const successRate = total > 0 ? (passed / total * 100).toFixed(1) : 0;\n        \n        const report = {\n            timestamp: new Date().toISOString(),\n            duration: Date.now() - this.startTime,\n            successRate: parseFloat(successRate),\n            passed,\n            total,\n            results: this.results,\n            consoleOutputCount: this.consoleOutput.length,\n            initializationTime: this.getInitializationTime(),\n            criticalIssues: this.getCriticalIssues(),\n            recommendations: this.getRecommendations(),\n            runtimeHealth: this.getRuntimeHealth()\n        };\n\n        // Write comprehensive report\n        const reportPath = path.join(__dirname, '../../ELECTRON_RUNTIME_VALIDATION_REPORT.md');\n        const reportContent = this.formatReport(report);\n        \n        fs.writeFileSync(reportPath, reportContent);\n        console.log(`📄 Report saved to: ${reportPath}`);\n        \n        this.printSummary(report);\n        \n        return report;\n    }\n\n    formatReport(report) {\n        return `# Electron Runtime Validation Report\n\n## 📊 Executive Summary\n- **Timestamp:** ${report.timestamp}\n- **Test Duration:** ${Math.round(report.duration / 1000)}s\n- **Initialization Time:** ${Math.round(report.initializationTime / 1000)}s\n- **Overall Success Rate:** ${report.successRate}%\n- **Tests Passed:** ${report.passed}/${report.total}\n- **Runtime Health:** ${report.runtimeHealth}\n\n## 🧪 Detailed Test Results\n### ✅ Passed Tests (${report.results.filter(r => r.success).length})\n${report.results.filter(r => r.success).map(r => `- **${r.test}**: ${r.details}`).join('\\n')}\n\n### ❌ Failed Tests (${report.results.filter(r => !r.success).length})\n${report.results.filter(r => !r.success).map(r => `- **${r.test}**: ${r.details}`).join('\\n')}\n\n## 🚨 Critical Issues\n${report.criticalIssues.length > 0 ? report.criticalIssues.map(i => `- ${i}`).join('\\n') : 'No critical issues detected'}\n\n## 💡 Recommendations\n${report.recommendations.map(r => `- ${r}`).join('\\n')}\n\n## 📋 Runtime Analysis\n- **Console Output Entries:** ${report.consoleOutputCount}\n- **Error Entries:** ${this.consoleOutput.filter(l => l.type === 'stderr').length}\n- **Initialization Messages:** ${this.consoleOutput.filter(l => l.message.includes('ready') || l.message.includes('✅')).length}\n- **Performance:** ${report.initializationTime < 10000 ? 'Good' : 'Slow'} (${Math.round(report.initializationTime / 1000)}s)\n\n## 🔍 Key Findings\n${this.getKeyFindings().map(f => `- ${f}`).join('\\n')}\n\n## 📝 Console Output Summary\n\\`\\`\\`\nTotal Entries: ${report.consoleOutputCount}\nStdout Entries: ${this.consoleOutput.filter(l => l.type === 'stdout').length}\nStderr Entries: ${this.consoleOutput.filter(l => l.type === 'stderr').length}\n\\`\\`\\`\n`;\n    }\n\n    getCriticalIssues() {\n        const issues = [];\n        \n        // Check for critical component failures\n        const criticalComponents = ['Database System', 'IPC Communication', 'Main Window', 'Application Ready'];\n        const failedCritical = this.results.filter(r => \n            criticalComponents.includes(r.test) && !r.success\n        );\n        \n        failedCritical.forEach(failure => {\n            issues.push(`🚨 CRITICAL: ${failure.test} - ${failure.details}`);\n        });\n        \n        // Check for critical errors in console\n        const criticalErrors = this.consoleOutput.filter(log => \n            log.type === 'stderr' && (\n                log.message.includes('TypeError:') ||\n                log.message.includes('Cannot read properties')\n            )\n        );\n        \n        if (criticalErrors.length > 0) {\n            issues.push(`🚨 CRITICAL: ${criticalErrors.length} JavaScript errors in runtime`);\n        }\n        \n        return issues;\n    }\n\n    getRecommendations() {\n        const recommendations = [];\n        const passed = this.results.filter(r => r.success).length;\n        const total = this.results.length;\n        const successRate = (passed / total * 100);\n        \n        // Overall health recommendations\n        if (successRate >= 90) {\n            recommendations.push('🎉 EXCELLENT - Application runtime is production-ready');\n        } else if (successRate >= 75) {\n            recommendations.push('✅ GOOD - Application runtime is stable with minor issues');\n        } else if (successRate >= 50) {\n            recommendations.push('⚠️ FAIR - Application has significant runtime issues requiring attention');\n        } else {\n            recommendations.push('❌ POOR - Application has critical runtime problems requiring immediate fixes');\n        }\n        \n        // Specific component recommendations\n        const failedTests = this.results.filter(r => !r.success);\n        failedTests.forEach(test => {\n            if (test.test === 'Database System') {\n                recommendations.push('🔧 URGENT: Fix database connection and initialization');\n            } else if (test.test === 'IPC Communication') {\n                recommendations.push('🔧 URGENT: Review and fix IPC handler registration');\n            } else if (test.test === 'Main Window') {\n                recommendations.push('🔧 URGENT: Check Electron main window creation process');\n            } else if (test.test === 'Critical Errors') {\n                recommendations.push('🔧 HIGH: Resolve JavaScript errors in runtime');\n            }\n        });\n        \n        // Performance recommendations\n        const initTime = this.getInitializationTime();\n        if (initTime > 15000) {\n            recommendations.push('⚡ PERFORMANCE: Optimize application startup time');\n        }\n        \n        return recommendations;\n    }\n\n    getRuntimeHealth() {\n        const passed = this.results.filter(r => r.success).length;\n        const total = this.results.length;\n        const successRate = (passed / total * 100);\n        const criticalIssues = this.getCriticalIssues().length;\n        \n        if (criticalIssues > 0) {\n            return '🚨 CRITICAL';\n        } else if (successRate >= 90) {\n            return '🎉 EXCELLENT';\n        } else if (successRate >= 75) {\n            return '✅ GOOD';\n        } else if (successRate >= 50) {\n            return '⚠️ FAIR';\n        } else {\n            return '❌ POOR';\n        }\n    }\n\n    getKeyFindings() {\n        const findings = [];\n        \n        // Successful components\n        const successfulComponents = this.results.filter(r => r.success).length;\n        findings.push(`✅ ${successfulComponents}/${this.results.length} components working correctly`);\n        \n        // Critical issues\n        const criticalIssues = this.getCriticalIssues().length;\n        if (criticalIssues > 0) {\n            findings.push(`🚨 ${criticalIssues} critical issues require immediate attention`);\n        }\n        \n        // Performance\n        const initTime = this.getInitializationTime();\n        if (initTime < 5000) {\n            findings.push('⚡ Fast initialization time - excellent performance');\n        } else if (initTime > 15000) {\n            findings.push('🐌 Slow initialization time - performance optimization needed');\n        }\n        \n        // Error analysis\n        const errorCount = this.consoleOutput.filter(l => \n            l.type === 'stderr' && l.message.includes('Error')).length;\n        if (errorCount === 0) {\n            findings.push('✅ No runtime errors detected - stable execution');\n        } else {\n            findings.push(`❌ ${errorCount} runtime errors detected - debugging required`);\n        }\n        \n        return findings;\n    }\n\n    printSummary(report) {\n        console.log('\\n' + '='.repeat(70));\n        console.log('📊 ELECTRON RUNTIME VALIDATION SUMMARY');\n        console.log('='.repeat(70));\n        console.log(`Duration: ${Math.round(report.duration / 1000)}s`);\n        console.log(`Initialization: ${Math.round(report.initializationTime / 1000)}s`);\n        console.log(`Success Rate: ${report.successRate}%`);\n        console.log(`Tests Passed: ${report.passed}/${report.total}`);\n        console.log(`Runtime Health: ${report.runtimeHealth}`);\n        console.log(`Critical Issues: ${report.criticalIssues.length}`);\n        console.log('='.repeat(70));\n        \n        if (report.runtimeHealth.includes('EXCELLENT')) {\n            console.log('🎉 OUTSTANDING - Application is production-ready!');\n        } else if (report.runtimeHealth.includes('GOOD')) {\n            console.log('✅ SOLID - Application is stable with minor issues');\n        } else if (report.runtimeHealth.includes('FAIR')) {\n            console.log('⚠️ NEEDS WORK - Application has significant issues');\n        } else {\n            console.log('❌ CRITICAL - Application has major problems requiring immediate fixes');\n        }\n    }\n\n    async cleanup() {\n        console.log('🧹 Cleaning up Electron process...');\n        \n        if (this.electronProcess && !this.electronProcess.killed) {\n            console.log('🔚 Terminating Electron process...');\n            \n            // Try graceful shutdown first\n            this.electronProcess.kill('SIGTERM');\n            \n            // Wait for graceful shutdown\n            await this.sleep(3000);\n            \n            // Force kill if still running\n            if (!this.electronProcess.killed) {\n                console.log('🔪 Force killing Electron process...');\n                this.electronProcess.kill('SIGKILL');\n            }\n        }\n    }\n\n    addResult(testName, success, details) {\n        this.results.push({\n            test: testName,\n            success,\n            details,\n            timestamp: new Date().toISOString()\n        });\n        \n        const status = success ? '✅' : '❌';\n        console.log(`${status} ${testName}: ${details}`);\n    }\n\n    getResults() {\n        const passed = this.results.filter(r => r.success).length;\n        const total = this.results.length;\n        const successRate = total > 0 ? (passed / total * 100) : 0;\n        const criticalIssues = this.getCriticalIssues().length;\n        \n        return {\n            success: successRate >= 75 && criticalIssues === 0,\n            passed,\n            total,\n            successRate,\n            criticalIssues,\n            runtimeHealth: this.getRuntimeHealth(),\n            details: `${passed}/${total} tests passed (${successRate.toFixed(1)}%) - ${this.getRuntimeHealth()}`\n        };\n    }\n\n    sleep(ms) {\n        return new Promise(resolve => setTimeout(resolve, ms));\n    }\n}\n\n// Run validation if executed directly\nif (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {\n    const validation = new ElectronRuntimeValidation();\n    validation.runValidation()\n        .then(result => {\n            if (result.success) {\n                console.log('\\n🎉 Electron Runtime Validation PASSED!');\n                console.log(`✅ ${result.passed}/${result.total} tests passed`);\n                console.log(`🏥 Runtime Health: ${result.runtimeHealth}`);\n                process.exit(0);\n            } else {\n                console.log('\\n💥 Electron Runtime Validation FAILED!');\n                console.log(`❌ Only ${result.passed}/${result.total} tests passed`);\n                console.log(`🚨 Critical Issues: ${result.criticalIssues}`);\n                console.log(`🏥 Runtime Health: ${result.runtimeHealth}`);\n                process.exit(1);\n            }\n        })\n        .catch(error => {\n            console.error('\\n💥 Validation execution failed:', error);\n            process.exit(1);\n        });\n}\n\nexport default ElectronRuntimeValidation;