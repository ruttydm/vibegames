/**
 * Contract between the game and the voice module.
 *
 * The game tells the voice module which commands make sense right now (the
 * "grammar"); the voice module turns speech into exactly one of those ids.
 * It knows nothing about game rules.
 */
export interface CommandSpec {
  /** Stable id handed back to the game, e.g. "push" or "market:pizza". */
  id: string
  /** The phrase printed on the TV, e.g. "SHIP IT". */
  say: string
  /** Other phrases the game considers equivalent. Mishearings belong in the voice module. */
  aliases?: string[]
}

export type Grammar =
  /** Match speech against a closed list. An empty list means "ignore everything". */
  | { mode: 'command'; commands: CommandSpec[]; /** Player is under a countdown: favour speed. */ urgent?: boolean }
  /** Free speech (naming your startup). `commands` still win over dictation. */
  | { mode: 'dictation'; commands: CommandSpec[] }

export type VoiceStatus =
  | 'idle'
  | 'starting'
  | 'listening'
  | 'reconnecting'
  | 'denied'
  | 'unsupported'
  | 'error'

export interface VoiceEvents {
  /** A command was recognised. Fires at most once per spoken command. */
  command: { id: string; transcript: string }
  /** Final text in dictation mode. */
  dictation: { text: string }
  /** Live partial transcript, for the "heard" caption. */
  hearing: { transcript: string }
  /** Speech ended and matched nothing in the grammar. */
  unmatched: { transcript: string }
  /** Mic loudness 0..1, roughly 20-60 Hz, for the on-screen meter. */
  level: { value: number }
  status: { status: VoiceStatus; detail?: string }
}

export interface VoiceController {
  /** Call from a user gesture. Asks for the mic and begins listening. */
  start(): Promise<void>
  stop(): void
  /** Swap the grammar. Speech from before the swap must not trigger the new grammar. */
  setGrammar(grammar: Grammar): void
  on<K extends keyof VoiceEvents>(event: K, fn: (payload: VoiceEvents[K]) => void): () => void
  readonly status: VoiceStatus
}
