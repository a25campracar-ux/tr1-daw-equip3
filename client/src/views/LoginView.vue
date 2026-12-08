<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '../stores/userStore'
import { useSocketStore } from '../stores/socketStore'
import BrandHeader from '../components/BrandHeader.vue'

const router = useRouter()
const userStore = useUserStore()
const socketStore = useSocketStore()

const username = ref('')

const characters = [
  'char-1',
  'char-2',
  'char-3',
  'char-4',
  'char-5',
  'char-6',
];

const currentcharacterIndex = ref(0);

const currentCharacterName = computed(() => {
  return characters[currentcharacterIndex.value];
});

const currentCharacterImage = computed(() => {
    return `/assets/sprites/${currentCharacterName.value}/cover.png`
});

function prevcharacter() {
  currentcharacterIndex.value =
    (currentcharacterIndex.value - 1 + characters.length) % characters.length
}

function nextcharacter() {
  currentcharacterIndex.value = (currentcharacterIndex.value + 1) % characters.length
}

function enter() {
    if (!username.value.trim()) return

    userStore.setUsername(username.value.trim())
    userStore.setCharacter(currentCharacterName.value);
    socketStore.join(username.value.trim(), userStore.character);

    router.push('/lobbies')
}

</script>

<template>
  <main class="login-page">
    <section class="login-card">
        <BrandHeader />
      <div class="form-columns">
        <div class="column-left">
          <label for="username">Nom</label>
          <input
            id="username"
            v-model="username"
            type="text"
            placeholder="Escriu el teu nom..."
            maxlength="20"
            @keyup.enter="enter"
          />
        </div>

        <div class="column-right">
          <label>Escull el teu personatge</label>
          <div class="character-selector">
            <button type="button" class="arrow-btn" @click="prevcharacter">&lt;</button>
            <div class="character-box">
              <img
                :src="currentCharacterImage"
                :alt="currentCharacterName"
                class="character-img"
              />
            </div>
            <button type="button" class="arrow-btn" @click="nextcharacter">&gt;</button>
          </div>
        </div>
      </div>

      <div class="form-footer">
        <button class="enter-btn" @click="enter">Entra</button>
      </div>
    </section>
  </main>
</template>