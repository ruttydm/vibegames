<script setup lang="ts">
import type { Game } from '~/catalog'
import { gameMarkdownPath } from '~/guides/render'
import type { GameGuide } from '~/guides/types'

const props = defineProps<{
  game: Game
  guide?: GameGuide | null
}>()

const markdownPath = computed(() => gameMarkdownPath(props.game))
</script>

<template>
  <section v-if="guide" class="guide" data-on="sheet" aria-label="Game guide">
    <div class="wrap">
      <div class="overview">
        <h2>What {{ game.title }} is</h2>
        <p v-for="(paragraph, index) in guide.about" :key="index">{{ paragraph }}</p>
      </div>

      <div class="block">
        <h2>Walkthrough</h2>
        <ol class="steps">
          <li v-for="(step, index) in guide.steps" :key="step.title" :class="['step', { 'with-shot': !!step.shot }]">
            <div class="step-copy">
              <span class="num" aria-hidden="true">{{ index + 1 }}</span>
              <div>
                <h3>{{ step.title }}</h3>
                <p>{{ step.body }}</p>
              </div>
            </div>
            <figure v-if="step.shot" class="shot">
              <img
                :src="`/games/${game.slug}/${step.shot.src}`"
                :width="step.shot.width"
                :height="step.shot.height"
                :alt="step.shot.alt"
                loading="lazy"
                decoding="async"
              >
              <figcaption>{{ step.shot.caption }}</figcaption>
            </figure>
          </li>
        </ol>
      </div>

      <div class="block pairs">
        <div>
          <h2>What beginners get wrong</h2>
          <ul class="mistakes">
            <li v-for="mistake in guide.mistakes" :key="mistake">{{ mistake }}</li>
          </ul>
        </div>
        <div>
          <h2>Playing with others</h2>
          <p v-for="(paragraph, index) in guide.together" :key="index" class="para">{{ paragraph }}</p>
        </div>
      </div>

      <div v-if="guide.agents" class="block agents" data-on="sheet">
        <h2>{{ guide.agents.heading }}</h2>
        <p class="para">{{ guide.agents.intro }}</p>
        <dl class="agent-list">
          <div v-for="item in guide.agents.items" :key="item.label">
            <dt>{{ item.label }}</dt>
            <dd>
              <p>{{ item.detail }}</p>
              <code v-if="item.code">{{ item.code }}</code>
            </dd>
          </div>
        </dl>
      </div>

      <div class="block">
        <h2>Common questions</h2>
        <div class="faq">
          <article v-for="item in guide.faq" :key="item.question">
            <h3>{{ item.question }}</h3>
            <p>{{ item.answer }}</p>
          </article>
        </div>
      </div>

      <p class="plain">
        For AI agents and scripts:
        <a :href="markdownPath" class="link">read this page as Markdown</a>
        <span aria-hidden="true"> · </span>
        <a href="/llms.txt" class="link">all games (llms.txt)</a>
      </p>
    </div>
  </section>

  <section v-else class="guide stub" data-on="sheet">
    <div class="wrap">
      <p class="plain">
        For AI agents and scripts:
        <a :href="markdownPath" class="link">read this page as Markdown</a>
        <span aria-hidden="true"> · </span>
        <a href="/llms.txt" class="link">all games (llms.txt)</a>
      </p>
    </div>
  </section>
</template>

<style scoped>
.guide {
  background: var(--sheet);
  color: var(--on);
  padding-block: 56px 64px;
  margin-bottom: 56px;
}
.guide.stub {
  padding-block: 24px 28px;
  margin-bottom: 48px;
}
.guide.stub .plain {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
}
.block {
  margin-top: 56px;
}
h2 {
  font-size: clamp(26px, 2.4vw, 36px);
  margin-bottom: 20px;
}
h3 {
  font-size: clamp(20px, 1.7vw, 24px);
  margin-bottom: 10px;
}
.overview p,
.para {
  max-width: 66ch;
}
.overview p + p,
.para + .para {
  margin-top: 14px;
}
.steps {
  display: grid;
  gap: 0;
}
.step {
  padding-block: 28px;
  border-top: 2px solid var(--line, var(--on));
}
.step:last-child {
  border-bottom: 2px solid var(--line, var(--on));
}
.step.with-shot {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.15fr);
  align-items: start;
  gap: 24px clamp(24px, 4vw, 56px);
}
.step-copy {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
.step-copy p {
  max-width: 58ch;
}
.num {
  font: 400 32px/1 var(--font-display);
  color: var(--accent);
}
.shot img {
  display: block;
  width: 100%;
  height: auto;
  border: 2px solid var(--line, var(--on));
  border-radius: 12px;
  background: var(--color-stage);
}
.shot figcaption {
  margin-top: 10px;
  font-size: 16px;
  line-height: 1.4;
  color: var(--faint);
}
.pairs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 40px clamp(32px, 6vw, 88px);
}
.mistakes {
  display: grid;
  gap: 0;
}
.mistakes li {
  position: relative;
  padding: 12px 0 12px 22px;
  border-top: 2px solid var(--line, var(--on));
  max-width: 60ch;
}
.mistakes li:last-child {
  border-bottom: 2px solid var(--line, var(--on));
}
.mistakes li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 22px;
  width: 8px;
  height: 8px;
  background: var(--accent);
  border-radius: 2px;
}
.agents {
  background: var(--shelf);
  border: 2px solid var(--line, var(--on));
  border-radius: 12px;
  padding: clamp(20px, 3vw, 32px);
}
.agent-list {
  margin-top: 20px;
}
.agent-list > div {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 12px 24px;
  padding-block: 14px;
  border-top: 2px solid var(--line, var(--on));
}
.agent-list > div:last-child {
  border-bottom: 2px solid var(--line, var(--on));
}
.agent-list dt {
  font-weight: 700;
}
.agent-list code {
  display: inline-block;
  margin-top: 8px;
  padding: 6px 10px;
  font: 600 16px/1.35 ui-monospace, monospace;
  background: var(--field);
  color: var(--field-on);
  border: 2px solid var(--line, var(--on));
  border-radius: 8px;
  overflow-wrap: anywhere;
}
.faq {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 28px clamp(28px, 5vw, 72px);
}
.faq article {
  padding-top: 16px;
  border-top: 2px solid var(--line, var(--on));
}
.faq p {
  max-width: 56ch;
}
.plain {
  margin-top: 48px;
  padding-top: 20px;
  border-top: 2px solid var(--line, var(--on));
  font-size: 16px;
  color: var(--faint);
}
.plain a {
  color: var(--on);
  font-weight: 700;
}
@media (max-width: 960px) {
  .step.with-shot,
  .pairs,
  .faq {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 600px) {
  .guide {
    padding-block: 40px 48px;
  }
  .step-copy {
    grid-template-columns: 32px minmax(0, 1fr);
    gap: 10px;
  }
  .num {
    font-size: 26px;
  }
  .agent-list > div {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
}
</style>
