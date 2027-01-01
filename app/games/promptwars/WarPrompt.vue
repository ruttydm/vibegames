<script setup lang="ts">
import { agentPrompt, mcpPrompt } from './room'

/** The one thing a player copies into an agent: who it is, how to get in, and the key. */
const props = defineProps<{ token: string; /** Nothing but the button */ plain?: boolean }>()
const way = ref<'cli' | 'mcp'>('cli')
const copied = ref('')
const read = ref(false)
const box = ref<HTMLTextAreaElement>()
const origin = location.origin
const text = computed(() => way.value === 'cli' ? agentPrompt(origin, props.token) : mcpPrompt(props.token))
const servers = [
  ['Claude Code', `claude mcp add --transport http prompt-wars ${origin}/mcp`],
  ['Codex', `codex mcp add prompt-wars --url ${origin}/mcp`]
] as const

async function copy(words: string, what: string) {
  try {
    await navigator.clipboard.writeText(words)
    copied.value = what
    setTimeout(() => {
      if (copied.value === what) copied.value = ''
    }, 3000)
  } catch {
    // No clipboard: show the words, selected, so that one key copies them.
    read.value = true
    await nextTick()
    box.value?.focus()
    box.value?.select()
  }
}
</script>

<template>
  <div class="prompt">
    <div class="ways" role="group" aria-label="How your agent connects">
      <button :aria-pressed="way === 'cli'" @click="way = 'cli'"><b>Command line</b> Claude Code, Codex, Cursor and others. Nothing to install.</button>
      <button :aria-pressed="way === 'mcp'" @click="way = 'mcp'"><b>MCP</b> Apps without a shell. Add a server once.</button>
    </div>
    <ol v-if="way === 'mcp'">
      <li v-for="[name, line] in servers" :key="name">
        <span>{{ name }}</span><code>{{ line }}</code>
        <button :aria-label="`Copy the line for ${name}`" @click="copy(line, name)"><Icon :name="copied === name ? 'mdi:check' : 'mdi:content-copy'" /></button>
      </li>
      <li>
        <span>Others</span><code>{{ origin }}/mcp</code>
        <button aria-label="Copy the address" @click="copy(`${origin}/mcp`, 'url')"><Icon :name="copied === 'url' ? 'mdi:check' : 'mdi:content-copy'" /></button>
      </li>
    </ol>
    <div class="go">
      <Button size="lg" :icon="copied === 'prompt' ? 'mdi:check' : 'mdi:content-copy'" @click="copy(text, 'prompt')">{{ copied === 'prompt' ? 'Copied. Paste it into your agent' : 'Copy the prompt' }}</Button>
      <button class="link" :aria-expanded="read" @click="read = !read">{{ read ? 'Hide it' : 'Read it first' }}</button>
    </div>
    <textarea v-if="read" ref="box" readonly rows="9" :value="text" aria-label="The prompt for your agent" />
    <p v-if="!plain" class="dim">It holds the key to your army, so keep it to yourself.</p>
  </div>
</template>

<style scoped>
.ways {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.ways button {
  padding: 10px 12px;
  text-align: left;
  font-size: 16px;
  line-height: 1.3;
  color: var(--color-stage-dim);
  border: 2px solid var(--color-stage-line);
  border-radius: 4px;
}
.ways b {
  display: block;
  color: var(--color-stage-text);
}
.ways button[aria-pressed='true'] {
  border-color: var(--color-sulphur);
  background: var(--color-stage-panel);
}
ol {
  margin-top: 12px;
}
li {
  display: grid;
  grid-template-columns: 100px 1fr 44px;
  align-items: center;
  gap: 8px;
  border-top: 1px solid var(--color-stage-line);
}
code {
  font-size: 14px;
  overflow-wrap: anywhere;
  user-select: all;
}
li button {
  display: grid;
  place-items: center;
  height: 44px;
  font-size: 22px;
}
li button:hover {
  color: var(--color-sulphur);
}
.go {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 22px;
  margin-top: 16px;
}
.go .link {
  min-height: 44px;
}
textarea {
  width: 100%;
  margin-top: 12px;
  padding: 12px;
  font: 400 14px/1.45 ui-monospace, monospace;
  color: var(--color-stage-text);
  background: var(--color-stage);
  border: 1px solid var(--color-stage-line);
  border-radius: 4px;
  resize: vertical;
}
.dim {
  margin-top: 10px;
  color: var(--color-stage-dim);
}
@container (max-width: 560px) {
  li {
    grid-template-columns: 1fr 44px;
  }
  li span {
    grid-column: 1 / -1;
    margin-bottom: -8px;
    padding-top: 6px;
  }
}
</style>
