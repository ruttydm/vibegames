import { Application, Particle, ParticleContainer, Texture, Rectangle } from 'pixi.js'
import { surface, insect } from './art'
import type { Colony, Ant } from './engine'

// Two walking poses per caste, all backed by one texture source.
export async function swarm(canvas: HTMLCanvasElement) {
  const app = new Application()
  await app.init({ canvas, backgroundAlpha: 0, autoStart: false, antialias: false, resolution: 1 })
  const ctx = surface(6 * 64, 128)
  const source = Texture.from(ctx.canvas).source
  const textures = ['#47231b', '#ee9f43', '#c83d28', '#703822', '#e6ce93', '#67bead'].map((col, i) =>
    [0, 1].map((j) => {
      insect(ctx, i * 64 + 32, j * 64 + 32, 2.7, 0, col, j ? 1 : -1)
      return new Texture({ source, frame: new Rectangle(i * 64, j * 64, 64, 64) })
    })
  )
  source.update()
  const layer = new ParticleContainer({
    dynamicProperties: { position: true, rotation: true, vertex: true, uv: true, color: true }
  })
  app.stage.addChild(layer)
  const pool: Particle[] = []
  const poses = new WeakMap<Ant, { x: number; y: number; fromX: number; fromY: number; tick: number }>()
  function draw(g: Colony, x: number, y: number, z: number, w: number, h: number, blend: number) {
    if (app.screen.width !== w || app.screen.height !== h) app.renderer.resize(w, h)
    let i = 0
    for (const a of g.ants) {
      let pose = poses.get(a)
      if (!pose) {
        pose = { x: a.x, y: a.y, fromX: a.x, fromY: a.y, tick: g.ticks }
        poses.set(a, pose)
      }
      if (pose.tick !== g.ticks) {
        pose.fromX = pose.x
        pose.fromY = pose.y
        pose.x = a.x
        pose.y = a.y
        pose.tick = g.ticks
      }
      const xx = (pose.fromX + (a.x - pose.fromX) * blend - x) * z + w / 2,
        yy = (pose.fromY + (a.y - pose.fromY) * blend - y) * z + h / 2
      if (xx < -25 || yy < -25 || xx > w + 25 || yy > h + 25) continue
      let p = pool[i++]
      if (!p) {
        p = new Particle({ texture: textures[0]![0]!, anchorX: 0.5, anchorY: 0.5 })
        pool.push(p)
        layer.addParticle(p)
      }
      p.texture = textures[a.role]![((g.ticks + a.id) >> 1) & 1]!
      p.x = xx
      p.y = yy
      p.rotation = a.angle
      p.alpha = 1
      p.scaleX = p.scaleY = z * (a.role === 3 ? 0.57 : a.role === 2 ? 0.48 : 0.37)
    }
    for (; i < pool.length; i++) pool[i]!.alpha = 0
    app.render()
  }
  return {
    draw,
    destroy() {
      app.destroy(false, { children: true })
      source.destroy()
    }
  }
}
