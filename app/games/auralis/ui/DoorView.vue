<script setup lang="ts">
import { CLASS_NAMES, SKILLS } from '../content/skills'
import type { ClassId } from '../content/items'
import { zoneOf } from '../content/zones'
import { long, useAuralis } from '../play'
import SkillBox from './SkillBox.vue'

/** The way in: pick up where you left, or make somebody new. */
const game = useAuralis(), { heroes, named, shut } = game
const { door } = useAccount()
const CLASSES = Object.keys(CLASS_NAMES) as ClassId[]
const making = ref(false)
const who = ref<ClassId>('mage'), look = ref<'m' | 'f'>('f'), name = ref('')
const free = computed(() => CLASSES.filter(one => !heroes.value.some(hero => hero.who === one)))
watch(heroes, (list) => {
  making.value = !list.length
  if (free.value.length && !free.value.includes(who.value)) who.value = free.value[0]!
}, { immediate: true })
const NAMES = { m: ['Aldric', 'Bram', 'Corvin', 'Davan', 'Edrik', 'Joran', 'Milo', 'Oren', 'Tobin', 'Wulf'], f: ['Anwen', 'Brielle', 'Cora', 'Elsin', 'Freya', 'Isaura', 'Mirel', 'Nessa', 'Runa', 'Thyra'] }
const idea = ref(Math.floor(Math.random() * 10))
const called = computed(() => name.value.trim() || NAMES[look.value][idea.value]!)
const good = computed(() => /^[\p{L}][\p{L}' -]{1,15}$/u.test(called.value))
const going = ref(false)
function start() {
  going.value = true
  game.enter(who.value, { look: look.value, name: called.value })
  setTimeout(() => going.value = false, 4000)
}
const leaving = ref<ClassId>()
</script>

<template>
  <div class="door">
    <div class="art" />
    <div class="box scroll">
      <div class="title"><h1>Auralis</h1><p>Nine lands that used to be one. Somebody has to light them again.</p></div>
      <template v-if="!making">
        <div v-for="hero in heroes" :key="hero.who" class="hero">
          <button class="plank pick" @click="game.enter(hero.who)">
            <img :src="`/games/auralis/art/faces/${hero.who}-${hero.look}.webp`" alt="" width="76" height="76">
            <span class="grow"><b class="name">{{ hero.name }}</b><span>{{ CLASS_NAMES[hero.who].name }}, level {{ hero.level }}</span><span class="small dim">{{ zoneOf(hero.zone).name }}{{ hero.seconds >= 60 ? `, ${long(hero.seconds)} in battle` : '' }}</span></span>
            <span class="b go as">Play</span>
          </button>
          <div v-if="leaving === hero.who" class="row sure"><span class="small">{{ hero.name }} is gone for good then.</span><button class="b slim" @click="game.forget(hero.who); leaving = undefined">Yes, say goodbye</button><button class="b slim" @click="leaving = undefined">No</button></div>
          <button v-else class="small dim bye" @click="leaving = hero.who">Say goodbye to this hero</button>
        </div>
        <button v-if="free.length && (named || !heroes.length)" class="b" @click="making = true">A new hero</button>
        <p v-if="!named" class="small">{{ heroes.length ? 'This hero lives in this browser only.' : '' }} With an account your heroes are safe, on every screen. <button class="link" @click="door = 'new'">Make one</button> or <button class="link" @click="door = 'login'">log in</button>.</p>
      </template>
      <template v-else>
        <div class="classes">
          <button v-for="one in CLASSES" :key="one" :class="{ on: who === one }" :disabled="!free.includes(one)" @click="who = one"><img :src="`/games/auralis/art/faces/${one}-${look}.webp`" alt=""><b>{{ CLASS_NAMES[one].name }}</b></button>
        </div>
        <div class="about">
          <h2>{{ CLASS_NAMES[who].line }}</h2>
          <p>{{ CLASS_NAMES[who].about }}</p>
          <div class="skills"><span v-for="skill in SKILLS[who].slice(0, 6)" :key="skill.id" :title="skill.name"><SkillBox :id="skill.id" /></span></div>
        </div>
        <div class="row">
          <div class="seg"><button :class="{ on: look === 'f' }" :aria-pressed="look === 'f'" @click="look = 'f'">Her</button><button :class="{ on: look === 'm' }" :aria-pressed="look === 'm'" @click="look = 'm'">Him</button></div>
          <input v-model="name" type="text" maxlength="16" :placeholder="NAMES[look][idea]" aria-label="Name of your hero" autocomplete="off" spellcheck="false" @keydown.enter="good && start()">
          <button class="b dice" aria-label="Another name" @click="name = ''; idea = (idea + 1 + Math.floor(Math.random() * 8)) % 10"><Icon name="mdi:dice-5" /></button>
        </div>
        <p v-if="name && !good" class="small bad">Use 2 to 16 letters.</p>
        <button class="b go big" :disabled="!good || going" @click="start">Begin</button>
        <div class="row"><button v-if="heroes.length" class="b slim" @click="making = false">Back to my heroes</button><p v-if="!named" class="small dim">No account needed. <button class="link" @click="door = 'login'">Log in</button> if you have one.</p></div>
      </template>
      <p v-if="shut" class="small bad">The book with everybody’s heroes is closed for a moment. You can play as a guest, or try again in a minute.</p>
    </div>
  </div>
</template>

<style scoped>
.door {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}
.art {
  position: absolute;
  inset: 0;
  background: linear-gradient(#17100b00 62cqw, #17100b 91cqw), #17100b url('/games/auralis/art/title-tall.webp') center calc(-58cqw) / 100% auto no-repeat;
}
.box {
  position: relative;
  max-height: 100%;
  padding: 26cqh 16px calc(16px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: linear-gradient(#17100b00 14cqh, #17100bcc 32cqh, #17100bf2 42cqh);
}
.title {
  text-shadow: 0 2px 10px #000, 0 0 30px #000;
}
h1 {
  margin: 0;
  font: 700 clamp(52px, 15cqw, 92px)/0.9 Almendra, serif;
  color: #ffeecb;
}
.title p {
  font-size: 18px;
  margin-top: 8px;
}
.hero .pick {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 14px;
}
.hero img {
  border-radius: 6px;
}
.grow {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.name {
  font: 700 22px/1.1 Almendra, serif;
}
.bye {
  min-height: 34px;
  padding: 4px 2px;
}
.sure {
  padding: 8px 0;
}
.classes {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.classes button {
  border: 1.5px solid #5d4020;
  border-radius: 6px;
  overflow: hidden;
  background: #24170e;
  line-height: 1.1;
}
.classes img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
}
.classes b {
  display: block;
  padding: 6px 2px 7px;
  font-size: 14px;
}
.classes button.on {
  outline: 2.5px solid var(--bright);
  border-color: var(--bright);
}
.classes button:disabled {
  opacity: 0.35;
}
.about {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-height: 150px;
}
.skills {
  display: flex;
  gap: 6px;
}
.skills span {
  width: 44px;
  border-radius: 4px;
}
.seg {
  display: flex;
  border: 1.5px solid var(--rim);
  border-radius: 5px;
  overflow: hidden;
}
.seg button {
  min-height: 42px;
  padding: 6px 15px;
  font-weight: 700;
  color: var(--dim);
}
.seg button.on {
  background: var(--gold);
  color: #22140a;
}
input {
  flex: 1;
  min-width: 120px;
}
.dice {
  padding: 4px 11px;
  font-size: 23px;
}
.big {
  min-height: 56px;
  font-size: 20px;
}
.link {
  text-decoration: underline;
  text-underline-offset: 3px;
  font-weight: 700;
  color: var(--bright);
}
@container aur (min-aspect-ratio: 1/1) {
  .door {
    flex-direction: row;
    justify-content: flex-start;
  }
  .art {
    background: url('/games/auralis/art/title-wide.webp') center / cover;
  }
  .box {
    width: min(540px, 62cqw);
    justify-content: center;
    justify-content: safe center;
    padding: 20px 60px 20px 34px;
    background: linear-gradient(90deg, #17100bf5 72%, #17100b00);
  }
}
</style>
