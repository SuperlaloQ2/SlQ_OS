const express = require('express');
const path = require('path');
const notifier = require('./laloFriendlyNotifier');
const webBuilder = require('./slqWebBuilder');
const { processNaturalQuery } = require('./aiAssistant');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/frontweb', express.static(path.join(__dirname, '../frontweb')));
app.use(express.static(path.join(__dirname, '../frontweb')));

// Ruta de bienvenida / Estado de Lalo
const apiRouter = express.Router();

apiRouter.post('/ai/query', (req, res) => {
    const remoteAddress = req.socket.remoteAddress;
    const isLoopback = remoteAddress === '127.0.0.1' ||
        remoteAddress === '::1' || remoteAddress === '::ffff:127.0.0.1';
    const origin = req.get('Origin');
    const requestOrigin = `${req.protocol}://${req.get('host')}`;
    if (!isLoopback || origin !== requestOrigin) {
        return res.status(403).json({ error: 'Esta función solo está disponible desde este equipo.' });
    }

    const query = typeof req.body?.q === 'string' ? req.body.q.trim() : '';
    if (!query) return res.status(400).json({ error: 'Escribe una consulta para Lalo.' });
    if (query.length > 1000) {
        return res.status(413).json({ error: 'La consulta supera el límite de 1000 caracteres.' });
    }

    processNaturalQuery(query, (answer) => {
        res.json({ response: answer });
    });
});

apiRouter.get('/estado', (req, res) => {
    res.json(notifier.obtenerRespuestaAmigable('SISTEMA_SALUDABLE'));
});

// Endpoint para disparar el optimizador de RAM con un solo clic
apiRouter.post('/optimizar', (req, res) => {
    // Simula o ejecuta la limpieza ligera amigable con hardware Pentium
    notifier.notificarEscritorio("Ajuste de velocidad", "Liberando memoria para mantener todo fluido.");
    res.json(notifier.obtenerRespuestaAmigable('RAM_PURGE'));
});

// Endpoint para que Lalo cree un portal web autónomo a pedido del usuario
apiRouter.post('/crear-portal', (req, res) => {
    const { titulo, elementos } = req.body;
    const rutaGenerada = webBuilder.generarWebHTML5({
        titulo: titulo || "Mi Portal Personal",
        elementos: elementos || [
            { nombre: "Buscador", url: "https://duckduckgo.com", icono: "🔍" },
            { nombre: "Utilidades SlQ", url: "#", icono: "⚙️" }
        ]
    });
    
    notifier.notificarEscritorio("Portal Creado", "He preparado tu nueva página web de accesos directos.");
    res.json({
        exito: true,
        mensaje: "Portal generado con éxito.",
        ruta: rutaGenerada
    });
});

app.use('/api', apiRouter);

app.listen(PORT, () => {
    console.log(`[Lalo Kernel] Servidor cognitivo corriendo en http://localhost:${PORT}`);
});
