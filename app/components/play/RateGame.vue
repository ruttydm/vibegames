<script setup lang="ts">
import { gameBySlug } from '~/catalog'
import { LONGEST } from '~/utils/ratings'

/**
 * "How was Snake?" and five stars, for a result. One tap saves; a few words are up to you.
 * It keeps its height whatever you do, so nothing around it moves, and it stays away from a shared TV.
 * `slim` is one row, for somebody who is out and may still be watching: the words open below it, and close again.
 */
const props = defineProps<{ /** Another game than the one of this page */ game?: string; center?: boolean; slim?: boolean }>()
const route = useRoute()
const slug = props.game ?? String(route.params.slug)
// "How was Escargo?", not "How was Escargo!?"
const title = gameBySlug(slug)?.title.replace(/!$/, '')
const { open, stars, rate } = useRatings()
const shared = computed(() => route.query.tv === '1' && route.query.play !== '1')

const own = ref(stars(slug))
const over = ref(0)
const step = ref<'ask' | 'tell' | 'told'>('ask')
const words = ref('')
const problem = ref('')
const field = ref<HTMLInputElement>()
const line = computed(() => step.value === 'told' ? 'Thanks, that helps!' : own.value ? props.slim ? 'Your stars' : `Your stars for ${title}` : `How was ${title}?`)

async function tap(star: number, event: MouseEvent) {
  own.value = star
  over.value = 0
  problem.value = ''
  step.value = 'tell'
  void rate(slug, star)
  // By keyboard you go on to the words. After a click or tap the game gets its keys back, and no phone keyboard jumps up.
  if (event.detail) (event.currentTarget as HTMLElement).blur()
  else {
    await nextTick()
    field.value?.focus()
  }
}
async function send() {
  const text = words.value.trim()
  if (!text) return
  problem.value = ''
  field.value?.blur()
  if (await rate(slug, own.value, text)) {
    step.value = 'told'
    words.value = ''
  } else problem.value = 'That didn’t get through. Try again in a minute.'
}
</script>

<template>
  <!-- Games listen to the whole window; what you type here is not for them. -->
  <section v-if="open && !shared && title" class="rate" :class="{ center, slim }" :aria-label="`Rate ${title}`" @keydown.stop @keyup.stop>
    <p v-if="slim" class="top" role="status">{{ line }}</p>
    <form v-if="step === 'tell'" class="top" @submit.prevent="send">
      <input ref="field" v-model="words" class="text-field" :maxlength="LONGEST" autocomplete="off" enterkeyhint="send" placeholder="What would make it better?" aria-label="What would make it better?" :aria-describedby="`rate-${slug}`" @keydown.esc="field?.blur()">
      <button class="send" :disabled="!words.trim()" aria-label="Send"><Icon name="mdi:send" /></button>
      <button v-if="slim" type="button" class="send shut" aria-label="No thanks" @click="step = 'ask'"><Icon name="mdi:close" /></button>
    </form>
    <p v-else-if="!slim" class="top" role="status">{{ line }}</p>
    <div class="stars" role="group" :aria-label="`Stars for ${title}`" @pointerleave="over = 0">
      <button v-for="star in 5" :key="star" type="button" :class="{ lit: star <= (over || own) }" :aria-label="star === 1 ? '1 star' : `${star} stars`" :aria-pressed="star === own" @pointerenter="over = $event.pointerType === 'mouse' ? star : 0" @click="tap(star, $event)">
        <Icon :name="star <= (over || own) ? 'mdi:star' : 'mdi:star-outline'" />
      </button>
    </div>
    <p v-if="!slim || step === 'tell'" :id="`rate-${slug}`" class="hint" :role="problem ? 'alert' : undefined">{{ problem || (step === 'tell' ? 'Saved. Please leave out names and personal things.' : '') }}</p>
  </section>
</template>

<style scoped>
.rate {
  display: grid;
  grid-template: 44px 48px 20px / minmax(0, 340px);
  justify-content: start;
  align-items: center;
  margin-top: 14px;
  text-align: left;
  color: var(--on);
}
.rate.center {
  justify-content: center;
  text-align: center;
}
.rate form.top {
  display: flex;
  gap: 6px;
}
.rate .top {
  font-size: 18px;
  line-height: 1.15;
  font-weight: 700;
}
.text-field {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  padding: 4px 12px;
  font-size: 16px;
  font-weight: 500;
}
.send {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  font-size: 24px;
  border: 2px solid var(--on);
  border-radius: 4px;
}
.send:disabled {
  opacity: 0.45;
}
.send:not(:disabled):hover {
  background: var(--on);
  color: var(--off);
}
.stars {
  display: flex;
  /* The stars line up, not the space around them. */
  margin-left: -6px;
}
.center .stars {
  justify-content: center;
  margin-left: 0;
}
.stars button {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  font-size: 36px;
}
.rate .hint {
  font-family: var(--font-label);
  font-size: 16px;
  line-height: 20px;
  white-space: nowrap;
}
/* One row: the question and the stars. The rest comes below, so nothing that was there moves. */
.rate.slim {
  grid-template: 48px / minmax(0, 1fr) auto;
  gap: 0 8px;
  width: 390px;
  max-width: 100%;
  margin-top: 0;
}
.slim p.top {
  grid-area: 1 / 1;
  font-size: 16px;
  text-align: left;
}
.slim .stars {
  grid-area: 1 / 2;
}
.slim .stars button {
  width: 44px;
  height: 44px;
  font-size: 32px;
}
.slim form.top {
  grid-area: 2 / 1 / 3 / 3;
}
.slim .hint {
  grid-area: 3 / 1 / 4 / 3;
  padding-bottom: 4px;
}
.shut {
  border-color: transparent;
}
/* A dark ground sets --star to sulphur. */
.stars .lit {
  color: var(--star, currentColor);
}
/* A phone on its side: less air, and one row where there is the width. */
@media (max-height: 480px) and (min-width: 560px) {
  .rate:not(.slim) {
    grid-template-rows: 44px 44px 18px;
    margin-top: 4px;
  }
  .rate.center {
    grid-template: 44px 18px / 240px auto;
    column-gap: 12px;
  }
  .center p.top {
    text-align: right;
  }
  .stars button {
    width: 44px;
    height: 44px;
    font-size: 32px;
  }
  .rate .hint {
    line-height: 18px;
  }
  .center .hint {
    grid-column: 1 / -1;
  }
}
</style>
