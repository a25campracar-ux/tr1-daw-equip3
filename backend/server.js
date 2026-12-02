const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { buscarUsuario } = require('./db');
const { guardarPuntos, verPuntos } = require('./puntos');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: '*' }
});

const users = {};

function sendUsers() {
    const lista = Object.entries(users).map(([id, u]) => ({ id, name: u.name, sala: u.sala, maquina: u.maquina }));
    io.emit('users', lista);
}

const partidas = {}; // una partida por cada máquina

// devuelve la partida de una máquina (si no existe, la crea)
function getPartida(maquina) {
    if (!partidas[maquina]) {
        partidas[maquina] = {
            X: null,
            O: null,
            tablero: ['', '', '', '', '', '', '', '', ''],
            turno: 'X', // empieza X
            ganador: null, // después será 'X', 'O' o 'empate'
            linea: null    // las 3 casillas ganadoras
        };
    }
    return partidas[maquina];
}

// todas las formas de hacer 3 en raya
const lineasGanadoras = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // horizontales
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // verticales
    [0, 4, 8], [2, 4, 6]             // diagonales
];

// devuelve la línea ganadora, o null si no hay
function buscarLinea(tablero) {
    for (const linea of lineasGanadoras) {
        const a = tablero[linea[0]];
        const b = tablero[linea[1]];
        const c = tablero[linea[2]];

        if (a !== '' && a === b && b === c) {
            return linea;
        }
    }
    return null;
}

// enviar la partida a todos los que están en la máquina
// (la room empieza por 'maquina:' para no mezclarla con las salas)
function sendPartida(maquina) {
    io.to('maquina:' + maquina).emit('partida', getPartida(maquina));
}

// dejar la partida lista para empezar de nuevo
function reiniciarPartida(partida) {
    partida.tablero = ['', '', '', '', '', '', '', '', ''];
    partida.turno = 'X';
    partida.ganador = null;
    partida.linea = null;
}

// dejar libre el sitio de un jugador
function dejarPartida(id, maquina) {
    const partida = getPartida(maquina);

    if (partida.X && partida.X.id === id) {
        partida.X = null;
        reiniciarPartida(partida);
    }
    if (partida.O && partida.O.id === id) {
        partida.O = null;
        reiniciarPartida(partida);
    }

    sendPartida(maquina);
}

// sacar a un usuario de la máquina en la que está (si está en alguna)
function salirDeMaquina(socket, user) {
    if (!user.maquina) return;

    socket.leave('maquina:' + user.maquina);
    dejarPartida(socket.id, user.maquina);
    user.maquina = null;
}

io.on('connection', (socket) => {
    console.log('Usuario conectado');

    socket.on('join', (name) => {
        if (typeof name !== 'string' || name.trim() === '') return;
        users[socket.id] = { name: name.trim(), sala: null, maquina: null };
        sendUsers();
        buscarUsuario(name.trim()); // guardar el usuario en la base de datos
    });

    // enviar al jugador sus puntos de la sala actual
    socket.on('misPuntos', () => {
        const user = users[socket.id];
        if (!user || !user.sala) return; // tiene que estar en una sala

        socket.emit('misPuntos', verPuntos(user.name, user.sala));
    });

    socket.on('joinSala', (sala) => {
        const user = users[socket.id];
        if (!user) return;
        if (typeof sala !== 'string' || sala === '') return;
        if (user.sala === sala) return; // ya está en esa sala

        // salir de la sala anterior
        if (user.sala) {
            socket.leave(user.sala);
            salirDeMaquina(socket, user); // la máquina se queda en la sala anterior
        }

        socket.join(sala);
        user.sala = sala;
        console.log(user.name + ' ha entrado en ' + sala);
        sendUsers();
    });

    socket.on('entrarMaquina', (maquina) => {
        const user = users[socket.id];
        if (!user || !user.sala) return; // tiene que estar en una sala
        if (typeof maquina !== 'string' || maquina === '') return;
        if (user.maquina === maquina) return; // ya está en esa máquina

        salirDeMaquina(socket, user); // por si estaba en otra

        socket.join('maquina:' + maquina);
        user.maquina = maquina;
        sendUsers();
        sendPartida(maquina);
    });

    socket.on('salirMaquina', () => {
        const user = users[socket.id];
        if (!user) return;

        salirDeMaquina(socket, user);
        sendUsers();
    });

    socket.on('mensaje', (texto) => {
        const user = users[socket.id];
        if (!user || !user.sala) return; // tiene que estar en una sala
        if (typeof texto !== 'string' || texto.trim() === '') return;
        if (texto.length > 200) return; // mensajes no muy largos

        // enviar el mensaje solo a los de su sala
        io.to(user.sala).emit('mensaje', {
            nombre: user.name,
            texto: texto.trim()
        });
    });

    socket.on('sentarse', () => {
        const user = users[socket.id];
        if (!user || !user.maquina) return; // tiene que estar en una máquina

        const partida = getPartida(user.maquina);
        if (partida.X && partida.X.id === socket.id) return; // ya soy X
        if (partida.O && partida.O.id === socket.id) return; // ya soy O

        const jugador = { id: socket.id, nombre: user.name };
        if (!partida.X) {
            partida.X = jugador;
        } else if (!partida.O) {
            partida.O = jugador;
        }
        sendPartida(user.maquina);
    });

    socket.on('jugar', (casilla) => {
        const user = users[socket.id];
        if (!user || !user.maquina) return;

        const partida = getPartida(user.maquina);
        if (!partida.X || !partida.O) return; // faltan jugadores
        if (partida.ganador) return; // la partida ya ha terminado

        // comprobar que es mi turno
        const jugador = partida[partida.turno];
        if (jugador.id !== socket.id) return;

        // comprobar que la casilla existe y está vacía
        if (![0, 1, 2, 3, 4, 5, 6, 7, 8].includes(casilla)) return;
        if (partida.tablero[casilla] !== '') return;

        // poner mi ficha
        partida.tablero[casilla] = partida.turno;

        const linea = buscarLinea(partida.tablero);

        if (linea) {
            // he ganado
            partida.ganador = partida.turno;
            partida.linea = linea;
        } else if (!partida.tablero.includes('')) {
            // no quedan huecos
            partida.ganador = 'empate';
        } else {
            // la partida sigue: cambiar el turno
            if (partida.turno === 'X') {
                partida.turno = 'O';
            } else {
                partida.turno = 'X';
            }
        }

        sendPartida(user.maquina);
    });

    socket.on('reiniciar', () => {
        const user = users[socket.id];
        if (!user || !user.maquina) return;

        const partida = getPartida(user.maquina);
        if (!partida.ganador) return; // solo si la partida ha terminado

        // solo pueden reiniciar los jugadores
        const soyX = partida.X && partida.X.id === socket.id;
        const soyO = partida.O && partida.O.id === socket.id;
        if (!soyX && !soyO) return;

        reiniciarPartida(partida);
        sendPartida(user.maquina);
    });

    socket.on('disconnect', () => {
        const user = users[socket.id];
        if (user) {
            salirDeMaquina(socket, user);
        }
        delete users[socket.id];
        sendUsers();
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log('Servidor en el puerto ' + PORT);
});