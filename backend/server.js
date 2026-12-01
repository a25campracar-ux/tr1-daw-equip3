const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: '*' }
});

const users = {};

function sendUsers() {
    const lista = Object.entries(users).map(([id, u]) => ({ id, name: u.name, sala: u.sala }));
    io.emit('users', lista);
}

const partidas = {}; // una partida por cada sala

// devuelve la partida de una sala (si no existe, la crea)
function getPartida(sala) {
    if (!partidas[sala]) {
        partidas[sala] = {
            X: null,
            O: null,
            tablero: ['', '', '', '', '', '', '', '', ''],
            turno: 'X', // empieza X
            ganador: null, // después será 'X', 'O' o 'empate'
            linea: null    // las 3 casillas ganadoras
        };
    }
    return partidas[sala];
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

// enviar la partida a todos los de la sala
function sendPartida(sala) {
    io.to(sala).emit('partida', getPartida(sala));
}

// dejar la partida lista para empezar de nuevo
function reiniciarPartida(partida) {
    partida.tablero = ['', '', '', '', '', '', '', '', ''];
    partida.turno = 'X';
    partida.ganador = null;
    partida.linea = null;
}

// dejar libre el sitio de un jugador
function dejarPartida(id, sala) {
    const partida = getPartida(sala);

    if (partida.X && partida.X.id === id) {
        partida.X = null;
        reiniciarPartida(partida);
    }
    if (partida.O && partida.O.id === id) {
        partida.O = null;
        reiniciarPartida(partida);
    }

    sendPartida(sala);
}

io.on('connection', (socket) => {
    console.log('Usuario conectado');

    socket.on('join', (name) => {
        if (typeof name !== 'string' || name.trim() === '') return;
        users[socket.id] = { name: name.trim(), sala: null };
        sendUsers();
    });

    socket.on('joinSala', (sala) => {
        const user = users[socket.id];
        if (!user) return;
        if (typeof sala !== 'string' || sala === '') return;
        if (user.sala === sala) return; // ya está en esa sala

        // salir de la sala anterior
        if (user.sala) {
            socket.leave(user.sala);
            dejarPartida(socket.id, user.sala);
        }

        socket.join(sala);
        user.sala = sala;
        console.log(user.name + ' ha entrado en ' + sala);
        sendUsers();
        sendPartida(sala);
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
        if (!user || !user.sala) return; // tiene que estar en una sala

        const partida = getPartida(user.sala);
        if (partida.X && partida.X.id === socket.id) return; // ya soy X
        if (partida.O && partida.O.id === socket.id) return; // ya soy O

        const jugador = { id: socket.id, nombre: user.name };
        if (!partida.X) {
            partida.X = jugador;
        } else if (!partida.O) {
            partida.O = jugador;
        }
        sendPartida(user.sala);
    });

    socket.on('jugar', (casilla) => {
        const user = users[socket.id];
        if (!user || !user.sala) return;

        const partida = getPartida(user.sala);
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

        sendPartida(user.sala);
    });

    socket.on('reiniciar', () => {
        const user = users[socket.id];
        if (!user || !user.sala) return;

        const partida = getPartida(user.sala);
        if (!partida.ganador) return; // solo si la partida ha terminado

        // solo pueden reiniciar los jugadores
        const soyX = partida.X && partida.X.id === socket.id;
        const soyO = partida.O && partida.O.id === socket.id;
        if (!soyX && !soyO) return;

        reiniciarPartida(partida);
        sendPartida(user.sala);
    });

    socket.on('disconnect', () => {
        const user = users[socket.id];
        if (user && user.sala) {
            dejarPartida(socket.id, user.sala);
        }
        delete users[socket.id];
        sendUsers();
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log('Servidor en el puerto ' + PORT);
});