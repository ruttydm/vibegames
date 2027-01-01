import { Model } from 'vosk-browser'
import type { Grammar } from './types'

// Alpha Cephei, vosk-model-small-en-us-0.15 (Apache 2.0, public/games/pivot/LICENSE-model.txt).
// Repacked from https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
// as a tar.gz with the original top-level folder for vosk-browser.
export function loadModel() {
  const model = new Model(new URL('/games/pivot/en.tar.gz', location.href).href, -1)
  // vosk-browser 0.0.8's public terminate() posts a message that dereferences
  // an uninitialized model on load failure. Stop its dedicated worker directly.
  const worker = (model as unknown as { worker: Worker }).worker
  let timeout: ReturnType<typeof setTimeout>
  let cancel: () => void
  const ready = new Promise<void>((resolve, reject) => {
    cancel = () => reject(new Error('Speech model stopped'))
    timeout = setTimeout(() => reject(new Error('Speech model timed out')), 60_000)
    worker.addEventListener('error', cancel, { once: true })
    model.on('load', (event) => {
      if (event.event === 'load' && event.result) resolve()
      else reject(new Error('Could not load English speech model'))
    })
    model.on('error', (event) => {
      if (event.event === 'error') reject(new Error(event.error))
    })
  }).finally(() => clearTimeout(timeout))
  // Also handle synchronous setup failures before start() can await ready.
  void ready.catch(() => {})
  function dispose() {
    cancel()
    worker.terminate()
  }
  return { model, ready, dispose }
}

// Keep words that distinguish a suggestion or a veto from an actual move.
// [unk] lets the decoder reject speech outside the active vocabulary.
const chatter = [
  '[unk]', 'don\'t', 'do not', 'should i', 'should we', 'do you want', 'what do you think',
  'or', 'and', 'the', 'i', 'it', 'okay', 'hey', 'please', 'no', 'uh', 'we', 'just', 'you',
  'can', 'now', 'that', 'is', 'here', 'to', 'go', 'for', 'in', 'on', 'so', 'they', 'have',
  'this', 'yes', 'me', 'take it', 'get it', 'back'
]

export function vocabulary(grammar: Grammar) {
  if (grammar.mode === 'dictation') return undefined
  const phrases = new Set(chatter)
  const focus: string[] = []
  for (const command of grammar.commands) {
    const key = command.say.toLowerCase().replace(/[!?.]/g, '')
    phrases.add(key)
    for (const alias of command.aliases ?? []) phrases.add(alias.toLowerCase())
    if (command.id.startsWith('market:')) {
      for (const prefix of ['pick', 'choose', 'take', 'attack', 'go with', 'lets attack', 'i want to']) phrases.add(prefix)
      if (key.endsWith('s')) phrases.add(key.slice(0, -1))
      if (key === 'volcanos') phrases.add('volcanoes')
      focus.push(key)
    } else if (command.id === 'push') {
      focus.push(key, 'push it')
    } else if (command.id === 'ship' || command.id === 'prove' || command.id === 'pivot') {
      focus.push(key)
    }
  }
  // Vosk counts bigrams. Weight the printed moves over conversational
  // aliases, including when unrelated speech runs into either side.
  return JSON.stringify([...phrases, ...focus.flatMap(p => [p, p, p, p, `[unk] ${p}`, `${p} [unk]`])])
}
