const express = require('express');
const path = require('path');
const { getApplicationEntries, launchApplication } = require('./applicationManager');
const { processNaturalQuery } = require('./aiAssistant');
const notifier = require('./laloFriendlyNotifier');
const webBuilder = require('./slqWebBuilder');
const { createScriptLibraryRouter } = require('./web/scriptLibrary');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(require('./localOnly'));
app.use(require('./staticGuard'));
app.use(createScriptLibraryRouter(path.resolve(__dirname, '..')));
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

app.post('/api/crear-portal', (req, res) => {
  const { titulo, elementos } = req.body || {};
  const rutaGenerada = webBuilder.generarWebHTML5({
    titulo: titulo || 'Mi Portal Personal',
    elementos: elementos || [
      { nombre: 'Buscador', url: 'https://duckduckgo.com', icono: '🔍' },
      { nombre: 'Utilidades SlQ', url: '#', icono: '⚙️' }
    ]
  });
  notifier.notificarEscritorio(
    'Portal Creado',
    'He preparado tu nueva página web de accesos directos.'
  );
  res.json({
    exito: true,
    mensaje: 'Portal generado con éxito.',
    ruta: rutaGenerada
  });
});

// Endpoint principal de la IA de Lalo
app.post('/api/ai/query', (req, res) => {
  const origin = req.get('Origin');
  if (!origin || origin !== `${req.protocol}://${req.get('host')}`) {
    return res.status(403).json({ error: 'La consulta debe originarse en SlQ-OS.' });
  }
  const query = typeof req.body?.q === 'string' ? req.body.q.trim() : '';
  if (!query) {
    return res.status(400).json({ error: 'Escribe una consulta para Lalo.' });
  }
  if (query.length > 1000) {
    return res.status(413).json({ error: 'La consulta supera el límite de 1000 caracteres.' });
  }
  processNaturalQuery(query, (answer) => {
    res.json({ response: answer });
  });
});

app.get('/api/ai/query', (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!query) {
    return res.json({ response: "¿Qué deseas hacer?" });
  }
  processNaturalQuery(query, (answer) => {
    res.json({ response: answer });
  });
});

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
