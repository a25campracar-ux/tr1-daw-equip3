<script setup>
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/userStore'
import PhaserCanvas from '../components/PhaserCanvas.vue'
import { ref } from 'vue'
import '../styles/room.css'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'

const visible = ref(false)

const zonaActiva = ref(null);
const router = useRouter()
const userStore = useUserStore()
const props = defineProps({
    username: String
});

function abandonarSala() {
    visible.value = false;
    router.push('/lobbies');
}

function logout() {
    visible.value = false;
    userStore.username = '';
    router.push('/');
}

//DADES TEMPORALES HASTA CONEXION CON BACK
// TEMPORAL
const capacidadSala = 20;
const esPrivada = ref(true);
const codigoSala = 'RETRO24';
const usersConnected = ref([
    'Pepe',
    'Patri',
    'Eric',
    'Adrián',
    'Camilo'
]);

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
                    <!-- ES DE PRUEBA <h2>{{ nombreSala }}</h2>-->
                </div>

                <!-- Derecha -->
                <div class="room-nav-right">
                    <div class="room-user">
                        <i class="pi pi-user"></i>
                        <span>{{ userStore.username }}</span>
                     </div>

                    <Button icon="pi pi-bars" class="menu-button" @click="visible = true" />
                </div>
            </nav>
            
            <!-- Menu -->
            <Drawer v-model:visible="visible" position="right">
                <template #header>
                    <Button
                        icon="pi pi-sign-out"
                        label="Cerrar sesión"
                        class="logout-button"
                        @click="logout"
                    />
                </template>

                <div class="drawer-content">

                    <!-- USERS CONECTADOS -->
                    <div class="users-connected">

                        <div class="users-title">
                            <h3>Usuaris connectats</h3>
                            <span class="users-count">
                                {{ usersConnected.length }}/{{ capacidadSala }}
                            </span>
                        </div>

                        <div class="users-list">
                            <div v-for="(user, index) in usersConnected" :key="user" class="user-item">
                                <div class="user-avatar">
                                    <i class="pi pi-user"></i>
                                </div>
                                <span>{{ user }}</span>
                                <span v-if="user === userStore.username" class="you-label">Tú</span>
                            </div>
                        </div>
                    </div>

                    <!-- FOOTER -->
                    <div class="drawer-footer">
                        <div v-if="esPrivada" class="room-code">
                            <span>Código de la sala</span>
                            <strong>{{ codigoSala }}</strong>
                        </div>
                        <Button icon="pi pi-reply" label="Abandonar sala" class="exit-button" @click="abandonarSala" />
                    </div>
                </div>
            </Drawer>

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
                    <PhaserCanvas :username="userStore.username" @canvi-zona="zonaActiva = $event" />
                </section>

                <!-- Chat a la derecha (provisional) -->
                <section class="chat-container">
                    <h2>Chat</h2>
                </section>

            </section>
        </section>
    </main>
</template>

<style scoped>
</style>