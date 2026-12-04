# SlQ-OS

SlQ-OS es un proyecto libre en desarrollo que reúne una interfaz local para
gestionar el equipo, un asistente llamado **Lalo** y herramientas del lenguaje
SlQ. Su objetivo es hacer que las funciones del sistema sean más comprensibles
y accesibles, manteniendo visible qué acciones son locales, cuáles pueden usar
Internet y cuáles requieren confirmación de la persona.

La aplicación está construida con Node.js y Express. Se ejecuta como un
servicio local y se abre desde el navegador; no es hoy un sistema operativo
independiente ni reemplaza el sistema que ya tiene instalado el equipo.

## La propuesta

La meta de SlQ-OS es ofrecer una experiencia coherente de sistema y asistente:

- **Local primero:** consultar el estado del equipo y usar herramientas
  instaladas en él sin enviar esas consultas a servicios externos.
- **Control claro:** separar las respuestas locales de las consultas que la
  persona autorice a realizar por Internet; explicar límites y errores en vez
  de aparentar que una función se completó.
- **Una interfaz para tareas cotidianas:** reunir aplicaciones, archivos,
  proyectos, scripts, enlaces, mantenimiento y ayuda en un Frontweb local.
- **Lalo como guía:** permitir preguntar por el equipo, las herramientas y el
  uso seguro de la terminal, con respuestas que deben verificarse antes de
  ejecutar acciones importantes.
- **Evolución multiplataforma:** investigar adaptadores nativos para Linux,
  Windows y macOS, y una posible distribución Linux dedicada.

La idea futura es que Windows o macOS puedan servir de anfitrión para una
experiencia SlQ integrada sin una máquina virtual tradicional. Eso requiere
desarrollar y validar adaptadores específicos para cada plataforma. **No es una
capacidad actual:** el repositorio no convierte Windows ni macOS en Debian ni
les proporciona un kernel Linux. La aplicación puede ejecutarse con Node.js
en esos sistemas, pero algunas funciones dependen de Linux y no están
certificadas allí.

## Qué incluye actualmente

| Área | Funciones disponibles | Límites importantes |
|---|---|---|
| **Lalo** | Chat con los modos **Solo local** y **Permitir Internet**. Las consultas reconocidas sobre hardware, memoria, almacenamiento, procesos y hora se responden directamente desde el equipo. | Las preguntas abiertas en modo local requieren Ollama instalado y activo. El modo con Internet puede enviar preguntas al proveedor remoto configurado. |
| **Estado del equipo** | Lecturas locales de hardware, RAM disponible, espacio libre y usado del volumen del sistema, carga y procesos. | Los datos disponibles varían por sistema operativo; no todas las plataformas tienen las mismas integraciones. |
| **Red local** | Inventario de equipos con Nmap cuando está instalado, solo en redes IPv4 privadas acotadas y autorizadas. | No escanea redes públicas ni intenta identificar sistemas operativos. Puede tardar hasta 90 segundos. |
| **Aplicaciones** | Búsqueda y navegación por categorías de aplicaciones instaladas; permite abrir lanzadores que el servidor reconoce. | El enlace al catálogo Debian sirve para consultar paquetes: no instala programas. La detección y apertura dependen de la plataforma. |
| **Archivos y proyectos** | Herramientas web para explorar y organizar archivos en las ubicaciones autorizadas, y para inspeccionar proyectos antes de aceptarlos o ejecutarlos. | Revisa siempre rutas y contenido. Un proyecto puede contener código ejecutable. |
| **Scripts SlQ** | Catálogo de scripts organizado por categoría y directorio, con previsualización de scripts de biblioteca. | Los scripts ejecutables pueden invocar comandos del sistema; ejecútalos solo si entiendes y confías en su contenido. |
| **Portal personalizado** | Página local editable con título, descripción y enlaces a redes sociales y sitios web. | Se sirve desde este equipo; no publica el portal en Internet ni guarda contraseñas de otros servicios. |
| **Mantenimiento** | Resumen local de almacenamiento, memoria, aplicaciones, paquetes, fuentes de software y actualizaciones disponibles. La revisión de actualizaciones puede programarse semanalmente mientras el servicio está activo. | Consultar actualizaciones no instala ni elimina paquetes. Las fuentes externas se muestran para revisión, pero eso no demuestra el origen de cada paquete. |
| **Ayuda y terminal** | Guías de navegación, ejemplos de Bash y referencias de comandos SlQ con precauciones. | Los ejemplos de Linux no necesariamente funcionan igual en Windows o macOS. |

Las funciones del Frontweb se sirven en el equipo local. El servidor escucha en
loopback por defecto, de modo que no se publica a otros dispositivos de la red
automáticamente.

## Estado del proyecto y próximos pasos

El estado actual es **aplicación en desarrollo**, no una distro lista para
instalar o distribuir. La experiencia web, el chat local y varias herramientas
de mantenimiento están implementados; aún hay trabajo para consolidar,
probar y documentar las diferencias entre plataformas.

Las líneas de evolución previstas son:

1. Fortalecer la experiencia local de Lalo y la comunicación clara de errores,
   permisos y efectos de cada acción.
2. Completar adaptadores nativos y pruebas para las funciones específicas de
   Linux, Windows y macOS.
3. Consolidar un flujo reproducible para una distribución Linux y probarlo de
   extremo a extremo antes de llamarlo instalador o publicarlo.
4. Definir por separado la instalación, disponibilidad y licencias de Ollama
   y de los modelos; no se asume que estén incluidos con la aplicación.

El perfil live de Arch Linux y los perfiles Debian/Ubuntu del repositorio son
proyectos experimentales separados. Consulta el [estado y bloqueos de la
distro](docs/creacion-de-distro.md) y el
[README del perfil Arch](distro/archiso/README.md). Sus archivos de
configuración no equivalen a una imagen validada para uso permanente.

## Instalación y ejecución

Consulta la [guía de instalación y ejecución](docs/instalacion-y-ejecucion.md)
para los requisitos, instrucciones específicas de plataforma y configuración
opcional de Ollama.

Requisitos básicos: Git, Node.js 22 o posterior, npm y conexión a Internet para
descargar las dependencias. Desde la raíz del repositorio:

```bash
npm ci
npm start
```

Abre <http://127.0.0.1:3000>. Mantén el proceso activo mientras uses SlQ-OS;
deténlo con `Ctrl+C`. Para ejecutar las pruebas:

```bash
npm test
```

Las pruebas automatizadas cubren componentes seleccionados. Que pasen no
certifica compatibilidad con todas las distribuciones, equipos o sistemas
operativos.

### Ollama e IA

Ollama es opcional y separado de la instalación npm. La aplicación no descarga
Ollama ni los pesos de un modelo automáticamente. Para usar preguntas abiertas
en **Solo local**, instala Ollama según su documentación oficial, inicia el
servicio y descarga el modelo configurado:

```bash
ollama pull qwen2.5:1.5b
```

Comprueba su disponibilidad con `ollama list`. Los modelos pueden ocupar
varios gigabytes y tienen condiciones de licencia propias. En **Permitir
Internet**, las preguntas abiertas pueden utilizar el proveedor remoto
configurado: evita enviar contraseñas, tokens o información privada.

## Componentes principales

- `frontweb/`: interfaz web local, chat con Lalo, ayuda, portal y páginas de
  aplicaciones y mantenimiento.
- `src/web/`: servidor y servicios del Frontweb, incluyendo aplicaciones,
  archivos, proyectos, scripts, portal y mantenimiento.
- `src/localAssistant.js` y `src/assistantRouter.js`: comandos directos locales
  de Lalo y enrutamiento entre comandos locales, IA local y modo con Internet.
- `src/systemScanner.js`: consultas de hardware y escaneo limitado de redes
  privadas.
- `packages/slq-ia/`: adaptadores de IA local y proveedores remotos.
- `slq-dialecto-repo/`: biblioteca independiente del dialecto `.slq`, con su
  propio [README](slq-dialecto-repo/README.md). No está conectada al intérprete
  principal de `src/slqParser.js`; sus pruebas se ejecutan con
  `npm --prefix slq-dialecto-repo test`.
- `docs/`: guías de instalación y preparación de distribuciones.

## Seguridad y privacidad

- Mantén el servidor en loopback salvo que comprendas y configures
  explícitamente el acceso de red.
- **Solo local** evita enviar preguntas abiertas al proveedor de IA por
  Internet. Las consultas de estado reconocidas se ejecutan localmente en
  ambos modos.
- Revisa el contenido de proyectos y scripts antes de ejecutarlos. Un script
  `.slq` puede ejecutar comandos del sistema y código V8; no es un sandbox.
- El escaneo de red debe limitarse a redes privadas propias o para las que
  tengas autorización. La función no está diseñada para explorar Internet.
- Mantenimiento informa sobre paquetes y fuentes; no instala actualizaciones
  automáticamente ni puede demostrar por sí solo la procedencia de un paquete.
- Antes de copiar al chat o publicar registros del sistema, revisa si contienen
  nombres de usuario, rutas, direcciones IP u otros datos privados.

## Licencia

El código original de SlQ-OS se ofrece bajo la licencia MIT; consulta
[LICENSE](LICENSE). Debian, Linux, XFCE, Node.js, Express, Ollama, los modelos
de IA, las dependencias, fuentes, iconos y demás componentes de terceros
conservan sus propias licencias. Antes de redistribuir una imagen, inventaría
los componentes incluidos y cumple sus avisos y condiciones.
