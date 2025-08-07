const fs = require('fs');
const path = require('path');

class ReportGenerator {
    constructor(testResults, startTime, baseUrl) {
        this.testResults = testResults;
        this.startTime = startTime;
        this.baseUrl = baseUrl;
        this.reportsDir = 'reports';

        if (!fs.existsSync(this.reportsDir)) {
            fs.mkdirSync(this.reportsDir, { recursive: true });
        }
    }

    generateHtmlReport() {
        const endTime = new Date();
        const duration = endTime - this.startTime;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);

        const passedTests = this.testResults.filter(r => r.status === 'PASS').length;
        const failedTests = this.testResults.filter(r => r.status === 'FAIL').length;
        const totalTests = this.testResults.length;

        const html = this._generateHtmlContent({
            timestamp,
            endTime,
            duration,
            passedTests,
            failedTests,
            totalTests
        });

        const reportPath = path.join(this.reportsDir, `test-report-${timestamp}.html`);
        fs.writeFileSync(reportPath, html);

        console.log(`📄 Reporte HTML generado: ${reportPath}`);
        return reportPath;
    }

    _generateHtmlContent({ timestamp, endTime, duration, passedTests, failedTests, totalTests }) {
        return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reporte de Pruebas Automatizadas - Crear Usuario</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px; margin-bottom: 20px; text-align: center; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
        .summary-card { background: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); text-align: center; }
        .summary-card h3 { margin: 0 0 10px 0; font-size: 2em; }
        .pass { color: #28a745; } .fail { color: #dc3545; } .total { color: #6c757d; }
        .results { background: white; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); overflow: hidden; }
        .results-header { background: #343a40; color: white; padding: 20px; font-size: 1.2em; font-weight: bold; }
        .test-step { border-bottom: 1px solid #eee; padding: 20px; } .test-step:last-child { border-bottom: none; }
        .step-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
        .step-title { font-weight: bold; font-size: 1.1em; }
        .status-badge { padding: 5px 15px; border-radius: 20px; color: white; font-weight: bold; font-size: 0.9em; }
        .status-pass { background-color: #28a745; } .status-fail { background-color: #dc3545; }
        .step-message { color: #666; margin-bottom: 10px; }
        .timestamp { color: #999; font-size: 0.9em; }
        .screenshot { margin-top: 15px; }
        .screenshot img { max-width: 300px; border-radius: 5px; box-shadow: 0 2px 5px rgba(0,0,0,0.2); cursor: pointer; transition: transform 0.2s; }
        .screenshot img:hover { transform: scale(1.05); }
        .metadata { background: #f8f9fa; padding: 20px; border-radius: 0 0 10px 10px; border-top: 1px solid #eee; }
        .metadata-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; }
        .metadata-item { display: flex; justify-content: space-between; }
        .metadata-label { font-weight: bold; color: #495057; }
        .modal { display: none; position: fixed; z-index: 1000; left: 0; top: 0; width: 100%; height: 100%; background-color: rgba(0,0,0,0.9); }
        .modal-content { margin: auto; display: block; width: 80%; max-width: 1200px; margin-top: 50px; }
        .close { position: absolute; top: 15px; right: 35px; color: #f1f1f1; font-size: 40px; font-weight: bold; cursor: pointer; }
        .close:hover { color: #bbb; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🚀 Reporte de Pruebas Automatizadas</h1>
        <h2>Creación de Usuario - Formulario Web</h2>
        <p>URL: ${this.baseUrl}</p>
    </div>

    <div class="summary">
        <div class="summary-card"><h3 class="total">${totalTests}</h3><p>Total de Pasos</p></div>
        <div class="summary-card"><h3 class="pass">${passedTests}</h3><p>Exitosos ✅</p></div>
        <div class="summary-card"><h3 class="fail">${failedTests}</h3><p>Fallidos ❌</p></div>
        <div class="summary-card"><h3 class="total">${Math.round((passedTests / totalTests) * 100)}%</h3><p>Tasa de Éxito</p></div>
    </div>

    <div class="results">
        <div class="results-header">📋 Detalles de la Ejecución</div>
        ${this.testResults.map((result, index) => `
        <div class="test-step">
            <div class="step-header">
                <div class="step-title">${index + 1}. ${result.step}</div>
                <div class="status-badge status-${result.status.toLowerCase()}">${result.status}</div>
            </div>
            <div class="step-message">${result.message}</div>
            <div class="timestamp">🕒 ${new Date(result.timestamp).toLocaleString('es-ES')}</div>
            ${result.screenshot ? `
            <div class="screenshot">
                <img src="../${result.screenshot}" alt="Captura ${result.step}" onclick="openModal(this.src)">
                <p><small>📸 Clic para ampliar la imagen</small></p>
            </div>` : ''}
        </div>`).join('')}
        
        <div class="metadata">
            <h3>📊 Información de la Ejecución</h3>
            <div class="metadata-grid">
                <div class="metadata-item"><span class="metadata-label">Fecha de Inicio:</span><span>${this.startTime.toLocaleString('es-ES')}</span></div>
                <div class="metadata-item"><span class="metadata-label">Fecha de Fin:</span><span>${endTime.toLocaleString('es-ES')}</span></div>
                <div class="metadata-item"><span class="metadata-label">Duración:</span><span>${(duration / 1000).toFixed(2)} segundos</span></div>
                <div class="metadata-item"><span class="metadata-label">Navegador:</span><span>Google Chrome</span></div>
                <div class="metadata-item"><span class="metadata-label">URL Base:</span><span>${this.baseUrl}</span></div>
                <div class="metadata-item"><span class="metadata-label">Estado General:</span><span class="${failedTests === 0 ? 'pass' : 'fail'}">${failedTests === 0 ? '✅ EXITOSO' : '❌ CON FALLOS'}</span></div>
            </div>
        </div>
    </div>

    <div id="imageModal" class="modal">
        <span class="close" onclick="closeModal()">&times;</span>
        <img class="modal-content" id="modalImage">
    </div>

    <script>
        function openModal(src) {
            document.getElementById('imageModal').style.display = 'block';
            document.getElementById('modalImage').src = src;
        }
        function closeModal() {
            document.getElementById('imageModal').style.display = 'none';
        }
        document.addEventListener('keydown', function(event) {
            if (event.key === 'Escape') { closeModal(); }
        });
        document.getElementById('imageModal').addEventListener('click', function(event) {
            if (event.target === this) { closeModal(); }
        });
    </script>
</body>
</html>`;
    }
}

module.exports = ReportGenerator;