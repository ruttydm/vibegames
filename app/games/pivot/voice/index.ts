import { loadModel, vocabulary } from './local'
import { commandExpander } from './level'
import { resultStream, type Emit } from './results'
import type { Grammar, VoiceController, VoiceEvents, VoiceStatus } from './types'

export type * from './types'

export function createVoice(): VoiceController {
  const bus = new EventTarget()
  const emit: Emit = (key, detail) => bus.dispatchEvent(new CustomEvent(key, { detail }))
  let status: VoiceStatus = 'idle'
  let grammar: Grammar = { mode: 'command', commands: [] }
  let context: AudioContext | undefined
  let engine: ReturnType<typeof loadModel> | undefined
  let source: MediaStreamAudioSourceNode | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let attempts = 0
  let stable: ReturnType<typeof setTimeout> | undefined
  let disconnect: (() => void) | undefined

  function report(next: VoiceStatus, detail?: string) {
    status = next
    emit('status', { status, detail })
  }

  function release() {
    clearTimeout(retry)
    clearTimeout(stable)
    disconnect?.()
    disconnect = undefined
    source?.mediaStream.getTracks().forEach(t => t.stop())
    source = undefined
    void context?.close()
    context = undefined
    engine?.dispose()
    engine = undefined
    emit('level', { value: 0 })
  }

  function reconnect(detail: string) {
    release()
    if (attempts >= 3) {
      report('error', 'Voice unavailable. Click or tap to play.')
      return
    }
    retry = setTimeout(start, 250 * 2 ** attempts++)
    report('reconnecting', detail)
  }

  function listen() {
    disconnect?.()
    const mic = source
    const ctx = context
    if (!ctx || !mic || !engine) return
    const capture = new AudioWorkletNode(ctx, 'pivot-capture', { channelCount: 1, channelCountMode: 'explicit' })
    const results = resultStream(grammar, emit)
    const decoder = grammar.mode === 'command' && grammar.commands.length === 0
      ? undefined
      : new engine.model.KaldiRecognizer(ctx.sampleRate, vocabulary(grammar))
    const expand = decoder && grammar.mode === 'command' ? commandExpander() : undefined
    // The worker replies once per buffer, in order. Match its result to
    // the room level when that audio arrived, even if decoding lags.
    const foreground: boolean[] = []
    let active = true
    let level = 0
    let lastCapture = performance.now()
    let lastResponse = lastCapture
    // Even silence produces a partial every buffer. Check both sides in
    // case the capture worklet or the decoder worker stalls independently.
    const watchdog = setInterval(() => {
      const now = performance.now()
      if (now - lastCapture > 8000) reconnect('Audio capture stopped responding')
      else if (decoder && now - lastResponse > 8000) reconnect('Speech worker stopped responding')
    }, 2000)
    disconnect = () => {
      clearInterval(watchdog)
      active = false
      results.close()
      mic.disconnect(capture)
      capture.disconnect()
      capture.port.postMessage('stop')
      capture.port.close()
      decoder?.remove()
    }
    decoder?.on('partialresult', (message) => {
      if (message.event !== 'partialresult') return
      lastResponse = performance.now()
      results.update(message.result.partial, false, foreground.shift())
    })
    decoder?.on('result', (message) => {
      if (message.event !== 'result') return
      lastResponse = performance.now()
      results.update(message.result.text, true, foreground.shift())
    })
    decoder?.on('error', (message) => {
      if (active && message.event === 'error') reconnect(message.error)
    })
    capture.onprocessorerror = () => {
      if (active) reconnect('Audio capture interrupted')
    }
    capture.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      if (!active) return
      lastCapture = performance.now()
      let power = 0
      for (const sample of data) power += sample * sample
      const rms = Math.sqrt(power / data.length)
      level = Math.max(level * 0.83, Math.min(1, rms * 9))
      if (expand) foreground.push(expand(data, rms))
      decoder?.acceptWaveformFloat(data, ctx.sampleRate)
      emit('level', { value: level })
    }
    mic.connect(capture).connect(ctx.destination)
    report('listening', decoder ? 'On device' : 'Meter only')
  }

  async function start() {
    if (context) return
    if (!globalThis.navigator?.mediaDevices?.getUserMedia || !globalThis.AudioWorkletNode) {
      report('unsupported', 'Use Chrome on localhost or HTTPS')
      return
    }
    clearTimeout(retry)
    report('starting')
    let ctx: AudioContext
    try {
      ctx = new AudioContext({ sampleRate: 16000 })
      context = ctx
    } catch (error) {
      report('error', String(error))
      return
    }
    try {
      engine = loadModel()
      const [stream] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        }).then((stream) => {
          if (context !== ctx) stream.getTracks().forEach(t => t.stop())
          else source = ctx.createMediaStreamSource(stream)
          return stream
        }),
        ctx.resume(),
        ctx.audioWorklet.addModule('/games/pivot/capture.js'),
        engine.ready
      ])
      if (context !== ctx) return
      const track = stream.getAudioTracks()[0]
      if (track) {
        track.onended = () => {
          if (context === ctx) reconnect('Microphone disconnected')
        }
      }
      ctx.onstatechange = () => {
        if (context === ctx && ctx.state !== 'running') void ctx.resume()
      }
      listen()
      stable = setTimeout(() => { attempts = 0 }, 30_000)
    } catch (error) {
      if (context !== ctx) return
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        release()
        report('denied', error.message)
      } else {
        reconnect(String(error))
      }
    }
  }

  return {
    get status() {
      return status
    },
    on(key, fn) {
      const handler = (event: Event) => fn((event as CustomEvent<VoiceEvents[typeof key]>).detail)
      bus.addEventListener(key, handler)
      return () => bus.removeEventListener(key, handler)
    },
    start,
    stop() {
      attempts = 0
      release()
      report('idle')
    },
    setGrammar(next) {
      grammar = next
      if (status === 'listening') listen()
    }
  }
}
