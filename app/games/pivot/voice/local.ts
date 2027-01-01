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

// Vosk treats these as a vocabulary with phrase probabilities. Include
// alternatives to valid moves so chatter isn't forced into the active list.
export function vocabulary(grammar: Grammar) {
  if (grammar.mode === 'dictation') return undefined
  return JSON.stringify([...new Set([
    '[unk]', 'push', 'ship it', 'prove it', 'pivot', 'undo', 'again', 'more', 'hit me',
    'bank', 'stop', 'help', 'pause', 'new game', 'yes', 'no', 'start',
    'uh um okay hey please alright', 'i want to choose pick take', 'go for', 'go with',
    'lets attack', 'do not', 'don\'t', 'should we', 'what do you think', 'or the and',
    'volcanoes', 'grandma', 'grandmas', 'ice cream',
    ...grammar.commands.flatMap(c => [c.say, ...(c.aliases ?? [])]).map(s => s.toLowerCase().replace(/[!?.]/g, ''))
  ])])
}
