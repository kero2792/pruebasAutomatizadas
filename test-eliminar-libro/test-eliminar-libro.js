const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');
const ReportGenerator = require('../report-generator');

class TestEliminarLibro {
    constructor() {
        this.driver = null;
        this.screenshotsDir = 'screenshots-eliminar-libro';
        this.reportsDir = 'reports';
        this.baseUrl = 'http://localhost:3000/dashboard.html';
        this.testResults = [];
        this.startTime = new Date();
        this.libroAEliminar = null; // Almacenará info del libro que se va a eliminar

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

    async esperarCargaLibros() {
        try {
            // Esperar que desaparezca el spinner de carga
            await this.driver.wait(
                until.elementIsNotVisible(this.driver.findElement(By.id('loadingSpinner'))),
                10000
            );

            // Esperar que aparezca la tabla o el mensaje de "no libros"
            await this.driver.wait(
                until.elementLocated(By.css('#libros-tbody, #noLibrosMessage')),
                10000
            );

            const screenshot = await this.takeScreenshot('carga_inicial', 'libros_cargados');
            this.addTestResult(
                'Carga Inicial',
                'PASS',
                'Lista de libros cargada correctamente',
                screenshot?.relativePath
            );

            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_carga', 'fallo_carga_libros');
            this.addTestResult(
                'Carga Inicial',
                'FAIL',
                `Error al cargar libros: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async verificarLibrosDisponibles() {
        try {
            const tbody = await this.driver.findElement(By.id('libros-tbody'));
            const filas = await tbody.findElements(By.tagName('tr'));

            if (filas.length === 0) {
                // Verificar si hay mensaje de "no libros"
                const noLibrosMsg = await this.driver.findElement(By.id('noLibrosMessage'));
                const isVisible = await noLibrosMsg.isDisplayed();

                if (isVisible) {
                    const screenshot = await this.takeScreenshot('sin_libros', 'no_hay_libros_disponibles');
                    this.addTestResult(
                        'Verificar Libros',
                        'SKIP',
                        'No hay libros disponibles para eliminar',
                        screenshot?.relativePath
                    );
                    return false;
                }
            }

            const screenshot = await this.takeScreenshot('libros_disponibles', 'hay_libros_para_eliminar');
            this.addTestResult(
                'Verificar Libros',
                'PASS',
                `Se encontraron ${filas.length} libro(s) disponible(s) para eliminar`,
                screenshot?.relativePath
            );

            return filas.length > 0;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_verificacion', 'fallo_verificar_libros');
            this.addTestResult(
                'Verificar Libros',
                'FAIL',
                `Error al verificar libros disponibles: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async obtenerInfoPrimerLibro() {
        try {
            const tbody = await this.driver.findElement(By.id('libros-tbody'));
            const primeraFila = await tbody.findElement(By.tagName('tr'));

            // Obtener información del libro antes de eliminarlo
            const celdas = await primeraFila.findElements(By.tagName('td'));

            const libroInfo = {
                id: await celdas[0].getText(),
                titulo: await celdas[1].getText(),
                autor: await celdas[2].getText(),
                estadoOriginal: await celdas[8].getText() // Columna de estado
            };

            this.libroAEliminar = libroInfo;

            const screenshot = await this.takeScreenshot('info_libro', 'datos_libro_a_eliminar');
            this.addTestResult(
                'Obtener Info Libro',
                'PASS',
                `Información obtenida - ID: ${libroInfo.id}, Título: ${libroInfo.titulo}, Estado: ${libroInfo.estadoOriginal}`,
                screenshot?.relativePath
            );

            return libroInfo;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_info_libro', 'fallo_obtener_info');
            this.addTestResult(
                'Obtener Info Libro',
                'FAIL',
                `Error al obtener información del libro: ${error.message}`,
                screenshot?.relativePath
            );
            return null;
        }
    }

    async clickEliminarPrimerLibro() {
        try {
            // Buscar el primer botón de eliminar (icono de basura)
            const btnEliminar = await this.driver.wait(
                until.elementLocated(By.css('.btn-danger.btn-sm i.bi-trash')),
                5000
            );

            // Hacer clic en el botón de eliminar (necesitamos hacer clic en el botón padre)
            const botonEliminar = await btnEliminar.findElement(By.xpath('..'));
            await botonEliminar.click();

            const screenshot = await this.takeScreenshot('click_eliminar', 'boton_eliminar_presionado');
            this.addTestResult(
                'Click Eliminar',
                'PASS',
                'Botón de eliminar presionado',
                screenshot?.relativePath
            );

            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_click_eliminar', 'fallo_click_eliminar');
            this.addTestResult(
                'Click Eliminar',
                'FAIL',
                `Error al hacer clic en eliminar: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async manejarModalSweetAlert() {
        try {
            // Esperar que aparezca el modal de SweetAlert
            const swalModal = await this.driver.wait(
                until.elementLocated(By.css('.swal2-popup.swal-eliminar-libro')),
                10000
            );

            await this.driver.wait(
                until.elementIsVisible(swalModal),
                5000
            );

            const screenshot = await this.takeScreenshot('swal_modal', 'sweetalert_confirmacion');
            this.addTestResult(
                'Modal SweetAlert',
                'PASS',
                'Modal de confirmación SweetAlert mostrado correctamente',
                screenshot?.relativePath
            );

            // Buscar y hacer clic en el botón de confirmar eliminación
            const btnConfirmar = await this.driver.wait(
                until.elementLocated(By.css('.btn-confirmar-eliminar, .swal2-confirm')),
                5000
            );

            await btnConfirmar.click();

            const screenshotConfirmado = await this.takeScreenshot('confirmacion_sweetalert', 'boton_confirmar_presionado');
            this.addTestResult(
                'Confirmar Eliminación SweetAlert',
                'PASS',
                'Botón de confirmar eliminación presionado en SweetAlert',
                screenshotConfirmado?.relativePath
            );

            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_sweetalert', 'fallo_manejar_sweetalert');
            this.addTestResult(
                'Modal SweetAlert',
                'FAIL',
                `Error al manejar modal SweetAlert: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async verificarMensajeEliminacion() {
        try {
            // Primero esperar que aparezca el modal de éxito de SweetAlert
            const swalExito = await this.driver.wait(
                until.elementLocated(By.css('.swal2-popup.swal-exito-eliminar, .swal2-popup:has(.swal2-success)')),
                10000
            );

            await this.driver.wait(
                until.elementIsVisible(swalExito),
                3000
            );

            const screenshotSwal = await this.takeScreenshot('swal_exito', 'sweetalert_eliminado');
            this.addTestResult(
                'SweetAlert Éxito',
                'PASS',
                'Modal de éxito SweetAlert mostrado correctamente',
                screenshotSwal?.relativePath
            );

            // Cerrar el modal de SweetAlert haciendo clic en OK
            const btnOk = await this.driver.findElement(By.css('.swal2-confirm'));
            await btnOk.click();

            // Luego buscar el mensaje de éxito en la interfaz principal
            const mensajeExito = await this.driver.wait(
                until.elementLocated(By.xpath('//*[contains(text(), "Libro eliminado correctamente")]')),
                10000
            );

            await this.driver.wait(
                until.elementIsVisible(mensajeExito),
                3000
            );

            const textoMensaje = await mensajeExito.getText();
            const screenshot = await this.takeScreenshot('mensaje_eliminacion', 'libro_eliminado_mensaje');

            this.addTestResult(
                'Mensaje de Eliminación',
                'PASS',
                `Mensaje de eliminación mostrado: "${textoMensaje}"`,
                screenshot?.relativePath
            );
            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_mensaje_eliminacion', 'mensaje_no_mostrado');
            this.addTestResult(
                'Mensaje de Eliminación',
                'FAIL',
                `No se mostró el mensaje "Libro eliminado correctamente": ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async verificarCambioEstado() {
        try {
            // Esperar que se actualice la tabla
            await this.driver.sleep(2000);

            // Buscar el libro por su ID y verificar que el estado cambió
            const tbody = await this.driver.findElement(By.id('libros-tbody'));
            const filas = await tbody.findElements(By.tagName('tr'));

            let libroEncontrado = false;
            let nuevoEstado = '';

            for (const fila of filas) {
                const celdas = await fila.findElements(By.tagName('td'));
                const id = await celdas[0].getText();

                if (id === this.libroAEliminar.id) {
                    libroEncontrado = true;
                    const celdaEstado = celdas[8]; // Columna de estado
                    nuevoEstado = await celdaEstado.getText();

                    // Verificar que el estado cambió a "No disponible"
                    if (nuevoEstado.includes('No disponible')) {
                        const screenshot = await this.takeScreenshot('estado_actualizado', 'libro_no_disponible');
                        this.addTestResult(
                            'Verificar Estado',
                            'PASS',
                            `Estado actualizado correctamente de "${this.libroAEliminar.estadoOriginal}" a "${nuevoEstado}"`,
                            screenshot?.relativePath
                        );
                        return true;
                    } else {
                        const screenshot = await this.takeScreenshot('estado_no_cambio', 'estado_inesperado');
                        this.addTestResult(
                            'Verificar Estado',
                            'FAIL',
                            `El estado no cambió como se esperaba. Estado actual: "${nuevoEstado}"`,
                            screenshot?.relativePath
                        );
                        return false;
                    }
                }
            }

            if (!libroEncontrado) {
                const screenshot = await this.takeScreenshot('libro_no_encontrado', 'libro_desaparecio');
                this.addTestResult(
                    'Verificar Estado',
                    'FAIL',
                    `No se encontró el libro con ID ${this.libroAEliminar.id} en la tabla`,
                    screenshot?.relativePath
                );
                return false;
            }

        } catch (error) {
            const screenshot = await this.takeScreenshot('error_verificar_estado', 'fallo_verificar_estado');
            this.addTestResult(
                'Verificar Estado',
                'FAIL',
                `Error al verificar el cambio de estado: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async testEliminarLibro() {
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

            // Paso 1: Esperar que carguen los libros
            const librosCargados = await this.esperarCargaLibros();
            if (!librosCargados) throw new Error('No se pudieron cargar los libros');

            // Paso 2: Verificar que hay libros disponibles para eliminar
            const hayLibros = await this.verificarLibrosDisponibles();
            if (!hayLibros) {
                return {
                    success: false,
                    message: 'No hay libros disponibles para eliminar. Agrega primero algunos libros.',
                    skipped: true
                };
            }

            // Paso 3: Obtener información del libro que se va a eliminar
            const infoLibro = await this.obtenerInfoPrimerLibro();
            if (!infoLibro) throw new Error('No se pudo obtener información del libro');

            // Paso 4: Hacer clic en eliminar del primer libro
            const clickRealizado = await this.clickEliminarPrimerLibro();
            if (!clickRealizado) throw new Error('No se pudo hacer clic en eliminar');

            // Paso 5: Manejar el modal de confirmación SweetAlert
            const confirmacionOk = await this.manejarModalSweetAlert();
            if (!confirmacionOk) throw new Error('No se pudo manejar la confirmación SweetAlert');

            // Paso 6: Verificar mensaje de eliminación exitosa (único criterio de validación)
            const mensajeOk = await this.verificarMensajeEliminacion();

            if (mensajeOk) {
                this.addTestResult(
                    'Resultado Final',
                    'PASS',
                    'Libro eliminado exitosamente - Mensaje de éxito confirmado'
                );
                return {
                    success: true,
                    message: `Prueba exitosa: Libro "${infoLibro.titulo}" eliminado correctamente - Se mostró el mensaje "Libro eliminado correctamente"`
                };
            } else {
                this.addTestResult(
                    'Resultado Final',
                    'FAIL',
                    'No se mostró el mensaje de eliminación esperado'
                );
                return {
                    success: false,
                    message: 'Prueba fallida: No se mostró el mensaje de eliminación esperado'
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

async function ejecutarTestEliminarLibro() {
    const test = new TestEliminarLibro();

    try {
        await test.setup();
        const resultado = await test.testEliminarLibro();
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
    ejecutarTestEliminarLibro().then(resultado => {
        if (resultado.skipped) {
            console.log('⚠️  Test omitido');
        } else {
            console.log(resultado.success ? '✅ Test exitoso' : '❌ Test fallido');
        }
        console.log(resultado.message);
        process.exit(resultado.success ? 0 : 1);
    }).catch(console.error);
}

module.exports = { TestEliminarLibro, ejecutarTestEliminarLibro };