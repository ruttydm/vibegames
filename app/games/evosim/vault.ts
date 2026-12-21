import { type State, type Start, modes, goals, validSettings, TILES, W, H } from './engine'
import { validDNA } from './genome'
export function validWorld(s: State) {
  const finite = (...v: number[]) => v.every(Number.isFinite)
  return (
    !!s &&
    s.version === 1 &&
    modes.includes(s.mode) &&
    validSettings(s.settings) &&
    Number.isInteger(s.tick) &&
    s.tick >= 0 &&
    Number.isInteger(s.seed) &&
    Number.isInteger(s.rng) &&
    Number.isInteger(s.challenge) &&
    s.challenge >= 0 &&
    s.challenge < goals.length &&
    finite(s.next, s.record, s.births, s.deaths, s.shares, s.diverseTicks, s.balancedTicks) &&
    Array.isArray(s.land) &&
    s.land.length === TILES &&
    s.land.every(
      (p) =>
        p &&
        Number.isInteger(p.zone) &&
        p.zone >= 0 &&
        p.zone < 8 &&
        finite(p.flowX, p.flowY, p.plants, p.heat, p.radiation, p.scent, p.births, p.deaths) &&
        p.plants >= 0 &&
        p.plants <= 66
    ) &&
    Array.isArray(s.strains) &&
    s.strains.length > 0 &&
    s.strains.length <= 12000 &&
    s.strains.every(
      (v, i) =>
        v &&
        i === v.id &&
        Number.isInteger(v.parent) &&
        v.parent >= -1 &&
        v.parent < i &&
        Number.isInteger(v.root) &&
        v.root >= 0 &&
        v.root <= i &&
        Number.isInteger(v.zone) &&
        v.zone >= 0 &&
        v.zone < 8 &&
        finite(v.pop, v.peak, v.born, v.extinct, v.team, v.record, v.deaths, v.births, v.lifetime) &&
        validDNA(v.dna) &&
        typeof v.name === 'string'
    ) &&
    Array.isArray(s.parents) &&
    s.parents.length === s.next + 1 &&
    s.parents.every((id, i) => Number.isInteger(id) && id >= 0 && (!i ? id === 0 : id < i)) &&
    Array.isArray(s.animals) &&
    s.animals.length <= 5000 &&
    s.animals.every(
      (a) =>
        a &&
        a.x >= 0 &&
        a.x < W &&
        a.y >= 0 &&
        a.y < H &&
        Number.isInteger(a.group) &&
        !!s.strains[a.group] &&
        Number.isInteger(a.id) &&
        a.id > 0 &&
        a.id <= s.next &&
        finite(
          a.x,
          a.y,
          a.energy,
          a.angle,
          a.pain,
          a.memory,
          a.age,
          a.cooldown,
          a.sick,
          a.poison,
          a.gen,
          a.cost,
          a.target,
          a.linked,
          a.turn,
          a.thrust,
          a.kids,
          a.kills,
          a.meals
        )
    ) &&
    Array.isArray(s.history) &&
    s.history.length <= 180 &&
    s.history.every((h) => h && finite(h.pop, h.tick, h.diversity, h.hunters)) &&
    Array.isArray(s.events) &&
    s.events.every((v) => typeof v === 'string') &&
    Array.isArray(s.awards) &&
    s.awards.every((v) => typeof v === 'string') &&
    typeof s.result === 'string'
  )
}
export function validExperiment(o: Start) {
  return (
    o &&
    modes.includes(o.mode) &&
    Number.isInteger(o.seed) &&
    (o.challenge === undefined ||
      (Number.isInteger(o.challenge) && o.challenge >= 0 && o.challenge < goals.length)) &&
    (!o.dna || validDNA(o.dna)) &&
    (!o.rival || validDNA(o.rival)) &&
    (!o.settings || validSettings(o.settings))
  )
}
let connection: Promise<IDBDatabase> | undefined
function open() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('vibegames-evosim', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('vault')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))
}
export async function read<T>(key: string) {
  const db = await open()
  return new Promise<T | undefined>((resolve, reject) => {
    const r = db.transaction('vault').objectStore('vault').get(key)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}
export async function write(key: string, value: unknown) {
  const db = await open()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('vault', 'readwrite')
    tx.objectStore('vault').put(value, key)
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
  })
}
export function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.download = name + '.json'
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
