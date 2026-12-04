# SlQ-OS

SlQ-OS es un proyecto libre en desarrollo para acercar el uso y la creación de
software mediante una interfaz web, una terminal y el lenguaje de instrucciones
SlQ. La aplicación está construida con Node.js y Express y puede ejecutarse
localmente en Linux, Windows o macOS con Node.js instalado. La creación de una
distribución instalable es una etapa separada y todavía requiere integración y
validación.

## Filosofía

- **Libertad y control:** favorecer software que las personas puedan usar,
  estudiar, modificar y compartir, respetando las licencias de cada componente.
- **Claridad:** mostrar qué hace el sistema y no presentar como verificada una
  respuesta de IA que no se ha comprobado.
- **IA opcional:** permitir Ollama local y proveedores remotos configurados por
  la persona. La IA remota puede enviar consultas fuera del equipo; la IA local
  necesita Ollama y un modelo compatibles.
- **Desarrollo gradual:** preferir componentes reemplazables, pruebas y
  documentación; no afirmar compatibilidad con sistemas o hardware que no se
  hayan probado.

SlQ-OS no reemplaza el kernel Linux. La aplicación puede ejecutarse sobre
distintos sistemas operativos; los perfiles de distro son configuraciones
experimentales. El perfil Debian 13 (Trixie) amd64 define XFCE, Node.js, el
servidor Express y un servicio de Ollama. Aún no se considera una imagen
autónoma y reproducible lista para distribuir. También existen configuraciones
de Ubuntu y Arch Linux que deben entenderse como perfiles separados, no como
una única base del producto.

## Instalación y ejecución

Consulta la [guía de instalación y ejecución](docs/instalacion-y-ejecucion.md)
para los requisitos, comandos de inicio, pruebas y configuración opcional de
Ollama.

En un entorno con Node.js 22 o posterior y npm:

```bash
npm ci
npm start
```

Abre <http://127.0.0.1:3000>. El servidor escucha en loopback y no se publica
en la red local por defecto. Detén el proceso con `Ctrl+C`. Para ejecutar las
pruebas automatizadas:

```bash
npm test
```

## Próxima etapa: distro

La [guía de preparación de la distro](docs/creacion-de-distro.md) describe los
perfiles existentes, los bloqueos conocidos y las comprobaciones necesarias
antes de producir y publicar una ISO Debian. No ejecutes una compilación de
release hasta completar esos pasos y probar la imagen en una máquina virtual.

## Licencia y componentes de terceros

El código original de SlQ-OS se ofrece bajo la licencia MIT; consulta
[LICENSE](LICENSE). Esta licencia no sustituye ni cambia las licencias de
Debian, Linux, XFCE, Node.js, Express, Ollama, los modelos de IA, las fuentes,
los iconos ni los paquetes de terceros. Cada componente conserva sus propias
condiciones. Antes de redistribuir una ISO se deben inventariar y cumplir esas
licencias y avisos, incluidas las del modelo que se decida incorporar.

Ollama y los modelos no se consideran automáticamente incluidos al clonar el
repositorio. El runtime y los pesos de un modelo pueden requerir descarga,
espacio, revisión de licencia y configuración por separado.

## Dialecto y scripts SlQ

La biblioteca independiente del dialecto `.slq`, con parser, ejecutor,
diccionario y piezas operativas, está en
[`slq-dialecto-repo/`](slq-dialecto-repo/README.md). Por ahora no está conectada
al intérprete de la aplicación principal (`src/slqParser.js`); se ejecuta por
su CLI propia. Sus pruebas aisladas se ejecutan con:

```bash
npm --prefix slq-dialecto-repo test
```

Los scripts `.slq` pueden ejecutar comandos del sistema y código V8; usa
únicamente scripts que entiendas y en los que confíes.
La biblioteca muestra advertencias antes de ejecutar runtimes de sistema; esto
no es una confirmación obligatoria ni un aislamiento de seguridad. Consulta las advertencias de
[`slq-dialecto-repo/`](slq-dialecto-repo/README.md) antes de habilitarlos.
