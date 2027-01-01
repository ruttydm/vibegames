// One node per grammar. A retired node's queued buffers must never enter
// the next recognizer. The output stays silent (no microphone feedback).
class Capture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.port.onmessage = () => { this.stopped = true }
  }

  buffer = new Float32Array(512)
  offset = 0

  process(inputs) {
    if (this.stopped) return false
    const channel = inputs[0][0]
    if (!channel) return true
    for (const sample of channel) {
      this.buffer[this.offset++] = sample
      if (this.offset === this.buffer.length) {
        this.port.postMessage(this.buffer, [this.buffer.buffer])
        this.buffer = new Float32Array(512)
        this.offset = 0
      }
    }
    return true
  }
}
registerProcessor('pivot-capture', Capture)
