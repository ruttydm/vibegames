<script setup lang="ts">
import { itemOf, piecesOf, ITEMS } from '../content/items'
import type { Piece } from '../rules'

/** A thing, out of the painted sheets. The edge says how good it is. */
const props = defineProps<{ id: string; piece?: Piece; n?: number | string; /** You don't have enough, or don't know it yet */ short?: boolean; dark?: boolean; on?: boolean; as?: 'span' }>()
const SUPPLIES = ITEMS.filter(item => item.kind === 'supply').map(item => item.id)
const look = computed(() => {
  const item = itemOf(props.id)
  if (!item && props.id !== 'gold') return {}
  const i = !item ? 8 : item.kind === 'supply' ? SUPPLIES.indexOf(item.id) : piecesOf(item.zone).findIndex(other => other.id === item.id), sheet = !item || item.kind === 'supply' ? 'supplies' : `${item.zone}-${1 + Math.floor(i / 9)}`
  return { backgroundImage: `url(/games/auralis/art/items/${sheet}.webp)`, backgroundPosition: `${i % 3 * 50}% ${Math.floor(i % 9 / 3) * 50}%` }
})
const name = computed(() => itemOf(props.id)?.name ?? 'Gold')
</script>

<template>
  <component :is="as ?? 'button'" class="thing" :class="[`r${piece?.r ?? 0}`, { short, dark, on }]" :type="as ? undefined : 'button'" :title="name" :aria-label="name">
    <i :style="look" />
    <b v-if="piece?.p" class="plus">+{{ piece.p }}</b>
    <b v-if="n !== undefined" class="n">{{ n }}</b>
  </component>
</template>

<style scoped>
.thing {
  position: relative;
  display: block;
  aspect-ratio: 1;
  width: 100%;
  border: 1.5px solid var(--rim);
  border-radius: 5px;
  overflow: hidden;
  background: #1f130c;
}
i {
  position: absolute;
  inset: -3%;
  background-size: 300% 300%;
}
button.thing:hover {
  border-color: #d9b070;
}
.r1 {
  border-color: var(--r1);
}
.r2 {
  border-color: var(--r2);
  box-shadow: inset 0 0 0 1px var(--r2);
}
.r3 {
  border-color: var(--r3);
  box-shadow: inset 0 0 0 1.5px var(--r3);
}
.on {
  outline: 2.5px solid var(--bright);
}
.short i {
  opacity: 0.45;
}
.dark i {
  filter: brightness(0.14) saturate(0.4);
}
b {
  position: absolute;
  right: 4px;
  font-size: 14px;
  line-height: 1.1;
  text-shadow: 0 1px 3px #000, 0 0 3px #000, 0 0 2px #000;
}
.n {
  bottom: 2px;
}
.short .n {
  color: var(--bad);
}
.plus {
  top: 2px;
  color: var(--bright);
}
</style>
