const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

class LaloFriendlyNotifier {
    constructor() {
        this.mensajes = {
            RAM_PURGE: {
                titulo: "Ajuste de velocidad",
                mensaje: "Recibí tu solicitud de ajuste de velocidad. La optimización automática de memoria aún no está habilitada.",
                icono: "⚡"
            },
            DISCO_ALERTA: {
                titulo: "¿Hacemos un poco de espacio?",
                mensaje: "El disco tiene varios archivos temporales acumulados. ¿Quieres que haga una limpieza rápida?",
                icono: "🧹"
            },
            SISTEMA_SALUDABLE: {
                titulo: "Todo en orden",
                mensaje: "SlQ-OS está funcionando en su punto máximo de rendimiento. ¡A seguir creando!",
                icono: "💚"
            }
        };
    }

    // Enviar notificación flotante no intrusiva al escritorio XFCE
    notificarEscritorio(titulo, mensaje, icono = 'dialog-information') {
        const comando = `notify-send "${titulo}" "${mensaje}" -i ${icono} -t 4000`;
        exec(comando, (err) => {
            if (err) console.log('[LaloNotifier] Notificación omitida o entorno no gráfico activo.');
        });
    }

    // Generar respuesta empática para la WebUI o el Chat
    obtenerRespuestaAmigable(codigoEstado, datosAdicionales = {}) {
        const plantilla = this.mensajes[codigoEstado] || this.mensajes.SISTEMA_SALUDABLE;
        return {
            exito: true,
            titulo: plantilla.titulo,
            mensaje: plantilla.mensaje,
            icono: plantilla.icono,
            detalles: datosAdicionales,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
    }
}

module.exports = new LaloFriendlyNotifier();
