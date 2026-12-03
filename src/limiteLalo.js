module.exports = function conLimite(fn, ms = 20000) {
  return (consulta, callback) => {
    let hecho = false;
    let temporizador = null;
    const fin = (respuesta) => {
      if (hecho) return;
      hecho = true;
      clearTimeout(temporizador);
      callback(respuesta);
    };
    temporizador = setTimeout(
      () => fin('Lalo tardó demasiado en responder. Revisa la conexión o la clave de Gemini.'),
      ms
    );
    Promise.resolve(fn(consulta, fin)).catch(() => fin('Lalo tuvo un problema al procesar tu consulta.'));
  };
};
