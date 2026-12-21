import { HZ, World, type State, type Strain, type Brush, type Settings, type Start } from './engine'
export type Request =
  | { op: 'start'; options: Start; online?: boolean }
  | { op: 'restore'; state: State }
  | { op: 'speed'; speed: number }
  | { op: 'paint'; brush: Brush }
  | { op: 'settings'; settings: Settings }
  | { op: 'select'; id: number; follow: boolean }
  | { op: 'steps'; steps: number; brushes: Brush[] }
  | { op: 'step' }
type Update = Omit<Strain, 'dna'>
export type Frame = {
  state: State
  updates: Update[]
  signals: number[]
  selected: number
  reset: boolean
  speed: number
}
let world: World | undefined
let speed = 1,
  online = false,
  follow = false,
  previous = performance.now(),
  carry = 0,
  rendered = 0,
  lastSent = 0
let populations: number[] = []
const scope = self as unknown as DedicatedWorkerGlobalScope
function publish(reset = false) {
  if (!world) return
  const { s } = world
  if (reset) {
    lastSent = 0
    populations = []
  }
  // Ancestry and genomes only cross the worker boundary on creation or change.
  const strains = s.strains.slice(populations.length)
  const updates: Update[] = []
  for (const v of s.strains) {
    const old = populations[v.id]
    if (v.pop === 0 && old === 0) continue
    if (old !== undefined) {
      const { dna: _dna, ...record } = v
      updates.push(record)
    }
    populations[v.id] = v.pop
  }
  const current = follow ? world.follow(world.watched) : s.animals.find((a) => a.id === world!.watched)
  if (current?.id !== world.watched) {
    world.watched = current?.id ?? 0
    world.signals = []
  }
  const state = { ...s, strains, parents: s.parents.slice(lastSent) }
  lastSent = s.parents.length
  scope.postMessage({
    state,
    updates,
    signals: world.signals,
    selected: world.watched,
    reset,
    speed
  } satisfies Frame)
  rendered = performance.now()
}
scope.onmessage = ({ data: m }: MessageEvent<Request>) => {
  if (m.op === 'start' || m.op === 'restore') {
    world = m.op === 'restore' ? new World({ seed: 0, mode: 'Sandbox' }, m.state) : new World(m.options)
    online = m.op === 'start' && !!m.online
    carry = 0
    previous = performance.now()
    speed = m.op === 'restore' ? 0 : 1
    follow = false
    publish(true)
    return
  }
  if (!world) return
  if (m.op === 'select') {
    world.inspect(m.id)
    follow = m.follow
  }
  if (m.op === 'steps' && online) {
    for (const brush of m.brushes) world.paint(brush)
    for (let i = 0; i < m.steps; i++) world.step()
  }
  if (!online) {
    if (m.op === 'speed') {
      speed = m.speed
      carry = 0
      previous = performance.now()
    }
    if (m.op === 'step') {
      speed = 0
      world.step()
    }
    if (m.op === 'paint') world.paint(m.brush)
    if (m.op === 'settings') world.setSettings(m.settings)
  }
  publish()
}
setInterval(() => {
  const now = performance.now(),
    delta = Math.min(250, now - previous)
  previous = now
  if (!world || online || !speed || world.s.result) return
  carry = Math.min(100, carry + (delta * speed * HZ) / 1000)
  let changed = false
  while (carry >= 1 && performance.now() - now < 28 && !world.s.result) {
    world.step()
    carry--
    changed = true
  }
  if (changed && (world.s.result || performance.now() - rendered > 50)) publish()
}, 12)
