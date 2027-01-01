<script setup lang="ts">
import { levelOf } from '~/utils/levels'

/** Your own page. Nobody else can see it. */
const { account, open, door } = useAccount()
const level = computed(() => levelOf(account.value?.sticks ?? 0))
usePageTheme('drawer')
useSiteMeta('Your page', 'Your own page on VibeGames. Only you can see it.')
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="wrap me">
    <ClientOnly>
      <template v-if="account">
        <h1>{{ account.name }}</h1>
        <p class="level"><LevelBadge :level="level.level" /><span><b>{{ level.have }} of {{ level.need }} sticks</b> to level {{ level.level + 1 }}. Every game gives sticks for the time you play, won or lost.</span></p>
        <AccountKeys>We keep your username, your password in a form nobody can read, the day you joined, where you are logged in and the games you played: which, when, how long, with how many people and how it went. Nothing else. Only you see this page.</AccountKeys>
      </template>
      <section v-else>
        <h1>Nobody is logged in here</h1>
        <p>{{ open ? 'You can play everything without an account. With one you keep your name and your sticks, on every phone and computer.' : 'Accounts are closed for a moment. You can still play everything.' }}</p>
        <div v-if="open" class="row">
          <Button icon="mdi:fire" @click="door = 'new'">Make an account</Button>
          <Button variant="line" @click="door = 'login'">Log in</Button>
        </div>
      </section>
    </ClientOnly>
  </div>
</template>

<style scoped>
.me {
  padding-block: 24px 64px;
}
h1 {
  margin-bottom: 32px;
  font-size: clamp(36px, 7vw, 84px);
  overflow-wrap: anywhere;
}
p {
  max-width: 56ch;
}
.level {
  --level: 44px;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 44px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 22px;
}
</style>
