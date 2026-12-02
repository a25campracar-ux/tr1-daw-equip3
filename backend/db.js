const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(__dirname + '/data/arcadia.db');

db.exec('CREATE TABLE IF NOT EXISTS usuario (id INTEGER PRIMARY KEY, nombre TEXT UNIQUE)');

function buscarUsuario(nombre) {
    let usuario = db.prepare('SELECT * FROM usuario WHERE nombre = ?').get(nombre);
    if (!usuario) {
        db.prepare('INSERT INTO usuario (nombre) VALUES (?)').run(nombre);
        usuario = db.prepare('SELECT * FROM usuario WHERE nombre = ?').get(nombre);
    }
    return usuario;
}

module.exports = { buscarUsuario };
