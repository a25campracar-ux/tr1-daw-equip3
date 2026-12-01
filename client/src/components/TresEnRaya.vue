<script setup>
import { useSocketStore } from '../stores/socketStore'

const socketStore = useSocketStore()
const emit = defineEmits(['cerrar'])
</script>

<template>
    <div class="fondo">
        <div class="popup" v-if="socketStore.partida">
            <button @click="emit('cerrar')">Cerrar</button>

            <h2>3 en raya</h2>
            <p>Jugador X: {{ socketStore.partida.X ? socketStore.partida.X.nombre : 'libre' }}</p>
            <p>Jugador O: {{ socketStore.partida.O ? socketStore.partida.O.nombre : 'libre' }}</p>
            <button @click="socketStore.sentarse()">Jugar</button>

            <h3 v-if="socketStore.partida.ganador === 'empate'">¡Empate!</h3>
            <h3 v-else-if="socketStore.partida.ganador">
                🏆 ¡Ha ganado {{ socketStore.partida[socketStore.partida.ganador].nombre }}!
                ({{ socketStore.partida.ganador }})
            </h3>
            <p v-else>Turno de: {{ socketStore.partida.turno }}</p>
            <button v-if="socketStore.partida.ganador" @click="socketStore.reiniciar()">
                Reiniciar partida
            </button>
            <div class="tablero">
                <button v-for="(ficha, i) in socketStore.partida.tablero" :key="i" class="casilla"
                    @click="socketStore.jugar(i)">
                    {{ ficha }}
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
/* fondo oscuro que tapa toda la pantalla y centra el pop-up */
.fondo {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background-color: rgba(0, 0, 0, 0.7);
    display: flex;
    justify-content: center;
    align-items: center;
}

.popup {
    background-color: #36086b;
    border: 3px solid white;
    padding: 20px;
}

/* cuadrícula de 3 columnas */
.tablero {
    display: grid;
    grid-template-columns: repeat(3, 80px);
    gap: 5px;
    justify-content: center;
}

.casilla {
    height: 80px;
    font-size: 40px;
    cursor: pointer;
}
</style>