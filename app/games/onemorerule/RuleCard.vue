<script setup lang="ts">
import type { Laws, Type } from './moves'
import { CARDS, type CardId } from './rules'
import RuleMoves from './RuleMoves.vue'
import RulePiece from './RulePiece.vue'

/** One rule, printed as a label. */
const props = defineProps<{ id: CardId; number: number; laws: Laws }>()
const card = computed(() => CARDS[props.id])
const SHOWS: Partial<Record<CardId, Type[]>> = {
  crown: ['queen'], sidestep: ['pawn'], crooked: ['pawn'], sprint: ['king'], trade: ['rook', 'bishop'], trade2: ['knight', 'queen'], merry: ['rook', 'knight', 'bishop', 'queen']
}
const shows = computed(() => SHOWS[props.id] ?? (card.value.piece && props.id !== 'cow' ? [card.value.piece] : []))
</script>

<template>
  <div class="rule" :class="'shows' + shows.length">
    <p class="number">Rule {{ number }}</p>
    <div class="sign"><RulePiece v-if="card.piece" :type="card.piece" :side="id === 'cow' ? 2 : 0" /><Icon v-else :name="card.icon!" /></div>
    <h2>{{ card.title }}</h2>
    <p class="text">{{ card.text }}</p>
    <div v-if="shows.length" class="figures"><RuleMoves v-for="type in shows" :key="type" :type="type" :laws="laws" /></div>
    <slot />
  </div>
</template>

<style scoped>
.rule {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 4px 16px;
  align-items: center;
}
.number {
  grid-column: 2;
  align-self: end;
  font-weight: 700;
}
.sign {
  grid-area: 1 / 1 / 3 / 2;
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  font-size: 46px;
  background: #c9b1ff;
  border: 2px solid var(--color-ink);
  border-radius: 4px;
}
.sign .piece {
  width: 56px;
  height: 56px;
}
h2 {
  align-self: start;
  font-size: clamp(24px, 3.4cqmin, 40px);
}
.text,
.figures,
.rule > :deep(.foot) {
  grid-column: 1 / -1;
}
.text {
  margin-top: 8px;
  font-size: clamp(18px, 2.4cqmin, 26px);
  line-height: 1.35;
}
.figures {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 8px;
}
.shows1 .figures {
  grid-template-columns: minmax(0, 190px);
}
.shows4 .figures {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
/* A phone on its side: the pictures stand next to the words. */
@container (min-width: 600px) and (max-height: 440px) {
  .rule:not(.shows0) {
    grid-template-columns: 56px minmax(0, 1fr) 190px;
    grid-template-rows: auto auto 1fr auto;
  }
  .sign {
    width: 56px;
    height: 56px;
  }
  .sign .piece {
    width: 44px;
    height: 44px;
  }
  .rule:not(.shows0) .text,
  .rule:not(.shows0) > :deep(.foot) {
    grid-column: 1 / 3;
  }
  .text {
    align-self: start;
    line-height: 1.25;
  }
  .rule .figures {
    grid-area: 1 / 3 / 5 / 4;
    grid-template-columns: minmax(0, 1fr);
    align-self: center;
    margin-top: 0;
  }
  .shows2 .figures {
    grid-template-columns: 110px;
    justify-content: center;
  }
  .shows4 .figures {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
