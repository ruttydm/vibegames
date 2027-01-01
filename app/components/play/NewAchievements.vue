<script setup lang="ts">
import { achievement, artOf } from '~/utils/achievements'

/** What somebody just got, in one row: their labels and their names. It fits beside something else, and then it gets smaller. */
const props = defineProps<{ ids: string[] }>()
const all = computed(() => props.ids.flatMap(id => achievement(id) ?? []))
</script>

<template>
  <div v-if="all.length" class="new-achievements" role="status">
    <div>
      <img v-for="one in all.slice(0, 2)" :key="one.id" :src="artOf(one)" alt="" width="320" height="180">
      <p><span>{{ all.length > 1 ? `${all.length} new achievements` : 'New achievement' }}</span><b>{{ all.map(({ name }) => name).join(', ') }}</b></p>
    </div>
  </div>
</template>

<style scoped>
.new-achievements {
  container-type: inline-size;
  min-width: 0;
}
.new-achievements > div {
  display: flex;
  align-items: center;
  gap: 10px;
}
img {
  flex: none;
  width: 84px;
  height: 52px;
  object-fit: cover;
  border: 3px solid var(--color-paper);
}
p {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding-left: 4px;
  line-height: 1.15;
}
span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font: 500 17px/1.2 var(--font-label);
  color: var(--soft, var(--color-stage-dim));
}
b {
  display: -webkit-box;
  overflow: hidden;
  font-size: 17px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
@container (max-width: 350px) {
  img + img {
    display: none;
  }
  img {
    width: 56px;
  }
}
@container (max-width: 190px) {
  img {
    display: none;
  }
  p {
    padding-left: 0;
  }
}
</style>
