<script setup lang="ts">
import { SHORTEST, type PasskeyInfo } from '~/utils/accounts'

/** Your account: passkeys, a password, a recovery code, logging out, and leaving for good. */
const {
  account, code, door, keys, passkeysReady, check, setPassword, makeCode, logOut, remove,
  loadKeys, addPasskey, removePasskey, deleteWithPasskey, abortPasskey
} = useAccount()
/** The server keeps no more of them for one account. */
const MOST = 10
const doing = ref<'password' | 'delete'>()
const password = ref(''), problem = ref(''), said = ref(''), trouble = ref(''), busy = ref(false)
const bare = computed(() => keys.value?.hasPassword === false)
const passkeys = computed(() => keys.value?.passkeys ?? [])
/** Without this one nobody gets in any more. */
const only = computed(() => bare.value && passkeys.value.length <= 1)

/** Why we don't know their keys */
const away = ref('')
async function look() {
  away.value = ''
  away.value = await loadKeys() ?? ''
}
watch(() => account.value?.name, (name) => {
  if (import.meta.client && name) void look()
}, { immediate: true })

/** Goes up with every form that opens or closes, so a late answer knows that its form is gone. */
let turns = 0
watch(doing, () => {
  turns++
  // "Keep it as it is" also takes back a question that is still open.
  abortPasskey()
  password.value = problem.value = trouble.value = ''
  // At once: a tick later it would take back the passkey that add() just asked for.
}, { flush: 'sync' })
watch(password, () => {
  problem.value = ''
})
function turn(to: 'password' | 'delete') {
  quiet()
  doing.value = doing.value === to ? undefined : to
  if (doing.value === 'delete' && !keys.value && away.value) void look()
}
async function run() {
  const fresh = doing.value === 'password', first = bare.value, wrong = fresh && check(account.value!.name, password.value)
  if (wrong) return void (problem.value = wrong.text)
  abortPasskey()
  busy.value = true
  const text = await (fresh ? setPassword : remove)(password.value)
  busy.value = false
  if (text) return void (problem.value = text)
  doing.value = undefined
  if (fresh) said.value = `${first ? 'You can log in with your password too now.' : 'Your new password works.'} Everywhere else you have to log in again.`
}
/** Delete everything, with a passkey as the proof */
async function leave() {
  const mine = turns
  trouble.value = ''
  busy.value = true
  const done = await deleteWithPasskey()
  busy.value = false
  if (mine === turns && !done.ok && !done.cancelled) trouble.value = done.text ?? ''
}
async function spare() {
  quiet()
  doing.value = undefined
  said.value = await makeCode() ?? ''
}
async function out() {
  const text = await logOut()
  if (text) said.value = text
}

/** The passkey we ask about before it goes */
const asking = ref<string>()
const told = ref(''), refused = ref(''), news = ref<HTMLElement>(), list = ref<HTMLElement>()
const adding = computed(() => busy.value && !doing.value && !asking.value)
function quiet() {
  said.value = told.value = refused.value = trouble.value = ''
  asking.value = undefined
}
/** Ask about a passkey, or stop asking. The button they pressed goes, so the focus moves to the last one in the row: "Keep it" or "Remove". */
async function ask(id: string, on: boolean) {
  quiet()
  if (on) asking.value = id
  await nextTick()
  const row = list.value?.children[passkeys.value.findIndex(one => one.id === id)]
  row?.querySelector<HTMLElement>('button:last-of-type')?.focus()
}
async function add() {
  quiet()
  doing.value = undefined
  busy.value = true
  const done = await addPasskey()
  busy.value = false
  if (!done.ok) return void (refused.value = done.cancelled ? '' : done.text ?? '')
  told.value = `Passkey added: ${done.passkey.label}. Next time it lets you in.`
}
async function drop({ id, label }: PasskeyInfo) {
  busy.value = true
  const text = await removePasskey(id)
  // Perhaps it was already gone, from another browser.
  if (text) await loadKeys()
  busy.value = false
  if (text && passkeys.value.some(one => one.id === id)) {
    await ask(id, false)
    return void (refused.value = text)
  }
  asking.value = undefined
  told.value = `Passkey removed: ${label}. It doesn’t open your account any more.`
  // The button they pressed is gone with it.
  await nextTick()
  news.value?.focus()
}
/** The server only keeps the day. */
function day(date: string) {
  const ago = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(date)) / 86400000)
  return ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}
onBeforeUnmount(() => {
  abortPasskey()
  code.value = undefined
})
</script>

<template>
  <section class="keys">
    <h2>Your account</h2>
    <p><slot /></p>

    <div v-if="passkeysReady || passkeys.length" class="passkeys">
      <h3>Passkeys</h3>
      <ul v-if="passkeys.length" ref="list" data-on="sheet">
        <li v-for="one in passkeys" :key="one.id">
          <span class="badge" aria-hidden="true"><Icon name="mdi:key-variant" /></span>
          <div class="about">
            <b>{{ one.label }}</b>
            <span class="kind"><Icon :name="one.backedUp ? 'mdi:cloud-check-outline' : 'mdi:cellphone-key'" />{{ one.backedUp ? 'Synced' : 'This device' }}</span>
            <span class="days">Added {{ day(one.createdAt) }}, last used {{ day(one.usedAt) }}</span>
          </div>
          <div v-if="asking === one.id" class="act sure" role="group" :aria-label="`Remove the passkey ${one.label}?`">
            <Button variant="line" icon="mdi:trash-can-outline" :disabled="busy" @click="drop(one)">{{ busy ? 'One moment…' : 'Yes, remove it' }}</Button>
            <Button variant="line" :disabled="busy" @click="ask(one.id, false)">Keep it</Button>
          </div>
          <Button v-else class="act" variant="line" icon="mdi:trash-can-outline" :disabled="busy || only" :aria-label="`Remove the passkey ${one.label}`" :aria-describedby="only ? 'only-key' : undefined" @click="ask(one.id, true)">Remove</Button>
        </li>
      </ul>
      <p v-if="only && passkeys.length" id="only-key">This is your only way in. Add another passkey or a password first, and then you can remove it.</p>
      <div v-if="keys && !passkeys.length" class="invite" data-on="sheet">
        <span class="badge" aria-hidden="true"><Icon name="mdi:fingerprint" /></span>
        <div>
          <p><b>Log in with one tap next time.</b> A passkey uses your face, finger or screen lock, so there is nothing to type. Your password keeps working.</p>
          <Button icon="mdi:plus" :disabled="busy" @click="add">{{ adding ? 'One moment…' : 'Add a passkey' }}</Button>
        </div>
      </div>
      <template v-else>
        <p v-if="!keys" role="status">{{ away || 'Looking up your passkeys…' }}</p>
        <Button v-if="keys && passkeysReady && passkeys.length < MOST" variant="line" icon="mdi:plus" :disabled="busy" @click="add">{{ adding ? 'One moment…' : 'Add a passkey' }}</Button>
      </template>
      <p v-if="refused" class="problem" role="alert">{{ refused }}</p>
      <p ref="news" role="status" tabindex="-1"><b v-if="told">{{ told }}</b></p>
    </div>

    <div class="row">
      <Button variant="line" :icon="bare ? 'mdi:form-textbox-password' : 'mdi:key-variant'" :aria-expanded="doing === 'password'" @click="turn('password')">{{ bare ? 'Add a password' : 'New password' }}</Button>
      <Button variant="line" icon="mdi:lifebuoy" @click="spare">New recovery code</Button>
      <Button variant="line" icon="mdi:logout" @click="out">Log out</Button>
      <Button variant="line" icon="mdi:delete-outline" :aria-expanded="doing === 'delete'" @click="turn('delete')">Delete my account</Button>
    </div>
    <!-- The dialog shows the code of somebody who just came in. -->
    <div v-if="code && door !== 'code'" class="spare"><RecoveryCode :code="code" @kept="code = undefined" /><p>The code you had before doesn’t work any more.</p></div>

    <!-- Until we know their keys, we don't ask for a password they may not have. -->
    <div v-if="doing === 'delete' && (!keys || bare)" class="leave">
      <p v-if="!keys" role="status">{{ away || 'Looking up your account…' }}</p>
      <template v-else>
        <p>Everything about you goes at once, and nobody can bring it back.</p>
        <p v-if="!passkeysReady">This browser can’t use passkeys. Delete your account where you log in with one, or add a password first.</p>
        <p v-if="trouble" class="problem" role="alert">{{ trouble }}</p>
      </template>
      <div class="row">
        <Button v-if="keys && passkeysReady" icon="mdi:fingerprint" :disabled="busy" @click="leave">{{ busy ? 'One moment…' : 'Confirm with passkey' }}</Button>
        <Button variant="line" @click="doing = undefined">Keep it as it is</Button>
      </div>
    </div>
    <form v-else-if="doing" :key="doing" novalidate @submit.prevent="run">
      <!-- So the browser knows whose password it saves. -->
      <input class="sr-only" type="text" name="username" autocomplete="username" :value="account?.name" tabindex="-1" aria-hidden="true" readonly>
      <PasswordField v-model="password" autofocus :label="doing === 'delete' ? 'Your password' : bare ? 'Password' : 'New password'" :fresh="doing === 'password'" :problem="problem" :hint="doing === 'password' ? `At least ${SHORTEST} characters. Everywhere else you will have to log in again.` : 'Everything about you goes at once, and nobody can bring it back.'" />
      <p v-if="trouble && doing === 'delete'" class="problem" role="alert">{{ trouble }}</p>
      <div class="row">
        <Button type="submit" :icon="doing === 'password' ? 'mdi:check' : 'mdi:delete-outline'" :disabled="busy || !password">{{ busy ? 'One moment…' : doing === 'password' ? 'Save it' : 'Delete everything' }}</Button>
        <Button variant="line" :disabled="busy" @click="doing = undefined">Keep it as it is</Button>
      </div>
      <button v-if="doing === 'delete' && passkeys.length && passkeysReady" type="button" class="link other" :disabled="busy" @click="leave">Or confirm with a passkey</button>
    </form>
    <p role="status"><b>{{ said }}</b></p>
  </section>
</template>

<style scoped>
h2 {
  margin-bottom: 8px;
  font-size: clamp(26px, 3vw, 34px);
}
h3 {
  margin-bottom: 12px;
  font-size: 22px;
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
form, .spare, .leave {
  max-width: 460px;
  margin-top: 24px;
}
.leave p + p {
  margin-top: 10px;
}
.problem {
  font-weight: 700;
  color: var(--warn);
}
.other {
  min-height: 44px;
  margin-top: -8px;
  font-weight: 700;
}
.passkeys {
  max-width: 720px;
  margin-block: 30px;
}
.passkeys > p:not(:empty) {
  margin-top: 12px;
}
.passkeys > p:focus {
  outline: none;
}
.passkeys > .btn {
  margin-top: 14px;
}
ul {
  display: grid;
  gap: 8px;
}
li,
.invite {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 12px 16px;
  padding: 14px 16px;
  color: var(--on);
  background: var(--sheet);
  border: 2px solid var(--line);
  border-radius: 12px;
}
li {
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
}
.badge {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  font-size: 26px;
  background: var(--chip);
  border: 2px solid var(--line);
  border-radius: 8px;
}
.about {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 12px;
  min-width: 0;
}
.about b {
  font-size: 20px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.kind {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font: 600 16px/1.3 var(--font-label);
}
.days {
  flex-basis: 100%;
  font-size: 16px;
  line-height: 1.35;
  color: var(--faint);
}
.sure {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.invite {
  padding: 18px 20px 20px;
  background: var(--banner);
}
.invite .badge {
  width: 60px;
  height: 60px;
  font-size: 38px;
  background: var(--sheet);
}
.invite p {
  margin-bottom: 14px;
}
/* Yellow on yellow would lose the button. At night the banner is dark, and yellow works. */
@media (prefers-color-scheme: light) {
  .invite .btn:hover:not(:disabled) {
    color: var(--on);
    background: var(--sheet);
  }
}
/* On a phone the buttons go under the words. */
@media (max-width: 640px) {
  .act {
    grid-column: 2;
    justify-self: start;
  }
}
@media (max-width: 500px) {
  .invite {
    grid-template-columns: minmax(0, 1fr);
  }
  .invite .badge {
    display: none;
  }
}
</style>
