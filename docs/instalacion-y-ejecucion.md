# Instalación y ejecución de SlQ-OS

Esta guía instala y ejecuta la aplicación del repositorio desde una terminal
integrada de Visual Studio Code o desde una terminal normal. VS Code es
opcional: la aplicación se ejecuta con Node.js, no dentro del editor.

## Requisitos

- Linux, Windows o macOS de 64 bits.
- Node.js 22 o posterior y npm.
- Git para clonar el repositorio.
- Conexión a Internet durante la instalación de dependencias.
- Visual Studio Code, opcional.

La aplicación y sus pruebas usan Node.js. Algunas funciones que controlan
aplicaciones o consultan el equipo dependen del sistema operativo y pueden
tener distinto comportamiento fuera de Linux; las plataformas no probadas no
se consideran certificadas.

## Obtener el código

Clona el repositorio y entra en su carpeta:

```bash
git clone https://github.com/superlaloq/SlQ_OS.git
cd SlQ_OS
```

En Windows PowerShell, usa `cd SlQ_OS` después de clonar. También puedes abrir
la carpeta clonada con VS Code y seleccionar **Terminal > Nueva terminal**.

## Instalar dependencias y arrancar

Desde la raíz del proyecto:

```bash
npm ci
npm start
```

Cuando aparezca un mensaje indicando que SlQ-OS escucha en el puerto 3000,
abre <http://127.0.0.1:3000> en el navegador. El servidor escucha en la
dirección local del equipo y no queda expuesto a otros dispositivos de la red
por defecto.

Mantén la terminal abierta mientras uses la aplicación. Para detenerla, pulsa
`Ctrl+C`.

Si el puerto 3000 ya está ocupado, puedes elegir otro:

```bash
# Linux o macOS
PORT=3001 npm start
```

```powershell
# Windows PowerShell
$env:PORT = "3001"
npm start
```

Después abre <http://127.0.0.1:3001>. Para comprobar el estado del servicio,
visita `http://127.0.0.1:3001/api/estado` (o el puerto que hayas configurado).

## Comprobar la instalación

Ejecuta la suite de pruebas automatizadas:

```bash
npm test
```

Las pruebas validan componentes seleccionados del intérprete, la IA, el
escáner de red y el servidor web. Que pasen no garantiza que todas las
funciones sean compatibles con cada versión de Windows, macOS o Linux.

## IA local con Ollama (opcional)

La aplicación puede consultar un modelo local mediante Ollama. Ollama es un
componente separado: no se instala con `npm ci` y el repositorio no incluye
pesos de modelos. Instala Ollama siguiendo su documentación oficial, inicia el
servicio y descarga el modelo configurado por SlQ:

```bash
ollama pull qwen2.5:1.5b
```

Comprueba que Ollama responde y que el modelo aparece en la lista:

```bash
ollama list
```

Los modelos pueden ocupar varios gigabytes y cada uno tiene sus propios
términos de licencia. Revisa esos términos antes de redistribuir un modelo
dentro de una imagen. Si se configura un proveedor remoto de IA, las consultas
pueden salir del equipo; configura ese proveedor solo si aceptas sus
condiciones de privacidad.

## Compilar la distro

Arrancar esta aplicación no construye una distro. La configuración de Debian
Trixie y XFCE está en desarrollo; el flujo de compilación todavía debe
consolidarse y probarse antes de producir una ISO distribuible. Consulta
[Preparación de la distro](creacion-de-distro.md) para el estado y los pasos
pendientes.
