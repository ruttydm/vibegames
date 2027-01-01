import { matcher } from './match'
import type { Grammar, VoiceEvents } from './types'

export type Emit = <K extends keyof VoiceEvents>(key: K, data: VoiceEvents[K]) => void

/** Vosk revises one partial until a final ends that utterance. */
export function resultStream(grammar: Grammar, emit: Emit) {
  const match = matcher(grammar)
  let active = true
  let fired = false
  let last = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    close() {
      active = false
      clearTimeout(timer)
    },
    update(transcript: string, final: boolean) {
      if (!active || (!final && transcript === last)) return
      clearTimeout(timer)
      last = final ? '' : transcript
      if (fired) {
        if (final) fired = false
        return
      }
      if (!transcript) return
      emit('hearing', { transcript: transcript.replaceAll('[unk]', '…') })
      if (!active) return
      const hit = match(transcript, final)
      if (hit) {
        const fire = () => {
          fired = !final
          emit('command', { id: hit.id, transcript })
        }
        if (hit.delay) timer = setTimeout(fire, hit.delay)
        else fire()
      } else if (final) {
        if (grammar.mode === 'dictation') emit('dictation', { text: transcript })
        else emit('unmatched', { transcript })
      }
    },
  }
}
