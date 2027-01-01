export interface Game {
  slug: string
  title: string
  /** Name printed on the label, where space is tight */
  label: string
  /** One short line under the name on the label */
  tagline: string
  description: string
  thumbnail: string
  categories: string[]
  mode: 'singleplayer' | 'multiplayer' | 'coop'
  controls: GameControl[]
  minPlayers?: number
  maxPlayers?: number
  /** Label ground, and whether ink or paper prints on it. Must match the thumbnail's background. */
  ground: string
  on: 'ink' | 'paper'
  /** What you need to play it */
  plays: ('keyboard' | 'touch' | 'mouse' | 'tv')[]
  /** Short answer to "with whom?" */
  company: string
  /** Runs on the shared TV screen without opening a phone room. */
  sharedScreen?: boolean
  /** One world that everybody is in, instead of rooms: no code, no TV, and not for a game night. */
  world?: boolean
  /** Never over: whoever stops playing has played it to the end. */
  endless?: boolean
}

export interface GameControl {
  key: string
  action: string
}

export interface GameRoom {
  id: string
  gameSlug: string
  players: Player[]
  status: 'waiting' | 'playing' | 'finished'
  maxPlayers: number
  createdAt: Date
}

export interface Player {
  id: string
  name: string
  color: string
  isHost?: boolean
}

export interface Category {
  slug: string
  name: string
  icon: string
  description?: string
}
