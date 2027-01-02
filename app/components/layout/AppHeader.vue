<script setup lang="ts">
import { levelOf } from '~/utils/levels'

const { playerName, known, account, initPlayer } = usePlayer()
const { door } = useAccount()
const { isMuted, toggleMute } = useAudio()
const route = useRoute()

const links = [
  { label: 'Games', to: '/games' },
  { label: 'Play together', to: '/multiplayer' },
  { label: 'TV', to: '/tv' }
]
const code = ref(false)
watch(() => route.fullPath, () => {
  code.value = false
})

onMounted(initPlayer)
</script>

<template>
  <header class="wrap top">
    <a href="#main" class="skip">Skip to content</a>
    <NuxtLink to="/" class="home" aria-label="VibeGames home"><SiteWordmark /></NuxtLink>
    <nav aria-label="Main">
      <NuxtLink v-for="link in links" :key="link.to" :to="link.to">{{ link.label }}</NuxtLink>
    </nav>
    <div class="you">
      <button class="code" aria-haspopup="dialog" :aria-expanded="code" @click="code = true"><span class="long">Got a code?</span><span class="short">Code</span></button>
      <button :aria-label="isMuted ? 'Turn sound on' : 'Turn sound off'" class="sound" @click="toggleMute">
        <Icon :name="isMuted ? 'mdi:volume-off' : 'mdi:volume-high'" />
      </button>
      <NuxtLink v-if="known" to="/me" class="name"><span class="sr-only">Your own page: </span><LevelBadge v-if="account" :level="levelOf(account.sticks ?? 0).level" /><Icon v-else name="mdi:account" /><span class="who">{{ playerName }}</span></NuxtLink>
      <button v-else class="name" aria-haspopup="dialog" :aria-expanded="!!door" @click="door = 'name'">
        <Icon name="mdi:account" /><span class="sr-only">Your player name: </span><span class="who">{{ playerName || 'Player' }}</span>
      </button>
    </div>
    <Dialog v-model="code" title="Got a room code?">
      <p class="hint">Type it as your friend sees it. It opens the right game by itself.</p>
      <CodeForm />
    </Dialog>
  </header>
</template>

<style scoped>
.top {
  display: flex;
  align-items: center;
  gap: 8px clamp(18px, 2.6vw, 40px);
  padding-block: 12px;
}
.skip {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 20;
  background: var(--color-paper);
  color: var(--color-ink);
  padding: 12px 16px;
  transform: translateY(-80px);
}
.skip:focus {
  transform: none;
}
.home {
  padding-block: 6px;
  font-size: 20px;
}
nav {
  display: flex;
  gap: clamp(18px, 2.4vw, 36px);
  margin-left: clamp(6px, 1.5vw, 24px);
}
nav a {
  padding-block: 13px;
  font-weight: 700;
  line-height: 1;
  background: linear-gradient(var(--on), var(--on)) 0 calc(100% - 6px) / 0 3px no-repeat;
  transition: background-size 0.2s;
}
nav a:hover,
nav a.router-link-active {
  background-size: 100% 3px;
}
.you {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin-left: auto;
}
.code {
  flex: none;
  min-height: 44px;
  margin-right: 6px;
  padding-inline: 16px;
  font-weight: 700;
  border: 2px solid var(--on);
  border-radius: 8px;
}
.code:hover {
  color: var(--off);
  background: var(--on);
}
.short {
  display: none;
}
.hint {
  margin-bottom: 18px;
}
.sound,
.name {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-width: 44px;
  min-height: 44px;
  font-weight: 700;
}
.sound .iconify,
.name .iconify {
  flex: none;
  font-size: 24px;
}
.name {
  min-width: 0;
}
.who {
  max-width: 15ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.name:hover .who {
  text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 2px;
}
@media (max-width: 880px) {
  .top {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    padding-block: 8px 0;
  }
  nav {
    grid-row: 2;
    grid-column: 1 / -1;
    margin-left: 0;
    gap: 26px;
  }
  .who {
    max-width: 9ch;
  }
}
@media (max-width: 560px) {
  .long,
  .who {
    display: none;
  }
  .short {
    display: inline;
  }
  .you {
    gap: 2px;
  }
  .name {
    min-width: 44px;
  }
}
</style>
