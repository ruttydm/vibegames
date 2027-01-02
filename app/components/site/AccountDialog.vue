<script setup lang="ts">
import { SHORTEST } from '~/utils/accounts'

/** What we call you: a name for tonight, or an account of a name and a password. */
const { playerName, setPlayerName, randomizeName } = usePlayer()
const { waiting } = usePlays()
const { open: ready, door, code, check, signUp, logIn, recover } = useAccount()
const draft = ref(''), name = ref(''), password = ref(''), spare = ref('')
const problem = ref(''), where = ref<'name' | 'password' | 'code'>('name'), busy = ref(false)
const open = computed({
  get: () => !!door.value,
  set: (on) => {
    if (!on) door.value = code.value = undefined
  }
})
watch(door, (now, before) => {
  if (!before) draft.value = playerName.value
  problem.value = password.value = spare.value = ''
  if (!now) name.value = ''
})
watch([name, password, spare], () => {
  problem.value = ''
})
const title = computed(() => door.value === 'new' ? 'Keep what you earn' : door.value === 'login' ? 'Welcome back' : door.value === 'lost' ? 'Back in with your code' : door.value === 'code' ? 'Write this down' : 'What should we call you?')

function save() {
  setPlayerName(draft.value)
  open.value = false
}
function shuffle() {
  randomizeName()
  draft.value = playerName.value
}
async function enter() {
  name.value = name.value.trim()
  const fresh = door.value !== 'login', wrong = fresh ? check(name.value, password.value) : undefined
  if (wrong) {
    where.value = wrong.wrong === 'name' ? 'name' : 'password'
    return void (problem.value = wrong.text)
  }
  busy.value = true
  const text = await (door.value === 'lost' ? recover(name.value, spare.value, password.value) : (door.value === 'new' ? signUp : logIn)(name.value, password.value))
  busy.value = false
  // A new code is shown once, right away.
  if (!text) return void (door.value = code.value ? 'code' : undefined)
  where.value = door.value === 'lost' && /code/.test(text) ? 'code' : door.value === 'new' && /name/.test(text) ? 'name' : 'password'
  problem.value = text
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
        <p><b>Want to keep your name?</b> Make an account: a name and a password, no email. Then your games give points that take you up a level, now and then a pack with something in it, and achievements. You never need one to play.</p>
        <p v-if="waiting" class="pocket"><Icon name="mdi:cards" /><span><b>{{ waiting }} {{ waiting === 1 ? 'point' : 'points' }}</b> from games you played are waiting in this browser.</span></p>
        <div class="actions">
          <Button variant="line" icon="mdi:fire" @click="door = 'new'">Make an account</Button>
          <Button variant="line" @click="door = 'login'">Log in</Button>
        </div>
      </section>
    </template>

    <RecoveryCode v-else-if="door === 'code' && code" :code="code" @kept="open = false" />

    <form v-else-if="door && door !== 'code'" :key="door" novalidate @submit.prevent="enter">
      <p v-if="door === 'new'" class="lead">A username and a password. That’s all we ask.<template v-if="waiting"> The {{ waiting }} {{ waiting === 1 ? 'point' : 'points' }} you already have come along, and so does your first pack.</template></p>
      <label for="account-name">Username</label>
      <input
        id="account-name" v-model="name" autofocus class="text-field" name="username" maxlength="16" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required
        :aria-invalid="!!problem && where === 'name'" :aria-describedby="door === 'new' || (problem && where === 'name') ? 'account-hint' : undefined"
      >
      <p v-if="problem && where === 'name'" id="account-hint" class="problem" role="alert">{{ problem }}</p>
      <p v-else-if="door === 'new'" id="account-hint">Everybody you play with sees this name. Not your real one, please.</p>
      <p v-else class="gap" />
      <template v-if="door === 'lost'">
        <label for="account-code">Recovery code</label>
        <input id="account-code" v-model="spare" class="text-field code" maxlength="40" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" required :aria-invalid="!!problem && where === 'code'" aria-describedby="code-hint">
        <p v-if="problem && where === 'code'" id="code-hint" class="problem" role="alert">{{ problem }}</p>
        <p v-else id="code-hint">You got it when you made your account, or later on your own page.</p>
      </template>
      <PasswordField
        v-model="password" :label="door === 'lost' ? 'New password' : 'Password'" :fresh="door !== 'login'" :problem="where === 'password' ? problem : ''"
        :hint="door === 'login' ? '' : `At least ${SHORTEST} characters. Let your browser save it: we have no email from you, so nobody can send you a new one.`"
      />
      <div class="actions below">
        <Button type="submit" icon="mdi:fire" :disabled="busy">{{ busy ? 'One moment…' : door === 'new' ? 'Make my account' : door === 'lost' ? 'Let me in' : 'Log in' }}</Button>
        <Button variant="line" :disabled="busy" @click="door = door === 'login' ? 'new' : 'login'">{{ door === 'new' ? 'I have one' : door === 'lost' ? 'I know my password' : 'Make an account' }}</Button>
      </div>
      <p v-if="door === 'login'" class="offer"><b>Lost your password?</b> <button type="button" class="link" @click="door = 'lost'">Use your recovery code</button>. On a phone or computer where you are still logged in, you can also set a new one on your own page. There is no other way back.</p>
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
.gap {
  margin: 0 0 16px;
}
.problem {
  font-weight: 700;
  color: var(--warn);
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
  border-radius: 4px;
}
.pocket .match {
  width: 10px;
  height: 42px;
  margin-top: 10px;
}
.offer p {
  margin: 0 0 14px;
}
</style>
