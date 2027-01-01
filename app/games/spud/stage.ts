import { Color, DataTexture, LinearFilter, MathUtils, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, RedFormat, RenderPipeline, WebGPURenderer, type DirectionalLight, type Object3D, type Scene, type Node } from 'three/webgpu'
import { builtinAOContext, float, mix, mrt, normalView, packNormalToRGB, pass, renderOutput, sample, screenUV, smoothstep, uniform, texture, unpackRGBToNormal, vec3, vec4, velocity, luminance } from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js'
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js'
import { film } from 'three/addons/tsl/display/FilmNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { godrays } from 'three/addons/tsl/display/GodraysNode.js'
import { ssgi } from 'three/addons/tsl/display/SSGINode.js'
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js'
import { traa } from 'three/addons/tsl/display/TRAANode.js'

/** film: bounce light too. high: everything else. medium: no god rays or depth of field. low: plain. */
export type Tier = 'film' | 'high' | 'medium' | 'low'
const TIERS: Tier[] = ['film', 'high', 'medium', 'low']

/** One white dot in the same form as the contact shadows */
function unshaded() {
  const white = new DataTexture(new Uint8Array([255]), 1, 1, RedFormat)
  white.magFilter = white.minFilter = LinearFilter
  white.needsUpdate = true
  return white
}
/** What a scene looks like through the lens. Change the numbers at any time; they are live. */
export interface Look {
  exposure: number
  /** 0 is off, .25 a soft halo on lamps and fire */
  bloom: number
  /** Light shafts from the sun, 0 to 1. Needs a `sun` that casts shadows. */
  rays: number
  raysColor: string
  /** Blur in front of and behind `focus` (world units from the camera); 0 is off */
  blur: number
  focus: number
  /** How far from `focus` things are still sharp */
  depth: number
  /** Size of the contact shadows in world units */
  contact: number
  saturation: number
  contrast: number
  /** Tint of the dark and light parts */
  shadows: string
  lights: string
  vignette: number
  grain: number
}
const LOOK: Look = {
  exposure: 1, bloom: .22, rays: .35, raysColor: '#ffdca8', blur: 0, focus: 10, depth: 8, contact: .6,
  saturation: 1.02, contrast: 1.06, shadows: '#f4f2ff', lights: '#fff8ec', vignette: .28, grain: .025
}

export interface StageOptions {
  canvas: HTMLCanvasElement
  scene: Scene
  camera: PerspectiveCamera
  sun?: DirectionalLight
  look?: Partial<Look>
  /** Leave out to start at `high` and step down by itself when frames take too long */
  tier?: Tier
  /** A TV is big and far away: more pixels are wasted on it. */
  tv?: boolean
}

/** Renderer, post-processing and quality control for one canvas. */
export async function createStage({ canvas, scene: first, camera: eye, sun: shine, look: wanted, tier: fixed, tv }: StageOptions) {
  let scene = first, camera = eye, sun = shine
  const look: Look = { ...LOOK, ...wanted }
  const renderer = new WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.toneMapping = NeutralToneMapping
  await renderer.init()
  const native = 'isWebGPUBackend' in renderer.backend, { device } = renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone: () => Promise<void> } } }
  let tier: Tier = fixed ?? (native ? 'high' : 'medium')
  // Everything in Look that is a plain number or colour in the shader
  const u = {
    bloom: uniform(0), rays: uniform(0), raysColor: uniform(new Color()), blur: uniform(0), focus: uniform(1), depth: uniform(1),
    saturation: uniform(1), contrast: uniform(1), shadows: uniform(new Color()), lights: uniform(new Color()), vignette: uniform(0), grain: uniform(0), flash: uniform(0), flashColor: uniform(new Color('#fff'))
  }
  /** Everything after the scene itself: the passes and the grade. Scenes share it, so a cut costs nothing. */
  interface Chain { pipeline: RenderPipeline; owned: { dispose?: () => void }[]; passes: { scene: Object3D; compileAsync: (renderer: WebGPURenderer) => Promise<void> }[]; contact?: { value: number } }
  const chains = new Map<string, Chain>()
  let chain!: Chain
  /** The passes look through this one; before each frame it takes the place of the scene's own camera. */
  const lens = new PerspectiveCamera()

  /** Picks the chain for this scene, and builds it when it is the first of its kind. */
  function build() {
    const shafts = look.rays > 0 && sun?.castShadow ? sun : undefined, soft = look.blur > 0, key = `${shafts?.uuid}/${soft}`
    chain = chains.get(key) ?? link(shafts, soft)
    chains.delete(key)
    chains.set(key, chain)
    // The sun of an old scene won't come back.
    for (const [old, one] of chains) if (chains.size > 2) free(one, old)
  }
  function free({ owned, pipeline }: Chain, key: string) {
    for (const node of owned) node.dispose?.()
    pipeline.dispose()
    chains.delete(key)
  }
  function drop() {
    for (const [key, one] of chains) free(one, key)
  }
  function link(rays: DirectionalLight | undefined, soft: boolean): Chain {
    const pipeline = new RenderPipeline(renderer), owned: Chain['owned'] = [], passes: Chain['passes'] = []
    let contact: Chain['contact']
    const camera = lens
    const keep = <T>(node: T) => {
      owned.push(node as { dispose?: () => void })
      return node
    }
    const fancy = tier === 'film' || tier === 'high'
    const main = keep(pass(scene, camera))
    passes.push(main)
    let color: Node<'vec4'>
    if (tier === 'low') {
      // No contact shadows, but the materials keep asking for them: another question would be another shader for each, and a freeze of seconds on the very computers that need this.
      main.contextNode = builtinAOContext(texture(keep(unshaded())).sample(screenUV).r)
      color = main.getTextureNode() as unknown as Node<'vec4'>
    }
    else {
      const pre = keep(pass(scene, camera))
      passes.push(pre)
      pre.transparent = false
      pre.setMRT(mrt({ output: vec4(packNormalToRGB(normalView), 1), velocity }))
      const depth = pre.getTextureNode('depth'), packed = pre.getTextureNode(), motion = pre.getTextureNode('velocity')
      const normal = sample(uv => unpackRGBToNormal(packed.sample(uv).rgb))
      const shade = keep(ao(depth, normal as never, camera))
      shade.resolutionScale = fancy ? 1 : .5
      shade.useTemporalFiltering = fancy
      // Every material asks for the shadows, and each time three.js would write their shader anew: once is enough.
      const first = shade as unknown as { setup: (builder: unknown) => unknown }, write = first.setup.bind(shade)
      let written: unknown
      first.setup = builder => written ??= write(builder)
      contact = shade.radius as { value: number }
      main.contextNode = builtinAOContext(shade.getTextureNode().sample(screenUV).r)
      const beauty = main.getTextureNode()
      color = beauty as unknown as Node<'vec4'>
      if (tier === 'film') {
        const gi = keep(ssgi(beauty, depth, normal as never, camera))
        gi.resolutionScale = .5
        gi.sliceCount.value = 2
        gi.stepCount.value = 8
        gi.giIntensity.value = 3
        gi.aoIntensity.value = 0
        const clean = keep(temporalDenoise(gi.getGINode(), { depth, normal, camera, velocity: motion } as never))
        color = vec4(color.rgb.add((clean as unknown as Node<'vec4'>).rgb), color.a)
      }
      if (fancy && rays) {
        const shafts = keep(godrays(depth, camera, rays))
        shafts.density.value = .5
        shafts.maxDensity.value = .55
        const even = keep(bilateralBlur(shafts.getTextureNode()))
        color = vec4(color.rgb.add((even.getTextureNode() as unknown as Node<'vec4'>).r.mul(u.rays).mul(u.raysColor)), color.a)
      }
      if (fancy) {
        color = keep(traa(color as never, depth, motion, camera)) as unknown as Node<'vec4'>
        const blurred = keep(dof(color as never, pre.getViewZNode(), u.focus as never, u.depth as never, u.blur as never))
        if (soft) color = blurred as unknown as Node<'vec4'>
      }
    }
    const halo = keep(bloom(color as never, 1, .65, 1.05))
    let rgb = color.rgb.add((halo as unknown as Node<'vec4'>).rgb.mul(u.bloom)) as Node<'vec3'>
    // Grade: split toning, contrast around middle grey, saturation, then the corners
    const grey = luminance(rgb)
    rgb = rgb.mul(mix(u.shadows, u.lights, smoothstep(0, .7, grey))) as never
    rgb = rgb.max(0).div(.18).pow(vec3(u.contrast)).mul(.18) as never
    rgb = mix(vec3(luminance(rgb)), rgb, u.saturation).max(0) as never
    const corner = smoothstep(float(.35), float(.95), screenUV.sub(.5).length().mul(1.25))
    rgb = rgb.mul(corner.mul(u.vignette).oneMinus()) as never
    rgb = mix(rgb, u.flashColor as never, u.flash) as never
    let out = renderOutput(vec4(rgb, 1)) as unknown as Node<'vec4'>
    if (tier === 'medium' || tier === 'low') out = keep(fxaa(out as never)) as unknown as Node<'vec4'>
    pipeline.outputColorTransform = false
    pipeline.outputNode = film(out as never, u.grain as never) as never
    pipeline.needsUpdate = true
    return { pipeline, owned, passes, contact }
  }

  function apply() {
    renderer.toneMappingExposure = look.exposure
    for (const key of ['bloom', 'rays', 'blur', 'focus', 'depth', 'saturation', 'contrast', 'vignette', 'grain'] as const) u[key].value = look[key]
    for (const key of ['raysColor', 'shadows', 'lights'] as const) u[key].value.set(look[key])
    if (chain.contact) chain.contact.value = look.contact
  }

  // Resolution follows the frame time: first fewer pixels, then a lower tier.
  const most = Math.min(globalThis.devicePixelRatio || 1, tv ? 1.25 : 1.75)
  let ratio = most, width = 0, height = 0, slow = 0, quick = 0, frames = 0
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h || (w === width && h === height)) return
    width = w
    height = h
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  function scale(to: number) {
    ratio = MathUtils.clamp(to, .6, most)
    width = 0
    size()
  }
  function setTier(to: Tier) {
    if (to === tier) return
    tier = to
    drop()
    build()
  }
  function judge(ms: number) {
    // The first frames compile shaders; a long frame is a tab that was away.
    if (fixed || ++frames < 90 || ms > 200) return
    slow = ms > 21 ? slow + 1 : Math.max(0, slow - 2)
    quick = ms < 17.5 ? quick + 1 : 0
    if (slow > 45) {
      slow = 0
      frames = 30
      if (ratio > .8) scale(ratio * .82)
      else if (tier !== 'low') {
        setTier(TIERS[TIERS.indexOf(tier) + 1]!)
        scale(most * .8)
      }
    } else if (quick > 1200 && ratio < most) {
      quick = 0
      scale(ratio * 1.1)
    }
  }

  /** Show another scene on the same canvas: a cut. Scenes with the same sun object, or without rays, share their passes. */
  function cut(to: { scene: Scene; camera: PerspectiveCamera; sun?: DirectionalLight; look?: Partial<Look> }) {
    Object.assign(look, LOOK, to.look)
    if (to.scene === scene && to.camera === camera) return
    scene = to.scene
    camera = to.camera
    sun = to.sun
    width = 0
    build()
    size()
  }

  /** Show what is hidden or off screen for a moment. Lamps stay as they are: their number is part of every shader. */
  function reveal() {
    const hidden: [Object3D, boolean, boolean][] = []
    scene.traverse((o) => {
      if ('isLight' in o || (o.visible && !o.frustumCulled)) return
      hidden.push([o, o.visible, o.frustumCulled])
      o.visible = true
      o.frustumCulled = false
    })
    return () => {
      for (const [o, visible, frustumCulled] of hidden) Object.assign(o, { visible, frustumCulled })
    }
  }
  function aim() {
    size()
    apply()
    lens.copy(camera, false)
    lens.updateMatrixWorld()
    for (const pass of chain.passes) pass.scene = scene
  }
  function draw() {
    aim()
    chain.pipeline.render()
  }

  build()
  apply()
  size()
  let flash = 0
  return {
    renderer, look, native,
    get tier() { return tier },
    setTier,
    cut,
    /** Blink the whole picture, for a big hit. Keep `strength` at .5 or lower, and off with reduced motion. */
    flash(strength = .35, color = '#fff6e0') {
      flash = strength
      u.flashColor.value.set(color)
    },
    /** Draw everything once, also what is hidden or off screen, and wait until the graphics card is done. Otherwise the first puff or spike stops the game for a moment. */
    async warm() {
      const hide = reveal()
      draw()
      hide()
      await device?.queue.onSubmittedWorkDone()
      frames = 0
    },
    /**
     * Let the computer make the shaders in the background, for instance while people are still in a lobby. It keeps them, so the real stage starts at once.
     * Don't count on it: with three screens on one computer Chrome sometimes never finishes.
     */
    async rehearse() {
      renderer.setSize(480, 270, false)
      aim()
      const hide = reveal(), all = Promise.all(chain.passes.map(pass => pass.compileAsync(renderer)))
      hide()
      await all
    },
    render(ms = 16) {
      judge(ms)
      flash = Math.max(0, flash - ms / 260)
      u.flash.value = flash
      draw()
    },
    dispose() {
      drop()
      renderer.dispose()
    }
  }
}
export type Stage = Awaited<ReturnType<typeof createStage>>
