import { Application, Sprite, Texture } from 'pixi.js'
import { surface, organism } from './art'
import type { DNA } from './genome'
export async function makeSprites(canvas: HTMLCanvasElement) {
  const app = new Application()
  await app.init({ canvas, autoStart: false, backgroundAlpha: 0, resolution: 1 })
  const pool: Sprite[] = []
  const atlas = new Map<DNA, Texture[]>()
  let used = 0
  function clear() {
    for (const s of pool) s.texture = Texture.EMPTY
    for (const set of atlas.values()) for (const t of set) t.destroy(true)
    atlas.clear()
  }
  return {
    begin(w: number, h: number) {
      used = 0
      if (app.screen.width !== w || app.screen.height !== h) app.renderer.resize(w, h)
    },
    draw(d: DNA, x: number, y: number, z: number, angle: number, phase: number, opacity: number) {
      let set = atlas.get(d)
      if (!set) {
        set = []
        const size = atlas.size < 100 ? 240 : 144
        for (let i = 0; i < (atlas.size < 100 ? 4 : 1); i++) {
          const ctx = surface(size, size)
          ctx.translate(size / 2, size / 2)
          ctx.scale(size / 160, size / 160)
          organism(ctx, d, (i * Math.PI) / 2)
          set.push(Texture.from(ctx.canvas))
        }
        atlas.set(d, set)
      }
      let sp = pool[used++]
      if (!sp) {
        sp = new Sprite()
        sp.anchor.set(0.5)
        pool.push(sp)
        app.stage.addChild(sp)
      }
      sp.visible = true
      sp.texture = set[phase % set.length]!
      sp.position.set(x, y)
      sp.rotation = angle
      sp.alpha = opacity
      sp.width = sp.height = 160 * z
    },
    end() {
      for (let i = used; i < pool.length; i++) pool[i]!.visible = false
      app.render()
      if (atlas.size > 450) {
        const live = new Set(pool.slice(0, used).map((p) => p.texture))
        for (const [d, frames] of atlas)
          if (!frames.some((t) => live.has(t))) {
            for (const t of frames) t.destroy(true)
            atlas.delete(d)
          }
      }
    },
    clear,
    destroy() {
      clear()
      app.destroy(false, { children: true })
    }
  }
}
