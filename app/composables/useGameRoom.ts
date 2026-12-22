/** The socket behind a game's own rooms: JSON messages both ways and one clear problem when it fails. */
export function useGameRoom<T extends object>(path: string, receive: (message: T) => void) {
  const status = ref<'closed' | 'opening' | 'open'>('closed')
  const problem = ref('')
  /** The server's reason for turning us away. */
  const refused = ref('')
  let socket: WebSocket | undefined

  function send(message: object) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
  }

  function open(hello: object) {
    close()
    problem.value = refused.value = ''
    status.value = 'opening'
    const ws = socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`)
    ws.onopen = () => ws.send(JSON.stringify(hello))
    ws.onmessage = ({ data }) => {
      if (socket !== ws) return
      const message = JSON.parse(data) as T | { error: string }
      if ('error' in message) {
        close()
        refused.value = message.error
        problem.value = message.error === 'missing'
          ? 'There’s no open room with that code. It may have closed. Ask your friend for a new one.'
          : message.error === 'full' ? 'That room is full.' : 'The room didn’t open. Try again in a moment.'
        return
      }
      status.value = 'open'
      receive(message)
    }
    ws.onclose = () => {
      if (socket !== ws) return
      problem.value = status.value === 'open'
        ? 'The connection to the room was lost.'
        : 'We couldn’t reach the game server. Check your connection and try again.'
      status.value = 'closed'
      socket = undefined
    }
  }

  function close() {
    const ws = socket
    socket = undefined
    status.value = 'closed'
    ws?.close()
  }

  // After the game's own onBeforeUnmount, which may still want to say goodbye.
  onUnmounted(close)
  return { status, problem, refused, open, send, close }
}

/** Hand a room link to the phone's share sheet, or copy it. */
export function useInvite() {
  const copied = ref(false)
  async function invite(title: string, url: string) {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title, url })
      else {
        await navigator.clipboard.writeText(url)
        copied.value = true
        setTimeout(() => {
          copied.value = false
        }, 2500)
      }
    } catch {
      // Sharing was dismissed; the code is on screen.
    }
  }
  return { copied, invite }
}
