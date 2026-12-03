# slq-dialect — Dialecto nativo .slq y memoria de Lalo

**slq-dialect** es el lenguaje y entorno de ejecución nativo para **SlQ OS** y su asistente **Lalo**, construido sobre **V8 (Node.js)** y **Linux**.

## Filosofía del proyecto
* **Software libre y transparente:** Código abierto, legible y fácil de estudiar o mejorar en comunidad (licencia MIT).
* **Código limpio y amigable:** Estructura directa, comentarios claros y piezas pequeñas fáciles de combinar.
* **Todo es un archivo:** Cada capacidad es un archivo `.slq` en texto plano y los recuerdos de Lalo se guardan en archivos JSON (`memory/lalo_recuerdos.json`) fáciles de inspeccionar y respaldar.
* **Todo tipo de hardware (desde Pentium en adelante):** Pensado para funcionar tanto en máquinas actuales como en equipos con pocos recursos. Si no hay un modelo LLM local activo o el hardware es modesto, prioriza ejecución ligera (`@sh`, `@v8`, `@py`) y ofrece resguardos claros en lugar de bloquear el sistema.

## Comandos principales
* `./bin/slq help` — Muestra la ayuda rápida (`HELP.md`).
* `./bin/slq diccionario` — Lista las piezas `.slq` disponibles y qué hace cada una.
* `./bin/slq buscar "<frase>"` — Busca por tokens qué script `.slq` conviene ejecutar ante una petición.
* `./bin/slq <archivo.slq>` — Ejecuta un script `.slq` y actualiza la memoria de Lalo si usa `recordar`.
