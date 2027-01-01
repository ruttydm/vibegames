<script setup lang="ts">
import { SHORTEST } from '~/utils/accounts'

/** Your account: a new password, a recovery code, logging out, and leaving for good. */
const { account, code, check, setPassword, makeCode, logOut, remove } = useAccount()
const doing = ref<'password' | 'delete'>()
const password = ref(''), problem = ref(''), said = ref(''), busy = ref(false)
watch(doing, () => {
  password.value = problem.value = ''
})
watch(password, () => {
  problem.value = ''
})
function turn(to: 'password' | 'delete') {
  said.value = ''
  doing.value = doing.value === to ? undefined : to
}
async function run() {
  const fresh = doing.value === 'password', wrong = fresh && check(account.value!.name, password.value)
  if (wrong) return void (problem.value = wrong.text)
  busy.value = true
  const text = await (fresh ? setPassword : remove)(password.value)
  busy.value = false
  if (text) return void (problem.value = text)
  doing.value = undefined
  if (fresh) said.value = 'Your new password works. Everywhere else you have to log in again.'
}
async function spare() {
  doing.value = undefined
  said.value = await makeCode() ?? ''
}
onBeforeUnmount(() => code.value = undefined)
async function out() {
  const text = await logOut()
  if (text) said.value = text
}
</script>

<template>
  <section class="keys">
    <h2>Your account</h2>
    <p><slot /></p>
    <div class="row">
      <Button variant="line" icon="mdi:key-variant" :aria-expanded="doing === 'password'" @click="turn('password')">New password</Button>
      <Button variant="line" icon="mdi:lifebuoy" @click="spare">New recovery code</Button>
      <Button variant="line" icon="mdi:logout" @click="out">Log out</Button>
      <Button variant="line" icon="mdi:delete-outline" :aria-expanded="doing === 'delete'" @click="turn('delete')">Delete my account</Button>
    </div>
    <div v-if="code" class="spare"><RecoveryCode :code="code" @kept="code = undefined" /><p>The code you had before doesn’t work any more.</p></div>
    <form v-if="doing" :key="doing" novalidate @submit.prevent="run">
      <!-- So the browser knows whose password it saves. -->
      <input class="sr-only" type="text" name="username" autocomplete="username" :value="account?.name" tabindex="-1" aria-hidden="true" readonly>
      <PasswordField v-model="password" autofocus :label="doing === 'password' ? 'New password' : 'Your password'" :fresh="doing === 'password'" :problem="problem" :hint="doing === 'password' ? `At least ${SHORTEST} characters. Everywhere else you will have to log in again.` : 'Everything about you goes at once, and nobody can bring it back.'" />
      <div class="row">
        <Button type="submit" :icon="doing === 'password' ? 'mdi:check' : 'mdi:delete-outline'" :disabled="busy || !password">{{ busy ? 'One moment…' : doing === 'password' ? 'Save it' : 'Delete everything' }}</Button>
        <Button variant="line" :disabled="busy" @click="doing = undefined">Keep it as it is</Button>
      </div>
    </form>
    <p role="status"><b>{{ said }}</b></p>
  </section>
</template>

<style scoped>
h2 {
  margin-bottom: 8px;
  font-size: clamp(26px, 3vw, 34px);
}
p {
  max-width: 64ch;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-block: 18px;
}
form, .spare {
  max-width: 460px;
  margin-top: 24px;
}
</style>
