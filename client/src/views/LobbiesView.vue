<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/userStore'
import BrandHeader from '../components/BrandHeader.vue'
import BackButton from '@/components/BackButton.vue'

const router = useRouter()
const userStore = useUserStore()

// Ejemplo de lobbies, reemplazar con la lógica real más adelante
const lobbies = ref ([
  { id: 1, name: 'Sala Retro #1', players: 2, maxPlayers: 12 },
  { id: 2, name: 'Sala pros', players: 4, maxPlayers: 12 },
  { id: 3, name: 'Tranquila para probar', players: 1, maxPlayers: 12 },
  { id: 4, name: 'Torneo exprés', players: 3, maxPlayers: 12 },
  { id: 5, name: 'Noche de píxeles', players: 2, maxPlayers: 12},
  { id: 6, name: 'Partida rápida', players: 1, maxPlayers: 12},
  { id: 7, name: 'Sala Retro #1', players: 2, maxPlayers: 12 },
  { id: 8, name: 'Sala pros', players: 4, maxPlayers: 12 },
  { id: 9, name: 'Tranquila para probar', players: 1, maxPlayers: 12 },
  { id: 10, name: 'Torneo exprés', players: 3, maxPlayers: 12 },
  { id: 11, name: 'Noche de píxeles', players: 2, maxPlayers: 12},
  { id: 12, name: 'Partida rápida', players: 1, maxPlayers: 12}
])

const selectedLobbyId = ref(null)

onMounted(() => {
  if (!userStore.username) {
    router.push('/')
  }
})

function seleccionarLobby(lobbyId) {
  selectedLobbyId.value = lobbyId
}

function goBack() {
  router.push('/')
}

function crearSala() {
  // ...
}

function unirSe() {
  // ...
}
</script>

<template>
  <main class="lobbies-page">
    <section class="lobbies-card">
      <BrandHeader />

      <h3 class="lobbies-title">Lobbies</h3>

      <div class="lobbies-panel">
        <button class="lobby-btn create-btn" @click="crearSala">Crear sala</button>
        <div class="lobbies-list-box" role="listbox" aria-label="Lista de lobbies disponibles">
          <ul v-if="lobbies.length > 0" class="lobbies-list">
            <li
              v-for="lobby in lobbies"
              :key="lobby.id"
              class="lobby-item"
              :class="{ 'is-selected': selectedLobbyId === lobby.id }"
              @click="seleccionarLobby(lobby.id)"
            >
              <span class="lobby-name">{{ lobby.name }}</span>
              <span class="lobby-players">{{ lobby.players }}/{{ lobby.maxPlayers }}</span>
            </li>
          </ul>

          <p v-else class="lobbies-empty">No hi ha lobbies disponibles</p>
        </div>

        <button
          class="lobby-btn join-btn"
          :disabled="!selectedLobbyId"
          @click="unirSe"
        >
          Unir-se a sala
        </button>
      </div>
    </section>
    
    <BackButton />
  </main>
</template>