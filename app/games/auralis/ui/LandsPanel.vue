<script setup lang="ts">
import { beastsOf } from '../content/beasts'
import { CHARTS } from '../content/places'
import { ZONES } from '../content/zones'
import { useAuralis } from '../play'
import { opens } from '../rules'
import { useDesk } from './desk'

/** The nine lands, and the roads between them. */
const game = useAuralis(), desk = useDesk(), { hero } = game
const met = (zone: typeof ZONES[number]) => beastsOf(zone.id).filter(beast => hero.value.won[beast.id]).length
</script>

<template>
  <div class="col">
    <p class="dim">Every road starts at the edge of the map. You walk there first.</p>
    <button
      v-for="zone in ZONES.filter(one => CHARTS[one.id])" :key="zone.id" class="land" :class="{ here: zone.id === hero.zone, shut: hero.level < opens(zone.id) }" :disabled="zone.id === hero.zone || hero.level < opens(zone.id)"
      :style="{ backgroundImage: `linear-gradient(90deg, #17100bf2 20%, #17100b66 75%), url(/games/auralis/art/${zone.id === 'town' ? 'small/map-town' : `fields/${zone.id}-wide`}.webp)` }" @click="desk.travel(zone.id)"
    >
      <span class="grow"><b class="name">{{ zone.name }}</b><span class="small">{{ zone.id === 'town' ? zone.line : `Level ${zone.from} to ${zone.to}. ${zone.line}` }}</span></span>
      <span class="small end"><template v-if="zone.id === hero.zone">You are here</template><template v-else-if="hero.level < opens(zone.id)"><Icon name="mdi:lock" /> Level {{ opens(zone.id) }}</template><template v-else-if="zone.id !== 'town'">{{ met(zone) }} of 7 met</template></span>
    </button>
    <button v-if="hero.zone !== 'town' && hero.stock.homestone" class="b" @click="game.say({ do: 'home' }); desk.close()">Use a homestone: back in Hearthmere at once ({{ hero.stock.homestone }} left)</button>
  </div>
</template>

<style scoped>
.land {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 78px;
  padding: 10px 14px;
  text-align: left;
  border: 1.5px solid var(--rim);
  border-radius: 6px;
  background-size: cover;
  background-position: center 55%;
}
.land:hover:not(:disabled) {
  border-color: var(--bright);
}
.land.here {
  border-color: var(--gold);
}
.land.shut {
  filter: saturate(0.25) brightness(0.75);
}
.grow {
  flex: 1;
}
.name {
  display: block;
  font: 700 21px/1.1 Almendra, serif;
  margin-bottom: 2px;
}
.end {
  white-space: nowrap;
  font-weight: 700;
  text-shadow: 0 1px 3px #000, 0 0 5px #000;
}
</style>
