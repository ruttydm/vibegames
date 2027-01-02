/** Shared helpers for server-run table games (server/utils/table.ts). */

export interface TimedView {
  end: number
  paused: number | null
}

export interface FrozenView extends TimedView {
  frozen: number
}

export interface PhasedView<P extends string> extends TimedView {
  phase: P
  serial: number
  duration: number
}

/** Pick a display name that nobody at the table already wears. */
export function uniqueName(people: readonly { name: string }[], name: string): string {
  let free = name
  for (let n = 2; people.some(person => person.name === free); n++) free = `${name} ${n}`
  return free
}

/** A newcomer to a quiz in progress starts level with the last in line. */
export function joinScore(people: readonly { score: number }[], phase: string): number {
  return phase === 'lobby' || phase === 'final' || !people.length ? 0 : Math.min(...people.map(person => person.score))
}

/** Advance a table view to a new timed phase (in seconds; 0 means no clock). */
export function setPhase<P extends string>(view: PhasedView<P>, phase: P, seconds: number, now: number) {
  Object.assign(view, { phase, serial: view.serial + 1, duration: seconds * 1000, end: seconds ? now + seconds * 1000 : 0, paused: null })
}

/** Pause or resume a table's countdown timer; returns how many ms the deadline shifted on resume. */
export function pauseTimer(view: TimedView, now: number, on: boolean, min = 0): number {
  if (!view.end || on === (view.paused !== null)) return 0
  if (on) {
    view.paused = Math.max(min, view.end - now)
    return 0
  }
  const late = now + view.paused! - view.end
  view.end = now + view.paused!
  view.paused = null
  return late
}

/** Pause or resume a table whose animations run by wall-clock timestamps; returns elapsed pause ms on resume. */
export function freezeClock(view: FrozenView, now: number, on: boolean): number {
  if (on === (view.paused !== null)) return 0
  if (on) {
    view.paused = Math.max(0, view.end - now)
    view.frozen = now
    return 0
  }
  const gone = now - view.frozen
  view.paused = null
  if (view.end) view.end += gone
  return gone
}

/** True while at least one online player has not answered, or nobody has answered yet. */
export function stillWaiting(people: readonly { online: boolean; ready: boolean; bot?: boolean }[]): boolean {
  return people.some(person => person.online && (!('bot' in person) || person.bot !== undefined) && !person.ready) || !people.some(({ ready }) => ready)
}

/** Remove a player and their secret state from a table. */
export function dropSeat<P extends { id: number }>(view: { people: P[] }, secrets: Map<number, unknown>, id: number) {
  view.people = view.people.filter(person => person.id !== id)
  secrets.delete(id)
}

/** Update a player's online flag. */
export function setOnline(people: readonly { id: number; online: boolean }[], id: number, on: boolean) {
  const person = people.find(other => other.id === id)
  if (person) person.online = on
}

/** Mark offline if the seat stays on screen (e.g. final scoreboard), otherwise remove it. */
export function leaveSeat<P extends { id: number; online: boolean }>(view: { people: P[]; phase: string }, secrets: Map<number, unknown>, id: number, keep = view.phase === 'final') {
  if (keep) setOnline(view.people, id, false)
  else dropSeat(view, secrets, id)
}

/** Advance a quiz table once its clock runs out or nobody is still waiting. */
export function tickQuiz(view: TimedView, now: number, waiting: boolean, advance: (now: number) => void): boolean {
  if (!view.end || view.paused !== null || (now < view.end && waiting)) return false
  advance(now)
  return true
}

/** Shared leader commands for quiz-style table games (start, again, length, pause, skip). */
export function quizLeaderCommand(
  view: { phase: string; length: number; paused: number | null },
  data: Record<string, unknown>,
  now: number,
  lengths: readonly number[],
  skipPhases: readonly string[],
  actions: { start: (now: number) => void; lobby: (now: number) => void; pause: (now: number, on: boolean) => void; advance: (now: number) => void }
): boolean {
  if (data.start === true && view.phase === 'lobby') return actions.start(now), true
  if (data.again === true && view.phase === 'final') return actions.lobby(now), true
  if (lengths.includes(data.length as number) && view.phase === 'lobby') {
    view.length = data.length as number
    return true
  }
  if (typeof data.pause === 'boolean') return actions.pause(now, data.pause), true
  if (data.skip === true && view.paused === null && skipPhases.includes(view.phase)) return actions.advance(now), true
  return false
}
