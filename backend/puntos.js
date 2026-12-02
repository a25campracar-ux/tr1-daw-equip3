const puntos = []; // en memoria

function guardarPuntos(nombre, sala, minijuego, cantidad) {
    puntos.push({ nombre: nombre, sala: sala, minijuego: minijuego, cantidad: cantidad });
}

function verPuntos(nombre, sala) {
    function esSuyo(p) {
        return p.nombre === nombre && p.sala === sala;
    }
    return puntos.filter(esSuyo);
}

module.exports = { guardarPuntos, verPuntos };
