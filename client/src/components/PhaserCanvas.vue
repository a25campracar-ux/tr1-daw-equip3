<script setup>
    import { ref, onMounted, onUnmounted } from 'vue';
    import Phaser from 'phaser';
    import { ArcadeScene } from '../phaser/ArcadeScene';
    import { useUserStore } from '../stores/userStore';

    const userStore = useUserStore();
    const emit = defineEmits(['canviZona']);
    const props = defineProps({
        username: String
    });

    const contenidor = ref(null);
    let game = null;

    onMounted(async() => {
        await document.fonts.load('8px "Press Start 2P"');
        // Creem la escena
        const arcadeScene = new ArcadeScene();

        // Passem el nom de l'usuari
        arcadeScene.username = props.username;

        game = new Phaser.Game({
            type: Phaser.AUTO,
            width: 840, height: 600,
            backgroundColor: '#0f172a',
            pixelArt: true,             
            physics: {
                default: 'arcade',
                arcade: { gravity: { y: 0 } }
            },
            parent: contenidor.value,
            scene: [arcadeScene]
        });
        game.events.on('canvi-zona', (zona) => emit('canviZona', zona));
    });

    onUnmounted(() => game?.destroy(true));

</script>

<template>
    <div ref="contenidor"></div>
</template>

<style scoped>

</style>