const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');
const ReportGenerator = require('../report-generator');

class TestCrearUsuario {
    constructor() {
        this.driver = null;
        this.screenshotsDir = 'screenshots';
        this.reportsDir = 'reports';
        this.baseUrl = 'http://localhost:3000/crearCuenta.html';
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

    async verificarMensajeExito() {
        let resultadoExitoso = false;
        let mensajeResultado = '';
        let tipoResultado = '';
        let screenshotsPath = [];

        try {
            const mensajeExito = await this.driver.wait(
                until.elementLocated(By.id('successMessage')),
                10000
            );

            await this.driver.wait(
                until.elementIsVisible(mensajeExito),
                5000
            );

            const screenshotMensaje = await this.takeScreenshot('mensaje_exito', 'banner_cuenta_creada');
            if (screenshotMensaje) {
                screenshotsPath.push(screenshotMensaje.relativePath);
            }

            const alertElement = await mensajeExito.findElement(By.css('.alert'));
            const mensajeTexto = await alertElement.getText();

            const esMensajeExito = mensajeTexto.toLowerCase().includes('cuenta creada exitosamente') ||
                mensajeTexto.toLowerCase().includes('exitosamente') ||
                mensajeTexto.toLowerCase().includes('éxito');

            if (!esMensajeExito) {
                this.addTestResult(
                    'Mensaje Incorrecto',
                    'FAIL',
                    `Mensaje no es de éxito: "${mensajeTexto}"`,
                    screenshotMensaje?.relativePath
                );

                return {
                    exitoso: false,
                    tipo: 'Mensaje incorrecto',
                    mensaje: mensajeTexto,
                    screenshots: screenshotsPath
                };
            }

            mensajeResultado = mensajeTexto;

            this.addTestResult(
                'Mensaje de Éxito Detectado',
                'PASS',
                `Mensaje exitoso: "${mensajeTexto}"`,
                screenshotMensaje?.relativePath
            );

            await this.driver.sleep(4000);

            const currentUrl = await this.driver.getCurrentUrl();

            const screenshotRedirect = await this.takeScreenshot('redireccion_final', 'pagina_destino');
            if (screenshotRedirect) {
                screenshotsPath.push(screenshotRedirect.relativePath);
            }

            const fueRedirigido = currentUrl.includes('index.html') ||
                (currentUrl.endsWith('/') && !currentUrl.includes('crearCuenta.html')) ||
                currentUrl === 'http://localhost:3000/' ||
                currentUrl === 'http://localhost:3000/index.html';

            if (fueRedirigido && currentUrl !== this.baseUrl) {
                resultadoExitoso = true;
                tipoResultado = 'Flujo completo (Mensaje + Redirección automática)';
                mensajeResultado = `Mensaje: "${mensajeTexto}" + Redirección a: ${currentUrl}`;

                this.addTestResult(
                    'Redirección Automática Exitosa',
                    'PASS',
                    `Redirigido automáticamente a: ${currentUrl}`,
                    screenshotRedirect?.relativePath
                );

                this.addTestResult(
                    'Flujo Completo',
                    'PASS',
                    'Mensaje de éxito + Redirección automática confirmados',
                    screenshotRedirect?.relativePath
                );
            } else {
                this.addTestResult(
                    'Redirección Fallida',
                    'FAIL',
                    `No redirigió automáticamente. URL actual: ${currentUrl}`,
                    screenshotRedirect?.relativePath
                );

                resultadoExitoso = true;
                tipoResultado = 'Mensaje exitoso sin redirección automática';
                mensajeResultado = `Mensaje confirmado: "${mensajeTexto}", pero no redirigió`;
            }

        } catch (mensajeError) {
            const screenshotError = await this.takeScreenshot('sin_mensaje', 'mensaje_no_detectado');
            if (screenshotError) {
                screenshotsPath.push(screenshotError.relativePath);
            }

            this.addTestResult(
                'Mensaje No Detectado',
                'FAIL',
                `No aparece mensaje de éxito: ${mensajeError.message}`,
                screenshotError?.relativePath
            );

            try {
                const currentUrl = await this.driver.getCurrentUrl();
                if (currentUrl !== this.baseUrl && (currentUrl.includes('index.html') || currentUrl.endsWith('/'))) {
                    resultadoExitoso = true;
                    tipoResultado = 'Redirección directa (sin mensaje visual)';
                    mensajeResultado = `Redirección directa a: ${currentUrl}`;
                } else {
                    resultadoExitoso = false;
                    tipoResultado = 'Sin mensaje ni redirección';
                    mensajeResultado = 'No se detectó ni mensaje visual ni redirección';
                }
            } catch (urlError) {
                resultadoExitoso = false;
                tipoResultado = 'Error completo';
                mensajeResultado = `Error verificando resultado: ${mensajeError.message}`;
            }
        }

        return {
            exitoso: resultadoExitoso,
            tipo: tipoResultado,
            mensaje: mensajeResultado,
            screenshots: screenshotsPath
        };
    }

    async testCrearUsuarioExitosamente() {
        try {
            await this.driver.get(this.baseUrl);
            await this.driver.sleep(1000);
            const screenshot1 = await this.takeScreenshot('step1', 'pagina_cargada');

            const title = await this.driver.getTitle();
            if (!title.includes('Crear Cuenta')) {
                throw new Error(`❌ Página incorrecta. Título encontrado: "${title}"`);
            }
            this.addTestResult('Navegación', 'PASS', `Página cargada: ${title}`, screenshot1?.relativePath);

            const nombreInput = await this.driver.findElement(By.id('nombre'));
            await nombreInput.clear();
            await nombreInput.sendKeys('Juan Carlos');
            const screenshot2 = await this.takeScreenshot('step2', 'nombre_completado');
            this.addTestResult('Campo Nombre', 'PASS', 'Nombre ingresado: "Juan Carlos"', screenshot2?.relativePath);

            const apellidoInput = await this.driver.findElement(By.id('apellido'));
            await apellidoInput.clear();
            await apellidoInput.sendKeys('Pérez González');
            const screenshot3 = await this.takeScreenshot('step3', 'apellido_completado');
            this.addTestResult('Campo Apellido', 'PASS', 'Apellido ingresado: "Pérez González"', screenshot3?.relativePath);

            const telefonoInput = await this.driver.findElement(By.id('telefono'));
            await telefonoInput.clear();
            await telefonoInput.sendKeys('829-555-1234');
            const screenshot4 = await this.takeScreenshot('step4', 'telefono_completado');
            this.addTestResult('Campo Teléfono', 'PASS', 'Teléfono ingresado: "829-555-1234"', screenshot4?.relativePath);

            const emailInput = await this.driver.findElement(By.id('correoelectronico'));
            const uniqueEmail = `juan.carlos.test.${Date.now()}@ejemplo.com`;
            await emailInput.clear();
            await emailInput.sendKeys(uniqueEmail);
            const screenshot5 = await this.takeScreenshot('step5', 'email_completado');
            this.addTestResult('Campo Email', 'PASS', `Email ingresado: "${uniqueEmail}"`, screenshot5?.relativePath);

            const passwordInput = await this.driver.findElement(By.id('contrasena'));
            const password = 'MiPassword123!';
            await passwordInput.clear();
            await passwordInput.sendKeys(password);
            const screenshot6 = await this.takeScreenshot('step6', 'contrasena_completada');
            this.addTestResult('Campo Contraseña', 'PASS', 'Contraseña ingresada correctamente', screenshot6?.relativePath);

            const confirmPasswordInput = await this.driver.findElement(By.id('confirmarContrasena'));
            await confirmPasswordInput.clear();
            await confirmPasswordInput.sendKeys(password);
            const screenshot7 = await this.takeScreenshot('step7', 'confirmar_contrasena_completada');
            this.addTestResult('Confirmar Contraseña', 'PASS', 'Contraseña confirmada correctamente', screenshot7?.relativePath);

            const screenshotForm = await this.takeScreenshot('formulario', 'completado_listo_enviar');
            this.addTestResult('Formulario Completo', 'PASS', 'Todos los campos completados', screenshotForm?.relativePath);

            const submitButton = await this.driver.findElement(By.id('submitBtn'));
            const buttonText = await submitButton.getText();
            await submitButton.click();
            this.addTestResult('Envío Formulario', 'PASS', `Clic en botón: "${buttonText}"`);

            await this.driver.sleep(1000);

            try {
                const processingText = await submitButton.getText();
                if (processingText.includes('Creando')) {
                    const screenshotProcessing = await this.takeScreenshot('procesando', 'boton_estado_procesamiento');
                    this.addTestResult('Estado Procesamiento', 'PASS', `Botón en estado: "${processingText}"`, screenshotProcessing?.relativePath);
                }
            } catch (e) { }

            const verificacionResultado = await this.verificarMensajeExito();

            let resultadoExitoso = verificacionResultado.exitoso;
            let mensajeResultado = verificacionResultado.mensaje;

            if (resultadoExitoso) {
                this.addTestResult('Resultado Final', 'PASS', `Usuario creado exitosamente: ${mensajeResultado}`);
                return {
                    success: true,
                    message: 'Usuario creado exitosamente',
                    details: mensajeResultado
                };
            } else {
                this.addTestResult('Resultado Final', 'FAIL', 'No se pudo confirmar la creación del usuario');
                return {
                    success: false,
                    message: 'No se pudo confirmar la creación del usuario',
                    details: mensajeResultado
                };
            }

        } catch (error) {
            const screenshotError = await this.takeScreenshot('ERROR', 'fallo_test');
            this.addTestResult('Error Fatal', 'FAIL', `Error: ${error.message}`, screenshotError?.relativePath);

            return {
                success: false,
                message: 'Error durante la ejecución del test',
                details: error.message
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

async function ejecutarTest() {
    const testSuite = new TestCrearUsuario();

    try {
        await testSuite.setup();
        const resultado = await testSuite.testCrearUsuarioExitosamente();
        const reportPath = testSuite.generateHtmlReport();
        await testSuite.teardown();
    } catch (error) {
        await testSuite.teardown();
    }
}

if (require.main === module) {
    ejecutarTest().catch(console.error);
}

module.exports = { TestCrearUsuario, ejecutarTest };