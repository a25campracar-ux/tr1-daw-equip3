import Phaser from 'phaser';

// jocs que ja funcionen (han de coincidir amb JUEGOS del servidor)
const JOCS_DISPONIBLES = ['tresEnRaya', 'pinturillo'];

// Busca en la capa de objetos de Tiled las máquinas y guarda su zona de cercanía
export function crearMaquinas(escena, capaObjetos) {
    escena.maquinas = [];
    escena.maquinaActual = null;

    const margen = 40; // píxeles de distancia a los que se "acerca" George

    capaObjetos?.objects.forEach((obj) => {
        // por ahora las máquinas son los objetos de tipo 'pantalla'
        const esPantalla = (obj.properties || []).some(
            (p) => p.name === 'tipus' && p.value === 'pantalla'
        );
        if (!esPantalla) return;

        // quin joc té la màquina (propietat 'joc' a Tiled)
        const joc = (obj.properties || []).find((p) => p.name === 'joc')?.value || '';
        const disponible = JOCS_DISPONIBLES.includes(joc);

        // un rectángulo más grande que la máquina
        const rect = new Phaser.Geom.Rectangle(
            obj.x - margen,
            obj.y - margen,
            (obj.width || 0) + margen * 2,
            (obj.height || 0) + margen * 2
        );
        // Creamos el aviso de jugar encima de la maquina
        const aviso = escena.add.text(
            obj.x + (obj.width || 0) / 2, //calculamos el centro de la maquina
            obj.y - 10, //lo colocamos un poco por encima 
            disponible ? 'Pulsa E para jugar' : 'Próximamente',
            {
                fontSize: '10px',
                fontFamily: '"Press Start 2P"',
                color: '#ffffff',
                backgroundColor: '#392078',
                padding: {
                    x: 8,
                    y: 6
                }
            }
        ).setOrigin(0.5, 1);

        aviso.setDepth(10);
        aviso.setVisible(false);//de primeras no se ve el aviso hasta que se acerca

        // Guardamos el aviso junto con la máquina
        escena.maquinas.push({
            id: joc + '-' + obj.id, // p. ex. 'pinturillo-21'
            joc,
            disponible,
            rect,
            aviso
        });
    });
}

// Se llama en cada fotograma: avisa solo cuando George entra o sale de una máquina
export function comprobarMaquinas(escena) {
    if (!escena.maquinas) return;

    const peuY = escena.jugador.y + 14; // los pies de George

    const cerca = escena.maquinas.find((m) =>
        Phaser.Geom.Rectangle.Contains(m.rect, escena.jugador.x, peuY)
    ) || null;

    if (cerca?.id !== escena.maquinaActual?.id) {
        // Ocultamos el aviso de la máquina anterior
        if (escena.maquinaActual) {
            escena.maquinaActual.aviso.setVisible(false);
        }

        escena.maquinaActual = cerca;

        // Mostramos el aviso de la nueva máquina
        if (cerca) {
            cerca.aviso.setVisible(true);
        }
        
        escena.game.events.emit('canvi-maquina', cerca ? { id: cerca.id, joc: cerca.joc, disponible: cerca.disponible } : null);
    }
}