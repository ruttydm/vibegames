/** Shows one scene in the browser. `?shot=1` renders it for a while and sends a PNG to the lab server. */
import type { DirectionalLight, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu'
import { createStage, type Look, type Stage, type Tier } from '../../app/games/spud/stage'

export interface LabScene {
  scene: Scene
  camera: PerspectiveCamera
  sun?: DirectionalLight
  look?: Partial<Look>
  ready?: (renderer: WebGPURenderer, stage: Stage) => void
  update?: (dt: number, t: number) => void
  /** A game with a view of its own: it makes the stage and draws */
  own?: { ready: () => Promise<Stage>; draw: (dt: number, ms: number) => void }
}
export async function lab(scenes: Record<string, () => LabScene | Promise<LabScene>>) {
  const query = new URLSearchParams(location.search), asked = query.get('scene') ?? '', name = asked || Object.keys(scenes)[0]!, shot = query.has('shot')
  const post = (path: string, body: BodyInit) => fetch(path, { method: 'POST', body })
  if (shot) for (const level of ['error', 'warn'] as const) {
    const own = console[level]
    console[level] = (...args) => {
      own(...args)
      void post('/log', level + ': ' + args.map(x => x instanceof Error ? x.stack : String(x)).join(' ').slice(0, 1500))
    }
  }
  const fail = (reason: unknown) => {
    console.error(reason)
    if (shot) void post('/fail?name=' + asked, '')
  }
  addEventListener('error', e => fail(e.error ?? e.message))
  addEventListener('unhandledrejection', e => fail(e.reason))
  const canvas = document.querySelector('canvas')!, it = await scenes[name]!()
  const began = performance.now(), stage = it.own ? await it.own.ready() : await createStage({ canvas, scene: it.scene, camera: it.camera, sun: it.sun, look: it.look, tier: (query.get('tier') ?? (shot ? 'high' : undefined)) as Tier | undefined })
  it.ready?.(stage.renderer, stage)
  const wait = (performance.now() - began) / 1000
  stage.renderer.info.autoReset = false
  const frames = Number(query.get('frames') ?? 60), started = performance.now()
  let n = 0, last = started, work = 0
  const frame = async (now: number) => {
    const dt = shot ? 1 / 60 : Math.min(.05, (now - last) / 1000)
    it.update?.(dt, n / 60)
    stage.renderer.info.reset()
    const from = performance.now()
    if (it.own) it.own.draw(dt, now - last)
    else stage.render(now - last)
    // The true price of a frame: wait until the graphics card is done with it.
    if (shot) await (stage.renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone: () => Promise<void> } } }).device?.queue.onSubmittedWorkDone()
    if (n >= 20) work += performance.now() - from
    last = now
    n++
    if (shot && n === frames) {
      const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/png'))
      await post('/log', `${name}: ${stage.native ? 'WebGPU' : 'WebGL 2'}, ${stage.tier}, ${(work / (n - 20)).toFixed(1)} ms a frame, ready in ${wait.toFixed(1)} s, ${stage.renderer.info.render.triangles} triangles, ${stage.renderer.info.render.drawCalls} draws`)
      await post('/shot?name=' + encodeURIComponent(asked || name), blob!)
      return
    }
    requestAnimationFrame(t => void frame(t))
  }
  requestAnimationFrame(t => void frame(t))
}
