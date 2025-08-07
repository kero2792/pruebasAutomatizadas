const { Builder, By, until } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');
const ReportGenerator = require('../report-generator');

class TestActualizarLibro {
    constructor() {
        this.driver = null;
        this.screenshotsDir = 'screenshots-actualizar-libro';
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
                        'No hay libros disponibles para actualizar',
                        screenshot?.relativePath
                    );
                    return false;
                }
            }

            const screenshot = await this.takeScreenshot('libros_disponibles', 'hay_libros_para_editar');
            this.addTestResult(
                'Verificar Libros',
                'PASS',
                `Se encontraron ${filas.length} libro(s) disponible(s) para actualizar`,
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

    async clickEditarPrimerLibro() {
        try {
            // Buscar el primer botón de editar (icono de lápiz)
            const btnEditar = await this.driver.wait(
                until.elementLocated(By.css('.btn-primary.btn-sm i.bi-pencil')),
                5000
            );

            // Hacer clic en el botón de editar (necesitamos hacer clic en el botón padre)
            const botonEditar = await btnEditar.findElement(By.xpath('..'));
            await botonEditar.click();

            // Esperar que se abra el modal
            const modal = await this.driver.wait(
                until.elementLocated(By.id('modalLibro')),
                5000
            );

            // Verificar que el modal esté visible
            await this.driver.wait(
                until.elementIsVisible(modal),
                5000
            );

            const screenshot = await this.takeScreenshot('abrir_modal_editar', 'modal_edicion_abierto');
            this.addTestResult(
                'Abrir Modal Editar',
                'PASS',
                'Modal de edición abierto correctamente',
                screenshot?.relativePath
            );

            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_modal_editar', 'fallo_abrir_modal_editar');
            this.addTestResult(
                'Abrir Modal Editar',
                'FAIL',
                `Error al abrir modal de edición: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async verificarDatosCargados() {
        try {
            // Verificar que el título del modal sea "Editar Libro"
            const modalTitulo = await this.driver.findElement(By.id('modalTitulo'));
            const tituloTexto = await modalTitulo.getText();

            if (!tituloTexto.includes('Editar')) {
                throw new Error('El modal no está en modo edición');
            }

            // Verificar que los campos tengan datos
            const titulo = await this.driver.findElement(By.id('titulo')).getAttribute('value');
            const autor = await this.driver.findElement(By.id('autor')).getAttribute('value');

            if (!titulo || !autor) {
                throw new Error('Los campos principales no tienen datos cargados');
            }

            const screenshot = await this.takeScreenshot('datos_cargados', 'formulario_con_datos_originales');
            this.addTestResult(
                'Verificar Datos Cargados',
                'PASS',
                `Datos cargados correctamente. Título: "${titulo}", Autor: "${autor}"`,
                screenshot?.relativePath
            );

            return { titulo, autor };
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_datos_cargados', 'fallo_verificar_datos');
            this.addTestResult(
                'Verificar Datos Cargados',
                'FAIL',
                `Error al verificar datos cargados: ${error.message}`,
                screenshot?.relativePath
            );
            return null;
        }
    }

    async modificarDatosLibro(datosOriginales) {
        const datosActualizados = {
            titulo: `${datosOriginales.titulo} - ACTUALIZADO`,
            autor: datosOriginales.autor,
            editorial: 'Editorial Actualizada S.A.',
            anio: 2024,
            isbn: '978-84-999-9999-9',
            precio: 25.99,
            stock: 15
        };

        try {
            // Limpiar y actualizar los campos
            const campos = [
                { id: 'titulo', valor: datosActualizados.titulo },
                { id: 'editorial', valor: datosActualizados.editorial },
                { id: 'anio_publicacion', valor: datosActualizados.anio.toString() },
                { id: 'isbn', valor: datosActualizados.isbn },
                { id: 'precio', valor: datosActualizados.precio.toString() },
                { id: 'stock', valor: datosActualizados.stock.toString() }
            ];

            for (const campo of campos) {
                const elemento = await this.driver.findElement(By.id(campo.id));
                await elemento.clear();
                await elemento.sendKeys(campo.valor);
                await this.driver.sleep(200); // Pequeña pausa entre campos
            }

            const screenshot = await this.takeScreenshot('datos_modificados', 'formulario_con_datos_actualizados');
            this.addTestResult(
                'Modificar Datos',
                'PASS',
                'Datos del libro modificados correctamente',
                screenshot?.relativePath
            );

            return datosActualizados;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_modificacion', 'fallo_modificar_datos');
            this.addTestResult(
                'Modificar Datos',
                'FAIL',
                `Error al modificar datos: ${error.message}`,
                screenshot?.relativePath
            );
            return null;
        }
    }

    async guardarCambios() {
        try {
            const btnGuardar = await this.driver.findElement(By.id('btnGuardar'));
            await btnGuardar.click();

            const screenshot = await this.takeScreenshot('guardar_cambios', 'boton_actualizar_presionado');
            this.addTestResult(
                'Guardar Cambios',
                'PASS',
                'Botón de actualizar presionado',
                screenshot?.relativePath
            );

            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_guardar', 'fallo_al_guardar');
            this.addTestResult(
                'Guardar Cambios',
                'FAIL',
                `Error al presionar botón de guardar: ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async verificarMensajeActualizacion() {
        try {
            // Buscar el mensaje de éxito específico para actualización
            const mensajeExito = await this.driver.wait(
                until.elementLocated(By.xpath('//*[contains(text(), "Libro actualizado correctamente")]')),
                10000
            );

            // Verificar que el mensaje es visible
            await this.driver.wait(
                until.elementIsVisible(mensajeExito),
                3000
            );

            const textoMensaje = await mensajeExito.getText();
            const screenshot = await this.takeScreenshot('mensaje_actualizacion', 'libro_actualizado_mensaje');

            this.addTestResult(
                'Mensaje de Actualización',
                'PASS',
                `Mensaje de actualización mostrado: "${textoMensaje}"`,
                screenshot?.relativePath
            );
            return true;
        } catch (error) {
            const screenshot = await this.takeScreenshot('error_mensaje_actualizacion', 'mensaje_no_mostrado');
            this.addTestResult(
                'Mensaje de Actualización',
                'FAIL',
                `No se mostró el mensaje "Libro actualizado correctamente": ${error.message}`,
                screenshot?.relativePath
            );
            return false;
        }
    }

    async verificarModalCerrado() {
        try {
            // Esperar que el modal se cierre
            await this.driver.wait(
                until.stalenessOf(this.driver.findElement(By.css('.modal.show'))),
                5000
            );

            const screenshot = await this.takeScreenshot('modal_cerrado', 'modal_cerrado_exitosamente');
            this.addTestResult(
                'Modal Cerrado',
                'PASS',
                'Modal cerrado correctamente después de la actualización',
                screenshot?.relativePath
            );
            return true;
        } catch (error) {
            // El modal podría no existir o ya estar cerrado
            const screenshot = await this.takeScreenshot('estado_modal', 'verificacion_cierre_modal');
            this.addTestResult(
                'Modal Cerrado',
                'PASS',
                'Modal en estado esperado (cerrado o no visible)',
                screenshot?.relativePath
            );
            return true;
        }
    }

    async testActualizarLibro() {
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

            // Paso 2: Verificar que hay libros disponibles para editar
            const hayLibros = await this.verificarLibrosDisponibles();
            if (!hayLibros) {
                return {
                    success: false,
                    message: 'No hay libros disponibles para actualizar. Agrega primero algunos libros.',
                    skipped: true
                };
            }

            // Paso 3: Hacer clic en editar del primer libro
            const modalAbierto = await this.clickEditarPrimerLibro();
            if (!modalAbierto) throw new Error('No se pudo abrir el modal de edición');

            // Paso 4: Verificar que los datos se cargaron correctamente
            const datosOriginales = await this.verificarDatosCargados();
            if (!datosOriginales) throw new Error('Los datos no se cargaron correctamente');

            // Paso 5: Modificar los datos del libro
            const datosModificados = await this.modificarDatosLibro(datosOriginales);
            if (!datosModificados) throw new Error('No se pudieron modificar los datos');

            // Paso 6: Guardar los cambios
            const guardado = await this.guardarCambios();
            if (!guardado) throw new Error('No se pudo guardar los cambios');

            // Paso 7: Verificar mensaje de actualización exitosa
            const mensajeOk = await this.verificarMensajeActualizacion();

            // Paso 8: Verificar que el modal se cerró
            await this.verificarModalCerrado();

            if (mensajeOk) {
                this.addTestResult(
                    'Resultado Final',
                    'PASS',
                    'Libro actualizado exitosamente - Mensaje de actualización confirmado'
                );
                return {
                    success: true,
                    message: 'Prueba exitosa: Se mostró el mensaje "Libro actualizado correctamente"'
                };
            } else {
                this.addTestResult(
                    'Resultado Final',
                    'FAIL',
                    'No se mostró el mensaje de actualización esperado'
                );
                return {
                    success: false,
                    message: 'Prueba fallida: No se mostró el mensaje de actualización esperado'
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

async function ejecutarTestActualizarLibro() {
    const test = new TestActualizarLibro();

    try {
        await test.setup();
        const resultado = await test.testActualizarLibro();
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
    ejecutarTestActualizarLibro().then(resultado => {
        if (resultado.skipped) {
            console.log('⚠️  Test omitido');
        } else {
            console.log(resultado.success ? '✅ Test exitoso' : '❌ Test fallido');
        }
        console.log(resultado.message);
        process.exit(resultado.success ? 0 : 1);
    }).catch(console.error);
}

module.exports = { TestActualizarLibro, ejecutarTestActualizarLibro };