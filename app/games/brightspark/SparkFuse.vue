<script setup lang="ts">
/** The clock: a match that burns from its head to your fingers. */
defineProps<{ left: number; duration: number; still?: boolean }>()
</script>

<template>
  <div class="fuse" role="timer" :aria-label="`${Math.ceil(left / 1000)} seconds left`" :style="{ '--p': Math.min(1, left / duration) }">
    <i class="char" /><i class="wood" /><i v-if="!still" class="flame"><svg viewBox="0 0 20 34" aria-hidden="true"><path d="M10 0C18 11 21 19 17 27Q10 37 3 27C-1 18 7 12 10 0Z" fill="#d92b1e" /><path d="M10 11C15 18 16 23 14 28Q10 33 6 28C3 23 8 19 10 11Z" fill="#ffcf21" /></svg></i>
    <b :class="{ late: left < Math.min(5500, duration / 3) }">{{ Math.ceil(left / 1000) }}</b>
  </div>
</template>

<style scoped>
.fuse {
  position: relative;
  height: 12px;
  margin-right: 2.9em;
  font-size: clamp(20px, 2.4cqw, 40px);
}
i {
  position: absolute;
  left: 0;
}
.wood {
  top: 0;
  bottom: 0;
  width: calc(100% * var(--p));
  background: linear-gradient(#eec88c 62%, #c9985a 62%);
  border: 2px solid var(--color-ink);
  border-radius: 2px;
  transition: width 0.25s linear;
}
.char {
  top: 4px;
  height: 4px;
  width: 100%;
  background: repeating-linear-gradient(90deg, #151a2e 0 9px, #151a2e66 9px 12px);
}
.flame {
  left: calc(100% * var(--p));
  bottom: 1px;
  width: 18px;
  margin-left: -10px;
  transition: left 0.25s linear;
}
.flame svg {
  display: block;
  transform-origin: 50% 90%;
  animation: lick 0.45s ease-in-out infinite alternate;
}
b {
  position: absolute;
  right: -2.9em;
  top: 50%;
  width: 1.8em;
  text-align: right;
  font: 400 1em/1 var(--font-display);
  font-variant-numeric: tabular-nums;
  translate: 0 -50%;
}
.late {
  color: var(--color-match);
}
@keyframes lick {
  from {
    transform: scale(0.9, 0.86) rotate(-5deg);
  }
  to {
    transform: scale(1.05, 1.1) rotate(5deg);
  }
}
</style>
