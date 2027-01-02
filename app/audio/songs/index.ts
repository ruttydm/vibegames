import { auralisSongs } from '~/games/auralis/audio'
import { createColonySong } from '~/games/antcolony/audio'
import { createSeaSong, createSyneSong } from '~/games/auldlangsea/audio'
import { createSparkSong } from '~/games/brightspark/audio'
import { createCropSong } from '~/games/bumpercrop/audio'
import { createStepSong } from '~/games/mindthestep/audio'
import { furrowSongs } from '~/games/deepfurrow/audio'
import { createDigSong } from '~/games/digin/audio'
import { starchSongs } from '~/games/heavystarch/audio'
import { createPokerSong } from '~/games/poker/audio'
import { getAudioEngine } from '../engine'
import { createSnailSong, createSnailSprint } from '~/games/escargo/audio'
import { createEarthSong } from '~/games/whereonearth/audio'
import { createGutSong } from '~/games/gutfeeling/audio'
import { createLiquidWarSong } from '~/games/liquidwar/audio'
import { createLunarSong } from '~/games/lunar/audio'
import { createMudSong } from '~/games/mudcrowns/audio'
import { createMessSong } from '~/games/notmymess/audio'
import { peelSongs } from '~/games/peelout/audio'
import { createRuleMess, createRuleSong } from '~/games/onemorerule/audio'
import { createTopSong } from '~/games/overthetop/audio'
import { createPromptWarsSong } from '~/games/promptwars/audio'
import { createSnakeSong } from '~/games/snake/audio'
import { createSandSong } from '~/games/treadlightly/audio'
import { createNapoleonicMarch } from '~/games/waterloo/audio'
import { createOrbitSong } from '~/games/whatgoesaround/audio'
import { createWingSong } from '~/games/wingit/audio'

/**
 * Song Registry
 * Register all game theme songs here
 * Game-specific songs are located in their game folders (e.g., ~/games/snake/audio.ts)
 */

const songs = {
  antcolony: createColonySong,
  auldlangsea: createSeaSong,
  auldlangsyne: createSyneSong,
  ...auralisSongs,
  brightspark: createSparkSong,
  bumpercrop: createCropSong,
  mindthestep: createStepSong,
  ...furrowSongs,
  digin: createDigSong,
  ...starchSongs,
  poker: createPokerSong,
  escargo: createSnailSong,
  escargosprint: createSnailSprint,
  gutfeeling: createGutSong,
  whereonearth: createEarthSong,
  liquidwar: createLiquidWarSong,
  lunar: createLunarSong,
  mudcrowns: createMudSong,
  notmymess: createMessSong,
  ...peelSongs,
  onemorerule: createRuleSong,
  onemorerulemess: createRuleMess,
  overthetop: createTopSong,
  promptwars: createPromptWarsSong,
  snake: createSnakeSong,
  treadlightly: createSandSong,
  waterloo: createNapoleonicMarch,
  whatgoesaround: createOrbitSong,
  wingit: createWingSong,
} as const

export type SongId = keyof typeof songs

/**
 * Initialize all songs with the audio engine
 */
export function registerSongs(): void {
  const engine = getAudioEngine()

  for (const [id, factory] of Object.entries(songs)) {
    engine.registerSong(id, factory)
  }
}

/**
 * Get list of available song IDs
 */
export function getSongIds(): SongId[] {
  return Object.keys(songs) as SongId[]
}
