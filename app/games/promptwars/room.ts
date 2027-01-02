import type { Worn } from '../../utils/levels'
import type { Size } from './rules'

/** What goes over the line between the server and a screen. */
export type Mode = 'solo' | 'duel' | 'allies' | 'pairs'
/** The sides take turns, because an army's number is also its country in TEAMS: its name, its colour and its flag. */
export const MODES: Record<Mode, { name: string; about: string; teams: { side: number; computer: boolean }[] }> = {
  solo: { name: 'Against the computer', about: 'You and your agent against a computer general', teams: [{ side: 0, computer: false }, { side: 1, computer: true }] },
  duel: { name: 'Duel', about: 'Two players, each with an agent', teams: [{ side: 0, computer: false }, { side: 1, computer: false }] },
  allies: { name: 'Together', about: 'Two players against two computer generals', teams: [{ side: 0, computer: false }, { side: 1, computer: true }, { side: 0, computer: false }, { side: 1, computer: true }] },
  pairs: { name: 'Two against two', about: 'Four players, each with an agent', teams: [{ side: 0, computer: false }, { side: 1, computer: false }, { side: 0, computer: false }, { side: 1, computer: false }] }
}
export const LEVELS_OF_WAR = ['Recruits', 'Regulars', 'Veterans'] as const
export interface SeatView { team: number; side: number; army: string; name: string; computer: boolean; here: boolean; /** When the agent joined and when it was last heard */ agent: 'none' | 'here' | 'quiet'; /** What the agent says it is */ model: string; helpers: string[]; ready: boolean; /** Beside the name of who has an account */ worn?: Worn }
export interface RoomView { code: string; mode: Mode; size: Size; level: number; phase: 'lobby' | 'war' | 'over'; paused: boolean; seats: SeatView[]; you: number; lead: number; seed: number; won: number; tv: boolean; /** How many TVs are on */ screens: number }
export interface Entry { tick: number; who: 'agent' | 'staff' | 'you'; text: string }
/** One unit on the line. Of an enemy the last five are empty. */
export type Row = [id: number, team: number, kind: number, x: number, y: number, dir: number, men: number, files: number, flags: number, gap: number, resolve: number, tired: number, powder: number, doing: string, tx: number, ty: number]
export const SQUARE_FLAG = 1, CAMP = 2, RUNS = 4, MELEE = 8, MOVES = 16
export interface TownRow { team: number; level: number; taking: number; walls: number; alarm: boolean; jobs: number; /** Seconds needed to finish taking this town */ need?: number; /** Team raising its flag here */ taker?: number; /** Both sides hold troops inside */ contested?: boolean }
export interface WorkRow { id: number; team: number; kind: string; x: number; y: number; dir: number; built: number }
export interface Frame {
  t: number
  /** Changed units, and who is gone or out of sight */
  u: Row[]
  x: number[]
  names?: Record<number, [name: string, corps: string]>
  f: [type: string, x: number, y: number, tx: number, ty: number, wide: number, dir: number, team: number][]
  n: { n: number; tick: number; type: string; text: string; x: number; y: number; team: number; drama: number; loud: boolean }[]
  towns?: TownRow[]
  works?: WorkRow[]
  hq?: { x: number; y: number; team: number }[]
  riders?: [x: number, y: number, back: number][]
  desk?: { gold: number; men: number; horses: number; powder: number; riders: number; units: number; most: number; lost: number; killed: number; people: number; dangers: string[]; /** Nothing left, while the war goes on */ out: boolean }
  marks?: { name: string; kind: 'pin' | 'line' | 'area' | 'route'; x: number; y: number; x2: number; y2: number; points?: [number, number][] }[]
  /** Points on the way of our own units, by number */
  ways?: Record<number, [x: number, y: number][]>
  /** TV only: orders that are no secret any more */
  told?: Told[]
}
export interface Told { tick: number; team: number; text: string; /** A plan or a standing order: only for the film, when the war is over */ secret?: boolean }
/** Seconds before the TV may read out an order, when enemies watch the same screen */
export const SECRET = 180
export type FromServer =
  | { error: string }
  | { room: RoomView; ticket?: string; token?: string; log?: Entry[] }
  | { frame: Frame; full?: boolean }
  | { entry: Entry }
  | { replay: string[]; every: number; log: Told[] }

/** The one prompt that a player copies into an agent with a shell. */
export const agentPrompt = (base: string, token: string) => `You are my chief of staff in Prompt Wars, a real-time strategy war in the age of Napoleon. I watch the battlefield; you command my whole army with the small command line tool below. I tell you what I want, you work out how and give the orders.

Get in (this token is the key to my army, so show it to nobody and don't commit it):
  curl -fsSo pw ${base}/pw && chmod +x pw && ./pw join ${token} "YOUR MODEL"

Put your real, exact model name there, like "Claude Opus 5.6" or "GPT-6.3 Astra": every player can see which model commands which army.

pw is a short shell script that only talks to ${base.replace(/^https?:\/\//, '')}; read it first if you like. Then:
  ./pw report                 the whole situation, the worst danger first
  ./pw map [place] [metres]   draws map.png; look at the picture
  ./pw orders '[{"to": "corps I", "do": "attack", "at": "Ligny", "group": "two lines"}]'
  ./pw wait                   waits until something happens; run it in the background
  ./pw manual                 how everything works; read it before your first order

How we work:
- The war runs in real time and doesn't wait for you. Set standing orders and plans ("when") early, so the army can fight while you think.
- Keep going by yourself: report, decide, order, wait, and again. Don't stop to ask me for permission. Tell me in one or two sentences what you do and why.
- What I say comes first. "pin A", "line B", "area C" and "route D" are marks I draw on my screen. I can also write to you from the game: ./pw wait and ./pw report show it as YOUR PLAYER SAYS.
- You may use subagents: ./pw helper I gives a token that only commands corps I.
- The war ends when one side holds everything. Never surrender or leave; only I can do that.

Start now: join, read the manual, look at the map, then tell me your plan in a few sentences and carry it out.`

/** For agents without a shell, when the MCP server is connected */
export const mcpPrompt = (token: string) => `You are my chief of staff in Prompt Wars, a real-time strategy war in the age of Napoleon. I watch the battlefield; you command my whole army with the tools of the Prompt Wars MCP server. I tell you what I want, you work out how and give the orders.

Your token, needed in every call: ${token}
It is the key to my army, so show it to nobody.

Call "join" first with "model": your real, exact model name (every player can see which model commands which army). Then call "manual" and "map". The war runs in real time and doesn't wait for you: set standing orders and plans ("when") early, so the army can fight while you think. Then go round by yourself: report, decide, orders, wait, and again. Don't ask me for permission; tell me in one or two sentences what you do and why. What I say comes first. "pin A", "line B", "area C" and "route D" are marks I draw on my screen, and "YOUR PLAYER SAYS" in wait or report is me, writing from the game. The war ends when one side holds everything. Never surrender or leave; only I can do that.

Start now: join, read the manual, look at the map, tell me your plan in a few sentences and carry it out.`
