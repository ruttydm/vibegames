import { Color, MathUtils, MeshBasicNodeMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, RendererUtils, RenderPipeline, type RenderTarget, Vector4, WebGPURenderer, type DirectionalLight, type Object3D, type PassNode, type Scene, type Node } from 'three/webgpu'
import { builtinAOContext, convertToTexture, float, int, mix, mrt, normalView, output, packNormalToRGB, pass, roughness, renderOutput, sample, screenUV, smoothstep, uniform, unpackRGBToNormal, vec3, vec4, velocity, luminance } from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js'
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js'
import { film } from 'three/addons/tsl/display/FilmNode.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js'
import { godrays } from 'three/addons/tsl/display/GodraysNode.js'
import { ssr } from 'three/addons/tsl/display/SSRNode.js'
import { ssgi } from 'three/addons/tsl/display/SSGINode.js'
import { temporalDenoise } from 'three/addons/tsl/display/DenoiseNode.js'
import { traa } from 'three/addons/tsl/display/TRAANode.js'

/** film: bounce light too. high: everything else. medium: no god rays or depth of field. low: plain. */
export type Tier = 'film' | 'high' | 'medium' | 'low'
const TIERS: Tier[] = ['film', 'high', 'medium', 'low']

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
  /** Motion blur, for slow motion: 0 is off, 1 a long shutter. Leave it out if you never use it. */
  smear?: number
  /** Reflections on wet and polished things, 0 to 1. Roughness decides what is polished. Give it to `createStage` or never. */
  gloss?: number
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
  /** For a game that draws a lot, or two windows on one computer: cheaper contact shadows and shafts of light that look nearly the same */
  thrifty?: boolean
  /** The graphics card gave up while playing. Nothing is drawn from here on. */
  lost?: () => void
}

/** Renderer, post-processing and quality control for one canvas. */
export async function createStage({ canvas, scene: first, camera: eye, sun: shine, look: wanted, tier: fixed, tv, thrifty, lost }: StageOptions) {
  let scene = first, camera = eye, sun = shine
  const look: Look = { ...LOOK, ...wanted }
  const renderer = new WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.toneMapping = NeutralToneMapping
  await renderer.init()
  if (lost) {
    const tell = renderer.onDeviceLost.bind(renderer)
    renderer.onDeviceLost = (info) => {
      tell(info)
      lost()
    }
  }
  const native = 'isWebGPUBackend' in renderer.backend, { device } = renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone: () => Promise<void> } } }
  let tier: Tier = fixed ?? (native ? 'high' : 'medium')
  // Everything in Look that is a plain number or colour in the shader
  const u = {
    bloom: uniform(0), rays: uniform(0), raysColor: uniform(new Color()), blur: uniform(0), focus: uniform(1), depth: uniform(1),
    saturation: uniform(1), contrast: uniform(1), shadows: uniform(new Color()), lights: uniform(new Color()), vignette: uniform(0), grain: uniform(0), smear: uniform(0), gloss: uniform(0), flash: uniform(0), flashColor: uniform(new Color('#fff'))
  }
  /** Everything after the scene itself: the passes and the grade. Scenes share it, so a cut costs nothing. */
  interface Chain { pipeline: RenderPipeline; owned: { dispose?: () => void }[]; passes: { scene: Object3D; compileAsync: (renderer: WebGPURenderer) => Promise<void> }[] }
  const chains = new Map<string, Chain>()
  let chain!: Chain
  /** The passes look through this one; before each frame it takes the place of the scene's own camera. */
  const lens = new PerspectiveCamera()

  // The passes that draw the scene are the same for every tier and every scene. New ones would be new shaders for everything in view: a freeze of more than a second.
  const main = pass(scene, lens), pre = pass(scene, lens)
  pre.transparent = false
  const polished = look.gloss !== undefined
  // One small shader for depth, direction and movement, instead of every material a second time. Reflections need to know what is rough.
  const plain = thrifty && !polished ? new MeshBasicNodeMaterial() : undefined
  if (plain) simply(pre, plain)
  pre.setMRT(mrt({ output: vec4(packNormalToRGB(normalView), polished ? roughness : 1), velocity }))
  const depth = pre.getTextureNode('depth'), packed = pre.getTextureNode(), motion = pre.getTextureNode('velocity')
  const normal = sample(uv => unpackRGBToNormal(packed.sample(uv).rgb)), shade = ao(depth, normal as never, lens)
  main.contextNode = builtinAOContext(shade.getTextureNode().sample(screenUV).r)
  {
    // Every material asks for the contact shadows, and each time three.js would write their shader anew: once is enough.
    const first = shade as unknown as { setup: (builder: unknown) => unknown }, write = first.setup.bind(shade)
    let written: unknown
    first.setup = builder => written ??= write(builder)
  }
  // On `low` there are none, but the materials keep asking: then the answer is a white picture, and the pass in front of it rests.
  let blank = false
  const darken = shade.updateBefore.bind(shade)
  shade.updateBefore = (frame) => {
    if (tier !== 'low') return darken(frame)
    if (blank) return
    blank = true
    const state = RendererUtils.resetRendererState(renderer, {} as never)
    renderer.setClearColor(0xffffff, 1)
    renderer.setRenderTarget((shade as unknown as { _aoRenderTarget: RenderTarget })._aoRenderTarget)
    renderer.clear()
    RendererUtils.restoreRendererState(renderer, state)
  }

  /** Draw this pass with the plain material. Three takes over what moves the corners, but not which sides show nor what is cut out. */
  function simply(pre: PassNode, plain: MeshBasicNodeMaterial) {
    pre.overrideMaterial = plain
    const update = pre.updateBefore.bind(pre)
    pre.updateBefore = (at) => {
      const before = renderer.getRenderObjectFunction()
      renderer.setRenderObjectFunction((object, scene, camera, geometry, material, ...rest) => {
        plain.side = material.side
        // Holes are in its own shader
        if (material.alphaTest > 0) scene.overrideMaterial = null
        renderer.renderObject(object, scene, camera, geometry, material, ...rest)
        scene.overrideMaterial = plain
      })
      try {
        return update(at)
      } finally {
        renderer.setRenderObjectFunction(before)
      }
    }
  }

  /** A second camera, for a picture in the picture */
  let second: PerspectiveCamera | undefined
  const frame = uniform(new Vector4(0, 0, .25, .25))
  /** Its own kind of target. Otherwise the two passes share their shaders, and each throws away those of the other in every frame. One for good: three.js remembers every one it sees. */
  const apart = mrt({ output })

  /** Picks the chain for this scene, and builds it when it is the first of its kind. */
  function build() {
    const shafts = look.rays > 0 && sun?.castShadow ? sun : undefined, soft = look.blur > 0, smear = look.smear !== undefined, key = `${shafts?.uuid}/${soft}/${smear}/${second?.uuid}`
    chain = chains.get(key) ?? link(shafts, soft, smear)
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
  function link(rays: DirectionalLight | undefined, soft: boolean, smear: boolean): Chain {
    const pipeline = new RenderPipeline(renderer), owned: Chain['owned'] = [], passes: Chain['passes'] = []
    const camera = lens
    const keep = <T>(node: T) => {
      owned.push(node as { dispose?: () => void })
      return node
    }
    const fancy = tier === 'film' || tier === 'high'
    passes.push(main)
    shade.resolutionScale = !fancy ? .5 : thrifty ? .7 : 1
    shade.useTemporalFiltering = fancy
    blank = false
    let color: Node<'vec4'>
    if (tier === 'low') color = main.getTextureNode() as unknown as Node<'vec4'>
    else {
      if (!plain) passes.push(pre)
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
      if (fancy && polished) {
        const rough = packed.sample(screenUV).a, mirror = keep(ssr(beauty, depth, normal as never, { roughnessNode: rough, reflectNonMetals: true, camera } as never))
        mirror.resolutionScale = .5
        mirror.maxDistance.value = 6
        mirror.thickness.value = .25
        mirror.quality.value = .5
        const facing = normal.sample(screenUV).z.clamp(0, 1), polish = smoothstep(.75, .2, rough).mul(facing.oneMinus().pow(3).mul(.65).add(.35)), seen = mirror as unknown as Node<'vec4'>
        color = vec4(color.rgb.add(seen.rgb.mul(polish).mul(u.gloss)), color.a)
      }
      if (fancy && rays) {
        const shafts = keep(godrays(depth, camera, rays))
        shafts.density.value = .5
        shafts.maxDensity.value = .55
        const even = keep(bilateralBlur(shafts.getTextureNode()))
        if (thrifty) {
          shafts.raymarchSteps.value = 28
          Object.assign(even, { resolutionScale: .5 })
        }
        color = vec4(color.rgb.add((even.getTextureNode() as unknown as Node<'vec4'>).r.mul(u.rays).mul(u.raysColor)), color.a)
      }
      if (fancy) {
        color = keep(traa(color as never, depth, motion, camera)) as unknown as Node<'vec4'>
        const blurred = keep(dof(color as never, pre.getViewZNode(), u.focus as never, u.depth as never, u.blur as never))
        if (soft) color = blurred as unknown as Node<'vec4'>
        if (smear) color = motionBlur(keep(convertToTexture(color as never)), (motion as unknown as Node<'vec2'>).mul(u.smear) as never, int(9) as never) as unknown as Node<'vec4'>
      }
    }
    const halo = keep(bloom(color as never, 1, .65, 1.05))
    let bright = color.rgb as Node<'vec3'>
    if (second) {
      const other = keep(pass(scene, second))
      passes.push(other)
      other.setResolutionScale(.5)
      other.setMRT(apart)
      // No size, no work
      const update = other.updateBefore.bind(other)
      other.updateBefore = at => frame.value.z ? update(at) : undefined
      const at = screenUV.sub(frame.xy).div(frame.zw), inside = at.x.greaterThan(0).and(at.x.lessThan(1)).and(at.y.greaterThan(0)).and(at.y.lessThan(1))
      bright = mix(bright, (other.getTextureNode() as unknown as { sample: (uv: unknown) => Node<'vec4'> }).sample(at.clamp(0, 1)).rgb, float(inside as never)) as never
    }
    let rgb = bright.add((halo as unknown as Node<'vec4'>).rgb.mul(u.bloom)) as Node<'vec3'>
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
    return { pipeline, owned, passes }
  }

  function apply() {
    renderer.toneMappingExposure = look.exposure
    for (const key of ['bloom', 'rays', 'blur', 'focus', 'depth', 'saturation', 'contrast', 'vignette', 'grain'] as const) u[key].value = look[key]
    u.smear.value = look.smear ?? 0
    u.gloss.value = look.gloss ?? 0
    for (const key of ['raysColor', 'shadows', 'lights'] as const) u[key].value.set(look[key])
    shade.radius.value = look.contact
  }

  // Resolution follows the frame time: first fewer pixels, then a lower tier.
  const most = Math.min(globalThis.devicePixelRatio || 1, tv ? 1.25 : 1.75)
  const start = tier
  let ratio = most, best = most, width = 0, height = 0, usual = 16, quick = 0, frames = 0, grew = false, climbs = 1, slow = 20.5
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
    if (fixed || ++frames < 240 || ms > 200) return
    // The usual frame, not the worst: half the frames late already looks like half the speed.
    usual += (ms - usual) * .012
    quick = usual < 17.4 ? quick + 1 : 0
    if (quick > 600) slow = 20.5
    if (usual > slow && tier === 'low' && ratio <= .8 && start !== 'low' && slow < 21) {
      // As plain as it gets and still no faster: the browser holds every page at 30 a second, as Chrome does on a low battery.
      // Then the good picture costs nothing. From here on only slower than that counts as slow.
      slow = 38
      usual = 16
      frames = 120
      setTier(start)
      scale(most)
    } else if (usual > slow) {
      usual = 16
      quick = 0
      frames = 120
      // It grew and couldn't keep it up: stay at this size.
      if (grew) best = Math.max(.6, ratio * .9)
      grew = false
      if (ratio > .8) scale(ratio * .82)
      else if (tier !== 'low') {
        setTier(TIERS[TIERS.indexOf(tier) + 1]!)
        scale(most * .8)
      }
    } else if (quick > 1200 && tier !== start && climbs) {
      // Something else kept the computer busy, such as loading. One try at the better picture.
      climbs--
      quick = 0
      frames = 120
      setTier(start)
    } else if (quick > 1200 && ratio < best) {
      quick = 0
      grew = true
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
    // Or the renderer makes the matrix again while it draws, without the small shifts that smooth the edges.
    lens.coordinateSystem = renderer.coordinateSystem
    lens.updateProjectionMatrix()
    lens.updateMatrixWorld()
    for (const pass of chain.passes) pass.scene = scene
  }
  /** The sun's shadows are redrawn every second frame: nobody sees the difference, and it is a third of the work. */
  let turn = 0, lit = sun
  /** Other lights with a shadow. Every camera shares their shadow maps, drawn once a frame. */
  let lamps: DirectionalLight[] = []
  function shadows() {
    for (const { shadow } of lamps) {
      shadow.autoUpdate = false
      shadow.needsUpdate = true
    }
    if (sun !== lit) turn = 0
    lit = sun
    if (!sun?.castShadow) return
    sun.shadow.autoUpdate = tier === 'film'
    if (turn++ % 2 === 0) sun.shadow.needsUpdate = true
  }
  function draw() {
    aim()
    shadows()
    chain.pipeline.render()
  }

  try {
    build()
    apply()
    size()
  } catch (error) {
    renderer.dispose()
    throw error
  }
  let flash = 0, flashed = 0
  let gone = false
  return {
    renderer, look, native,
    get tier() { return tier },
    setTier,
    cut,
    /** Blink the whole picture, for a big hit. Keep `strength` at .5 or lower, and off with reduced motion. Never more than two in a second. */
    flash(strength = .35, color = '#fff6e0') {
      const now = performance.now()
      if (now - flashed < 500) return
      flashed = now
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
     * After building or changing the scene: make all its shaders side by side, and draw it once. Without this the first frame makes them one by one.
     * Waits no longer than a few seconds: a browser that never answers gets a slow first frame instead of none.
     */
    async ready() {
      build()
      aim()
      lamps = []
      scene.traverse((o) => {
        if ('isLight' in o && o.castShadow && o !== sun) lamps.push(o as DirectionalLight)
      })
      const hide = reveal(), made = Promise.all(chain.passes.map(pass => pass.compileAsync(renderer)))
      hide()
      let late: ReturnType<typeof setTimeout> | undefined
      await Promise.race([made, new Promise((done) => {
        late = setTimeout(done, 8000)
      })])
      clearTimeout(late)
      // The effects and the shadows have shaders of their own, and only a real frame builds those.
      if (width && !gone) draw()
    },
    /** A second camera in a corner of the picture, in parts of the screen from the top left. Without a camera it goes away. */
    async inset(camera?: PerspectiveCamera) {
      if (camera === second) return
      second = camera
      if (camera) await this.ready()
      else build()
    },
    /** Where the second picture is: left, top, width, height. Without a width it isn't drawn. */
    frame: frame.value,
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
      gone = true
      drop()
      plain?.dispose()
      for (const node of [main, pre, shade]) node.dispose()
      renderer.dispose()
    }
  }
}
export type Stage = Awaited<ReturnType<typeof createStage>>
