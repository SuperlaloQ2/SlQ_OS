# Preparación de la distro SlQ-OS

## Alcance actual

SlQ-OS todavía no tiene una ISO Debian reproducible y validada para
distribución. El repositorio contiene la aplicación, perfiles experimentales
de live-build y configuraciones de distintas bases. La aplicación Node.js y
Express puede ejecutarse por separado; compilar una ISO es una tarea distinta.

El perfil candidato para la siguiente etapa es Debian 13 (Trixie), amd64, con
XFCE, LightDM, Firefox ESR, Node.js, npm, Calamares y un servicio SlQ-OS. La
configuración vive en `distro/trixie/`. Su lista de paquetes y hooks describen
esa intención, pero aún hay que integrar y comprobar el flujo completo de
compilación.

El perfil Trixie contiene un hook de Ollama y un servicio systemd. Sin embargo,
el ejecutable y las bibliotecas de Ollama se copian desde el equipo constructor
mediante `scripts/preparar-ollama-programa.sh`; el modelo se copia por separado
con `scripts/preparar-ollama.sh`. Esos archivos están excluidos de Git y no
aparecen al clonar el repositorio. La ISO no es autocontenida sin preparar
explícitamente esas entradas. No se debe incorporar un modelo hasta revisar su
licencia, tamaño y condiciones de redistribución.

## Bloqueos de compilación conocidos

- `scripts/build-debian-iso.sh` y `scripts/build-distro-iso.sh` todavía usan
  `distro/live-build/config`, una configuración heredada que no es el perfil
  Trixie independiente de `distro/trixie/`. El primero comprueba requisitos
  de Trixie, pero no selecciona directamente dicho perfil.
- `scripts/build-distro-iso.sh` configura Ubuntu Noble, no Debian.
- Los hooks de Trixie esperan que el código de SlQ-OS exista en
  `/opt/slq-os`; antes de compilar hay que verificar que el flujo elegido lo
  copie junto con sus dependencias de producción y sin secretos ni datos del
  usuario.
- El lockfile incluye `googleapis`, que requiere Node.js 22 o posterior. La
  lista de paquetes Trixie solo solicita `nodejs` sin fijar esa versión; el
  constructor debe garantizar explícitamente Node.js 22+ antes de ejecutar
  `npm ci`.
- El hook de Ollama espera que el runtime, sus bibliotecas, el servicio y el
  directorio de modelos estén presentes. Un checkout limpio no los contiene.
- Las configuraciones existentes no sustituyen una prueba de arranque,
  instalación y operación de la ISO en una máquina virtual.

Por estos motivos, no ejecutes esos scripts como si produjeran una versión
Debian lista para publicar. Primero debe implementarse y revisarse un único
flujo Trixie, y luego validarse de extremo a extremo.

## Preparación de la siguiente etapa

1. **Fijar el objetivo:** Debian 13 Trixie, amd64, XFCE, modo live y Calamares;
   documentar requisitos mínimos y límites de hardware.
2. **Consolidar el constructor:** usar directamente `distro/trixie/`, preparar
   un directorio de build controlado y copiar una lista permitida del proyecto
   a `/opt/slq-os`. Excluir credenciales, claves, usuarios, datos locales,
   `node_modules` y artefactos antiguos.
3. **Definir Ollama:** decidir si la primera imagen instala Ollama, lo descarga
   en la primera ejecución o lo omite. Si se incluye, fijar versión y
   arquitectura, revisar la licencia del runtime y del modelo y documentar el
   tamaño resultante. No depender de archivos ignorados del equipo constructor
   sin validación explícita.
4. **Auditar licencias:** conservar avisos de Debian y de todos los paquetes
   redistribuidos; incluir la licencia MIT del código original de SlQ-OS sin
   atribuirle licencias de terceros.
5. **Construir y probar:** compilar en un anfitrión Debian compatible con
   `live-build`, `debootstrap`, `rsync` y `xorriso`, con acceso a repositorios
   y espacio suficiente. Probar en una máquina virtual el arranque live,
   XFCE, red, Firefox, SlQ, Calamares, instalación, reinicio y persistencia
   esperada.
6. **Preparar publicación:** generar y verificar SHA-256, registrar versiones
   de paquetes y herramientas, conservar logs de build y publicar notas de
   limitaciones conocidas. No afirmar soporte de hardware que no se haya
   probado.

## Licencias y redistribución

El código original de SlQ-OS se ofrece bajo MIT. Debian, Linux, XFCE,
Calamares, Node.js, Ollama, las dependencias npm, las fuentes, los iconos y
cualquier modelo de IA mantienen sus licencias propias. Antes de distribuir
una imagen, se deben revisar y cumplir los avisos, atribuciones y condiciones
de todos los componentes incluidos. Consulta también el [README](../README.md)
y el archivo [LICENSE](../LICENSE).
