export type ZoneId = 'town' | 'steppe' | 'beach' | 'boreal' | 'jungle' | 'dark' | 'desert' | 'tundra' | 'arena'
export interface Zone { id: ZoneId; name: string; /** Levels it is for */ from: number; to: number; line: string; song: string }
/** In the order you get there. A road opens at the lowest level of the zone behind it. */
export const ZONES: Zone[] = [
  { id: 'town', name: 'Hearthmere', from: 1, to: 40, line: 'The last village with its lights on', song: 'Hearth and Home' },
  { id: 'steppe', name: 'Golden Steppe', from: 1, to: 5, line: 'Grass to the end of the world', song: 'Prairie Wind' },
  { id: 'beach', name: 'Sunlit Beach', from: 4, to: 9, line: 'Warm sand and cold neighbours', song: 'Coastline' },
  { id: 'boreal', name: 'Boreal Forest', from: 8, to: 13, line: 'Pines that remember everything', song: 'Evergreen' },
  { id: 'jungle', name: 'Emerald Jungle', from: 12, to: 18, line: 'Everything here is alive, and looking', song: 'Undergrowth' },
  { id: 'dark', name: 'Dark Forest', from: 17, to: 23, line: 'Keep your light on', song: 'Verdant Shadows' },
  { id: 'desert', name: 'Dune Desert', from: 22, to: 28, line: 'It was a sea, and it would like to be one again', song: 'Sandstorm' },
  { id: 'tundra', name: 'Frozen Tundra', from: 27, to: 33, line: 'Your breath arrives before you do', song: 'Permafrost' },
  { id: 'arena', name: 'The Arena', from: 32, to: 40, line: 'They have been waiting for you', song: 'Colosseum' }
]
const byId = new Map(ZONES.map(zone => [zone.id, zone]))
export const zoneOf = (id: ZoneId) => byId.get(id)!
export const isZone = (id: unknown): id is ZoneId => byId.has(id as ZoneId)
