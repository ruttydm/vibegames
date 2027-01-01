<script setup lang="ts">
import { levelOf } from '~/utils/levels'

const { playerName, known, account, initPlayer } = usePlayer()
const { door } = useAccount()
const { isMuted, toggleMute } = useAudio()

const links = [
  { label: 'Games', to: '/games' },
  { label: 'Play together', to: '/multiplayer' },
  { label: 'TV', to: '/tv' },
  { label: 'About', to: '/about' }
]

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
      <button :aria-label="isMuted ? 'Turn sound on' : 'Turn sound off'" class="sound" @click="toggleMute">
        <Icon :name="isMuted ? 'mdi:volume-off' : 'mdi:volume-high'" />
      </button>
      <NuxtLink v-if="known" to="/me" class="name"><span class="sr-only">Your own page: </span><LevelBadge v-if="account" :level="levelOf(account.sticks ?? 0).level" /><span class="who">{{ playerName }}</span></NuxtLink>
      <button v-else class="name" aria-haspopup="dialog" :aria-expanded="!!door" @click="door = 'name'">
        <span class="sr-only">Your player name: </span><span class="who">{{ playerName || 'Player' }}</span>
        <Icon name="mdi:pencil" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.top {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px 24px;
  padding-block: 14px;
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
  justify-self: start;
  padding-block: 6px;
}
nav {
  display: flex;
  gap: clamp(20px, 3vw, 44px);
}
nav a {
  font: 700 19px/1 var(--font-body);
  padding-block: 14px;
  background: linear-gradient(var(--on), var(--on)) 0 calc(100% - 7px) / 0 3px no-repeat;
  transition: background-size 0.2s;
}
nav a:hover,
nav a.router-link-active {
  background-size: 100% 3px;
}
.you {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.sound {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 24px;
}
.name {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  min-width: 0;
  font-weight: 700;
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
    grid-template-columns: auto minmax(0, 1fr);
    padding-top: 10px;
    column-gap: 10px;
  }
  nav {
    grid-column: 1 / -1;
    grid-row: 2;
    gap: clamp(12px, 4vw, 28px);
  }
  nav a {
    font-size: clamp(16px, 4.7vw, 19px);
    padding-block: 12px;
  }
  .home {
    font-size: 19px;
  }
  .you {
    justify-self: stretch;
    justify-content: end;
  }
  .sound {
    flex: none;
    width: 40px;
  }
  .name .iconify {
    flex: none;
  }
}
</style>
