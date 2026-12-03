async function apiRequest(url, options = {}) {
  const response = await fetch(url, options);
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('El servidor respondió con un formato inválido.');
  }

  if (!response.ok) {
    throw new Error(data?.error || `Error del servidor (${response.status}).`);
  }

  return data;
}

function showActionResult(message, options = {}) {
  const result = document.getElementById('action-result');
  if (!result) return;

  result.replaceChildren();
  const text = document.createElement('p');
  text.textContent = message;
  result.append(text);

  if (options.portalUrl) {
    const link = document.createElement('a');
    link.href = options.portalUrl;
    link.textContent = 'Abrir el portal generado';
    result.append(link);
  }

  result.dataset.state = options.error ? 'error' : 'success';
  result.hidden = false;
}

function initAssistant() {
  const form = document.getElementById('assistant-form');
  const input = document.getElementById('lalo-input');
  const submitButton = document.getElementById('lalo-send-btn');
  const status = document.getElementById('assistant-status');
  const output = document.getElementById('lalo-response-output');
  const answer = document.getElementById('assistant-response');
  if (!form || !input || !submitButton || !status || !output || !answer) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) {
      input.focus();
      return;
    }

    submitButton.disabled = true;
    status.textContent = 'Lalo está preparando una respuesta…';
    output.hidden = true;
    try {
      const result = await apiRequest('/api/ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query })
      });
      if (typeof result.response !== 'string' || !result.response.trim()) {
        throw new Error('Lalo no devolvió una respuesta.');
      }
      answer.textContent = result.response;
      output.hidden = false;
      status.textContent = '';
    } catch (error) {
      status.textContent = `No se pudo consultar a Lalo: ${error.message}`;
    } finally {
      submitButton.disabled = false;
      input.focus();
    }
  });
}

function initActions() {
  const optimizeButton = document.getElementById('optimize-button');
  const portalButton = document.getElementById('create-portal-button');
  const resultElement = document.getElementById('action-result');
  if (!optimizeButton || !portalButton || !resultElement) return;

  optimizeButton.addEventListener('click', async () => {
    optimizeButton.disabled = true;
    optimizeButton.textContent = 'Enviando solicitud…';
    resultElement.hidden = true;
    try {
      const result = await apiRequest('/api/optimizar', { method: 'POST' });
      if (!result.exito) throw new Error(result.mensaje || 'La solicitud no se completó.');
      showActionResult(`${result.icono || '⚡'} ${result.titulo}: ${result.mensaje}`);
    } catch (error) {
      showActionResult(`No se pudo solicitar el ajuste: ${error.message}`, { error: true });
    } finally {
      optimizeButton.disabled = false;
      optimizeButton.textContent = 'Solicitar ajuste';
    }
  });

  portalButton.addEventListener('click', async () => {
    portalButton.disabled = true;
    portalButton.textContent = 'Generando portal…';
    resultElement.hidden = true;
    try {
      const result = await apiRequest('/api/crear-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: 'Mi Portal Gamer & Enlaces',
          elementos: [
            { nombre: 'YouTube', url: 'https://youtube.com', icono: '▶️' },
            { nombre: 'DuckDuckGo', url: 'https://duckduckgo.com', icono: '🔍' },
            { nombre: 'Twitch', url: 'https://twitch.tv', icono: '🎮' }
          ]
        })
      });
      if (!result.exito) throw new Error(result.mensaje || 'El portal no se pudo generar.');
      showActionResult(result.mensaje || 'El portal se generó correctamente.', {
        portalUrl: '/frontweb/portal.html'
      });
    } catch (error) {
      showActionResult(`No se pudo generar el portal: ${error.message}`, { error: true });
    } finally {
      portalButton.disabled = false;
      portalButton.textContent = 'Generar portal';
    }
  });
}

function initSystemStatus() {
  const badge = document.getElementById('badge-estado');
  const dot = document.getElementById('connection-dot');
  if (!badge || !dot) return;

  apiRequest('/api/estado').then((result) => {
    if (!result.exito) throw new Error(result.mensaje || 'El servidor no está disponible.');
    badge.lastElementChild.textContent = 'Servidor en línea';
    dot.dataset.state = 'connected';
  }).catch((error) => {
    badge.lastElementChild.textContent = `Sin conexión · ${error.message}`;
    dot.dataset.state = 'error';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initAssistant();
  initActions();
  initSystemStatus();
});
