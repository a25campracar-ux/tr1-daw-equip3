<script setup>
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/userStore'
import BrandHeader from '../components/BrandHeader.vue'
import PhaserCanvas from '../components/PhaserCanvas.vue'

const router = useRouter()
const userStore = useUserStore()
const props = defineProps({
    username: String
});

function abandonarSala() {
    router.push('/lobbies')
}


</script>

<template>
    <main class="room-page">
        <section class="room-card">

            <!-- Cabecera -->
            <header class="room-header">
                <BrandHeader />

                <div class="user-info">
                    <span>{{ userStore.username }}</span>
                    <button class="logout-btn" @click="abandonarSala">
                        ⏻
                    </button>
                </div>
            </header>

            <!-- Mapa Phaser -->
            <section class="game-container">
                <PhaserCanvas :username="userStore.username" />
            </section>

            <!-- Botón para salir -->
            <footer class="room-footer">
                <button class="leave-btn" @click="abandonarSala">
                    Abandonar sala
                </button>
            </footer>

        </section>
    </main>
</template>

<style scoped>
.room-page {
    min-height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    background-color: #000000;
    padding: 30px;
}

.room-card {
    width: 100%;
    max-width: 1100px;
    background-color: #0c0a27;
    padding: 25px 35px;
    box-sizing: border-box;
}

.room-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 50px;
}

.user-info {
    display: flex;
    align-items: center;
    gap: 10px;
    color: white;
    font-size: 18px;
}

.logout-btn {
    background: none;
    border: none;
    color: white;
    font-size: 24px;
    cursor: pointer;
}

.game-container {
    width: 100%;
    min-height: 400px;
    background-color: #b0b0b0;
    display: flex;
    justify-content: center;
    align-items: center;
    overflow: hidden;
}

.room-footer {
    display: flex;
    justify-content: center;
    margin-top: 20px;
}

.leave-btn {
    background-color: #7938ed;
    color: white;
    border: none;
    padding: 12px 30px;
    font-size: 20px;
    cursor: pointer;
}

.leave-btn:hover {
    background-color: #6428d4;
}
</style>