<script setup>
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/userStore'
import PhaserCanvas from '../components/PhaserCanvas.vue'
import { ref, onMounted, onUnmounted, computed } from 'vue'
import '../styles/room.css'
import Button from 'primevue/button'
import Drawer from 'primevue/drawer'
import InputText from 'primevue/inputtext'
import TresEnRaya from '../components/TresEnRaya.vue'
import Pinturillo from '../components/Pinturillo.vue'
import { useSocketStore } from '../stores/socketStore'
import Notificacion from '../components/Notificacion.vue'

const visible = ref(false);

const zonaActiva = ref(null);
const router = useRouter();
const userStore = useUserStore();
const socketStore = useSocketStore();

const esPrivada = computed(() => {
    return socketStore.datosSala?.isPrivate;
});

const maquinaCerca = ref(null); // la máquina que tengo cerca (o null)
const capacidadSala = 20;
const message = ref('');
const usersConnected = computed(() => {
    const usuarios = socketStore.users.filter(user => user.sala === socketStore.sala);

    return usuarios.sort((a, b) => { //Ordena a los usuarios de forma que el tuyo siempre esta el primero
        if (a.id === socketStore.socketId) return -1;
        if (b.id === socketStore.socketId) return 1;
        return 0;
    });
});


// al pulsar E cerca de una máquina, se abre el juego
function tecla(e) {
    if (e.key.toLowerCase() !== 'e' || e.repeat) return
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return // estoy escribiendo
    if (!maquinaCerca.value || socketStore.maquina) return

    socketStore.entrarMaquina(maquinaCerca.value.id)
}

onMounted(() => {
    console.log('Mi socket ID:', socketStore.socketId);
    console.log('Mi sala:', socketStore.sala);
    console.log('Usuarios:', socketStore.users);

    window.addEventListener('keydown', tecla);
    socketStore.pedirUsuarios(); //para saber en que sala estoy
});

onUnmounted(() => window.removeEventListener('keydown', tecla))

function abandonarSala() {
    socketStore.socket.emit('abandonarSala');
    visible.value = false;
    router.push('/lobbies');
}

function logout() {
    visible.value = false;
    userStore.username = '';
    router.push('/');
}

function sendMsg(){
   if(message.value.trim() !== ''){
    socketStore.enviarMensaje(message.value);
    message.value = '';
   }
}

// Quitar el foco del input del chat
function salirChat() {
    const elementoActivo = document.activeElement;

    if (
        elementoActivo.tagName === 'INPUT' ||
        elementoActivo.tagName === 'TEXTAREA'
    ) {
        elementoActivo.blur();
    }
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
                    <h2>{{ socketStore.datosSala?.name || 'Cargado sala...' }}</h2>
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
                            <div v-for="user in usersConnected" :key="user.id" class="user-item">
                                <div class="user-avatar">
                                    <i class="pi pi-user"></i>
                                </div>
                                <span>{{ user.name }}</span>
                                <span v-if="user.id === socketStore.socketId" class="you-label">Tú</span>
                            </div>
                        </div>
                    </div>

                    <!-- FOOTER -->
                    <div class="drawer-footer">
                        <div v-if="esPrivada" class="room-code">
                            <span>Código de la sala</span>
                            <strong>{{ socketStore.datosSala?.codigo }}</strong>
                        </div>
                        <Button icon="pi pi-reply" label="Abandonar sala" class="exit-button" @click="abandonarSala" />
                    </div>
                </div>
            </Drawer>

            <!-- Contenido de la sala -->
            <section class="room-main">

                <!-- Mapa a la izquierda -->
                <section class="game-container" @pointerdown="salirChat"> <!-- si hacemos click en el mapa quita automaticamente el foco en el input -->
                    <!-- Indicador de zona -->
                    <div class="zona-indicador">
                        <span class="zona-nombre">
                            {{ zonaActiva?.nom }}
                        </span>
                    </div>
                                       
                    <PhaserCanvas
                        :username="userStore.username"
                        :bloqueado="!!socketStore.maquina"
                        @canvi-zona="zonaActiva = $event"
                        @canvi-maquina="maquinaCerca = $event"
                    />
                </section>
                <TresEnRaya v-if="socketStore.maquina" @cerrar="socketStore.salirMaquina()" />

                <section class="chat-container">
                    <h2>Chat</h2>

                    <!-- MENSAJES -->
                    <div class="chatMsg">
                        <template v-for="(msg, index) in socketStore.mensajes" :key="index">
                             <!-- Notificaciones -->
                            <Notificacion v-if="msg.tipo" :texto="msg.texto" :tipo="msg.tipo" />

                            <!-- Mensajes normales -->
                            <div v-else class="message" :class="msg.nombre === userStore.username ? 'myMsg' : 'otherMsg'" >
                                <span v-if="msg.nombre !== userStore.username" class="userMsg">
                                    {{ msg.nombre }}
                                </span>
                                <p>{{ msg.texto }}</p>
                            </div>

                        </template>
                    </div>

                    <!-- INPUT Y BOTÓN -->
                    <div class="chatInput">
                        <InputText v-model="message" placeholder="Escribe un mensaje..." @keyup.enter="sendMsg" @keydown.esc.prevent="salirChat" /> <!-- con el esc salimos del focus del input -->
                        <Button icon="pi pi-send" @click="sendMsg" />
                    </div>
                </section>
            </section>
        </section>
    </main>
</template>

<style scoped>
</style>