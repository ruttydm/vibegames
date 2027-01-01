<script setup lang="ts">
/** Your own page. Nobody else can see it. */
const { account, open, door } = useAccount()
usePageTheme('drawer')
useSiteMeta('Your page', 'Your own page on VibeGames. Only you can see it.')
useHead({ meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="wrap me">
    <ClientOnly>
      <template v-if="account">
        <h1>{{ account.name }}</h1>
        <AccountKeys>We keep your username, your password in a form nobody can read, the day you joined and where you are logged in. Nothing else.</AccountKeys>
      </template>
      <section v-else>
        <h1>Nobody is logged in here</h1>
        <p>{{ open ? 'You can play everything without an account. With one you keep your name, on every phone and computer.' : 'Accounts are closed for a moment. You can still play everything.' }}</p>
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
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 22px;
}
</style>
