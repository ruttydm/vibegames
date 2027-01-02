<script setup lang="ts">
import { SHORTEST, readCode, type Refusal } from '~/utils/accounts'

/** What we call you: a name for tonight, or an account with a passkey. A password does the same where there are no passkeys. */
const { playerName, setPlayerName, randomizeName } = usePlayer()
const { waiting } = usePlays()
const {
  open: ready, door, code, passkeysReady, autofillReady, check, checkName, signUp, logIn, recover,
  signUpWithPasskey, logInWithPasskey, recoverWithPasskey, abortPasskey
} = useAccount()
const draft = ref(''), name = ref(''), password = ref(''), spare = ref('')
const problem = ref(''), where = ref<'name' | 'password' | 'code' | 'form'>('form'), busy = ref(false)
const form = ref<HTMLFormElement>()
/** What somebody chose on this form. Every form starts with a passkey. */
const chosen = ref<'passkey' | 'password'>('passkey')
const way = computed(() => passkeysReady.value ? chosen.value : 'password')
/** The browser offers passkeys in the username field, next to the passwords it knows. */
const offering = computed(() => door.value === 'login' && way.value === 'password' && autofillReady.value)
const open = computed({
  get: () => !!door.value,
  set: (on) => {
    if (!on) door.value = code.value = undefined
  }
})
const title = computed(() => door.value === 'new' ? 'Keep what you earn' : door.value === 'login' ? 'Welcome back' : door.value === 'lost' ? 'Back in with your code' : door.value === 'code' ? 'Write this down' : 'What should we call you?')

/** Goes up whenever somebody moves on, so an answer that comes too late says nothing. */
let round = 0
function stop() {
  round++
  busy.value = false
  abortPasskey()
}
watch(door, (now, before) => {
  stop()
  if (!before) draft.value = playerName.value
  if (!now) name.value = ''
  chosen.value = 'passkey'
  problem.value = password.value = spare.value = ''
})
watch(way, () => {
  stop()
  problem.value = password.value = ''
})
watch([name, password, spare], () => {
  problem.value = ''
})
// `autofocus` only works when the dialog opens, not when its form changes.
watch([door, way], () => form.value?.querySelector<HTMLElement>('[autofocus]')?.focus(), { flush: 'post' })
watch(offering, on => on && void offer(), { flush: 'post' })
onBeforeUnmount(stop)

function save() {
  setPlayerName(draft.value)
  open.value = false
}
function shuffle() {
  randomizeName()
  draft.value = playerName.value
}

/** They are in. A new code is shown once, right away, also to somebody who closed this too early. */
function enter() {
  door.value = code.value ? 'code' : undefined
}
async function say(text: string, at: typeof where.value) {
  problem.value = text
  where.value = at
  await nextTick()
  form.value?.querySelector<HTMLElement>('[aria-invalid=true], [type=submit]')?.focus()
}
/** Where a problem belongs, when all we have is its words */
const placeOf = (text: string) => door.value === 'lost' && /code/.test(text) ? 'code' : door.value === 'new' && /name/.test(text) ? 'name' : /password|characters/.test(text) ? 'password' : 'form'
const placeFor = (reason?: Refusal) => reason === 'name' || reason === 'taken' ? 'name' : door.value === 'lost' && reason === 'wrong' ? 'code' : 'form'

async function submit() {
  const fresh = door.value !== 'login', wrongName = fresh && checkName(name.value)
  if (wrongName) return say(wrongName, 'name')
  if (door.value === 'lost' && readCode(spare.value).length !== 16) return say('A recovery code has 16 letters and numbers. Look at it once more.', 'code')
  const wrong = fresh && way.value === 'password' && check(name.value, password.value)
  if (wrong) return say(wrong.text, 'password')
  stop()
  const mine = round
  problem.value = ''
  busy.value = true
  if (way.value === 'passkey') {
    const done = await (door.value === 'new' ? signUpWithPasskey(name.value) : door.value === 'lost' ? recoverWithPasskey(name.value, spare.value) : logInWithPasskey())
    if (done.ok) return enter()
    if (mine !== round) return
    busy.value = false
    // Nobody can remove a passkey while they are locked out.
    const text = done.cancelled ? '' : door.value === 'lost' && done.reason === 'full' ? 'This account already has ten passkeys. Set a new password instead.' : done.text ?? ''
    return say(text, placeFor(done.reason))
  }
  const text = await (door.value === 'lost' ? recover(name.value, spare.value, password.value) : (door.value === 'new' ? signUp : logIn)(name.value, password.value))
  if (!text) return enter()
  if (mine !== round) return
  busy.value = false
  void say(text, placeOf(text))
  if (offering.value) void offer()
}
/** Wait in the background for somebody who picks a passkey in the username field. */
async function offer() {
  const mine = round, done = await logInWithPasskey({ autofill: true })
  if (done.ok) return enter()
  // Nobody asked for this, so it only speaks up about a passkey that somebody picked.
  if (mine !== round || done.reason !== 'passkey' && done.reason !== 'expired') return
  where.value = 'form'
  problem.value = done.text ?? ''
  void offer()
}
</script>

<template>
  <!-- A game behind this listens to the whole window; what you type here is not for it. -->
  <Dialog v-model="open" :title="title" @keydown.stop @keyup.stop>
    <template v-if="door === 'name'">
      <form @submit.prevent="save">
        <label for="player-name">Player name</label>
        <input id="player-name" v-model="draft" autofocus class="text-field" maxlength="20" autocomplete="off" required aria-describedby="player-hint">
        <p id="player-hint">Other players see this in shared rooms. It lasts until you close the tab.</p>
        <div class="actions">
          <Button type="submit" icon="mdi:check">Save name</Button>
          <Button variant="line" icon="mdi:dice-3" @click="shuffle">Surprise me</Button>
        </div>
      </form>
      <section v-if="ready" class="offer">
        <p><b>Want to keep your name?</b> Make an account: {{ passkeysReady ? 'just a username and a passkey. No email, no password to remember.' : 'just a username and a password, no email.' }} Then your games give points that take you up a level, now and then a pack with something in it, and achievements. You never need one to play.</p>
        <p v-if="waiting" class="pocket"><Icon name="mdi:cards" /><span><b>{{ waiting }} {{ waiting === 1 ? 'point' : 'points' }}</b> from games you played are waiting in this browser.</span></p>
        <div class="actions">
          <Button variant="line" icon="mdi:account-plus" @click="door = 'new'">Make an account</Button>
          <Button variant="line" @click="door = 'login'">Log in</Button>
        </div>
      </section>
    </template>

    <RecoveryCode v-else-if="door === 'code' && code" :code="code" @kept="open = false" />

    <form v-else-if="door && door !== 'code'" ref="form" :key="door" novalidate @submit.prevent="submit">
      <p v-if="door === 'new'" class="lead">{{ way === 'passkey' ? 'Pick a username. Your face, finger or screen lock does the rest: no email, no password to remember.' : 'A username and a password. That’s all we ask.' }}<template v-if="waiting"> The {{ waiting }} {{ waiting === 1 ? 'point' : 'points' }} you already have come along, and so does your first pack.</template></p>
      <p v-else-if="door === 'login' && way === 'passkey'" class="lead">Your face, finger or screen lock lets you in. Nothing to type.</p>

      <template v-if="door !== 'login' || way === 'password'">
        <label for="account-name">Username</label>
        <input
          id="account-name" v-model.trim="name" autofocus class="text-field" name="username" maxlength="16" :autocomplete="offering ? 'username webauthn' : 'username'" autocapitalize="none" autocorrect="off" spellcheck="false" required
          :aria-invalid="!!problem && where === 'name'" :aria-describedby="door === 'new' || (problem && where === 'name') ? 'account-hint' : undefined"
        >
        <p v-if="problem && where === 'name'" id="account-hint" class="problem" role="alert">{{ problem }}</p>
        <p v-else-if="door === 'new'" id="account-hint">Everybody you play with sees this name. Not your real one, please.</p>
        <p v-else class="gap" />
      </template>
      <template v-if="door === 'lost'">
        <label for="account-code">Recovery code</label>
        <input id="account-code" v-model="spare" class="text-field code" maxlength="40" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" required :aria-invalid="!!problem && where === 'code'" aria-describedby="code-hint">
        <p v-if="problem && where === 'code'" id="code-hint" class="problem" role="alert">{{ problem }}</p>
        <p v-else id="code-hint">You got it when you made your account, or later on your own page.</p>
      </template>
      <PasswordField
        v-if="way === 'password'" v-model="password" :label="door === 'lost' ? 'New password' : 'Password'" :fresh="door !== 'login'" :problem="where === 'password' ? problem : ''"
        :hint="door === 'login' ? '' : `At least ${SHORTEST} characters. Let your browser save it: we have no email from you, so nobody can send you a new one.`"
      />

      <p v-if="problem && where === 'form'" class="problem whole" role="alert">{{ problem }}</p>
      <div class="actions" :class="{ below: way === 'password' }">
        <Button v-if="way === 'passkey'" type="submit" icon="mdi:fingerprint" :autofocus="door === 'login'" :disabled="busy">{{ busy ? 'One moment…' : door === 'new' ? 'Create with passkey' : door === 'lost' ? 'Save a new passkey' : 'Log in with a passkey' }}</Button>
        <Button v-else type="submit" :icon="door === 'new' ? 'mdi:account-plus' : 'mdi:login'" :disabled="busy">{{ busy ? 'One moment…' : door === 'new' ? 'Make my account' : door === 'lost' ? 'Let me in' : 'Log in' }}</Button>
        <!-- A passkey that takes long never locks anybody in here. -->
        <Button variant="line" :disabled="busy && way === 'password'" @click="door = door === 'login' ? 'new' : 'login'">{{ door === 'new' ? 'I have one' : door === 'lost' ? 'Back to log in' : 'Make an account' }}</Button>
      </div>
      <button v-if="passkeysReady" type="button" class="link other" :disabled="busy && way === 'password'" @click="chosen = way === 'passkey' ? 'password' : 'passkey'">
        {{ way === 'password' ? 'Use a passkey instead' : door === 'login' ? 'Log in with a password' : door === 'lost' ? 'Set a new password instead' : 'Use a password instead' }}
      </button>
      <p v-if="door === 'login'" class="offer"><b>Lost your passkey or password?</b> <button type="button" class="link" @click="door = 'lost'">Use your recovery code</button>. On a phone or computer where you are still logged in, you can also add a new one on your own page. There is no other way back.</p>
    </form>
  </Dialog>
</template>

<style scoped>
label {
  display: block;
  font-weight: 700;
  margin-bottom: 6px;
}
p {
  font-size: 16px;
  line-height: 1.4;
  margin: 8px 0 18px;
}
.lead {
  margin-top: 0;
  font-size: 18px;
}
.code {
  font-family: ui-monospace, monospace;
  text-transform: uppercase;
}
.link {
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.other {
  display: block;
  min-height: 44px;
  margin: 8px 0 -12px;
  font-size: 16px;
}
.gap {
  margin: 0 0 16px;
}
.problem {
  font-weight: 700;
  color: var(--warn);
}
.whole {
  margin: 18px 0;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.below {
  margin-top: 20px;
}
.offer {
  margin: 24px 0 0;
  padding-top: 18px;
  border-top: 2px solid;
}
.offer .pocket {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 14px;
  background: var(--color-sulphur);
  color: var(--color-ink);
  border: 2px solid var(--line);
  border-radius: 12px;
}
.pocket > .iconify {
  flex: none;
  font-size: 30px;
}
.offer p {
  margin: 0 0 14px;
}
</style>
