(() => {
  const items = [
    ['/', 'Inicio'], ['/frontweb/aplicaciones.html', 'Aplicaciones'],
    ['/documentos', 'Documentos'], ['/imagenes', 'Imágenes'], ['/videos', 'Videos'],
    ['/proyectos', 'Proyectos'], ['/scripts', 'Scripts SlQ'], ['/correos', 'Correos'],
    ['/redes-sociales', 'Redes sociales'], ['/webs-destacadas', 'Webs destacadas'],
    ['/frontweb/portal.html', 'Portal'], ['/frontweb/ayuda.html', 'Ayuda']
  ];
  const limpiar = (ruta) => ruta.replace(/\.html$/, '').replace(/^\/frontweb/, '') || '/';

  document.addEventListener('DOMContentLoaded', () => {
    if (!document.querySelector('link[rel~="icon"]')) {
      const icono = document.createElement('link');
      icono.rel = 'icon';
      icono.type = 'image/svg+xml';
      icono.href = '/frontweb/assets/slq-os-logo.svg';
      document.head.append(icono);
    }

    const marca = document.querySelector('.brand-mark');
    if (marca) {
      const logo = document.createElement('img');
      logo.src = '/frontweb/assets/slq-os-logo.svg';
      logo.alt = '';
      logo.width = 34;
      logo.height = 34;
      marca.replaceWith(logo);
    }

    const nav = document.querySelector('.header-nav');
    if (!nav) return;
    const actual = limpiar(location.pathname);
    nav.replaceChildren(...items.map(([href, texto]) => {
      const a = document.createElement('a');
      a.href = href;
      a.textContent = texto;
      if (limpiar(href) === actual) a.setAttribute('aria-current', 'page');
      return a;
    }));
    nav.style.flexWrap = 'wrap';
  });
})();