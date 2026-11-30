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
        partidas[sala] = { X: null, O: null };
    }
    return partidas[sala];
}

// enviar la partida a todos los de la sala
function sendPartida(sala) {
    io.to(sala).emit('partida', getPartida(sala));
}

// dejar libre el sitio de un jugador
function dejarPartida(id, sala) {
    const partida = getPartida(sala);
    if (partida.X && partida.X.id === id) partida.X = null;
    if (partida.O && partida.O.id === id) partida.O = null;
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