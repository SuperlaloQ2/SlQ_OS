const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = 3141;

const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    
    if (url.pathname === '/' || url.pathname === '/index.html') {
        fs.readFile(path.join(__dirname, 'webui/index.html'), 'utf8', (err, data) => {
            if (err) {
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('Error al cargar la interfaz web.');
                return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(data);
        });
    } else if (url.pathname === '/api/journal' && req.method === 'GET') {
        fs.readFile(path.join(__dirname, 'memory/journal.json'), 'utf8', (err, data) => {
            if (err) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'No se pudo leer el diario.' }));
                return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(data);
        });
    } else if (url.pathname === '/api/journal/add' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            try {
                const { summary, details, category } = JSON.parse(body);
                const journalPath = path.join(__dirname, 'memory/journal.json');
                
                fs.readFile(journalPath, 'utf8', (err, data) => {
                    if (err) {
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: false, error: 'Error leyendo el diario.' }));
                        return;
                    }
                    const journal = JSON.parse(data);
                    const newEntry = {
                        id: `entry-${Date.now()}`,
                        timestamp: new Date().toISOString(),
                        category: category || 'system_event',
                        summary: summary || 'Evento del sistema',
                        details: details || 'Sin detalles adicionales.',
                        severity: 'info'
                    };
                    
                    journal.journal_entries.unshift(newEntry); // Añadir al inicio
                    
                    fs.writeFile(journalPath, JSON.stringify(journal, null, 2), 'utf8', (err) => {
                        if (err) {
                            res.writeHead(500, { 'Content-Type': 'application/json' });
                            res.end(JSON.stringify({ success: false, error: 'Error guardando en el diario.' }));
                            return;
                        }
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ success: true, entry: newEntry }));
                    });
                });
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: 'Petición inválida.' }));
            }
        });
    } else if (url.pathname === '/api/notebook' && req.method === 'GET') {
        fs.readFile(path.join(__dirname, 'memory/notebook.json'), 'utf8', (err, data) => {
            if (err) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'No se pudo leer la libreta.' }));
                return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(data);
        });
    } else if (url.pathname === '/api/execute' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            try {
                const { script_id } = JSON.parse(body);
                const notebookPath = path.join(__dirname, 'memory/notebook.json');
                
                fs.readFile(notebookPath, 'utf8', (err, data) => {
                    if (err) {
                        res.writeHead(500, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ output: 'Error leyendo la libreta.' }));
                        return;
                    }
                    const notebook = JSON.parse(data);
                    const scriptObj = notebook.scripts.find(s => s.id === script_id);
                    
                    if (!scriptObj) {
                        res.writeHead(404, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({ output: 'Script no encontrado.' }));
                        return;
                    }

                    console.log(`[LALO EXEC] Ejecutando: ${scriptObj.name} -> ${scriptObj.command}`);
                    exec(scriptObj.command, (error, stdout, stderr) => {
                        res.writeHead(200, { 'Content-Type': 'application/json' });
                        res.end(JSON.stringify({
                            success: !error,
                            output: stdout || stderr || 'Comando ejecutado sin salida en consola.'
                        }));
                    });
                });
            } catch (e) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ output: 'Petición inválida.' }));
            }
        });
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('SlQ-OS Lalo Core: Ruta no encontrada');
    }
});

server.listen(PORT, '127.0.0.1', () => {
    console.log(`Lalo Kernel activo escuchando en http://127.0.0.1:${PORT}`);
});
