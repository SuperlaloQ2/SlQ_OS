# Ayuda rápida — slq-dialect

* `./bin/slq help` : Muestra esta guía.
* `./bin/slq diccionario` : Lista todas las piezas `.slq` indexadas.
* `./bin/slq buscar "se me apago la red"` : Sugiere la pieza `.slq` adecuada según palabras clave.
* `npm test` : Ejecuta pruebas aisladas sin modificar la memoria persistente ni ejecutar scripts del sistema.
* `SLQ_MEMORY_FILE=/tmp/lalo.json ./bin/slq ./examples/prueba_rapida.slq` : Ejecuta el ejemplo con memoria separada; avisa antes de cada runtime de sistema (Linux/macOS).

## Bloques disponibles dentro de un `.slq`
* Metadatos: `recuerdo "..."`, `descripcion "..."`, `etiquetas [a, b]`
* Composición y memoria: `usar "ruta.slq" como alias`, `evocar "clave" -> var`, `recordar "clave" <- expr`
* Runtimes: `@sh`, `@v8`, `@py`, `@cpp`, `@java`, `@llm` / `@ollama`

Los bloques ejecutan código real y solo deben usarse con scripts de confianza.
Los runtimes externos requieren sus herramientas instaladas. La sintaxis no
reconocida produce un error por defecto; no se ignora en silencio.
Los runtimes `@sh`, `@v8`, `@py`, `@cpp` y `@java` muestran advertencias,
pero no están aislados y ejecutan con los permisos del proceso. Las
advertencias no sustituyen la revisión del código.
