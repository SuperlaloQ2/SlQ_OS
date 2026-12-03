(() => {
  const $ = (id) => document.getElementById(id);
  let todas = [];
  let categoriaActual = 'Todas';

  async function pedir(url, opciones) {
    const respuesta = await fetch(url, opciones);
    let datos = null;
    try { datos = await respuesta.json(); } catch (_e) { /* sin cuerpo JSON */ }
    if (!respuesta.ok) {
      throw new Error((datos && (datos.error || datos.message)) || `Error del servidor (${respuesta.status}).`);
    }
    return datos;
  }

  function normalizar(datos) {
    const lista = Array.isArray(datos) ? datos
      : (datos && (datos.apps || datos.applications || datos.items)) || [];
    return lista
      .filter((a) => a && (a.id || a.name))
      .map((a) => ({
        id: String(a.id ?? a.name),
        nombre: String(a.name ?? a.nombre ?? a.id),
        categoria: String(a.category ?? a.categoria ?? 'Otras')
      }));
  }

  function aviso(texto, error = false) {
    const el = $('estado');
    el.textContent = texto;
    el.dataset.state = error ? 'error' : 'ok';
  }

  function filtrar() {
    const q = $('buscar').value.trim().toLowerCase();
    return todas.filter((a) =>
      (categoriaActual === 'Todas' || a.categoria === categoriaActual) &&
      (!q || a.nombre.toLowerCase().includes(q) || a.categoria.toLowerCase().includes(q)));
  }

  function pintarCategorias() {
    const nombres = ['Todas', ...new Set(todas.map((a) => a.categoria))]
      .sort((x, y) => (x === 'Todas' ? -1 : y === 'Todas' ? 1 : x.localeCompare(y, 'es')));
    $('categorias').replaceChildren(...nombres.map((nombre) => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = nombre === categoriaActual ? 'action-button' : 'action-button secondary-button';
      boton.textContent = nombre;
      boton.addEventListener('click', () => { categoriaActual = nombre; pintarCategorias(); pintar(); });
      return boton;
    }));
  }

  function tarjeta(app) {
    const articulo = document.createElement('article');
    articulo.className = 'category-card';

    const icono = document.createElement('span');
    icono.className = 'category-icon';
    icono.setAttribute('aria-hidden', 'true');
    const imagen = document.createElement('img');
    imagen.alt = '';
    imagen.width = 32;
    imagen.height = 32;
    imagen.loading = 'lazy';
    imagen.decoding = 'async';
    imagen.src = `/api/apps/${encodeURIComponent(app.id)}/icon`;
    imagen.addEventListener('error', () => { icono.textContent = '▣'; }, { once: true });
    icono.append(imagen);

    const titulo = document.createElement('h2');
    titulo.textContent = app.nombre;
    const detalle = document.createElement('p');
    detalle.textContent = app.categoria;
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'action-button';
    boton.textContent = 'Abrir';
    boton.addEventListener('click', () => abrir(app, boton));

    articulo.append(icono, titulo, detalle, boton);
    return articulo;
  }

  function pintar() {
    const lista = filtrar();
    $('rejilla').replaceChildren(...lista.map(tarjeta));
    $('vacio').hidden = lista.length > 0;
    if (todas.length) aviso(`${lista.length} de ${todas.length} aplicaciones`);
  }

  async function abrir(app, boton) {
    boton.disabled = true;
    aviso(`Abriendo ${app.nombre}…`);
    try {
      const r = await pedir(`/api/apps/${encodeURIComponent(app.id)}/launch`, { method: 'POST' });
      aviso(r && r.message ? String(r.message) : `${app.nombre} se está abriendo.`);
    } catch (e) {
      aviso(`No se pudo abrir ${app.nombre}: ${e.message}`, true);
    } finally {
      setTimeout(() => { boton.disabled = false; }, 1500);
    }
  }

  async function iniciar() {
    $('buscar').addEventListener('input', pintar);
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement !== $('buscar')) {
        e.preventDefault();
        $('buscar').focus();
      }
    });
    try {
      todas = normalizar(await pedir('/api/apps'));
      todas.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      pintarCategorias();
      pintar();
    } catch (e) {
      aviso(`No se pudieron cargar las aplicaciones: ${e.message}`, true);
    }
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
