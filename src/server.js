const express = require('express');
const path = require('path');
const notifier = require('./laloFriendlyNotifier');
const { getApplicationEntries } = require('./applicationManager');
const { createLinkManager } = require('./web/linkManager');
const { createPortalManager } = require('./web/portalManager');
const { createMaintenanceManager } = require('./web/maintenanceManager');
const { createAssistantRouter } = require('./assistantRouter');

const app = express();
const PORT = process.env.PORT || 3000;
const root = path.resolve(__dirname, '..');

app.use(express.json());
app.use(require('./localOnly'));
app.use('/frontweb', express.static(path.join(__dirname, '../frontweb')));
app.use(express.static(path.join(__dirname, '../frontweb')));
app.use(createLinkManager(root).router);
app.use(createPortalManager(root));
app.use(createAssistantRouter());
app.use(createMaintenanceManager(root, {
    getApplications: async () => getApplicationEntries()
}).router);

// Ruta de bienvenida / Estado de Lalo
const apiRouter = express.Router();

apiRouter.get('/estado', (req, res) => {
    res.json(notifier.obtenerRespuestaAmigable('SISTEMA_SALUDABLE'));
});

// Endpoint para disparar el optimizador de RAM con un solo clic
apiRouter.post('/optimizar', (req, res) => {
    // Simula o ejecuta la limpieza ligera amigable con hardware Pentium
    notifier.notificarEscritorio("Ajuste de velocidad", "Liberando memoria para mantener todo fluido.");
    res.json(notifier.obtenerRespuestaAmigable('RAM_PURGE'));
});

app.use('/api', apiRouter);

app.listen(PORT, '127.0.0.1', () => {
    console.log(`[Lalo Kernel] Servidor cognitivo corriendo en http://localhost:${PORT}`);
});
