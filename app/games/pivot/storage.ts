import { RULES, targets, type Deal, type State } from './engine/engine'
import { MARKETS } from './engine/markets'

type Save = { state: State; names: [string, string] }

export function readStorage(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Play can continue without persistence.
  }
}

export function removeStorage(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage may be blocked.
  }
}

function readJSON<T>(key: string, valid: (value: T) => boolean): T | null {
  const raw = readStorage(key)
  if (raw === null) return null
  try {
    const value = JSON.parse(raw)
    if (valid(value)) return value
  } catch {
    // Invalid JSON or a missing nested field.
  }
  removeStorage(key)
  return null
}

export function readHints(key: string) {
  return readJSON<string[]>(key, list => Array.isArray(list) && list.every(x => typeof x === 'string')) ?? []
}

const player = (n: number | null) => n === 0 || n === 1
const count = (n: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max
const deal = (d: Deal) => MARKETS.includes(d.a) && MARKETS.includes(d.b) && d.a !== d.b && [6, 8, 10].includes(d.points)

export function readSave(key: string) {
  return readJSON<Save>(key, ({ names, state: s }) => {
    if (!Array.isArray(names) || names.length !== 2 || !names.every(n => typeof n === 'string' && n.trim())) return false
    if (!player(s.active) || (s.watch !== null && !player(s.watch)) || s.winner !== null
      || !Number.isInteger(s.seed) || !count(s.turn) || !s.turn || !count(s.pot) || s.headStart !== 0 || typeof s.dared !== 'boolean') return false
    if (!Array.isArray(s.tiles) || s.tiles.length !== MARKETS.length || new Set(s.tiles.map(t => t.market)).size !== MARKETS.length
      || !s.tiles.every(t => MARKETS.includes(t.market) && count(t.users, RULES.cap)
        && (t.users ? player(t.owner) : t.owner === null) && [null, 'prove', 'pivot'].includes(t.perk))) return false
    if (!Array.isArray(s.players) || s.players.length !== 2 || !s.players.every(p => count(p.proves, RULES.maxTokens)
      && count(p.pivots, RULES.maxTokens) && Array.isArray(p.deals) && p.deals.every(deal))) return false
    if (!Array.isArray(s.deals) || s.deals.length !== RULES.openDeals || !s.deals.every(d => d === null || deal(d))) return false
    if (!Array.isArray(s.deck) || !Array.isArray(s.drawn) || !count(s.crashCards, RULES.crashCards[1]) || !s.crashCards
      || ![...s.deck, ...s.drawn].every(c => [1, 2, 3, 4, 'viral', 'crash'].includes(c))
      || s.deck.filter(c => c === 'crash').length !== s.crashCards - Number(s.phase === 'crash')) return false
    if (s.phase === 'pick') return s.target === null && !s.drawn.length && targets(s).length > 0
    if (s.target === null || !count(s.target, s.tiles.length - 1)) return false
    if (s.phase === 'repick') return s.pot > 0 && targets(s).length > 0
    if (s.phase === 'crash') return s.pot > 0 && s.drawn.at(-1) === 'crash' && s.players[s.active].pivots > 0
    return !s.dared && (s.phase === 'push' || (s.phase === 'dare' && s.pot > 0 && s.drawn.length > 0))
  })
}
