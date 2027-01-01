import type { Grammar } from './types'

function normalize(text: string) {
  return text.toLowerCase()
    .replace(/\bs(?:h|hi)?\*+(?:t)?/g, 'shit')
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

const variants: Record<string, string[]> = {
  'ship it': ['shit', 'shit it', 'shipit', 'chip it', 'shippit'],
  'ice cream': ['icecream'],
  'volcanos': ['volcanoes', 'volcano'],
  'grandmas': ['grandma', 'grand mothers', 'grandmothers'],
  'undo': ['un do'],
}

const shout: Record<string, string[]> = {
  'prove it': ['prove', 'proof', 'proof it', 'prove that', 'proven', 'move it', 'pro it', 'approve it'],
  'pivot': ['piv', 'pivit', 'pivet', 'pivots', 'pivotal', 'give it', 'pippet', 'piv it'],
}

const filler = /^(?:(?:uh+|um+|okay|ok|hey|please|alright) )+/
const pick = /^(?:lets |i want to |i wanna |we want to |ill |well )?(?:attack|take|pick|choose|go for|go with|target|launch on|go to) (?:the )?/

export function matcher(grammar: Grammar) {
  const commands = grammar.commands.map(command => {
    const key = normalize(command.say)
    const market = command.id.startsWith('market:')
    const phrases = [key, ...(command.aliases ?? []).map(normalize), ...(variants[key] ?? [])]
    if (market && key.endsWith('s')) phrases.push(key.slice(0, -1))
    return { key, market, phrases: phrases.filter(Boolean), id: command.id }
  })
  return (transcript: string, final: boolean) => {
    const input = normalize(transcript)
    // Only the two countdown actions can interrupt a longer utterance.
    if (grammar.mode === 'command' && grammar.urgent) {
      for (const { id, key, phrases } of commands) {
        if (shout[key] && [...phrases, ...shout[key]].some(p => (' ' + input + ' ').includes(' ' + p + ' '))) {
          return { id, delay: 0 }
        }
      }
    }
    const text = input.replace(filler, '').replace(/ please$/, '')
    for (const { key, market, phrases, id } of commands) {
      const phrase = market ? text.replace(pick, '') : text
      if (!phrases.includes(phrase)) continue
      // Only accelerate strong, distinctive phrases. Short conversational
      // aliases and potential startup names need the entire utterance.
      if (final) return { id, delay: 0 }
      if (grammar.mode === 'command' && (phrase === 'push' || (key === 'ship it' && phrase === key))) {
        return { id, delay: 260 }
      }
    }
  }
}
