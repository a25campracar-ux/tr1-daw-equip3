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
    const lista = Object.entries(users).map(([id, u]) => ({ 
        id, 
        name: u.name, 
        sala: u.sala, 
        maquina: u.maquina,
        character: u.character 
    }));
    io.emit('users', lista);
}

//obtindre els jugdors dins de la sala
function obtenerJugadoresSala(salaId, excluirId){
    const sala = rooms[salaId];

    if(!sala) return [];

    return sala.players.filter((id) => id !== excluirId && users[id]?.listo).map((id) => ({
        id,
        nombre: users[id].name,
        character: users[id].character,
        x: users[id].x,
        y: users[id].y,
        direccio: users[id].direccio,
        moviendose: users[id].moviendose
    }));
}

const partidas = {}; // una partida por cada máquina

// jocs que ja es poden jugar (propietat 'joc' de les pantalles a Tiled)
const JUEGOS = ['tresEnRaya', 'pinturillo'];

// 'idSala/pinturillo-21' -> 'pinturillo'
function juegoDeMaquina(maquinaKey) {
    const maquina = maquinaKey.split('/')[1] || '';
    return maquina.split('-')[0];
}

// esborrar les partides (i els rellotges) de totes les màquines d'una sala
function borrarPartidasDeSala(salaId) {
    for (const key in partidas) {
        if (key.startsWith(salaId + '/')) {
            limpiarTimerPinturillo(key);
            delete partidas[key];
        }
    }
}

// devuelve la partida de una máquina (si no existe, la crea)
function getPartida(maquina) {
    if (!partidas[maquina]) {
        partidas[maquina] = esMaquinaPinturillo(maquina)
            ? crearPartidaPinturillo()
            : {
                tipo: 'tresraya',
                X: null,
                O: null,
                tablero: ['', '', '', '', '', '', '', '', ''],
                turno: 'X',
                ganador: null,
                linea: null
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

    if (partida.tipo === 'pinturillo') {
        const eraDibujante = partida.dibujante && partida.dibujante.id === id;
        partida.jugadores = partida.jugadores.filter((j) => j.id !== id);

        if (partida.jugadores.length < 2) {
            limpiarTimerPinturillo(maquina);
            partida.estado = 'esperando';
            partida.dibujante = null;
            partida.palabra = '';
            partida.pista = '';
            partida.tiempo = 60;
        } else if (eraDibujante) {
            elegirSiguienteTurno(maquina, partida);
            return;
        }

        sendPartida(maquina);
        return;
    }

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

    const maquinaActual = user.maquina;
    const partida = getPartida(maquinaActual);
    const jugadoresAntes = [partida.X, partida.O].filter(j => j !== null).length;

    socket.leave('maquina:' + user.maquina);
    dejarPartida(socket.id, user.maquina);

    // Contamos los jugadores que quedan
    const jugadoresAhora = [partida.X, partida.O].filter(j => j !== null).length;

    // Si queda uno avisamos de que esta esperando
    if (partida.tipo === 'tresraya' && jugadoresAntes === 2 && jugadoresAhora === 1) {
        const jugadorEsperando = partida.X || partida.O;

        io.to(user.sala).emit('mensaje', {
            tipo: 'espera',
            texto: jugadorEsperando.nombre + ' está esperando a otro jugador para empezar el 3 en raya.'
        });
    }

    user.maquina = null;
}

function treureUsuariDeSalaActual(socket) {
    const user = users[socket.id];
    if (!user || !user.sala) return;

    salirDeMaquina(socket, user); // al salir de la sala también sale de la máquina

    const salaActual = rooms[user.sala];

    //notificar
    io.to(user.sala).emit('mensaje', {
        tipo: 'salida',
        texto: user.name + ' se ha ido'
    });

    socket.to(user.sala).emit('jugadorSortit', socket.id);
    socket.leave(user.sala);
    

    if (salaActual) {
        salaActual.players = salaActual.players.filter((id) => id !== socket.id);
        if (salaActual.players.length === 0) {
            delete rooms[salaActual.id];
            borrarRegistro(salaActual.id); // el registre de partides mor amb la sala
            borrarPartidasDeSala(salaActual.id);
        }
    }

    user.sala = null;
    user.listo = false;
    user.x = 0;
    user.y = 0;
    user.moviendose = false;
}

// guardar el resultado de una partida y enviarlo a la sala
// ganadores i perdedores: llistes de jugadors { id, nombre }
function terminarPartida(sala, minijuego, ganadores, perdedores, empate) {
    guardarPartida(
        sala,
        minijuego,
        ganadores.map((j) => j.nombre),
        perdedores.map((j) => j.nombre),
        empate
    );

    if (!empate) {
        ganadores.forEach((j) => sumarVictoria(j.nombre));
        perdedores.forEach((j) => sumarDerrota(j.nombre));
    }

    // cada jugador rep les seves victòries i derrotes actualitzades
    [...ganadores, ...perdedores].forEach((j) => {
        io.to(j.id).emit('misEstadisticas', verEstadisticas(j.nombre));
    });

    io.to(sala).emit('registro', verRegistro(sala));
}

io.on('connection', (socket) => {
    console.log('Usuario conectado');

    socket.on('join', (data) => {
        const name = data?.name;
        const character= data?.character;

        if (typeof name !== 'string' || name.trim() === '') return;

        const personajesValidos = [
            'char-1',
            'char-2',
            'char-3',
            'char-4',
            'char-5',
            'char-6'
        ];

        if(!personajesValidos.includes(character)) return;

        if (name.trim().length > 20) return; // igual que el límite del login
        socket.emit('salasActualizadas', getPublicRooms());

        if (users[socket.id]) return; // ya había entrado (no borrar su sala)

        users[socket.id] = { 
            name: name.trim(), 
            character: character,
            sala: null,
            maquina: null, 
            x: 0, 
            y: 0 , 
            direccio: 'avall', 
            moviendose: false
        };

        buscarUsuario(name.trim()); // guardar el usuario en la base de datos
        sendUsers();
    });

    // el cliente pide la lista de usuarios (por si se perdió el último aviso)
    socket.on('getUsers', () => {
        sendUsers();
    });

    socket.on('abandonarSala', () => {
        treureUsuariDeSalaActual(socket);
        sendSalas();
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
            maxPlayers: 20,
            players: [socket.id]
        };

        socket.join(roomId);
        user.sala = roomId;

        socket.emit('jugadoresIniciales',
            obtenerJugadoresSala(roomId, socket.id)
        );

        sendSalas();
        sendUsers();

        socket.emit('datosSala', { //enviamos info de la sala
            id: roomId,
            name: name,
            isPrivate: isPrivate,
            codigo: isPrivate ? password : ''
        });
        callback?.({
            ok: true,
            sala: {
                id: roomId,
                name,
                isPrivate,
                players: 1,
                maxPlayers: 20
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

        socket.emit('jugadoresIniciales', obtenerJugadoresSala(salaId, socket.id));

        console.log(user.name + ' ha entrado en ' + salaId);
        sendSalas();
        sendUsers();
        socket.emit('datosSala', { //enviamos la info de la sala a los usuarios que entran a la sala
            id: sala.id,
            name: sala.name,
            isPrivate: sala.isPrivate,
            codigo: sala.isPrivate ? sala.password : ''
        });

        io.to(salaId).emit('mensaje', {
            tipo: 'entrada',
            texto: user.name + ' ha entrado en la sala'
        });

        callback?.({ ok: true, salaId });
    });

    socket.on('entrarMaquina', (maquina) => {
        const user = users[socket.id];
        if (!user || !user.sala) return; // tiene que estar en una sala
        if (typeof maquina !== 'string' || maquina === '') return;
        if (!JUEGOS.includes(maquina.split('-')[0])) return; // màquina sense joc

        // la partida es de esa máquina EN ESA SALA (otra sala tiene otra partida)
        maquina = user.sala + '/' + maquina;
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
        if (!user || !user.sala) return;
        if (typeof texto !== 'string' || texto.trim() === '') return;
        if (texto.length > 200) return;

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
        const jugadoresAntes = [partida.X, partida.O].filter(j => j !== null).length; //Cuenta cuantos jugadores hay sentados en la maquina

        const jugador = { id: socket.id, nombre: user.name };
        if (!partida.X) {
            partida.X = jugador;
        } else if (!partida.O) {
            partida.O = jugador;
        }
        const jugadoresAhora = [partida.X, partida.O].filter(j => j !== null).length;

        if (jugadoresAntes === 0 && jugadoresAhora === 1) { // si hay un jugador esperando envia lanotif
            io.to(user.sala).emit('mensaje', {
                tipo: 'espera',
                texto: user.name + ' está esperando a otro jugador para empezar el 3 en raya.'
            });
        }

        if (jugadoresAntes === 1 && jugadoresAhora === 2) { // si hay 2 jugadores envia la notificacion al chat
            io.to(user.sala).emit('mensaje', {
                tipo: 'sistema',
                texto: '¡Ya hay dos jugadores! El 3 en raya puede comenzar.'
            });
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

            // guardar el resultado: gana el que tiene el turno, pierde el otro
            const perdedor = partida.turno === 'X' ? partida.O : partida.X;
            terminarPartida(user.sala, 'tresraya', [jugador], [perdedor], false);
        } else if (!partida.tablero.includes('')) {
            // no quedan huecos
            partida.ganador = 'empate';
            terminarPartida(user.sala, 'tresraya', [partida.X], [partida.O], true);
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

    //Guardar pos actual del jugador en servidor y enviar su movimiento a los demas
    socket.on('jugadorMoviment', (datos) => {
        const user = users[socket.id];

        if(!user || !user.sala) return;

        //comprueba que el numbero de x y y sean validos i finitos.
        if(!Number.isFinite(datos?.x) || !Number.isFinite(datos?.y)) return;

        const direcciones = ['avall', 'amunt', 'esquerra', 'dreta'];

        //Valida que las direcciones sean las mismas
        if(!direcciones.includes(datos.direccio)) return;

        user.x = datos.x;
        user.y = datos.y;
        user.direccio = datos.direccio;
        user.moviendose = Boolean(datos.moviendose);
        user.listo = true;

        socket.to(user.sala).emit('jugadorMoviment', {
            id: socket.id,
            nombre: user.name,
            character: user.character,
            x: user.x,
            y: user.y,
            direccio: user.direccio,
            moviendose: user.moviendose
        });
    });

    socket.on('disconnect', () => {
        treureUsuariDeSalaActual(socket); // también saca de la máquina
        delete users[socket.id];
        sendSalas();
        sendUsers();
    });

    socket.on('pinturillo:unirse', () => {
    const user = users[socket.id];
    if (!user || !user.maquina) return;

    const partida = getPartida(user.maquina);
    if (partida.tipo !== 'pinturillo') return;

    const yaEsta = partida.jugadores.some((j) => j.id === socket.id);
    if (!yaEsta) {
        partida.jugadores.push({
            id: socket.id,
            nombre: user.name,
            puntos: 0,
            haAcertado: false
        });
    }

    if (partida.estado === 'esperando' && partida.jugadores.length >= 2) {
        elegirSiguienteTurno(user.maquina, partida);
    } else {
        sendPartida(user.maquina);
    }
});

socket.on('pinturillo:trazo', (trazo) => {
    const user = users[socket.id];
    if (!user || !user.maquina) return;

    const partida = getPartida(user.maquina);
    if (partida.tipo !== 'pinturillo') return;
    if (!partida.dibujante || partida.dibujante.id !== socket.id) return;

    socket.to('maquina:' + user.maquina).emit('pinturillo:trazo', trazo);
});

socket.on('pinturillo:limpiar', () => {
    const user = users[socket.id];
    if (!user || !user.maquina) return;

    const partida = getPartida(user.maquina);
    if (partida.tipo !== 'pinturillo') return;
    if (!partida.dibujante || partida.dibujante.id !== socket.id) return;

    socket.to('maquina:' + user.maquina).emit('pinturillo:limpiar');
});

socket.on('pinturillo:intento', (texto) => {
    const user = users[socket.id];
    if (!user || !user.maquina) return;
    if (typeof texto !== 'string' || texto.trim() === '') return;

    const partida = getPartida(user.maquina);
    if (partida.tipo !== 'pinturillo' || partida.estado !== 'jugando') return;

    if (partida.dibujante && partida.dibujante.id === socket.id) return;

    const jugador = partida.jugadores.find((j) => j.id === socket.id);
    if (!jugador || jugador.haAcertado) return;

    const limpio = texto.trim();
    const acerto = limpio.toUpperCase() === partida.palabra.toUpperCase();

    if (acerto) {
        jugador.haAcertado = true;
        jugador.puntos += Math.max(10, partida.tiempo * 2);

        const jugadorDibujante = partida.jugadores.find((j) => j.id === partida.dibujante.id);
        if (jugadorDibujante) {
            jugadorDibujante.puntos += 15;
        }

        partida.mensajes.push({
            autor: 'Sistema',
            texto: `¡${user.name} ha acertado la palabra!`,
            esAcierto: true
        });

        const adivinadores = partida.jugadores.filter((j) => j.id !== partida.dibujante.id);
        const todosAcertaron = adivinadores.length > 0 && adivinadores.every((j) => j.haAcertado);

        if (todosAcertaron) {
            elegirSiguienteTurno(user.maquina, partida);
            return;
        }
    } else {
        partida.mensajes.push({
            autor: user.name,
            texto: limpio,
            esAcierto: false
        });
    }

    sendPartida(user.maquina);
});
});

//------------------------------------------
// PINTURILLO
//------------------------------------------
const PALABRAS_PINTURILLO = [
    'PERRO', 'GATO', 'CASA', 'AVION', 'COCHE', 'GUITARRA',
    'PIZZA', 'ARBOL', 'PLAYA', 'LUNA', 'SOL', 'ROBOT',
    'ESPADA', 'CASTILLO', 'HELADO', 'BICICLETA'
];

const timersPinturillo = {};

function esMaquinaPinturillo(maquinaKey) {
    return juegoDeMaquina(maquinaKey) === 'pinturillo';
}

function crearPista(palabra) {
    return palabra
        .split('')
        .map((ch) => (ch === ' ' ? '  ' : '_'))
        .join(' ');
}

function crearPartidaPinturillo() {
    return {
        tipo: 'pinturillo',
        estado: 'esperando',
        jugadores: [],
        dibujante: null,
        palabra: '',
        pista: '',
        tiempo: 60,
        mensajes: []
    };
}

function limpiarTimerPinturillo(maquinaKey) {
    if (timersPinturillo[maquinaKey]) {
        clearInterval(timersPinturillo[maquinaKey]);
        delete timersPinturillo[maquinaKey];
    }
}

function elegirSiguienteTurno(maquinaKey, partida) {
    limpiarTimerPinturillo(maquinaKey);

    if (partida.jugadores.length < 2) {
        partida.estado = 'esperando';
        partida.dibujante = null;
        partida.palabra = '';
        partida.pista = '';
        partida.tiempo = 60;
        sendPartida(maquinaKey);
        return;
    }

    let idxActual = -1;
    if (partida.dibujante) {
        idxActual = partida.jugadores.findIndex((j) => j.id === partida.dibujante.id);
    }
    const siguienteIdx = (idxActual + 1) % partida.jugadores.length;
    const dibujante = partida.jugadores[siguienteIdx];

    partida.estado = 'jugando';
    partida.dibujante = { id: dibujante.id, nombre: dibujante.nombre };
    partida.palabra = PALABRAS_PINTURILLO[Math.floor(Math.random() * PALABRAS_PINTURILLO.length)];
    partida.pista = crearPista(partida.palabra);
    partida.tiempo = 60;
    partida.jugadores.forEach((j) => {
        j.haAcertado = false;
    });

    io.to('maquina:' + maquinaKey).emit('pinturillo:limpiar');
    sendPartida(maquinaKey);

    timersPinturillo[maquinaKey] = setInterval(() => {
        partida.tiempo -= 1;

        if (partida.tiempo <= 0) {
            partida.mensajes.push({
                autor: 'Sistema',
                texto: `Temps esgotat ! La palabra era "${partida.palabra}".`,
                esAcierto: false
            });
            elegirSiguienteTurno(maquinaKey, partida);
        } else {
            sendPartida(maquinaKey);
        }
    }, 1000);
}

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor escoltant al port ${PORT}`);
});