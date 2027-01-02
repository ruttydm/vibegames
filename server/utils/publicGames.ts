import type { BattleGame } from '../../app/games/battle'
import { digin } from '../../app/games/digin/room'
import { liquidwar } from '../../app/games/liquidwar/room'
import { mudcrowns } from '../../app/games/mudcrowns/room'
import { overthetop } from '../../app/games/overthetop/room'
import { gameName, type GameId } from '../../app/games/poker/variants'
import { snake } from '../../app/games/snake/room'
import { waterloo } from '../../app/games/waterloo/room'
import { PublicMatches, type PublicGame } from './matches'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const battle = ({ title, seats, open }: BattleGame<any, any>): PublicGame => ({ title, seats, offer: open })
const each = <T>(list: readonly T[], turn: number) => list[turn % list.length]!

const DECKS: GameId[] = ['holdem', 'omaha', 'horse', 'choice', 'surprise']
const PACES = [['Steady', 'Steady rules', 'one against one'], ['Wild', 'Wild rules', 'a new one every round'], ['Slow', 'Slow rules', 'take your time']] as const

/** The games with public matches, in the order they come up. A game needs computer players, and has to be fun with strangers. */
export const PUBLIC_GAMES: Record<string, PublicGame> = {
  liquidwar: battle(liquidwar),
  poker: { title: 'Matchstick Poker', seats: 8, offer: turn => ({ name: gameName(each(DECKS, turn)), about: 'knockout for six', size: 6, setup: each(DECKS, turn) }) },
  snake: battle(snake),
  auldlangsea: { title: 'Auld Lang Sea', seats: 8, offer: () => ({ name: 'Four hours to midnight', about: 'five captains', size: 5, setup: 4 }) },
  mudcrowns: battle(mudcrowns),
  onemorerule: { title: 'One More Rule', seats: 8, offer: (turn) => {
    const [setup, name, about] = each(PACES, turn)
    return { name, about, size: 2, setup }
  } },
  waterloo: battle(waterloo),
  escargo: { title: 'Escargo!', seats: 4, offer: turn => turn % 2 ? { name: 'Grand Prix', about: 'three gardens', size: 4, setup: 3 } : { name: 'Lawn sprint', about: 'one race', size: 4, setup: 1 } },
  notmymess: { title: 'Not My Mess', seats: 8, offer: () => ({ name: 'One street', about: 'four rooms', size: 4 }) },
  digin: battle(digin),
  overthetop: battle(overthetop),
  whatgoesaround: { title: 'What Goes Around', seats: 3, offer: () => ({ name: 'Small sun', about: 'three captains, five worlds', size: 3 }) },
  whereonearth: { title: 'Where on Earth', seats: 8, offer: () => ({ name: 'Around the world', about: 'four travellers', size: 4 }) },
  wingit: { title: 'Wing It', seats: 12, offer: () => ({ name: 'Little Crumbing', about: 'one town, no clock', size: 6 }) }
}

export const matches = new PublicMatches(PUBLIC_GAMES)
