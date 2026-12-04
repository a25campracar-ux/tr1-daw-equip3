<script setup>
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/userStore'
import PhaserCanvas from '../components/PhaserCanvas.vue'
import { ref, onMounted, onUnmounted } from 'vue'
import Button from 'primevue/button'
import TresEnRaya from '../components/TresEnRaya.vue'
import { useSocketStore } from '../stores/socketStore'

const visible = ref(false)

const zonaActiva = ref(null);
const router = useRouter()
const userStore = useUserStore()
const socketStore = useSocketStore()
const maquinaCerca = ref(null) // la máquina que tengo cerca (o null)

// al pulsar E cerca de una máquina, se abre el juego
function tecla(e) {
    if (e.key.toLowerCase() !== 'e' || e.repeat) return
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return // estoy escribiendo
    if (!maquinaCerca.value || socketStore.maquina) return

    socketStore.entrarMaquina(maquinaCerca.value.id)
}

onMounted(() => window.addEventListener('keydown', tecla))
onUnmounted(() => window.removeEventListener('keydown', tecla))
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

            <!-- NAV -->
            <nav class="room-nav">
                <div class="room-nav-left">
                    <h3>ARCADE</h3>
                </div>
                <div class="room-nav-center">
                    <h2>Retro Gamers</h2>
                    <!--<h2>{{ nombreSala }}</h2>-->
                </div>

                <!-- Derecha -->
                <div class="room-nav-right">
                    <div class="room-user">
                        <i class="pi pi-user"></i>
                        <span>Patri</span>
                        <!--<h2>{{ userStore.username }}</h2>-->
                    </div>

                    <Button icon="pi pi-bars" @click="visible = true" />
                </div>
            </nav>

            <!-- Contenido de la sala -->
            <section class="room-main">

                <!-- Mapa a la izquierda -->
                <section class="game-container">
                    <!-- Indicador de zona -->
                    <div class="zona-indicador">
                        <span class="zona-nombre">
                            {{ zonaActiva?.nom }}
                        </span>
                    </div>
                    <div class="zona-indicador aviso-maquina" v-if="maquinaCerca && !socketStore.maquina">
                        <span class="zona-nombre">Pulsa E para jugar</span>
                    </div>                    
                    <PhaserCanvas
                        :username="userStore.username"
                        :bloqueado="!!socketStore.maquina"
                        @canvi-zona="zonaActiva = $event"
                        @canvi-maquina="maquinaCerca = $event"
                    />
                </section>
                <TresEnRaya v-if="socketStore.maquina" @cerrar="socketStore.salirMaquina()" />

                <!-- Chat a la derecha (provisional) -->
                <section class="chat-container">
                    <h2>Chat</h2>
                </section>

            </section>
        </section>
    </main>
</template>

<style scoped>
.room-page {
    width: 100%;
    min-height: 100vh;
    background-color: #0c0a27;
}

.room-card {
    width: 100%;
    min-height: 100vh;
    box-sizing: border-box;
    background-color: #0c0a27;
    display: flex;
    flex-direction: column;
}

/* NAV */
.room-nav {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    align-items: center;
    width: 100%;
    box-sizing: border-box;
    padding: 12px 25px;
    background-color: #392078;
}

.room-nav-center {
    text-align: center;
}

.room-nav-right {
    justify-self: end;
    display: flex;
    align-items: center;
    gap: 20px;
}

.room-user {
    display: flex;
    align-items: center;
    gap: 8px;
    color: white;
    font-family: Arial, sans-serif;
    font-size: 16px;
}

.room-user i {
    font-size: 14px;
}

/* CONTENIDO GAME Y CHAT */
.room-main {
    display: flex;
    width: 100%;
    gap: 0px;
    padding: 30px;
    box-sizing: border-box;
    flex: 1;
}

/* MAPA */
.game-container {
    flex: 55%;
    min-width: 0;
    display: flex;
    justify-content: center;
    align-items: center;
    flex-direction: column;
}

/* CHAT */
.chat-container {
    flex: 0 0 25%;
    min-width: 0;
    box-sizing: border-box;
    background-color: #15112e;
    border: 1px solid #392078;
    border-radius: 8px;
    color: white;
    padding: 20px;
    min-height: 0;
    max-height: 750px;
}

/* INDICADOR SALA */
.zona-indicador {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 14px;
    margin-bottom: 12px;
    background: #1e293b;
    border: 1px solid #334155;
    border-radius: 10px;
}

.zona-label {
    font-size: 10px;
    letter-spacing: 2px;
    color: #949cb8;
}

.zona-nombre {
    font-size: 17px;
    font-weight: 600;
    color: #a7c2f3;
}


/* Responsive */
@media (max-width: 1000px) {
    .room-main {
        flex-direction: column;
        align-items: stretch;
        gap: 24px;
        padding: 24px;
    }

    .game-container {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        flex: none;
    }

    .chat-container {
        width: 100%;
        min-width: 0;
        min-height: 350px;
        flex: none;
    }
}
/* el aviso de la máquina flota en la pantalla y no mueve el mapa */
.aviso-maquina {
    position: fixed;
    top: 30%;
    left: 40%;
    transform: translateX(-50%);
    margin: 0;
    z-index: 10;
}

</style>