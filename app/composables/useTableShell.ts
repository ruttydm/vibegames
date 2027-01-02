import QRCode from 'qrcode'
import type { ComputedRef, ShallowRef } from 'vue'
import type { SongId } from '~/audio/songs'
import { PUBLIC } from '~/utils/matches'

interface TableLike {
  view: ShallowRef<{ code: string; tv?: boolean } | undefined>
  tv: ComputedRef<boolean>
  code: ComputedRef<string | undefined>
  create: (hello?: { tv?: boolean; solo?: boolean }) => void
  join: (code: string) => void
  resume: (code: string | undefined, other: () => void) => void
}

/** Shared entry, name prompt, QR ticket, and TV-quiet state for server-run table games. */
export function useTableShell(table: TableLike, options: { public?: boolean; beforeJoin?: () => void } = {}) {
  const route = useRoute()
  const { playerName, known, initPlayer, setPlayerName } = usePlayer()
  const { active, ticket } = useNight()

  /** With a TV in the room the phones stay quiet. */
  const loud = computed(() => !!table.view.value && (table.tv.value || !table.view.value.tv))
  const asking = ref(false)
  const name = ref('')
  const qr = ref('')
  const address = ref('')

  function enter() {
    setPlayerName(name.value)
    if (!table.code.value) return table.create()
    options.beforeJoin?.()
    table.join(table.code.value)
  }
  function begin() {
    if (route.query.tv === '1' && !table.code.value) return table.create({ tv: true })
    if (route.query.play === '1') return table.create({ solo: true })
    // Tonight's guests said who they are at the door, and a public match doesn't wait.
    if (active.value || known.value || (options.public && table.code.value === PUBLIC)) return enter()
    asking.value = true
  }

  onMounted(() => {
    initPlayer()
    name.value = playerName.value
    table.resume(table.code.value, begin)
  })

  const pass = computed(() => table.view.value && ticket(table.view.value.code))
  watch(() => pass.value?.path, async (path) => {
    if (!path) return
    address.value = location.origin + path
    qr.value = await QRCode.toDataURL(address.value, { width: 480, margin: 2 })
  })

  return { loud, asking, name, qr, address, pass, enter, begin }
}

/** Remember a player's best numeric score in localStorage, degrading silently when blocked. */
export function useBestScore(key: string) {
  const best = ref(0)
  const wasBest = ref(false)
  onMounted(() => {
    try {
      best.value = Number(localStorage.getItem(key)) || 0
    } catch {
      // Storage is blocked; the best score lasts as long as the page.
    }
  })
  function record(value: number) {
    wasBest.value = value > best.value
    if (!wasBest.value) return
    best.value = value
    try {
      localStorage.setItem(key, String(value))
    } catch {
      // Without storage it is forgotten.
    }
  }
  return { best, wasBest, record }
}

/** Drive a table game's background song and per-phase sound effects when the screen is loud. */
export function usePhaseAudio<P extends string>(
  source: () => readonly [on: boolean, phase: P | undefined, serial: number | undefined, paused: boolean],
  song: SongId,
  plays: (phase: P | undefined) => boolean,
  onPhase: (phase: P | undefined) => void
) {
  const { startSong, stopSong } = useAudio()
  watch(source, ([on, phase, serial, paused], before) => {
    if (!on || paused) return stopSong()
    if (serial === before?.[2] && !before?.[3]) return
    if (plays(phase)) void startSong(song)
    else stopSong()
    if (serial !== before?.[2]) onPhase(phase)
  })
}
