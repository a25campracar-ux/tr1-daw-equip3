const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { buscarUsuario, sumarVictoria, sumarDerrota, verEstadisticas } = require('./db');
const { guardarPartida, verRegistro, borrarRegistro } = require('./registro');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: { origin: '*' }
});

const users = {};
const rooms = {};
let nextRoomId = 1;

function getPublicRooms() {
    return Object.values(rooms).map((r) => ({
        id: r.id,
        name: r.name,
        isPrivate: r.isPrivate,
        players: r.players.length,
        maxPlayers: r.maxPlayers
    }));
}

function sendSalas() {
    io.emit('salasActualizadas', getPublicRooms());
}

function sendUsers() {
    const lista = Object.entries(users).map(([id, u]) => ({ id, name: u.name, sala: u.sala }));
    io.emit('users', lista);
}

function treureUsuariDeSalaActual(socket) {
    const user = users[socket.id];
    if (!user || !user.sala) return;

    const salaActual = rooms[user.sala];
    socket.leave(user.sala);

    if (salaActual) {
        salaActual.players = salaActual.players.filter((id) => id !== socket.id);
        if (salaActual.players.length === 0) {
            delete rooms[salaActual.id];
            borrarRegistro(salaActual.id);
        }
    }

    user.sala = null;
}

// guardar el resultado de una partida y enviarlo a la sala
function terminarPartida(sala, minijuego, ganador, perdedor, empate) {
    guardarPartida(sala, minijuego, ganador, perdedor, empate);

    if (!empate) {
        sumarVictoria(ganador);
        sumarDerrota(perdedor);
    }

    io.to(sala).emit('registro', verRegistro(sala));
}

io.on('connection', (socket) => {
    console.log('Usuario conectado');

    socket.on('join', (name) => {
        if (typeof name !== 'string' || name.trim() === '') return;
        users[socket.id] = { name: name.trim(), sala: null };
        buscarUsuario(name.trim()); // guardar el usuario en la base de datos
        socket.emit('salasActualizadas', getPublicRooms());
        sendUsers();
    });

    socket.on('getSalas', (callback) => {
        if (typeof callback === 'function') {
            callback(getPublicRooms());
        } else {
            socket.emit('salasActualizadas', getPublicRooms());
        }
    });

    socket.on('crearSala', (data, callback) => {
        const user = users[socket.id];
        if (!user) {
            return callback?.({ ok: false, error: 'Usuari no registrat.' });
        }

        const name = typeof data?.name === 'string' ? data.name.trim() : '';
        const isPrivate = Boolean(data?.isPrivate);
        const password = typeof data?.password === 'string' ? data.password.trim() : '';

        if (!name || name.length > 20) {
            return callback?.({ ok: false, error: 'Nom de sala no vàlid.' });
        }
        if (isPrivate && !password) {
            return callback?.({ ok: false, error: 'Cal una contrasenya per a una sala privada.' });
        }

        treureUsuariDeSalaActual(socket);

        const roomId = String(nextRoomId++);
        rooms[roomId] = {
            id: roomId,
            name,
            isPrivate,
            password: isPrivate ? password : '',
            maxPlayers: 12,
            players: [socket.id]
        };

        socket.join(roomId);
        user.sala = roomId;

        sendSalas();
        sendUsers();

        callback?.({
            ok: true,
            sala: {
                id: roomId,
                name,
                isPrivate,
                players: 1,
                maxPlayers: 12
            }
        });
    });

    socket.on('joinSala', (payload, callback) => {
        const user = users[socket.id];
        if (!user) {
            return callback?.({ ok: false, error: 'Usuari no registrat.' });
        }

        const salaId = typeof payload === 'string' ? payload : payload?.salaId;
        const password = typeof payload === 'object' && payload !== null ? (payload.password || '') : '';

        const sala = rooms[salaId];
        if (!sala) {
            return callback?.({ ok: false, error: 'La sala no existeix.' });
        }
        if (user.sala === salaId) {
            return callback?.({ ok: true, salaId });
        }
        if (sala.players.length >= sala.maxPlayers) {
            return callback?.({ ok: false, error: 'La sala està plena.' });
        }
        if (sala.isPrivate && sala.password !== password) {
            return callback?.({ ok: false, error: 'Contrasenya incorrecta.' });
        }

        treureUsuariDeSalaActual(socket);

        sala.players.push(socket.id);
        socket.join(salaId);
        user.sala = salaId;

        console.log(user.name + ' ha entrado en ' + salaId);
        sendSalas();
        sendUsers();

        callback?.({ ok: true, salaId });
    });

    socket.on('mensaje', (texto) => {
        const user = users[socket.id];
        if (!user || !user.sala) return;
        if (typeof texto !== 'string' || texto.trim() === '') return;
        if (texto.length > 200) return;

        io.to(user.sala).emit('mensaje', {
            nombre: user.name,
            texto: texto.trim()
        });
    });

    // enviar al jugador sus victorias y derrotas
    socket.on('misEstadisticas', () => {
        const user = users[socket.id];
        if (!user) return;

        socket.emit('misEstadisticas', verEstadisticas(user.name));
    });

    // enviar al jugador las partidas de su sala
    socket.on('registro', () => {
        const user = users[socket.id];
        if (!user || !user.sala) return; // tiene que estar en una sala

        socket.emit('registro', verRegistro(user.sala));
    });

    socket.on('disconnect', () => {
        treureUsuariDeSalaActual(socket);
        delete users[socket.id];
        sendSalas();
        sendUsers();
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escoltant al port ${PORT}`);
});