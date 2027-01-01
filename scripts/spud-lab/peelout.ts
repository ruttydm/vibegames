/** Scenes of Peel Out: every room as the TV and as a laptop sees it, the cook and the two potatoes. Names: tv0 to tv5, own0 to own5, and story shots such as prologue-2 or ending-5. */
import { Ahead } from '../../app/games/peelout/ahead'
import { PeelView } from '../../app/games/peelout/view/view'
import { Peel, type World } from '../../app/games/peelout/engine'
import { SCENES, type SceneId } from '../../app/games/peelout/scenes'
import { stageShot } from '../../app/games/peelout/view/story'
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
/** A shot of the story, two thirds in. Violetta is the one with the sticker. */
const story = (id: SceneId, n: number) => (): LabScene => {
  const act = id === 'prologue' ? 0 : id === 'dazed' || id === 'ending' ? 5 : ['', 'sink', 'stove', 'colander', 'freezer', 'boss'].indexOf(id)
  const view = new PeelView(document.querySelector('canvas')!, { tv: true, team: -1, swap: false, tier: 'high' }), peel = new Peel(7, 0, act, true), { s } = peel, shots = SCENES[id]
  Object.assign(s, { phase: 'scene', scene: id, won: act ? [0] : [], hero: 0 })
  const from = (shots.slice(0, n).reduce((sum, o) => sum + o.long, 0) + shots[n]!.long * .3) * 60
  s.pt = from
  return { scene: view.scene, camera: view.camera, own: { ready: async () => {
    await view.ready(s)
    return view.stage!
  }, draw(dt) {
    s.pt = Math.min(s.pt + dt * 60, from + shots[n]!.long * 60 * .4)
    const shot = stageShot(view, s, false)
    view.eye = shot?.eye
    view.roll = shot?.roll ?? 0
    view.draw({ a: s, b: s, k: 1, off: [[0, 0, 0], [0, 0, 0]] }, dt)
  } } }
}
void lab({
  ...Object.fromEntries((Object.keys(SCENES) as SceneId[]).flatMap(id => SCENES[id].map((_, n) => [`${id}-${n}`, story(id, n)]))),
  ...Object.fromEntries([3, 9, 9, 6, 8, 12].flatMap((seconds, act) => [[`tv${act}`, room(act, seconds, true)], [`own${act}`, room(act, seconds, false)]]))
})
