import type { Report } from './away'
import type { ClassId, Slot } from './content/items'
import type { ZoneId } from './content/zones'
import type { Thanks } from './errands'
import type { Actor, Beat } from './fight'
import type { Hero, Loot } from './hero'
import type { At } from './roads'
import type { Piece } from './rules'

/** What the browser and the server say to each other. The server never takes the browser's word for anything but what you want. */

/** No open chat: you say one of these. */
export const PHRASES = ['Hello!', 'Want to hunt together?', 'Help!', 'Thank you!', 'Well fought!', 'Follow me', 'Wait a moment', 'Ready?', 'Yes', 'No, thanks', 'Good luck!', 'See you later'] as const
/** Small pictures above your head */
export const MOODS = ['mdi:hand-wave', 'mdi:heart', 'mdi:emoticon-lol', 'mdi:sword-cross', 'mdi:fire', 'mdi:sleep'] as const

export type Ask =
  | { do: 'hello'; sealed?: string }
  | { do: 'enter'; who: ClassId; look?: 'm' | 'f'; name?: string; sealed?: string }
  | { do: 'forget'; who: ClassId }
  | { do: 'here' }
  | { do: 'go'; place?: string; at?: At }
  | { do: 'hunt'; beast: string; once?: 1 }
  | { do: 'stop' }
  | { do: 'travel'; to: ZoneId }
  | { do: 'home' }
  | { do: 'use'; what: string }
  | { do: 'aim'; at: string }
  | { do: 'manual'; on: boolean }
  | { do: 'flee' }
  | { do: 'wear'; u: number } | { do: 'doff'; slot: Slot } | { do: 'best' }
  | { do: 'sell' | 'scrap'; list: number[] }
  | { do: 'sellstuff'; id: string; n: number }
  | { do: 'buy'; id: string; n: number }
  | { do: 'make'; id: string } | { do: 'upgrade'; u: number } | { do: 'apply'; id: 'whetstone' | 'lure' }
  | { do: 'train'; id: string } | { do: 'unlearn' } | { do: 'bar'; list: string[]; auto?: 1 } | { do: 'rules'; list: Hero['rules'] } | { do: 'sip'; at: number }
  | { do: 'side'; list: string[] } | { do: 'feed'; id: string; food: string }
  | { do: 'accept' | 'finish'; quest: string }
  | { do: 'claim'; page: string }
  | { do: 'title'; id?: string }
  | { do: 'say'; n: number } | { do: 'mood'; n: number }
  | { do: 'help'; fight: string } | { do: 'invite'; id: string } | { do: 'yes' | 'no'; id: string } | { do: 'part' } | { do: 'follow'; on: boolean }
  | { do: 'inn' } | { do: 'hire'; id: string } | { do: 'goodbye' }
  | { do: 'bell' } | { do: 'games' } | { do: 'duel'; id: string } | { do: 'dare'; id: string } | { do: 'laurels'; id: string }
  | { do: 'market'; slot?: string; zone?: ZoneId } | { do: 'offer'; u?: number; id?: string; n?: number; price: number } | { do: 'take'; id: number } | { do: 'back'; id: number }
  | { do: 'clans' } | { do: 'clan'; deed: 'found' | 'join' | 'leave' | 'open' | 'out'; name?: string; crest?: number; id?: number; on?: boolean; member?: number }

/** Somebody on the map, as others see them */
export interface Other { id: string; name: string; who: ClassId; look: 'm' | 'f'; level: number; at: At; walk?: Walk; /** In this fight */ fight?: string; title?: string; clan?: string; pet?: string; party?: string }
export interface Walk { path: At[]; /** The server's clock when it began, and how long it takes */ since: number; long: number }
export interface Summary { who: ClassId; look: 'm' | 'f'; name: string; level: number; zone: ZoneId; power: number; seconds: number; /** In this browser only */ guest?: 1 }
export interface Mate { id: string; name: string; who: ClassId; look: 'm' | 'f'; level: number; zone: ZoneId; leads?: 1; follows?: 1; gone?: 1 }
export type FightKind = 'wild' | 'boss' | 'duel' | 'dare'
export interface FightNews { id: string; kind: FightKind; zone: ZoneId; beast?: string; level: number; t: number; actors: Actor[]; /** Which of them is yours */ you: string; lair?: 1 }
export interface Rival { id: string; name: string; who: ClassId; look: 'm' | 'f'; level: number; favour: number; pet?: string }
export interface ForHire { id: string; name: string; who: ClassId; look: 'm' | 'f'; level: number; price: number; pets: string[]; /** Somebody real */ real?: 1 }
export interface Offer { id: number; seller: string; piece?: Piece; item?: string; n: number; price: number; mine?: 1 }
export interface ClanView { id: number; name: string; crest: number; open: boolean; level: number; points: number; next: number; people: { id: number; name: string; role: 'head' | 'member'; points: number; here?: 1; me?: 1 }[]; task: { text: string; have: number; of: number } }
export interface ClanRow { id: number; name: string; crest: number; level: number; people: number; open: boolean }

export type News =
  | { t: 'heroes'; list: Summary[]; account?: string; /** The database doesn't answer */ shut?: 1 }
  | { t: 'in'; you: string; now: number; hero: Hero; guest?: 1 }
  | { t: 'hero'; part: Partial<Hero>; gone?: (keyof Hero)[] }
  | { t: 'state'; doing: 'idle' | 'walk' | 'gather' | 'rest' | 'fight'; hunt?: string; /** When the next fight starts, or the picking is done */ until?: number; hp: number; mp: number; at: At; now: number }
  | { t: 'walk'; id: string; walk: Walk; now: number }
  | { t: 'around'; all?: 1; people: Other[]; gone?: string[] }
  | { t: 'fight'; fight: FightNews; now: number }
  | { t: 'beats'; beats: Beat[]; at: number }
  | { t: 'over'; won: boolean; kind: FightKind; beast?: string; loot?: Loot; laurels?: number; favour?: [before: number, now: number]; again?: boolean }
  | { t: 'picked'; items: [id: string, n: number][] }
  | { t: 'thanks'; thanks: Thanks }
  | { t: 'forged'; what: 'made' | 'good' | 'bad'; u: number }
  | { t: 'away'; report: Report }
  | { t: 'note'; text: string; bad?: 1 }
  | { t: 'say'; id: string; n?: number; mood?: number }
  | { t: 'asked'; id: string; name: string; what: 'party' | 'dare' }
  | { t: 'party'; people: Mate[] }
  | { t: 'inn'; list: ForHire[] }
  | { t: 'bell'; boss: string; zone: ZoneId; starts: number; people: number; in?: 1 } | { t: 'quiet' }
  | { t: 'games'; rivals: Rival[]; place?: number; of?: number; top: { name: string; who: ClassId; favour: number }[] }
  | { t: 'market'; offers: Offer[]; mine: Offer[] }
  | { t: 'clans'; list: ClanRow[]; mine?: ClanView }
  | { t: 'sealed'; data: string }
  | { t: 'gone'; why: 'elsewhere' | 'asleep' | 'moved' | 'full' | 'shut' | 'out' }
