(() => {
  const $ = (id) => document.getElementById(id);
  const formato = new Intl.NumberFormat('es');

  async function pedir(url, options) {
    const response = await fetch(url, options);
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.error || `Error del servidor (${response.status}).`);
    }
    return data;
  }

  function bytes(value) {
    if (!Number.isFinite(value)) return 'No disponible';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let amount = value;
    let unit = 0;
    while (amount >= 1024 && unit < units.length - 1) {
      amount /= 1024;
      unit += 1;
    }
    return `${new Intl.NumberFormat('es', { maximumFractionDigits: 1 }).format(amount)} ${units[unit]}`;
  }

  function fecha(value) {
    if (!value) return 'Sin registro';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : date.toLocaleString('es');
  }

  function mostrarMetricas(system) {
    const memoryUsed = Math.max(0, system.memoryTotalBytes - system.memoryAvailableBytes);
    const load = system.loadAverage.map((value) =>
      new Intl.NumberFormat('es', { maximumFractionDigits: 2 }).format(value)).join(' / ');
    const uptimeDays = Math.floor(system.uptimeSeconds / 86400);
    const uptimeHours = Math.floor(system.uptimeSeconds % 86400 / 3600);
    const uptime = uptimeDays ? `${formato.format(uptimeDays)} d ${uptimeHours} h` : `${uptimeHours} h`;
    const items = [
      ['Almacenamiento libre', `${bytes(system.diskAvailableBytes)} (${system.diskAvailablePercent ?? '—'}%)`, `de ${bytes(system.diskTotalBytes)} en el disco del sistema`],
      ['Memoria disponible', bytes(system.memoryAvailableBytes), `${bytes(memoryUsed)} en uso de ${bytes(system.memoryTotalBytes)}`],
      ['Aplicaciones', formato.format(system.applicationCount), 'aplicaciones de escritorio detectadas'],
      ['Paquetes instalados', system.packageCount === null ? 'No disponible' : formato.format(system.packageCount), 'paquetes administrados por dpkg'],
      ['Carga del sistema', load, 'promedios de 1, 5 y 15 minutos'],
      ['Tiempo encendido', uptime, `${system.platform} · ${system.architecture}`]
    ];
    $('metricas').replaceChildren(...items.map(([title, value, detail]) => {
      const card = document.createElement('article');
      card.className = 'maintenance-card';
      const heading = document.createElement('h3');
      heading.textContent = title;
      const number = document.createElement('strong');
      number.textContent = value;
      const description = document.createElement('p');
      description.textContent = detail;
      card.append(heading, number, description);
      return card;
    }));
  }

  function mostrarActualizaciones(updates) {
    const summary = $('resumen-actualizaciones');
    $('buscar-actualizaciones').disabled = !updates.supported;
    summary.dataset.state = updates.error ? 'error' : updates.total > 0 ? 'warning' : 'success';
    if (!updates.supported) {
      summary.textContent = 'Este sistema no utiliza APT. La consulta de actualizaciones no está disponible.';
      $('lista-actualizaciones').replaceChildren();
    } else if (updates.error) {
      summary.textContent = updates.total === null
        ? updates.error
        : `${updates.error} Se encontraron ${updates.total} actualizaciones usando los índices disponibles.`;
    } else if (updates.total === null) {
      summary.textContent = 'Todavía no hay una comprobación registrada. Usa «Buscar actualizaciones» para comenzar.';
    } else if (updates.total === 0) {
      summary.textContent = 'No hay actualizaciones disponibles en los índices consultados.';
    } else {
      summary.textContent = `Hay ${updates.total} actualizaciones disponibles. No se instalará nada automáticamente.`;
    }
    $('fecha-actualizaciones').textContent = [
      updates.checkedAt ? `Comprobado: ${fecha(updates.checkedAt)}` : null,
      updates.indexDate ? `Índices APT: ${fecha(updates.indexDate)}` : null
    ].filter(Boolean).join(' · ') || 'Sin comprobaciones previas';
    $('lista-actualizaciones').replaceChildren(...(updates.packages || []).map((name) => {
      const item = document.createElement('li');
      const packageName = document.createElement('strong');
      packageName.textContent = name;
      const details = document.createElement('span');
      const provenance = updates.packageOrigins?.[name];
      if (provenance?.origins?.length) {
        details.textContent = `Candidata ${provenance.candidate} · ${provenance.origins.map((source) =>
          `${source.origin} (${source.official ? 'oficial de la distribución' : 'tercero'}${source.insecure ? ', confianza debilitada' : ''})`
        ).join(', ')}`;
      } else if (provenance?.candidate) {
        details.textContent = `Candidata ${provenance.candidate} · origen no identificado en los índices locales`;
      } else {
        details.textContent = updates.originError || 'Origen de la actualización no disponible en los índices locales.';
      }
      item.append(packageName, details);
      return item;
    }));
    if ((updates.packages || []).length < (updates.total || 0)) {
      const more = document.createElement('li');
      more.textContent = `y ${updates.total - updates.packages.length} más`;
      $('lista-actualizaciones').append(more);
    }
  }

  function mostrarFuentes(repositories) {
    $('resumen-fuentes').dataset.state = repositories.insecureCount ? 'error' :
      repositories.externalCount ? 'warning' : 'success';
    $('resumen-fuentes').textContent = repositories.sources.length
      ? `${repositories.officialCount} fuentes oficiales reconocidas para ${repositories.distribution} · ${repositories.externalCount} fuentes externas a la distribución · ${repositories.insecureCount} con opciones que permiten omitir verificaciones de confianza.`
      : 'No se detectaron fuentes APT configuradas.';
    $('lista-fuentes').replaceChildren(...repositories.sources.map((source) => {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = source.origin;
      const detail = document.createElement('span');
      detail.textContent = source.insecure
        ? 'Confianza debilitada: permite omitir verificaciones de autenticidad.'
        : source.official ? `Dominio oficial reconocido para ${source.distribution || repositories.distribution}.`
          : 'Fuente externa a la distribución; no implica que sea maliciosa, pero revisa su editor y propósito.';
      item.dataset.state = source.insecure ? 'error' : source.official ? 'ok' : 'warning';
      item.append(name, detail);
      return item;
    }));
  }

  function mostrar(data) {
    mostrarMetricas(data.system);
    mostrarActualizaciones(data.updates);
    mostrarFuentes(data.repositories);
    $('fecha-estado').textContent = `Actualizado: ${fecha(data.checkedAt)}`;
  }

  async function actualizarEstado() {
    const status = $('estado-mantenimiento');
    status.textContent = 'Actualizando el resumen del equipo…';
    status.dataset.state = 'ok';
    try {
      mostrar(await pedir('/api/maintenance'));
      status.textContent = 'Estado del equipo actualizado.';
    } catch (error) {
      status.textContent = `No se pudo actualizar el estado: ${error.message}`;
      status.dataset.state = 'error';
    }
  }

  async function buscarActualizaciones() {
    const button = $('buscar-actualizaciones');
    const status = $('estado-mantenimiento');
    button.disabled = true;
    status.textContent = 'Consultando APT. Puede solicitar autorización del sistema; no se instalarán paquetes…';
    status.dataset.state = 'ok';
    try {
      const result = await pedir('/api/maintenance/check-updates', { method: 'POST' });
      mostrar(await pedir('/api/maintenance'));
      if (result.error) throw new Error(result.error);
      status.textContent = 'Comprobación de actualizaciones completada.';
    } catch (error) {
      status.textContent = `No se pudo completar la comprobación: ${error.message}`;
      status.dataset.state = 'error';
    } finally {
      button.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('actualizar-estado').addEventListener('click', actualizarEstado);
    $('buscar-actualizaciones').addEventListener('click', buscarActualizaciones);
    actualizarEstado();
  });
})();
