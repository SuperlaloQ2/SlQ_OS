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
  const conversation = document.getElementById('assistant-conversation');
  const modeHelp = document.getElementById('assistant-mode-help');
  const modeInputs = [...document.querySelectorAll('input[name="assistant-mode"]')];
  const shortcuts = [...document.querySelectorAll('[data-assistant-query]')];
  if (!form || !input || !submitButton || !status || !conversation ||
      !modeHelp || !modeInputs.length) return;

  function selectedMode() {
    return modeInputs.find((mode) => mode.checked)?.value || 'local';
  }

  function addMessage(role, label, text) {
    const message = document.createElement('article');
    message.className = `assistant-message ${role}`;
    const heading = document.createElement('p');
    heading.className = 'assistant-message-label';
    heading.textContent = label;
    const content = document.createElement('p');
    content.className = 'assistant-message-content';
    content.textContent = text;
    message.append(heading, content);
    conversation.append(message);
    conversation.hidden = false;
    while (conversation.children.length > 40) {
      conversation.firstElementChild.remove();
    }
    conversation.scrollTop = conversation.scrollHeight;
    return content;
  }

  modeInputs.forEach((mode) => {
    mode.addEventListener('change', () => {
      modeHelp.textContent = mode.value === 'local'
        ? 'Solo local no envía la consulta a servicios de Internet. Las preguntas abiertas requieren Ollama; los comandos de estado se responden directamente.'
        : 'Permitir Internet habilita las respuestas web configuradas para preguntas abiertas. Los comandos de estado se mantienen locales.';
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query) {
      input.focus();
      return;
    }

    submitButton.disabled = true;
    const mode = selectedMode();
    const networkScan = /\b(escanear|escanea|detectar|analizar|revisar|buscar)\b.*\b(red|equipos|dispositivos)\b/i.test(query);
    status.textContent = networkScan
      ? 'Escaneando solo la red privada local permitida; puede tardar hasta 90 segundos…'
      : mode === 'local' ? 'Consultando el modo local…' : 'Consultando con Internet habilitado…';
    addMessage('user', `Tú · ${mode === 'local' ? 'Solo local' : 'Internet permitido'}`, query);
    const responseLabel = addMessage('lalo', 'Lalo · pensando…', '');
    try {
      const result = await apiRequest('/api/ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query, mode })
      });
      if (typeof result.response !== 'string' || !result.response.trim()) {
        throw new Error('Lalo no devolvió una respuesta.');
      }
      responseLabel.textContent = result.response;
      responseLabel.previousElementSibling.textContent = result.mode === 'local-command'
        ? 'COMANDO LOCAL DEL SISTEMA'
        : result.mode === 'local' ? 'RESPUESTA LOCAL' : 'RESPUESTA CON INTERNET';
      status.textContent = '';
    } catch (error) {
      responseLabel.textContent = `No se pudo completar la consulta: ${error.message}`;
      responseLabel.previousElementSibling.textContent = 'ERROR';
      status.textContent = `No se pudo consultar a Lalo: ${error.message}`;
    } finally {
      submitButton.disabled = false;
      input.focus();
    }
  });

  shortcuts.forEach((button) => {
    button.addEventListener('click', () => {
      input.value = button.dataset.assistantQuery;
      form.requestSubmit();
    });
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
