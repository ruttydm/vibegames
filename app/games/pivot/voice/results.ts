import { matcher } from './match'
import type { Grammar, VoiceEvents } from './types'

export type Emit = <K extends keyof VoiceEvents>(key: K, data: VoiceEvents[K]) => void

/** Vosk revises one partial until a final ends that utterance. */
export function resultStream(grammar: Grammar, emit: Emit) {
  const match = matcher(grammar)
  let active = true
  let fired = false
  let last = ''
  let pending: { id: string; timer: ReturnType<typeof setTimeout> } | undefined

  function cancel() {
    clearTimeout(pending?.timer)
    pending = undefined
  }

  return {
    close() {
      active = false
      cancel()
    },
    update(transcript: string, final: boolean, foreground = true) {
      if (!active || (!final && transcript === last)) return
      last = final ? '' : transcript
      if (fired) {
        if (final) fired = false
        return
      }
      if (!foreground) {
        cancel()
        return
      }
      if (transcript) emit('hearing', { transcript: transcript.replaceAll('[unk]', '…') })
      if (!active) return
      const hit = transcript ? match(transcript, final) : undefined
      // More words around the same move don't restart its stability timer.
      // A revision that removes or changes it cancels the pending move.
      if (hit?.delay && pending?.id === hit.id) return
      cancel()
      if (hit) {
        const fire = () => {
          pending = undefined
          fired = !final
          emit('command', { id: hit.id, transcript: final ? transcript : last })
        }
        if (hit.delay) pending = { id: hit.id, timer: setTimeout(fire, hit.delay) }
        else fire()
      } else if (final && transcript) {
        if (grammar.mode === 'dictation') emit('dictation', { text: transcript })
        else emit('unmatched', { transcript })
      }
    },
  }
}
