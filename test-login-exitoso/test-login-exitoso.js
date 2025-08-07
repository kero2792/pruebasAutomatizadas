const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');
const ReportGenerator = require('../report-generator');

class TestLoginExitoso {
    constructor() {
        this.driver = null;
        this.screenshotsDir = 'screenshots-login';
        this.reportsDir = 'reports-login';
        this.baseUrl = 'http://localhost:3000/index.html';
        this.testResults = [];
        this.startTime = new Date();

        [this.screenshotsDir, this.reportsDir].forEach(dir => {
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
        });
    }

    async setup() {
        const options = new chrome.Options();
        options.addArguments('--no-sandbox');
        options.addArguments('--disable-dev-shm-usage');
        options.addArguments('--window-size=1920,1080');
        options.addArguments('--disable-web-security');
        options.addArguments('--allow-running-insecure-content');

        this.driver = await new Builder()
            .forBrowser('chrome')
            .setChromeOptions(options)
            .build();

        await this.driver.manage().setTimeouts({ implicit: 10000 });
    }

    async teardown() {
        if (this.driver) {
            await this.driver.quit();
        }
    }

    async takeScreenshot(step, description) {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
            const filename = `${step}_${description}_${timestamp}.png`;
            const fullPath = path.join(this.screenshotsDir, filename);

            const screenshot = await this.driver.takeScreenshot();
            fs.writeFileSync(fullPath, screenshot, 'base64');

            return {
                path: fullPath,
                filename: filename,
                relativePath: `${this.screenshotsDir}/${filename}`
            };
        } catch (error) {
            return null;
        }
    }

    addTestResult(step, status, message, screenshotPath = null) {
        this.testResults.push({
            step,
            status,
            message,
            timestamp: new Date().toISOString(),
            screenshot: screenshotPath
        });
    }

    async verificarRedireccionExito() {
        const expectedUrl = 'http://localhost:3000/dashboard.html';

        try {
            await this.driver.wait(async () => {
                const currentUrl = await this.driver.getCurrentUrl();
                return currentUrl === expectedUrl;
            }, 10000);

            await this.driver.wait(until.titleContains('Dashboard'), 5000);

            const screenshotRedirect = await this.takeScreenshot('redireccion_exitosa', 'dashboard_page');
            this.addTestResult(
                'Redirección Exitosa',
                'PASS',
                `Redirigido correctamente a ${expectedUrl}`,
                screenshotRedirect?.relativePath
            );

            return true;
        } catch (error) {
            const currentUrl = await this.driver.getCurrentUrl();
            const screenshotError = await this.takeScreenshot('error_redireccion', 'fallo_redireccion');

            this.addTestResult(
                'Redirección Fallida',
                'FAIL',
                `Se esperaba redirección a ${expectedUrl} pero se obtuvo: ${currentUrl}`,
                screenshotError?.relativePath
            );

            return false;
        }
    }

    async testLoginExitoso() {
        try {
            await this.driver.get(this.baseUrl);
            await this.driver.sleep(1000);
            const screenshot1 = await this.takeScreenshot('step1', 'pagina_login_cargada');
            this.addTestResult(
                'Cargar Página Login',
                'PASS',
                'Página de login cargada correctamente',
                screenshot1?.relativePath
            );

            const email = '20240275@itla.edu.do';
            const emailInput = await this.driver.findElement(By.id('inputEmail'));
            await emailInput.clear();
            await emailInput.sendKeys(email);
            const screenshot2 = await this.takeScreenshot('step2', 'email_ingresado');
            this.addTestResult(
                'Ingresar Email',
                'PASS',
                `Email ingresado: ${email}`,
                screenshot2?.relativePath
            );

            const password = '123';
            const passwordInput = await this.driver.findElement(By.id('inputPassword'));
            await passwordInput.clear();
            await passwordInput.sendKeys(password);
            const screenshot3 = await this.takeScreenshot('step3', 'password_ingresado');
            this.addTestResult(
                'Ingresar Contraseña',
                'PASS',
                'Contraseña ingresada',
                screenshot3?.relativePath
            );

            const submitButton = await this.driver.findElement(By.css('button[type="submit"]'));
            await submitButton.click();
            const screenshot4 = await this.takeScreenshot('step4', 'boton_presionado');
            this.addTestResult(
                'Presionar Botón Entrar',
                'PASS',
                'Botón de login presionado',
                screenshot4?.relativePath
            );

            const loginExitoso = await this.verificarRedireccionExito();

            if (loginExitoso) {
                this.addTestResult(
                    'Login Exitoso',
                    'PASS',
                    'Login completado exitosamente - Usuario redirigido al dashboard'
                );
                return {
                    success: true,
                    message: 'Login exitoso - Redirección a dashboard confirmada'
                };
            } else {
                this.addTestResult(
                    'Login Fallido',
                    'FAIL',
                    'No se pudo completar el login exitosamente'
                );
                return {
                    success: false,
                    message: 'Fallo en el login - No se redirigió al dashboard'
                };
            }
        } catch (error) {
            const screenshotError = await this.takeScreenshot('error', 'fallo_test');
            this.addTestResult(
                'Error en Test',
                'FAIL',
                `Error durante la ejecución: ${error.message}`,
                screenshotError?.relativePath
            );
            return {
                success: false,
                message: `Error durante el test: ${error.message}`
            };
        }
    }

    generateHtmlReport() {
        const reportGenerator = new ReportGenerator(
            this.testResults,
            this.startTime,
            this.baseUrl
        );
        return reportGenerator.generateHtmlReport();
    }
}

async function ejecutarTestLogin() {
    const testLogin = new TestLoginExitoso();

    try {
        await testLogin.setup();
        const resultado = await testLogin.testLoginExitoso();
        const reportPath = testLogin.generateHtmlReport();
        console.log(`📄 Reporte generado: ${reportPath}`);
        return resultado;
    } catch (error) {
        console.error('Error en la ejecución:', error);
        return {
            success: false,
            message: `Error en la ejecución: ${error.message}`
        };
    } finally {
        await testLogin.teardown();
    }
}

if (require.main === module) {
    ejecutarTestLogin().then(resultado => {
        console.log(resultado.success ? '✅ Test exitoso' : '❌ Test fallido');
        console.log(resultado.message);
        process.exit(resultado.success ? 0 : 1);
    }).catch(console.error);
}

module.exports = { TestLoginExitoso, ejecutarTestLogin };