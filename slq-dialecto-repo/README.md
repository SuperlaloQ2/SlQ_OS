# slq-dialect — Dialecto nativo .slq y memoria de Lalo

**slq-dialect** es el lenguaje y entorno de ejecución nativo para **SlQ OS** y su asistente **Lalo**, construido sobre **V8 (Node.js)** y **Linux**.

## Filosofía del proyecto
* **Software libre y transparente:** Código abierto, legible y fácil de estudiar o mejorar en comunidad (licencia MIT).
* **Código limpio y amigable:** Estructura directa, comentarios claros y piezas pequeñas fáciles de combinar.
* **Todo es un archivo:** Cada capacidad es un archivo `.slq` en texto plano y los recuerdos de Lalo se guardan en archivos JSON (`memory/lalo_recuerdos.json`) fáciles de inspeccionar y respaldar.
* **Ejecución explícita:** Los runtimes son opcionales y dependen de sus herramientas del sistema. Si Ollama no responde, SlQ informa que no generó una respuesta en vez de presentar el prompt como una salida del modelo.

## Comandos principales
* `./bin/slq help` — Muestra la ayuda rápida (`HELP.md`).
* `./bin/slq diccionario` — Lista las piezas `.slq` disponibles y qué hace cada una.
* `./bin/slq buscar "<frase>"` — Busca por tokens qué script `.slq` conviene ejecutar ante una petición.
* `./bin/slq <archivo.slq>` — Ejecuta un script `.slq`; los runtimes de sistema muestran advertencias antes de cada bloque.

Ejecuta `npm test` para las pruebas automatizadas. Estas validan la sintaxis de
las piezas mantenidas, el parser, la memoria, la composición y el adaptador
Ollama simulado en un servidor local; no ejecutan las piezas de sistema ni
requieren que Ollama esté instalado.

## Seguridad y portabilidad

Los archivos `.slq` pueden ejecutar comandos del sistema y código V8. Ejecuta
solo scripts de confianza; el runtime V8 no es un sandbox de seguridad. Las
piezas de Linux requieren Bash y algunas además dependen de herramientas como
`nmcli`, `ip`, `rfkill`, Python, `g++` o Java. Instala solo los runtimes que
necesites (`@sh`, `@v8`, `@py`, `@cpp`, `@java`, `@ollama`).

La memoria de la CLI se guarda por defecto en
`memory/lalo_recuerdos.json` dentro de esta biblioteca. Para aislarla o usar
otra ubicación, define `SLQ_MEMORY_FILE` antes de ejecutar el comando. Los
scripts antiguos no reconocidos fallan por defecto; no se ignoran
silenciosamente.

`npm test` no ejecuta `examples/prueba_rapida.slq`; ese ejemplo actualiza
deliberadamente la memoria indicada por `SLQ_MEMORY_FILE`. Ejecútalo aparte y
elige una ruta temporal si no quieres modificar la memoria persistente.

Los runtimes `@sh`, `@v8`, `@py`, `@cpp` y `@java` muestran una advertencia
antes de cada bloque, un fragmento del código y luego continúan; una aplicación
integradora puede recibirlas con `onWarning(message, node)` para presentar el
contenido completo y permitir cancelar. Las advertencias ayudan a revisar el
riesgo, pero no predicen todos los efectos ni aíslan el código. Los bloques se
ejecutan con los permisos del proceso. Ejecuta solo scripts que entiendas y en
los que confíes; evita ejecutar la aplicación como `root` salvo que sea
estrictamente necesario.
