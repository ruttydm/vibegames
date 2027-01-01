/** Scenes of Peel Out: every room as the TV and as a laptop sees it, the cook and the two potatoes. Names: tv0 to tv5, own0 to own5. */
import { Ahead } from '../../app/games/peelout/ahead'
import { PeelView } from '../../app/games/peelout/view/view'
import type { World } from '../../app/games/peelout/engine'
import { lab, type LabScene } from './lab'

/** Play `seconds` of an act with two computer players, then look. */
const room = (act: number, seconds: number, tv: boolean, change?: (w: World, view: PeelView) => void) => (): LabScene => {
  const canvas = document.querySelector('canvas')!, view = new PeelView(canvas, { tv, team: tv ? -1 : 0, swap: false, tier: new URLSearchParams(location.search).get('tier') as 'high' ?? 'high' })
  const game = new Ahead(77, 0, 0, news => view.news(news), undefined, act, false), { peel } = game
  for (let i = 0; i < seconds * 60; i++) peel.tick()
  peel.news = []
  change?.(peel.s, view)
  return { scene: view.scene, camera: view.camera, own: { ready: async () => {
    await view.ready(peel.s)
    return view.stage!
  }, draw(dt) {
    peel.tick()
    for (const news of peel.news) view.news(news)
    peel.news = []
    view.draw({ a: peel.s, b: peel.s, k: 1, off: [[0, 0, 0], [0, 0, 0]] }, dt)
  } } }
}
void lab({
  ...Object.fromEntries([3, 9, 9, 6, 8, 12].flatMap((seconds, act) => [[`tv${act}`, room(act, seconds, true)], [`own${act}`, room(act, seconds, false)]]))
})
