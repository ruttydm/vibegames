<script setup lang="ts">
/** Before a public match: who is in, and when it starts. Nobody leads, the clock does. */
const props = defineProps<{
  open: { name: string; about: string; size: number }
  slug: string
  title: string
  left: number
  people: { id: number; name: string }[]
  you: number
  inks: string[]
  rule: string
  /** Fill the whole stage */
  hall?: boolean
}>()
const { copied, invite } = useInvite()
const rest = computed(() => Math.max(0, props.open.size - props.people.length))
const share = () => invite(`Play ${props.title} with me`, location.origin + publicPath(props.slug))
</script>

<template>
  <div :class="{ hall }">
    <div class="lobby">
      <h2>{{ open.name }}</h2>
      <p class="dim">{{ open.about.charAt(0).toUpperCase() + open.about.slice(1) }}. {{ rule }}</p>
      <p class="clock" role="timer">Starts in <b>{{ left }}</b> s</p>
      <MatchDrawer :size="open.size" :people="people.length" />
      <ul>
        <li v-for="(person, i) in people" :key="person.id"><i :style="{ background: inks[i] }" />{{ person.name }}{{ person.id === you ? ' (you)' : '' }}<WornBy :id="person.id" /></li>
      </ul>
      <p class="dim">{{ rest ? `Computer players take ${rest === 1 ? 'the last place' : `the other ${rest} places`}, unless somebody comes in first.` : 'Everybody in this match is real.' }}</p>
      <Button variant="line" :icon="copied ? 'mdi:check' : 'mdi:link-variant'" @click="share">{{ copied ? 'Link copied' : 'Bring a friend' }}</Button>
    </div>
  </div>
</template>

<style scoped>
.hall {
  --on: var(--color-stage-text);
  --off: var(--color-stage);
  display: grid;
  height: 100%;
  padding: 20px;
  overflow: auto;
  background: var(--color-stage);
  color: var(--color-stage-text);
}
.hall .lobby {
  width: min(440px, 100%);
  margin: auto;
}
h2 {
  font-size: clamp(28px, 3vw, 42px);
}
h2 + .dim {
  margin-top: 10px;
}
.dim {
  color: var(--color-stage-dim);
}
.clock {
  margin-block: 18px;
  font-size: 22px;
}
.clock b {
  display: inline-block;
  min-width: 2ch;
  text-align: right;
  font: 400 46px/1.1 var(--font-display);
  font-variant-numeric: tabular-nums;
  color: var(--color-sulphur);
}
ul {
  margin-block: 16px 12px;
}
li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-block: 7px;
  border-top: 1px solid var(--color-stage-line);
  overflow-wrap: anywhere;
}
li .worn {
  margin-left: auto;
}
i {
  flex: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
}
.btn {
  margin-top: 14px;
}
</style>
