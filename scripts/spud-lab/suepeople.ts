/** Sue People's places, from a year that two computers play: bun scripts/spud-lab/shoot.ts scripts/spud-lab/suepeople.ts city heist court pitch launch */
import { Brain } from '../../app/games/suepeople/bot'
import { Startups, type Who } from '../../app/games/suepeople/engine'
import { City } from '../../app/games/suepeople/view/city'
import { Launch } from '../../app/games/suepeople/view/launch'
import { Night } from '../../app/games/suepeople/view/night'
import { Court, Meeting } from '../../app/games/suepeople/view/rooms'
import { Stage, type Shown } from '../../app/games/suepeople/view/stage'
import type { Stage as LabStage } from '../../app/games/spud/stage'
import { lab, type LabScene } from './lab'

function year(until: (game: Startups) => boolean, seed = 4) {
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, game = new Startups('SUE-TEST', false, false, random)
  let now = 1e9
  game.add('Ann')
  game.add('Bo')
  game.command(0, true, { start: true }, now)
  for (const who of [0, 1] as Who[]) {
    game.firms[who].brain = new Brain(game, who, 1, random)
    game.firms[who].think = 500
  }
  while (!until(game) && game.view.phase !== 'final') game.tick(now = Math.max(now + 1, game.wake() + 1))
  return game
}
function shown(make: () => Shown): LabScene {
  const canvas = document.querySelector('canvas')!
  let stage: Stage, it: Shown, time = 0
  return { scene: undefined!, camera: undefined!, own: {
    async ready() {
      it = make()
      stage = new Stage(canvas, false)
      const { info } = (stage as unknown as { renderer: { info: object } }).renderer
      return { renderer: { info, backend: {} }, native: false, tier: 'high' } as unknown as LabStage
    },
    draw: () => stage.draw(it, 1 / 60, time += 1000 / 60)
  } }
}
void lab({
  city: () => shown(() => {
    const game = year(({ view, city }) => view.robots.some(({ state }) => state === 'there') && city > 0), city = new City(false)
    city.set(game.view)
    city.time = game.city
    return city
  }),
  start: () => shown(() => {
    const city = new City(false)
    city.set(year(() => true).view)
    return city
  }),
  heist: () => shown(() => {
    const game = year(({ firms }) => firms.some(({ heist }) => heist && heist.run.t > 7)), by = game.firms[0].heist ? 0 : 1, { run, known } = game.firms[by]!.heist!, night = new Night(false), { guards } = run.pulse()
    night.build({ rooms: run.floor.rooms.map(({ cells }) => cells), bugs: run.floor.bugs }, run.floor.rooms.map(({ feature }, i) => known.has(i) ? feature : null), by ? 0 : 1, true)
    night.cast = { side: by ? 0 : 1, thief: run.thief, guards, copying: 1.6, prints: [[run.thief.x - 1, run.thief.y]], alarm: false, owner: false }
    return night
  }),
  court: () => shown(() => {
    const court = new Court(false)
    court.say('Meowly against Purrpay')
    court.excited = 0
    court.folders = [true, false]
    return court
  }),
  pitch: () => shown(() => {
    const meeting = new Meeting(false)
    meeting.say('Grandma & Sons')
    meeting.customer = 6
    meeting.signs = [2, 1]
    return meeting
  }),
  launch: () => shown(() => {
    const launch = new Launch(false), game = year(({ view }) => view.month === 9)
    launch.set(game.view.sides, [0, 2])
    launch.height = [0.75, 0.45]
    launch.goal = [0.8, 0.45]
    return launch
  })
})
