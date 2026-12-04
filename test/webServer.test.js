const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createWebServer } = require('../src/web/server');

test('Express authenticates and safely serves the Frontweb and managed files', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slq-web-test-'));
  for (const directory of ['frontweb', 'frontweb/assets', 'imagenes', 'videos', 'documentos', 'proyectos']) {
    fs.mkdirSync(path.join(root, directory), { recursive: true });
  }
  const applicationDirectory = path.join(root, 'share', 'applications');
  const iconDirectory = path.join(root, 'share', 'icons', 'hicolor', '48x48', 'apps');
  const aptSourcesDirectory = path.join(root, 'apt-sources');
  const maintenanceStateFile = path.join(root, 'maintenance-state.json');
  const osReleaseFile = path.join(root, 'os-release');
  fs.mkdirSync(applicationDirectory, { recursive: true });
  fs.mkdirSync(iconDirectory, { recursive: true });
  fs.mkdirSync(aptSourcesDirectory, { recursive: true });
  fs.writeFileSync(path.join(aptSourcesDirectory, 'debian.sources'), [
    'Types: deb',
    'URIs: https://deb.debian.org/debian',
    'Suites: stable',
    'Components: main',
    ''
  ].join('\n'));
  fs.writeFileSync(path.join(aptSourcesDirectory, 'mint.sources'), [
    'Types: deb',
    'URIs: https://packages.linuxmint.com',
    'Suites: vera',
    'Components: main',
    ''
  ].join('\n'));
  fs.writeFileSync(path.join(aptSourcesDirectory, 'ubuntu.list'),
    'deb https://archive.ubuntu.com/ubuntu noble main\n');
  fs.writeFileSync(path.join(aptSourcesDirectory, 'external.list'),
    'deb [trusted=yes] https://packages.example.net stable main\n');
  fs.writeFileSync(path.join(aptSourcesDirectory, 'unsafe.sources'), [
    'Types: deb',
    'URIs: https://unsafe.example.net/debian',
    'Suites: stable',
    'Components: main',
    'Trusted: yes',
    ''
  ].join('\n'));
  fs.writeFileSync(maintenanceStateFile, JSON.stringify({
    checkedAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(),
    indexesRefreshed: false,
    totalUpdates: 1,
    updates: ['demo-editor']
  }));
  fs.writeFileSync(osReleaseFile, [
    'NAME="Linux Mint"',
    'PRETTY_NAME="Linux Mint 22"',
    'ID=linuxmint',
    'ID_LIKE="ubuntu debian"',
    ''
  ].join('\n'));
  fs.writeFileSync(path.join(applicationDirectory, 'demo-editor.desktop'), [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Demo Editor',
    'Name[es]=Editor de demostración',
    'Exec=demo-editor %F',
    'Icon=demo-editor',
    'Categories=Development;IDE;',
    'OnlyShowIn=XFCE;',
    ''
  ].join('\n'));
  fs.writeFileSync(path.join(applicationDirectory, 'science-tool.desktop'), [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Science Tool',
    'Exec=science-tool',
    'Categories=Education;Science;',
    ''
  ].join('\n'));
  fs.writeFileSync(path.join(applicationDirectory, 'hidden.desktop'), [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Hidden App',
    'Exec=hidden-app',
    'Hidden=true',
    ''
  ].join('\n'));
  fs.writeFileSync(path.join(iconDirectory, 'demo-editor.png'), 'test-icon');
  fs.mkdirSync(path.join(root, 'proyectos', 'demo'));
  fs.writeFileSync(path.join(root, 'proyectos', 'demo', 'package.json'), JSON.stringify({
    dependencies: { express: '^5.0.0' }
  }));
  fs.writeFileSync(path.join(root, 'proyectos', 'demo', 'check.slq'), 'imprimir "project-ok"');
  fs.writeFileSync(path.join(root, 'frontweb', 'index.html'), '<h1>SlQ Frontweb</h1>');
  fs.writeFileSync(path.join(root, 'frontweb', 'app.js'), 'console.log("frontweb");');
  fs.copyFileSync(path.join(__dirname, '../frontweb/index.html'), path.join(root, 'frontweb', 'index.html'));
  fs.copyFileSync(path.join(__dirname, '../frontweb/reader.html'), path.join(root, 'frontweb', 'reader.html'));
  fs.copyFileSync(path.join(__dirname, '../frontweb/reader.js'), path.join(root, 'frontweb', 'reader.js'));
  for (const asset of ['slq-os-icon.svg', 'slq-os-mark.svg', 'slq-ai-mark.svg']) {
    fs.copyFileSync(path.join(__dirname, '../frontweb/assets', asset), path.join(root, 'frontweb/assets', asset));
  }
  for (const page of ['redes-sociales.html', 'correos.html', 'webs-destacadas.html', 'ayuda.html']) {
    fs.copyFileSync(path.join(__dirname, '../frontweb', page), path.join(root, 'frontweb', page));
  }
  for (const page of ['portal.html', 'portal.js']) {
    fs.copyFileSync(path.join(__dirname, '../frontweb', page), path.join(root, 'frontweb', page));
  }
  for (const page of ['aplicaciones.html', 'aplicaciones.js', 'mantenimiento.html', 'mantenimiento.js']) {
    fs.copyFileSync(path.join(__dirname, '../frontweb', page), path.join(root, 'frontweb', page));
  }
  fs.writeFileSync(path.join(root, 'imagenes', 'foto.png'), 'imagen');
  fs.writeFileSync(path.join(root, 'videos', 'demo.mp4'), '0123456789');
  fs.writeFileSync(path.join(root, 'documentos', 'guia.pdf'), 'documento');
  fs.writeFileSync(path.join(root, 'documentos', 'vision.md'), '# Visión\n\n**SlQ** en la web.');
  fs.writeFileSync(path.join(root, 'documentos', 'unsafe.html'), '<script>alert(1)</script>');
  fs.writeFileSync(path.join(root, 'proyectos', 'demo', 'index.html'), '<h1>Demo</h1>');
  fs.writeFileSync(path.join(root, 'programa.slq'), 'imprimir "ok"');
  fs.mkdirSync(path.join(root, 'slq-dialecto-repo', 'piezas'), { recursive: true });
  fs.mkdirSync(path.join(root, 'slq-dialecto-repo', 'examples'), { recursive: true });
  fs.writeFileSync(path.join(root, 'slq-dialecto-repo', 'piezas', 'diagnostico.slq'), 'imprimir "diagnostico"');
  fs.writeFileSync(path.join(root, 'slq-dialecto-repo', 'examples', 'inicio.slq'), 'imprimir "inicio"');
  fs.writeFileSync(path.join(root, 'slq-dialecto-repo', 'piezas', 'oculto.txt'), 'no listar');
  fs.writeFileSync(path.join(root, 'credentials.json'), '{"secret":true}');

  const salt = crypto.randomBytes(16);
  const passwordHash = crypto.scryptSync('a-test-password-that-is-long', salt, 32);
  let launchedApplication = null;
  const maintenanceCommands = [];
  const server = createWebServer(root, {
    credentials: { username: 'test-user', salt, passwordHash },
    applicationDirectories: [applicationDirectory],
    desktopEnvironment: 'XFCE',
    launcher: async (desktopFile) => {
      launchedApplication = desktopFile;
    },
    localAssistant: {
      scanNetwork: async (target) => `Inventario local de prueba: ${target || 'red privada detectada'}`,
      getSystemInfo: () => ({
        sistema: { distribucion: 'Linux de prueba', kernel: '6.1' },
        cpu: { modelo: 'CPU de prueba', hilos: 4, arquitectura: 'x64' },
        memoria: { libreMb: 1024, totalMb: 8192 }
      }),
      getSystemState: () => ({ memoriaDisponibleMb: 2048, cargaPorHilo: 0.25, ocupado: false }),
      getDiskInfo: async () => ({ freeBytes: 40 * 1024 ** 3, totalBytes: 80 * 1024 ** 3 })
    },
    maintenance: {
      schedule: false,
      stateFile: maintenanceStateFile,
      sourceFiles: [aptSourcesDirectory],
      osReleaseFile,
      packageCount: 123,
      getUid: () => 1000,
      onUpdates: () => {},
      runCommand: async (command, args) => {
        maintenanceCommands.push([command, args]);
        if (command === 'pkexec') return { stdout: '', stderr: '' };
        if (args[0] === '-s') {
          return { stdout: 'Inst demo-editor [1.0] (2.0 Debian:stable [amd64])\n', stderr: '' };
        }
        if (command === '/usr/bin/apt-cache') {
          return {
            stdout: [
              'demo-editor:',
              '  Installed: 1.0',
              '  Candidate: 2.0',
              '  Version table:',
              '     2.0 500',
              '        500 https://packages.example.net stable/main amd64 Packages',
              ''
            ].join('\n'),
            stderr: ''
          };
        }
        return { stdout: '', stderr: '' };
      }
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    fs.rmSync(root, { recursive: true, force: true });
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const authHeader = `Basic ${Buffer.from('test-user:a-test-password-that-is-long').toString('base64')}`;
  const request = (url, options = {}) => {
    const headers = new Headers(options.headers);
    headers.set('Authorization', authHeader);
    if (options.method && options.method !== 'GET' && options.method !== 'HEAD') {
      headers.set('Origin', baseUrl);
    }
    return fetch(new URL(url, baseUrl), { ...options, headers });
  };

  const unauthenticated = await fetch(baseUrl);
  assert.equal(unauthenticated.status, 401);
  assert.match(unauthenticated.headers.get('www-authenticate'), /Basic realm/);

  const defaultPortalResponse = await request(`${baseUrl}/api/portal`);
  assert.equal(defaultPortalResponse.status, 200);
  const defaultPortal = await defaultPortalResponse.json();
  assert.equal(defaultPortal.title, 'Portal web personalizado');
  assert.equal(defaultPortal.selectedSocialIds, null);
  const savedSocialLinks = await request(`${baseUrl}/api/links/redes-sociales`).then((response) => response.json());
  const savedWebLinks = await request(`${baseUrl}/api/links/webs-destacadas`).then((response) => response.json());
  const portalUpdate = await request(`${baseUrl}/api/portal`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Portal de Eduardo',
      subtitle: 'Mis accesos favoritos',
      selectedSocialIds: [savedSocialLinks[0].id],
      selectedWebIds: [savedWebLinks[0].id]
    })
  });
  assert.equal(portalUpdate.status, 200);
  const savedPortal = await portalUpdate.json();
  assert.equal(savedPortal.title, 'Portal de Eduardo');
  assert.deepEqual(savedPortal.selectedSocialIds, [savedSocialLinks[0].id]);
  assert.deepEqual(savedPortal.selectedWebIds, [savedWebLinks[0].id]);
  assert.equal((await request(`${baseUrl}/api/portal`).then((response) => response.json())).title, 'Portal de Eduardo');
  assert.equal((await request(`${baseUrl}/api/portal`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Portal',
      subtitle: '',
      selectedSocialIds: [],
      selectedWebIds: ['javascript:alert(1)']
    })
  })).status, 400);

  const homepage = await request(baseUrl);
  assert.equal(homepage.status, 200);
  assert.match(await homepage.text(), /Hola, soy tu IA/);
  const helpPage = await request(`${baseUrl}/frontweb/ayuda.html`);
  assert.equal(helpPage.status, 200);
  const helpHtml = await helpPage.text();
  assert.match(helpHtml, /Cómo pedir ayuda a Lalo/);
  assert.match(helpHtml, /apt list --upgradable/);
  assert.match(helpHtml, /ejecutarBash/);
  assert.match(helpHtml, /No ejecutes instrucciones copiadas a ciegas/);
  assert.match(helpHtml, /Mantenimiento/);
  const portalPage = await request(`${baseUrl}/frontweb/portal.html`);
  assert.equal(portalPage.status, 200);
  const portalHtml = await portalPage.text();
  assert.match(portalHtml, /Portal web personalizado/);
  assert.match(portalHtml, /Ayuda: ¿cómo uso mi portal\?/);
  const portalClient = await request(`${baseUrl}/frontweb/portal.js`);
  assert.equal(portalClient.status, 200);
  assert.match(await portalClient.text(), /selectedSocialIds/);

  const appScript = await request(`${baseUrl}/frontweb/app.js`);
  assert.equal(appScript.headers.get('content-type'), 'text/javascript; charset=utf-8');
  const frontPage = await request(`${baseUrl}/frontweb/index.html`);
  assert.equal(frontPage.status, 200);
  const frontPageHtml = await frontPage.text();
  assert.doesNotMatch(frontPageHtml, /ACCIONES DISPONIBLES|Centro de control|Ajuste de velocidad/);
  assert.match(frontPageHtml, /Hola, soy tu IA/);
  assert.match(frontPageHtml, /name="assistant-mode" value="local" checked/);
  assert.match(frontPageHtml, /name="assistant-mode" value="internet"/);
  assert.match(frontPageHtml, /id="assistant-conversation"/);
  assert.match(frontPageHtml, /data-assistant-query="escanear hardware"/);
  assert.match(frontPageHtml, /portal\.html/);
  const localHardwareResponse = await request(`${baseUrl}/api/ai/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: 'escanear hardware', mode: 'local' })
  });
  assert.equal(localHardwareResponse.status, 200);
  const localHardware = await localHardwareResponse.json();
  assert.equal(localHardware.mode, 'local-command');
  assert.match(localHardware.response, /Estado local del equipo/);
  const legacyLocalHardwareResponse = await request(
    `${baseUrl}/api/ai/query?q=${encodeURIComponent('escanear hardware')}`
  );
  assert.equal(legacyLocalHardwareResponse.status, 200);
  const legacyLocalHardware = await legacyLocalHardwareResponse.json();
  assert.equal(legacyLocalHardware.mode, 'local-command');
  assert.match(legacyLocalHardware.response, /Estado local del equipo/);
  const internetModeHardwareResponse = await request(`${baseUrl}/api/ai/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: 'escanear hardware', mode: 'internet' })
  });
  assert.equal(internetModeHardwareResponse.status, 200);
  assert.equal((await internetModeHardwareResponse.json()).mode, 'local-command');
  const localNetworkResponse = await request(`${baseUrl}/api/ai/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: 'escanear red', mode: 'local' })
  });
  assert.equal(localNetworkResponse.status, 200);
  const localNetwork = await localNetworkResponse.json();
  assert.equal(localNetwork.mode, 'local-command');
  assert.match(localNetwork.response, /Inventario local de prueba/);
  const internetModeNetworkResponse = await request(`${baseUrl}/api/ai/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: 'escanear red', mode: 'internet' })
  });
  assert.equal(internetModeNetworkResponse.status, 200);
  assert.equal((await internetModeNetworkResponse.json()).mode, 'local-command');
  const resourcesResponse = await request(`${baseUrl}/api/ai/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: 'obtener memoria, obtener disco', mode: 'local' })
  });
  assert.equal(resourcesResponse.status, 200);
  const resources = await resourcesResponse.json();
  assert.equal(resources.mode, 'local-command');
  assert.match(resources.response, /Memoria disponible: 2048 MB de 8192 MB/);
  assert.match(resources.response, /40 GB libres de 80 GB \(50% usado\)/);
  const localProcessesResponse = await request(`${baseUrl}/api/ai/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: 'mostrar procesos', mode: 'local' })
  });
  assert.equal(localProcessesResponse.status, 200);
  const localProcesses = await localProcessesResponse.json();
  assert.equal(localProcesses.mode, 'local-command');
  assert.match(localProcesses.response, /Procesos activos \(vista local\)/);
  const invalidAssistantMode = await request(`${baseUrl}/api/ai/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: 'hola', mode: 'automatic' })
  });
  assert.equal(invalidAssistantMode.status, 400);
  const applicationsResponse = await request(`${baseUrl}/api/apps`);
  const applications = await applicationsResponse.json();
  assert.deepEqual(applications, [{
    id: 'demo-editor.desktop',
    name: 'Editor de demostración',
    category: 'Desarrollo',
    iconUrl: '/api/apps/demo-editor.desktop/icon'
  }, {
    id: 'science-tool.desktop',
    name: 'Science Tool',
    category: 'Educación',
    iconUrl: null
  }]);
  const applicationIcon = await request(`${baseUrl}${applications[0].iconUrl}`);
  assert.equal(applicationIcon.headers.get('content-type'), 'image/png');
  assert.equal(await applicationIcon.text(), 'test-icon');
  const launchApplication = await request(`${baseUrl}/api/apps/demo-editor.desktop/launch`, {
    method: 'POST'
  });
  assert.equal(launchApplication.status, 202);
  assert.equal(launchedApplication, path.join(applicationDirectory, 'demo-editor.desktop'));
  const crossOriginLaunch = await fetch(`${baseUrl}/api/apps/demo-editor.desktop/launch`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      Origin: 'http://untrusted.example'
    }
  });
  assert.equal(crossOriginLaunch.status, 403);
  assert.equal(launchedApplication, path.join(applicationDirectory, 'demo-editor.desktop'));
  assert.equal((await request(`${baseUrl}/api/apps/not-installed.desktop/launch`, {
    method: 'POST'
  })).status, 404);
  const applicationsPage = await request(`${baseUrl}/frontweb/aplicaciones.html`);
  assert.equal(applicationsPage.status, 200);
  const applicationsHtml = await applicationsPage.text();
  assert.match(applicationsHtml, /Explora por categoría/);
  assert.match(applicationsHtml, /Categorías de aplicaciones/);
  assert.match(applicationsHtml, /Buscar en los paquetes oficiales de Debian/);
  const applicationsScript = await request(`${baseUrl}/frontweb/aplicaciones.js`);
  assert.equal(applicationsScript.status, 200);
  const applicationsScriptText = await applicationsScript.text();
  assert.match(applicationsScriptText, /Elige una categoría o busca una aplicación/);
  assert.match(applicationsScriptText, /packages\.debian\.org\/search/);
  const maintenancePage = await request(`${baseUrl}/frontweb/mantenimiento.html`);
  assert.equal(maintenancePage.status, 200);
  assert.match(await maintenancePage.text(), /Buscar actualizaciones/);
  const maintenanceScript = await request(`${baseUrl}/frontweb/mantenimiento.js`);
  assert.equal(maintenanceScript.status, 200);
  assert.match(await maintenanceScript.text(), /\/api\/maintenance\/check-updates/);
  const maintenanceResponse = await request(`${baseUrl}/api/maintenance`);
  assert.equal(maintenanceResponse.status, 200);
  const maintenance = await maintenanceResponse.json();
  assert.equal(maintenance.system.applicationCount, 2);
  assert.equal(maintenance.system.distribution, 'Linux Mint 22');
  assert.equal(maintenance.system.packageCount, 123);
  assert.equal(maintenance.updates.total, 1);
  assert.equal(maintenance.repositories.officialCount, 2);
  assert.equal(maintenance.repositories.externalCount, 3);
  assert.equal(maintenance.repositories.insecureCount, 2);
  assert.equal(maintenance.repositories.sources.find((source) => source.origin === 'archive.ubuntu.com').official, true);
  assert.equal(maintenance.repositories.sources.find((source) => source.origin === 'packages.linuxmint.com').official, true);
  assert.equal(maintenance.repositories.sources.find((source) => source.origin === 'packages.example.net').insecure, true);
  assert.equal(maintenance.repositories.sources.find((source) => source.origin === 'unsafe.example.net').insecure, true);
  assert.deepEqual(maintenanceCommands, [
    ['/usr/bin/apt-get', ['-s', 'upgrade']],
    ['/usr/bin/apt-cache', ['policy', 'demo-editor']]
  ]);
  const updateCheck = await request(`${baseUrl}/api/maintenance/check-updates`, { method: 'POST' });
  assert.equal(updateCheck.status, 200);
  const checkedUpdates = await updateCheck.json();
  assert.equal(checkedUpdates.totalUpdates, 1);
  assert.deepEqual(checkedUpdates.packageOrigins['demo-editor'], {
    candidate: '2.0',
    origins: [{
      origin: 'packages.example.net',
      official: false,
      insecure: true
    }]
  });
  assert.deepEqual(maintenanceCommands, [
    ['/usr/bin/apt-get', ['-s', 'upgrade']],
    ['/usr/bin/apt-cache', ['policy', 'demo-editor']],
    ['pkexec', ['/usr/bin/apt-get', 'update']],
    ['/usr/bin/apt-get', ['-s', 'upgrade']],
    ['/usr/bin/apt-cache', ['policy', 'demo-editor']]
  ]);
  const logo = await request(`${baseUrl}/frontweb/assets/slq-os-icon.svg`);
  assert.equal(logo.headers.get('content-type'), 'image/svg+xml');
  assert.match(await logo.text(), /Simbolo de SlQ-OS/);

  const markdownReader = await request(`${baseUrl}/frontweb/reader.html`);
  assert.equal(markdownReader.status, 200);
  assert.match(await markdownReader.text(), /markdown-document/);
  const markdownReaderScript = await request(`${baseUrl}/frontweb/reader.js`);
  assert.equal(markdownReaderScript.headers.get('content-type'), 'text/javascript; charset=utf-8');

  const unapprovedProject = await request(`${baseUrl}/proyectos/demo/`);
  assert.equal(unapprovedProject.status, 403);

  const inspectionResponse = await request(`${baseUrl}/api/projects/inspect?path=demo`);
  assert.equal(inspectionResponse.status, 200);
  const inspection = await inspectionResponse.json();
  assert.equal(inspection.kind, 'directory');
  assert.equal(inspection.entryPoint, 'demo/index.html');
  assert.match(inspection.editorUrl, /^vscode:\/\/file/);
  assert.equal(inspection.approved, false);
  assert.deepEqual(inspection.dependencies[0].dependencies, ['express']);
  assert.equal((await request(`${baseUrl}/api/projects/inspect?path=../credentials.json`)).status, 400);
  const rejectedProjectScript = await request(`${baseUrl}/api/projects/run-slq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: 'demo/check.slq' })
  });
  assert.equal(rejectedProjectScript.status, 403);
  const approval = await request(`${baseUrl}/api/projects/accept`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: inspection.path, hash: inspection.hash })
  });
  assert.equal(approval.status, 201);
  assert.equal((await approval.json()).approvedBy, 'test-user');
  const projectScript = await request(`${baseUrl}/api/projects/run-slq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: 'demo/check.slq' })
  });
  assert.equal(projectScript.status, 200);
  assert.match((await projectScript.json()).output, /project-ok/);

  const project = await request(`${baseUrl}/proyectos/demo/`);
  assert.equal(project.status, 200);
  assert.match(project.headers.get('content-security-policy'), /sandbox allow-scripts/);
  assert.match(await project.text(), /Demo/);

  const video = await request(`${baseUrl}/videos/demo.mp4`, { headers: { Range: 'bytes=2-5' } });
  assert.equal(video.status, 206);
  assert.equal(video.headers.get('content-range'), 'bytes 2-5/10');
  assert.equal(await video.text(), '2345');

  const catalogResponse = await request(`${baseUrl}/api/files`);
  const catalog = await catalogResponse.json();
  assert.deepEqual(catalog.imagenes.map((file) => file.name), ['foto.png']);
  assert.deepEqual(catalog.scripts.map((file) => file.name), ['programa.slq']);
  assert.equal(catalog['redes-sociales'], 7);
  assert.equal(catalog.correos, 1);
  assert.equal(catalog['webs-destacadas'], 1);

  const socialPage = await request(`${baseUrl}/redes-sociales`);
  assert.equal(socialPage.status, 200);
  const socialPageHtml = await socialPage.text();
  assert.match(socialPageHtml, /data-links-category="redes-sociales"/);
  assert.match(socialPageHtml, /link-login-address/);
  assert.equal((await request(`${baseUrl}/frontweb/redes-sociales`)).status, 200);
  const emailPage = await request(`${baseUrl}/correos`);
  assert.match(await emailPage.text(), /data-links-category="correos"/);
  assert.equal((await request(`${baseUrl}/frontweb/correos`)).status, 200);
  const bookmarksPage = await request(`${baseUrl}/webs-destacadas`);
  assert.match(await bookmarksPage.text(), /data-links-category="webs-destacadas"/);
  const frontwebBookmarksPage = await request(`${baseUrl}/frontweb/webs-destacadas`);
  assert.equal(frontwebBookmarksPage.status, 200);
  assert.match(await frontwebBookmarksPage.text(), /data-links-category="webs-destacadas"/);

  const socialLinks = await request(`${baseUrl}/api/links/redes-sociales`);
  const defaultSocials = await socialLinks.json();
  assert.deepEqual(defaultSocials.map((entry) => entry.name), [
    'X', 'Facebook', 'Instagram', 'LinkedIn', 'Blogger', 'GitHub', 'Binance'
  ]);
  assert.ok(defaultSocials.every((entry) => entry.loginUrl.startsWith('https://')));
  const addSocial = await request(`${baseUrl}/api/links/redes-sociales`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Mi comunidad', url: 'https://social.example.test/' })
  });
  assert.equal(addSocial.status, 201);
  const socialLink = await addSocial.json();
  assert.equal(socialLink.url, 'https://social.example.test/');
  assert.equal((await request(`${baseUrl}/api/links/redes-sociales/${socialLink.id}`, {
    method: 'DELETE'
  })).status, 204);
  const defaultEmails = await (await request(`${baseUrl}/api/links/correos`)).json();
  assert.equal(defaultEmails[0].name, 'Gmail');
  assert.equal(defaultEmails[0].url, 'https://mail.google.com/');
  assert.equal(defaultEmails[0].loginUrl, 'https://accounts.google.com/');
  const defaultWebsites = await (await request(`${baseUrl}/api/links/webs-destacadas`)).json();
  assert.deepEqual(
    { name: defaultWebsites[0].name, url: defaultWebsites[0].url },
    { name: 'Free Software Foundation', url: 'https://www.fsf.org/' }
  );
  const addWebsite = await request(`${baseUrl}/api/links/webs-destacadas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'SlQ', url: 'https://example.com/slq' })
  });
  assert.equal(addWebsite.status, 201);
  const website = await addWebsite.json();
  assert.equal(website.url, 'https://example.com/slq');
  const storedLinks = JSON.parse(await fs.promises.readFile(
    path.join(root, 'data', 'links', 'webs-destacadas.slq.json'), 'utf8'
  ));
  assert.equal(storedLinks.format, 'slq.links.v1');
  assert.ok(storedLinks.links.some((entry) => entry.id === website.id));
  assert.equal((await request(`${baseUrl}/api/links/webs-destacadas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Unsafe', url: 'javascript:alert(1)' })
  })).status, 400);
  assert.equal((await request(`${baseUrl}/api/links/webs-destacadas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Credentials', url: 'https://user:pass@example.com/' })
  })).status, 400);
  const addEmail = await request(`${baseUrl}/api/links/correos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Trabajo', url: 'work@example.com' })
  });
  assert.equal((await addEmail.json()).url, 'mailto:work@example.com');
  assert.equal((await request(`${baseUrl}/api/links/correos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Inválido', url: 'not-an-email' })
  })).status, 400);
  assert.equal((await request(`${baseUrl}/api/links/webs-destacadas/${website.id}`, {
    method: 'DELETE'
  })).status, 204);

  const listing = await request(`${baseUrl}/api/manage/files?category=imagenes`);
  assert.deepEqual((await listing.json()).entries.map((entry) => entry.name), ['foto.png']);

  const projectFolder = new FormData();
  projectFolder.set('destination', '');
  projectFolder.append('files', new Blob(['<h1>Imported</h1>']), 'sample-site/index.html');
  projectFolder.append('files', new Blob(['body { color: red; }']), 'sample-site/assets/site.css');
  projectFolder.append('files', new Blob(['metadata']), 'sample-site/.DS_Store');
  const folderUpload = await request(`${baseUrl}/api/projects/upload-folder`, {
    method: 'POST',
    body: projectFolder
  });
  assert.equal(folderUpload.status, 201);
  assert.deepEqual(await folderUpload.json(), {
    folder: 'sample-site',
    destination: '',
    fileCount: 2,
    totalBytes: Buffer.byteLength('<h1>Imported</h1>') + Buffer.byteLength('body { color: red; }'),
    skippedFiles: 1
  });
  assert.equal(await fs.promises.readFile(path.join(root, 'proyectos', 'sample-site', 'assets', 'site.css'), 'utf8'), 'body { color: red; }');

  const unsafeProjectFolder = new FormData();
  unsafeProjectFolder.set('destination', '');
  unsafeProjectFolder.append('files', new Blob(['unsafe']), 'unsafe/../outside.txt');
  assert.equal((await request(`${baseUrl}/api/projects/upload-folder`, {
    method: 'POST',
    body: unsafeProjectFolder
  })).status, 400);

  const duplicateProjectFolder = new FormData();
  duplicateProjectFolder.set('destination', '');
  duplicateProjectFolder.append('files', new Blob(['duplicate']), 'sample-site/index.html');
  assert.equal((await request(`${baseUrl}/api/projects/upload-folder`, {
    method: 'POST',
    body: duplicateProjectFolder
  })).status, 409);

  const markdown = await request(`${baseUrl}/api/manage/markdown?category=documentos&path=vision.md`);
  assert.equal(markdown.status, 200);
  assert.deepEqual(await markdown.json(), { name: 'vision.md', content: '# Visión\n\n**SlQ** en la web.' });
  assert.equal((await request(`${baseUrl}/api/manage/markdown?category=documentos&path=guia.pdf`)).status, 400);
  assert.equal((await request(`${baseUrl}/api/manage/markdown?category=imagenes&path=../credentials.json`)).status, 400);

  const upload = new FormData();
  upload.set('category', 'documentos');
  upload.set('path', '');
  upload.append('files', new Blob(['uploaded']), 'nuevo.txt');
  assert.equal((await request(`${baseUrl}/api/manage/upload`, { method: 'POST', body: upload })).status, 201);

  const createFolder = await request(`${baseUrl}/api/manage/folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category: 'proyectos', path: '', name: 'nuevo' })
  });
  assert.equal(createFolder.status, 201);

  const copy = await request(`${baseUrl}/api/manage/copy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category: 'documentos', path: 'guia.pdf', name: 'copia.pdf' })
  });
  assert.equal(copy.status, 201);

  const duplicateCopy = await request(`${baseUrl}/api/manage/copy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category: 'documentos', path: 'guia.pdf', name: 'copia.pdf' })
  });
  assert.equal(duplicateCopy.status, 409);

  const move = await request(`${baseUrl}/api/manage/move`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category: 'documentos', path: 'copia.pdf', destinationCategory: 'proyectos', destinationPath: 'nuevo' })
  });
  assert.equal(move.status, 200);

  const nonEmptyFolderDelete = await request(`${baseUrl}/api/manage/files`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category: 'proyectos', path: 'nuevo' })
  });
  assert.equal(nonEmptyFolderDelete.status, 409);

  const rename = await request(`${baseUrl}/api/manage/rename`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category: 'documentos', path: 'nuevo.txt', name: 'renombrado.txt' })
  });
  assert.equal(rename.status, 200);
  assert.equal(await fs.promises.readFile(path.join(root, 'documentos', 'guia.pdf'), 'utf8'), 'documento');

  const remove = await request(`${baseUrl}/api/manage/files`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category: 'documentos', path: 'renombrado.txt' })
  });
  assert.equal(remove.status, 204);

  const runScript = await request(`${baseUrl}/api/manage/run-script`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'programa.slq' })
  });
  assert.equal(runScript.status, 200);
  assert.match((await runScript.json()).output, /ok/);

  const rootScriptsResponse = await request(`${baseUrl}/api/manage/scripts`);
  assert.equal(rootScriptsResponse.status, 200);
  assert.deepEqual((await rootScriptsResponse.json()).map(({ name }) => name), ['programa.slq']);
  const libraryScriptsResponse = await request(`${baseUrl}/api/manage/library-scripts`);
  assert.equal(libraryScriptsResponse.status, 200);
  assert.deepEqual((await libraryScriptsResponse.json()).map(({ name }) => name), [
    'examples/inicio.slq',
    'piezas/diagnostico.slq'
  ]);
  const librarySource = await request(
    `${baseUrl}/api/manage/library-scripts/content?path=${encodeURIComponent('piezas/diagnostico.slq')}`
  );
  assert.equal(librarySource.status, 200);
  assert.equal((await librarySource.json()).content, 'imprimir "diagnostico"');
  assert.equal((await request(
    `${baseUrl}/api/manage/library-scripts/content?path=${encodeURIComponent('../programa.slq')}`
  )).status, 400);
  assert.equal((await request(
    `${baseUrl}/api/manage/library-scripts/content?path=${encodeURIComponent('piezas/../../programa.slq')}`
  )).status, 400);

  const rejectedRun = await request(`${baseUrl}/api/manage/run-script`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'credentials.json' })
  });
  assert.equal(rejectedRun.status, 400);

  const unsafeDocument = await request(`${baseUrl}/documentos/unsafe.html`);
  assert.equal(unsafeDocument.headers.get('content-disposition'), 'attachment');
  assert.equal((await request(`${baseUrl}/credentials.json`)).status, 404);
  assert.equal((await request(`${baseUrl}/%2e%2e%2fcredentials.json`)).status, 400);

  const rejectedCategory = await request(`${baseUrl}/api/manage/files?category=..`);
  assert.equal(rejectedCategory.status, 400);
  const rejectedPath = await request(`${baseUrl}/api/manage/files?category=imagenes&path=..`);
  assert.equal(rejectedPath.status, 400);
  const rejectedOrigin = await fetch(`${baseUrl}/api/manage/folders`, {
    method: 'POST',
    headers: { Authorization: authHeader, Origin: 'http://malicious.test', 'Content-Type': 'application/json' },
    body: JSON.stringify({ category: 'imagenes', path: '', name: 'no' })
  });
  assert.equal(rejectedOrigin.status, 403);

  await assert.rejects(fs.promises.access(path.join(root, 'documentos', 'copia.pdf')));
  assert.equal(await fs.promises.readFile(path.join(root, 'proyectos', 'nuevo', 'copia.pdf'), 'utf8'), 'documento');

  fs.writeFileSync(path.join(root, 'proyectos', 'demo', 'index.html'), '<h1>Changed</h1>');
  assert.equal((await request(`${baseUrl}/proyectos/demo/`)).status, 403);
  const staleApproval = await request(`${baseUrl}/api/projects/accept`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: inspection.path, hash: inspection.hash })
  });
  assert.equal(staleApproval.status, 409);
  assert.equal((await request(`${baseUrl}/api/projects/run-slq`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: 'demo/check.slq' })
  })).status, 403);
});
