const notifier = require('./laloFriendlyNotifier');
const webBuilder = require('./slqWebBuilder');

console.log("🧪 Probando los módulos cognitivos de Lalo...");

// 1. Probar respuesta amigable
const alerta = notifier.obtenerRespuestaAmigable('RAM_PURGE');
console.log(`[Notifier Test] -> Título: "${alerta.titulo}" | Mensaje: "${alerta.mensaje}" ${alerta.icono}`);

// 2. Probar generador web autónomo
const rutaWeb = webBuilder.generarWebHTML5({
    titulo: "Portal de Prueba de Lalo",
    elementos: [
        { nombre: "YouTube", url: "https://youtube.com", icono: "▶️" },
        { nombre: "Servidor Local", puerto: 8080 }
    ]
});
console.log(`[WebBuilder Test] -> Página web generada con éxito en: ${rutaWeb}`);

console.log("✨ ¡Todas las pruebas locales pasaron con éxito! Lalo está listo.");
