const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');
const ReportGenerator = require('../report-generator');

class TestAgregarLibro {
    constructor() {
        this.driver = null;
        this.screenshotsDir = 'screenshots-agregar-libro';
        this.reportsDir = 'reports';
        this.baseUrl = 'http://localhost:3000/dashboard.html';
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

    async abrirModalAgregarLibro() {
        try {
            const agregarBtn = await this.driver.wait(
                until.elementLocated(By.xpath('//button[contains(., "Añadir Libro")]')),
                5000
            );
            await agregarBtn.click();

            const modal = await this.driver.wait(
                until.elementLocated(By.id('modalLibro')),
                5000
            );

            const screenshot = await this.takeScreenshot('abrir_modal', 'modal_agregar_libro');
            this.addTestResult(
                'Abrir Modal',
                'PASS',
                'Modal de agregar libro abierto correctamente',
                screenshot?.relativePath
            );

            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_modal', 'fallo_al_abrir_modal');
            this.addTestResult(
                'Abrir Modal',
                'FAIL',
                `Error al abrir modal: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async llenarFormularioLibro() {
        const libroData = {
            titulo: 'El Principito',
            autor: 'Antoine de Saint-Exupéry',
            editorial: 'Editorial Salamandra',
            anio: 1943,
            isbn: '978-84-376-0494-7',
            precio: 15.99,
            stock: 10
        };

        try {
            await this.driver.wait(until.elementLocated(By.id('titulo')), 5000);

            await this.driver.findElement(By.id('titulo')).sendKeys(libroData.titulo);
            await this.driver.findElement(By.id('autor')).sendKeys(libroData.autor);
            await this.driver.findElement(By.id('editorial')).sendKeys(libroData.editorial);
            await this.driver.findElement(By.id('anio_publicacion')).sendKeys(libroData.anio.toString());
            await this.driver.findElement(By.id('isbn')).sendKeys(libroData.isbn);
            await this.driver.findElement(By.id('precio')).sendKeys(libroData.precio.toString());
            await this.driver.findElement(By.id('stock')).sendKeys(libroData.stock.toString());

            const screenshot = await this.takeScreenshot('formulario_llenado', 'datos_libro_ingresados');
            this.addTestResult(
                'Llenar Formulario',
                'PASS',
                'Formulario de libro llenado correctamente',
                screenshot?.relativePath
            );

            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_formulario', 'fallo_llenado_formulario');
            this.addTestResult(
                'Llenar Formulario',
                'FAIL',
                `Error al llenar formulario: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async enviarFormulario() {
        try {
            const guardarBtn = await this.driver.findElement(By.id('btnGuardar'));
            await guardarBtn.click();

            const screenshot = await this.takeScreenshot('formulario_enviado', 'boton_presionado');
            this.addTestResult(
                'Enviar Formulario',
                'PASS',
                'Botón de guardar presionado',
                screenshot?.relativePath
            );

            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_envio', 'fallo_al_enviar_formulario');
            this.addTestResult(
                'Enviar Formulario',
                'FAIL',
                `Error al presionar botón de guardar: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async verificarMensajeExito() {
        try {
            // Buscar el mensaje de éxito en cualquier parte de la página
            const mensajeExito = await this.driver.wait(
                until.elementLocated(By.xpath('//*[contains(text(), "Libro añadido correctamente")]')),
                10000
            );

            // Verificar que el mensaje es visible
            await this.driver.wait(
                until.elementIsVisible(mensajeExito),
                3000
            );

            const textoMensaje = await mensajeExito.getText();
            const screenshot = await this.takeScreenshot('mensaje_exito', 'libro_agregado_mensaje');

            this.addTestResult(
                'Mensaje de Éxito',
                'PASS',
                `Mensaje de éxito mostrado: "${textoMensaje}"`,
                screenshot?.relativePath
            );
            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_mensaje', 'mensaje_no_mostrado');
            this.addTestResult(
                'Mensaje de Éxito',
                'FAIL',
                `No se mostró el mensaje "Libro añadido correctamente": ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async testAgregarLibro() {
        try {
            await this.driver.get(this.baseUrl);
            await this.driver.sleep(2000);

            const screenshotInicio = await this.takeScreenshot('inicio', 'pagina_dashboard');
            this.addTestResult(
                'Inicio',
                'PASS',
                'Página de dashboard cargada correctamente',
                screenshotInicio?.relativePath
            );

            // Paso 1: Abrir modal de agregar libro
            const modalAbierto = await this.abrirModalAgregarLibro();
            if (!modalAbierto) throw new Error('No se pudo abrir el modal');

            // Paso 2: Llenar formulario con datos del libro
            const formularioLlenado = await this.llenarFormularioLibro();
            if (!formularioLlenado) throw new Error('No se pudo llenar el formulario');

            // Paso 3: Enviar formulario
            const formularioEnviado = await this.enviarFormulario();
            if (!formularioEnviado) throw new Error('No se pudo enviar el formulario');

            // Paso 4: Verificar mensaje de éxito (único criterio de validación)
            const mensajeOk = await this.verificarMensajeExito();

            if (mensajeOk) {
                this.addTestResult(
                    'Resultado Final',
                    'PASS',
                    'Libro agregado exitosamente - Mensaje de éxito confirmado'
                );
                return {
                    success: true,
                    message: 'Prueba exitosa: Se mostró el mensaje "Libro añadido correctamente"'
                };
            } else {
                this.addTestResult(
                    'Resultado Final',
                    'FAIL',
                    'No se mostró el mensaje de éxito esperado'
                );
                return {
                    success: false,
                    message: 'Prueba fallida: No se mostró el mensaje de éxito esperado'
                };
            }
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_test', 'fallo_prueba');
            this.addTestResult(
                'Error en Test',
                'FAIL',
                `Error durante la prueba: ${error.message}`,
                screenshot?.relativePath
            );
            return {
                success: false,
                message: `Error en la prueba: ${error.message}`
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

async function ejecutarTestAgregarLibro() {
    const test = new TestAgregarLibro();

    try {
        await test.setup();
        const resultado = await test.testAgregarLibro();
        const reportPath = test.generateHtmlReport();
        console.log(`📄 Reporte generado: ${reportPath}`);
        return resultado;
    } catch (error) {
        console.error('Error en la ejecución:', error);
        return {
            success: false,
            message: `Error en la ejecución: ${error.message}`
        };
    } finally {
        await test.teardown();
    }
}

if (require.main === module) {
    ejecutarTestAgregarLibro().then(resultado => {
        console.log(resultado.success ? '✅ Test exitoso' : '❌ Test fallido');
        console.log(resultado.message);
        process.exit(resultado.success ? 0 : 1);
    }).catch(console.error);
}

module.exports = { TestAgregarLibro, ejecutarTestAgregarLibro };