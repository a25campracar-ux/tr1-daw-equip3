<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { useSocketStore } from '../stores/socketStore'
import { socket } from '../socket'

const socketStore = useSocketStore()
const emit = defineEmits(['cerrar'])

const canvasRef = ref(null)
let ctx = null
let dibujando = false

// Herramientas de dibujo
const colorActual = ref('#000000')
const grosorActual = ref(4)
const colores = ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#ffa500', '#8b4513']

// Chat de respuestas
const intento = ref('')

// Saber si soy el que dibuja en este turno
const meTocaDibujar = computed(() => {
    return socketStore.partida?.dibujante?.id === socketStore.socketId
})

function inicializarCanvas() {
    const canvas = canvasRef.value
    if (!canvas || ctx) return

    ctx = canvas.getContext('2d')
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    limpiarCanvasLocal()
}

// Por si el canvas aparece después de que llegue `socketStore.partida`
watch(canvasRef, (nuevoCanvas) => {
    if (nuevoCanvas) {
        inicializarCanvas()
    }
})

onMounted(() => {
    inicializarCanvas()

    socket.on('pinturillo:trazo', dibujarTrazoRemoto)
    socket.on('pinturillo:limpiar', limpiarCanvasLocal)
})

onUnmounted(() => {
    socket.off('pinturillo:trazo', dibujarTrazoRemoto)
    socket.off('pinturillo:limpiar', limpiarCanvasLocal)
})

// --- LÓGICA DE DIBUJO ---
function obtenerCoords(e) {
    const rect = canvasRef.value.getBoundingClientRect()
    return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
    }
}

function empezarDibujo(e) {
    if (!meTocaDibujar.value || !ctx) return
    dibujando = true
    const { x, y } = obtenerCoords(e)
    ctx.beginPath()
    ctx.moveTo(x, y)

    socketStore.emitirTrazo({ tipo: 'inicio', x, y, color: colorActual.value, grosor: grosorActual.value })
}

function dibujar(e) {
    if (!dibujando || !meTocaDibujar.value || !ctx) return
    const { x, y } = obtenerCoords(e)

    pintarEnCanvas(x, y, colorActual.value, grosorActual.value)
    socketStore.emitirTrazo({ tipo: 'linea', x, y, color: colorActual.value, grosor: grosorActual.value })
}

function terminarDibujo() {
    if (!dibujando || !ctx) return
    dibujando = false
    ctx.closePath()
}

function pintarEnCanvas(x, y, color, grosor) {
    if (!ctx) return
    ctx.strokeStyle = color
    ctx.lineWidth = grosor
    ctx.lineTo(x, y)
    ctx.stroke()
}

function dibujarTrazoRemoto(data) {
    if (!ctx) return
    if (data.tipo === 'inicio') {
        ctx.beginPath()
        ctx.moveTo(data.x, data.y)
    } else if (data.tipo === 'linea') {
        pintarEnCanvas(data.x, data.y, data.color, data.grosor)
    }
}

function limpiarCanvasLocal() {
    if (!ctx || !canvasRef.value) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvasRef.value.width, canvasRef.value.height)
}

function pedirLimpiar() {
    if (!meTocaDibujar.value) return
    limpiarCanvasLocal()
    socketStore.limpiarPizarra()
}

// --- ADIVINAR PALABRA ---
function enviarIntento() {
    if (!intento.value.trim()) return
    socketStore.enviarIntentoPinturillo(intento.value)
    intento.value = ''
}
</script>

<template>
    <div class="fondo">
        <div class="popup">
            <div class="header">
                <h2>Pinturillo</h2>
                <button class="btn-cerrar" @click="emit('cerrar')">Cerrar</button>
            </div>

            <template v-if="socketStore.partida">
                <!-- Estado de la partida -->
                <div class="info-bar">
                    <span v-if="socketStore.partida.estado === 'esperando'">
                        Esperando jugadores... ({{ socketStore.partida.jugadores?.length || 0 }}/2 mín)
                        <button @click="socketStore.unirsePinturillo()">Unirse</button>
                    </span>

                    <template v-else>
                        <span>{{ socketStore.partida.tiempo }}s</span>
                        <span class="palabra" v-if="meTocaDibujar">
                            Dibuja: <strong>{{ socketStore.partida.palabra }}</strong>
                        </span>
                        <span class="palabra" v-else>
                            Pista: <strong>{{ socketStore.partida.pista }}</strong>
                        </span>
                    </template>
                </div>

                <div class="zona-juego">
                    <!-- Columna Izquierda: Jugadores y Puntos -->
                    <div class="lista-jugadores">
                        <h4>Jugadores</h4>
                        <div v-for="j in socketStore.partida.jugadores" :key="j.id" class="jugador-item">
                            <span>{{ j.nombre }} <span v-if="j.id === socketStore.partida.dibujante?.id">✏️</span></span>
                            <strong>{{ j.puntos }} pts</strong>
                        </div>
                    </div>

                    <!-- Centro: Canvas y Herramientas -->
                    <div class="zona-canvas">
                        <canvas
                            ref="canvasRef"
                            width="500"
                            height="380"
                            @mousedown="empezarDibujo"
                            @mousemove="dibujar"
                            @mouseup="terminarDibujo"
                            @mouseleave="terminarDibujo"
                        ></canvas>

                        <div class="herramientas" v-if="meTocaDibujar">
                            <div class="paleta">
                                <button
                                    v-for="c in colores"
                                    :key="c"
                                    class="btn-color"
                                    :style="{ backgroundColor: c, border: colorActual === c ? '3px solid yellow' : '1px solid #333' }"
                                    @click="colorActual = c"
                                ></button>
                            </div>
                            <input type="range" min="2" max="20" v-model="grosorActual" title="Grosor" />
                            <button @click="pedirLimpiar">Borrar</button>
                        </div>
                    </div>

                    <!-- Derecha: Chat de respuestas -->
                    <div class="chat-pinturillo">
                        <div class="mensajes">
                            <div v-for="(m, idx) in socketStore.partida.mensajes" :key="idx" :class="{ acierto: m.esAcierto }">
                                <strong>{{ m.autor }}:</strong> {{ m.texto }}
                            </div>
                        </div>
                        <div class="input-chat" v-if="!meTocaDibujar">
                            <input
                                v-model="intento"
                                placeholder="Escribe la palabra..."
                                @keyup.enter="enviarIntento"
                            />
                            <button @click="enviarIntento">Enviar</button>
                        </div>
                    </div>
                </div>
            </template>

            <p v-else>Cargando partida...</p>
        </div>
    </div>
</template>