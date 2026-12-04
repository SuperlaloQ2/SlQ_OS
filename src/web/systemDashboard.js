const fs = require('fs');
const path = require('path');

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function generateSystemDashboard(options = {}) {
    const templatePath = path.join(__dirname, 'system-dashboard.html');
    let template = fs.readFileSync(templatePath, 'utf8');
    const directory = path.resolve(options.directory || path.join(__dirname, '../..'));
    const files = fs.readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name);
    const reportFiles = files.filter((name) => /^reporte_.*\.txt$/i.test(name)).sort();
    const scriptFiles = files.filter((name) => /\.slq$/i.test(name)).sort();

    const reports = reportFiles.length
        ? reportFiles.map((name) => {
            const content = fs.readFileSync(path.join(directory, name), 'utf8');
            return `<article class="card bg-dark text-light border-secondary mb-3"><div class="card-body"><h3 class="h5">${escapeHtml(name)}</h3><pre class="text-light mb-0">${escapeHtml(content)}</pre></div></article>`;
        }).join('\n')
        : '<p class="text-secondary">Aún no se ha generado un informe.</p>';
    const scripts = scriptFiles.length
        ? `<ul>${scriptFiles.map((name) => `<li><a href="./${encodeURIComponent(name)}">${escapeHtml(name)}</a></li>`).join('\n')}</ul>`
        : '<p class="text-secondary">No hay scripts SlQ disponibles.</p>';
    const dashboard = `
  <section id="system-report" class="py-5 bg-dark border-top border-secondary">
    <div class="container px-4">
      <h2 class="section-title">Estado del sistema</h2>
      <p>IP activa: <span>${escapeHtml(options.activeIp || '')}</span></p>
      <p>Acceso local: <a href="http://localhost:3000">http://localhost:3000</a></p>
      <div>${reports}</div>
      <h3 class="h5 text-info mt-4">Scripts disponibles</h3>
      ${scripts}
    </div>
  </section>
`;
    if (!/<\/body>/i.test(template)) {
        throw new Error(`La plantilla no contiene el cierre de body: ${templatePath}`);
    }
    template = template.replace(/<\/body>/i, `${dashboard}</body>`);

    const outputPath = path.join(directory, 'index.html');
    fs.writeFileSync(outputPath, template, 'utf8');
    return outputPath;
}

module.exports = { generateSystemDashboard };
