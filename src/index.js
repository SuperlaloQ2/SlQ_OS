const express = require('express');
const path = require('path');
const { getApplicationEntries, launchApplication } = require('./applicationManager');
const notifier = require('./laloFriendlyNotifier');
const { createScriptLibraryRouter } = require('./web/scriptLibrary');
const { createLinkManager } = require('./web/linkManager');
const { createPortalManager } = require('./web/portalManager');
const { createMaintenanceManager } = require('./web/maintenanceManager');
const { createAssistantRouter } = require('./assistantRouter');

const app = express();
const PORT = process.env.PORT || 3000;
const root = path.resolve(__dirname, '..');

app.use(express.json());
app.use(require('./localOnly'));
app.use(require('./staticGuard'));
app.use(createScriptLibraryRouter(root));
app.use(createLinkManager(root).router);
app.use(createPortalManager(root));
app.use(createAssistantRouter());
app.use(createMaintenanceManager(root, {
  getApplications: async () => getApplicationEntries()
}).router);
app.use(express.static(path.join(__dirname, 'web')));
app.use('/frontweb', express.static(path.join(__dirname, '../frontweb'), { extensions: ['html'] }));
app.use(express.static(path.join(__dirname, '../frontweb'), { extensions: ['html'] }));

app.get('/api/estado', (_req, res) => {
  res.json(notifier.obtenerRespuestaAmigable('SISTEMA_SALUDABLE'));
});

app.post('/api/optimizar', (_req, res) => {
  notifier.notificarEscritorio(
    'Ajuste de velocidad',
    'Solicitud de ajuste de velocidad recibida.'
  );
  res.json(notifier.obtenerRespuestaAmigable('RAM_PURGE'));
});

// Endpoint principal de la IA de Lalo
// Endpoint de aplicaciones
app.get('/api/apps', async (req, res) => {
  try {
    const apps = await getApplicationEntries();
    res.json(apps);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Endpoint para lanzar aplicaciones
app.post('/api/apps/:id/launch', async (req, res) => {
  try {
    const appId = decodeURIComponent(req.params.id);
    const result = await launchApplication(appId);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


const { findOfficialIconPath } = require('./iconResolver');

app.get('/api/icon', (req, res) => {
  const iconName = req.query.name;
  const iconPath = findOfficialIconPath(iconName);
  if (iconPath) {
    res.sendFile(iconPath);
  } else {
    res.status(404).send('Icon not found');
  }
});



app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'web/dashboard.html'));
});


app.listen(PORT, '127.0.0.1', () => {
  console.log(`[SlQ-OS] Servidor de Lalo operando en http://localhost:${PORT}`);
});
