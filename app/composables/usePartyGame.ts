import type { Action, Command, Show, Update } from '~/games/party/protocol'

export function usePartyGame(code: string, host: boolean) {
  const evening = useNight()
  const show = shallowRef<Show>()
  const id = ref('')
  const mine = ref<string>()
  const cheers = ref<{ key: number; emoji: string; x: number }[]>([])
  let sequence = 0
  const status = ref('Connecting…')
  const error = ref('')
  const clock = ref(Date.now())
  const me = computed(() => show.value?.guests.find((g) => g.id === id.value))
  const leaders = computed(() => [...(show.value?.guests || [])].sort((a, b) => b.score - a.score))
  const remaining = computed(() => Math.max(0, show.value?.paused ?? (show.value?.end || 0) - clock.value))
  const key = (room: string) => 'fever-' + room + (host ? '-tv' : '-player')
  let offset = 0
  let ws: WebSocket | undefined
  let retry: ReturnType<typeof setTimeout>
  let timer: ReturnType<typeof setInterval>
  let ticket = ''
  let pending: Command | undefined
  let active = true
  function send(command: Command) {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(command))
  }
  function act(type: Action, value?: string) {
    send({ type, value, serial: show.value?.serial })
  }
  function join(name: string, face: string) {
    error.value = ''
    pending = { type: 'join', code, name, face }
    send(pending)
  }
  function connect() {
    if (!active) return
    const socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/_party',
    )
    ws = socket
    socket.onopen = () => {
      status.value = ''
      if (ticket) send({ type: 'resume', code, ticket })
      else if (pending) send(pending)
      else if (host) error.value = 'Open the original TV tab or host a new show.'
    }
    socket.onmessage = (event) => {
      const data: Update = JSON.parse(event.data)
      if (data.reaction) {
        const key = sequence++
        cheers.value.push({ key, emoji: data.reaction, x: 5 + Math.random() * 83 })
        setTimeout(() => {
          cheers.value = cheers.value.filter((c) => c.key !== key)
        }, 2100)
        return
      }
      if (data.left) {
        active = false
        socket.close()
        sessionStorage.removeItem(key(code))
        navigateTo(evening.active.value ? evening.home.value : '/party')
      }
      if (data.error) {
        error.value = data.error
        pending = undefined
        ticket = ''
        sessionStorage.removeItem(key(code))
        show.value = undefined
      }
      if (data.ticket) ticket = data.ticket
      if (data.show) {
        pending = undefined
        error.value = ''
        sessionStorage.setItem(key(data.show.code), ticket)
        offset = data.now! - Date.now()
        clock.value = Date.now() + offset
        show.value = data.show
        id.value = data.id!
        mine.value = data.mine
      }
    }
    socket.onclose = () => {
      if (!active) return
      status.value = 'Reconnecting…'
      retry = setTimeout(connect, 1400)
    }
  }
  function wake() {
    if (ws?.readyState === WebSocket.CLOSED) {
      clearTimeout(retry)
      connect()
    }
  }
  onMounted(() => {
    ticket = sessionStorage.getItem(key(code)) || ''
    connect()
    window.addEventListener('pageshow', wake)
    timer = setInterval(() => {
      clock.value = Date.now() + offset
    }, 100)
  })
  onBeforeUnmount(() => {
    active = false
    ws?.close()
    clearTimeout(retry)
    clearInterval(timer)
    window.removeEventListener('pageshow', wake)
  })
  return { show, cheers, me, leaders, clock, remaining, status, error, mine, join, act }
}
