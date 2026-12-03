const fs = require('fs');
const path = require('path');

class SlqWebBuilder {
    generarWebHTML5(config) {
        const htmlContent = `
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <title>${config.titulo || 'Portal SlQ-OS'}</title>
            <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
        </head>
        <body class="bg-dark text-light p-5">
            <div class="container">
                <h1 class="mb-4">🌟 ${config.titulo || 'Mi Portal Personal'}</h1>
                <p class="text-secondary mb-4">Generado automáticamente por Lalo para tu comodidad.</p>
                <div class="row g-3">
                    ${(config.elementos || []).map(el => `
                        <div class="col-md-4">
                            <div class="card p-3 bg-secondary text-white border-0 shadow rounded-3">
                                <h3>${el.icono || '🌐'} ${el.nombre}</h3>
                                <p class="text-info mb-3">${el.url ? el.url : 'Puerto: ' + el.puerto}</p>
                                ${el.url ? `<a href="${el.url}" target="_blank" class="btn btn-light btn-sm rounded-pill">Visitar Sitio</a>` : `<span class="badge bg-success p-2">Servicio Local Activo</span>`}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </body>
        </html>
        `;

        // Asegurar directorio frontweb
        const frontWebDir = path.join(__dirname, '../frontweb');
        if (!fs.existsSync(frontWebDir)) {
            fs.mkdirSync(frontWebDir, { recursive: true });
        }

        const outputPath = path.join(frontWebDir, 'portal.html');
        fs.writeFileSync(outputPath, htmlContent, 'utf8');
        return outputPath;
    }
}

module.exports = new SlqWebBuilder();
