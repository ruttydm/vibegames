import { asteroids as meta } from '../../catalog/games/asteroids'
import { catalogRoom, whole, type BattleGame } from '../battle'

export const fleetColors = ['#ff5a45', '#61ebff', '#ffcf21', '#bbff77']
export const asteroids: BattleGame<{ bots: number }, number> = {
  ...catalogRoom(meta), rate: 30, computers: [],
  validOrder: (value): value is number => whole(value, 0, 15),
  validSetup: value => value && typeof value === 'object' && 'bots' in value && value.bots === 0 ? { bots: 0 } : null,
  open: () => ({ name: 'Fleet', about: 'Four ships, one score', size: 4, setup: { bots: 0 } })
}
