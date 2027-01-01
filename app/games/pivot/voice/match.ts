import type { Grammar } from './types'

function normalize(text: string) {
  return text.toLowerCase()
    .replace(/\bs(?:h|hi)?\*+(?:t)?/g, 'shit')
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

const variants: Record<string, string[]> = {
  'ship it': ['ship this', 'shit', 'shit it', 'shipit', 'chip it', 'shippit'],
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

// Look only near the move. A question earlier in a continuous transcript
// shouldn't block a later shout. Allow room for Vosk's unknown tokens.
const discussion = /\b(?:dont|not|never|should|shouldnt|would|could|can|want|think|say|said|or) (?:\w+ ){0,3}$/

export function matcher(grammar: Grammar) {
  const commands = grammar.commands.map(command => {
    const key = normalize(command.say)
    const market = command.id.startsWith('market:')
    const phrases = [key, ...(command.aliases ?? []).map(normalize), ...(variants[key] ?? [])]
    if (market && key.endsWith('s')) phrases.push(key.slice(0, -1))
    const shouts = grammar.mode === 'command' && grammar.urgent ? shout[key] : undefined
    const spot = market || key === 'push' || key === 'ship it' ? [key] : []
    if (shouts) spot.push(...phrases, ...shouts)
    return { market, phrases: phrases.filter(Boolean), spot, urgent: !!shouts, id: command.id }
  })
  return (transcript: string, final: boolean) => {
    const input = normalize(transcript)
    const text = input.replace(filler, '').replace(/ please$/, '')
    // Conversational aliases, menus and startup names still need a final.
    if (final) {
      const exact = commands.find(c => c.phrases.includes(c.market ? text.replace(pick, '') : text))
      if (exact) return { id: exact.id, delay: 0 }
    }
    if (grammar.mode === 'dictation') return

    const padded = ' ' + input + ' '
    let hit: { id: string; delay: number } | undefined
    for (const { id, spot, market, urgent } of commands) {
      for (const phrase of spot) {
        const at = padded.lastIndexOf(' ' + phrase + ' ')
        if (at < 0) continue
        const before = input.slice(0, at)
        const after = input.slice(at + phrase.length + 1)
        // Don't choose between competing moves in a single breath.
        if (hit && hit.id !== id) return
        if (discussion.test(before) && !(market && before.replace(pick, '') === '')) return
        if (/^(?:it )?or\b/.test(after)) return
        // Vosk often revises a guess every ~240 ms. Keep clear moves fast,
        // but allow another revision for a noisy "push" or a market choice.
        let delay = 280
        if (market) delay = phrase.includes(' ') ? 400 : 760
        else if (phrase === 'push' && input !== 'push') delay = 520
        // A fleeting "prove" is common in chatter. The full shout can
        // still interrupt immediately while the countdown runs.
        hit = { id, delay: final || (urgent && phrase !== 'prove') ? 0 : delay }
        break
      }
    }
    return hit
  }
}
