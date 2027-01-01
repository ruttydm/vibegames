<script setup lang="ts">
import { BROTHERS, INKS } from './room'

/** While the screens load: which picture is where. The story only begins when everybody can see it. */
defineProps<{ tv: boolean; /** A TV shows the valley */ shared: boolean; me: number; loading: boolean; still: boolean }>()
</script>

<template>
  <div class="veil" :class="{ tv }" role="status">
    <h2 v-if="tv">Two brothers, one walker</h2>
    <h2 v-else>You are <b :style="{ background: INKS[me] }">{{ BROTHERS[me] }}</b></h2>
    <ul>
      <li :class="{ here: tv }">
        <Icon :name="tv || shared ? 'mdi:television' : 'mdi:picture-in-picture-top-right'" />
        <h3>{{ tv ? 'This screen' : shared ? 'The TV' : 'The small picture' }}</h3>
        <p>The valley, both machines, and everything that comes flying at you.</p>
      </li>
      <li :class="{ here: !tv }">
        <Icon name="mdi:laptop" />
        <h3>{{ tv ? 'Your laptop' : shared ? 'This laptop' : 'The big picture' }}</h3>
        <p>{{ tv ? 'The inside of your own half.' : `The inside of the ${me ? 'blue' : 'red'} half.` }} Load, aim, and keep the boiler hot.</p>
      </li>
    </ul>
    <div class="fuse" :class="{ still, lit: !loading }"><i /></div>
    <p class="now">{{ loading ? 'Lighting the boiler…' : tv ? 'Ready. Waiting for the laptops…' : 'Ready. Waiting for the others…' }}</p>
  </div>
</template>

<style scoped>
.veil {
  position: absolute;
  inset: 0;
  z-index: 3;
  container-type: size;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: clamp(14px, 3.4vh, 48px);
  padding: 16px;
  background: #17110c;
  color: #fff3da;
  text-align: center;
  --u: clamp(5px, 0.72vh, 9px);
}
.tv {
  --u: 1.15vh;
}
h2 {
  font-size: calc(var(--u) * 7);
}
.tv h2 {
  font-size: calc(var(--u) * 5.6);
}
h2 b {
  padding: 0 0.3em;
  border-radius: 4px;
  color: #fff;
  font-weight: 400;
}
ul {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: calc(var(--u) * 2.4);
  width: min(100%, calc(var(--u) * 110));
}
li {
  display: grid;
  justify-items: center;
  align-content: start;
  gap: calc(var(--u) * 0.8);
  padding: calc(var(--u) * 2.6);
  border: 3px solid #4a3d33;
  border-radius: 4px;
  font-size: max(16px, calc(var(--u) * 2.9));
  line-height: 1.3;
  text-wrap: balance;
}
li.here {
  border-color: var(--color-sulphur);
}
li :deep(.iconify) {
  font-size: calc(var(--u) * 9);
  color: var(--color-sulphur);
}
h3 {
  font: 400 calc(var(--u) * 4) / 1.1 var(--font-display);
}
/* A match burns down. It moves without the page's own clock, which is busy building the valley. */
.fuse {
  width: min(70%, calc(var(--u) * 60));
  height: calc(var(--u) * 1.1);
  background: #4a3d33;
  border-radius: 4px;
  overflow: hidden;
}
.fuse i {
  display: block;
  height: 100%;
  background: var(--color-sulphur);
  transform-origin: left;
  animation: burn 14s cubic-bezier(0.1, 0.5, 0.3, 1) both;
}
.fuse.lit i,
.fuse.still i {
  animation: none;
}
.fuse.still:not(.lit) i {
  transform: scaleX(0.5);
}
@keyframes burn {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(0.94);
  }
}
.now {
  font-size: max(18px, calc(var(--u) * 3.2));
  font-weight: 700;
}
@container (max-width: 560px) {
  ul {
    grid-template-columns: 1fr;
  }
}
</style>
