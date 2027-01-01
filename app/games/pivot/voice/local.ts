import { Model } from 'vosk-browser'
import type { Grammar } from './types'

// Alpha Cephei, vosk-model-small-en-us-0.15 (Apache 2.0, public/games/pivot/LICENSE-model.txt).
// Repacked from https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip
// as a tar.gz with the original top-level folder for vosk-browser.
export function loadModel() {
  const model = new Model(new URL('/games/pivot/en.tar.gz', location.href).href, -1)
  const ready = new Promise<void>((resolve, reject) => {
    model.on('load', (event) => {
      if (event.event === 'load' && event.result) resolve()
      else reject(new Error('Could not load English speech model'))
    })
    model.on('error', (event) => {
      if (event.event === 'error') reject(new Error(event.error))
    })
  })
  return { model, ready }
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
