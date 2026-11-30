import Phaser from 'phaser';

export class ArcadeScene extends Phaser.Scene {
    constructor() {
        super('ArcadeScene');
    }

    preload() {
        this.load.image('floors', '/assets/tilesets/arcadia_tileset_32x32.png');
        this.load.image('arcadeAssets', '/assets/tilesets/assetsArcadeV1.png');
        this.load.image('arcadeWalls', '/assets/tilesets/office_walls_tileset.png');
        this.load.image('wallsDetails', '/assets/tilesets/tileset_environment.png');
        this.load.image('props', '/assets/tilesets/tileset_props.png');

        // Mapa
        this.load.tilemapTiledJSON('mapa_arcade', '/assets/maps/mapa.json');

        // Personaje
        this.load.spritesheet('george', '/assets/sprites/george.png', {
            frameWidth: 48,
            frameHeight: 48
        });
    }

    create() {
        const map = this.make.tilemap({ key: 'mapa_arcade' });
        this.zones = [];

        const floors = map.addTilesetImage('arcadia_tileset_32x32', 'floors');
        const arcadeAssets = map.addTilesetImage('assetsArcadeV1', 'arcadeAssets');
        const walls = map.addTilesetImage('office_walls_tileset', 'arcadeWalls');
        const wallsDetails = map.addTilesetImage('tileset_environment', 'wallsDetails');
        const props = map.addTilesetImage('tileset_props', 'props');

        if (!floors || !arcadeAssets || !walls || !wallsDetails || !props) {
            console.error('Error: no se han encontrado todos los tilesets');
            return;
        }

        const tilesets = [
            floors,
            arcadeAssets,
            walls,
            wallsDetails,
            props
        ];

       const capaTerra = map.createLayer('floors', tilesets, 0, 0);
        const capaObj0 = map.createLayer('obj0', tilesets, 0, 0);
        const capaParets = map.createLayer('walls', tilesets, 0, 0);
        const capaWallsDetails = map.createLayer('walls_details', tilesets, 0, 0);
        const capaParets2 = map.createLayer('walls2', tilesets, 0, 0);
        const capaObj = map.createLayer('obj', tilesets, 0, 0);
        const capaObj1 = map.createLayer('obj1', tilesets, 0, 0);
        const capaObj2 = map.createLayer('obj2', tilesets, 0, 0);

        // Col·lisions
        capaParets?.setCollisionByProperty({ Collides: true });
        capaParets2?.setCollisionByProperty({ Collides: true });
        capaWallsDetails?.setCollisionByProperty({ Collides: true});

        // Llegim la capa d'objectes
        const capaObjectes = map.getObjectLayer('Objects');
        const elementsDetectats = [];
    }
}