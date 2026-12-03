# Ayuda rápida — slq-dialect

* `./bin/slq help` : Muestra esta guía.
* `./bin/slq diccionario` : Lista todas las piezas `.slq` indexadas.
* `./bin/slq buscar "se me apago la red"` : Sugiere la pieza `.slq` adecuada según palabras clave.
* `./bin/slq ./examples/prueba_rapida.slq` : Ejecuta una prueba con `@sh`, `@v8`, `@py` y memoria persistente.

## Bloques disponibles dentro de un `.slq`
* Metadatos: `recuerdo "..."`, `descripcion "..."`, `etiquetas [a, b]`
* Composición y memoria: `usar "ruta.slq" como alias`, `evocar "clave" -> var`, `recordar "clave" <- expr`
* Runtimes: `@sh`, `@v8`, `@py`, `@cpp`, `@java`, `@llm` / `@ollama`
