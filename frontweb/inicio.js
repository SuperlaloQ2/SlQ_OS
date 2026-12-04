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
  initSystemStatus();
});
