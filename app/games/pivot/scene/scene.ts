import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { CELLS } from '../engine/board'
import type { PlayerId, State, Tile } from '../engine/engine'
import { COLORS } from '../theme'
import { makeProp, disposePropMaterials } from './props'
import { ease, tick, tween, wait } from './tween'

const CHIP_H = 0.1
const TILE_H = 0.24
const ELEVATION = THREE.MathUtils.degToRad(53)

interface Piece {
  root: THREE.Group
  base: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  chips: THREE.Mesh[]
  stack: THREE.Group
  prop: THREE.Group
  owner: PlayerId | null
  users: number
  lit: boolean
  lift: number
  color: THREE.Color
  dim: number
}

export interface Region {
  left: number
  right: number
  top: number
  bottom: number
}

/** The table: 18 hex markets, chips for users, a toy per market. Knows nothing about rules or turns. */
export class Scene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(26, 1, 1, 100)
  private pieces: Piece[] = []
  private board = new THREE.Group()
  private chipGeo = new THREE.CylinderGeometry(0.5, 0.5, CHIP_H * 0.92, 48)
  private chipMats: THREE.Material[][]
  private tileGeo = hexGeometry()
  private envTex: THREE.WebGLRenderTarget
  private bits: { mesh: THREE.InstancedMesh; p: Float32Array; v: Float32Array; life: number } | null = null
  private region: Region = { left: 0, right: 0, top: 0, bottom: 0 }
  private focusAt = new THREE.Vector3()
  private zoom = 1
  private drop = 0
  private view = { at: new THREE.Vector3(), zoom: 1, drop: 0 }
  private shakeAmount = 0
  private clock = 0
  private width = 1
  private height = 1
  private ro: ResizeObserver
  private disposed = false

  /** Called after every frame, so the HUD can pin labels to tiles. */
  onFrame: () => void = () => {}
  /** Slow turntable drift on the title screen. */
  idle = false

  constructor(private canvas: HTMLCanvasElement, private host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.05
    const env = new THREE.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.envTex = env.fromScene(room, 0.04)
    room.dispose()
    env.dispose()
    this.scene.environment = this.envTex.texture
    this.scene.environmentIntensity = 0.45
    this.scene.background = new THREE.Color(COLORS.felt)

    const sun = new THREE.DirectionalLight('#fff0d8', 2.5)
    sun.position.set(-5, 11, 5)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.radius = 5
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.02
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 })
    this.scene.add(sun)

    const felt = new THREE.Mesh(
      new THREE.CircleGeometry(40, 64),
      new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 1, envMapIntensity: 0.3 })
    )
    felt.rotation.x = -Math.PI / 2
    felt.receiveShadow = true
    this.scene.add(felt, this.board)

    this.chipMats = COLORS.player.map(c => chipMaterials(c))
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    this.resize()

    let last = performance.now()
    this.renderer.setAnimationLoop((now) => {
      if (this.disposed) return
      const real = now - last
      last = now
      // Waits and tweens run on real time; only physics and easing get a capped step.
      tick(Math.min(1000, real))
      this.frame(Math.min(50, real))
    })
  }

  dispose() {
    this.disposed = true
    this.ro.disconnect()
    this.renderer.setAnimationLoop(null)
    this.clearBoard()
    disposePropMaterials()
    this.chipGeo.dispose()
    this.tileGeo.dispose()
    this.envTex.dispose()
    for (const material of new Set(this.chipMats.flat())) {
      if (material instanceof THREE.MeshStandardMaterial) material.map?.dispose()
      material.dispose()
    }
    this.scene.traverse((object) => {
      if (object instanceof THREE.DirectionalLight) object.dispose()
      if (object instanceof THREE.InstancedMesh) object.dispose()
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose()
        object.material.map?.dispose()
        object.material.dispose()
      }
    })
    this.renderer.dispose()
  }

  private clearBoard() {
    // Chip and tile geometries and prop materials are shared across deals.
    for (const piece of this.pieces) {
      piece.base.material.dispose()
      piece.prop.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose()
      })
    }
    this.board.clear()
    this.pieces = []
  }

  // ---------------------------------------------------------- state

  /** Deal a fresh board; tiles drop in from the middle out. */
  async deal(tiles: Tile[], animate = true) {
    this.clearBoard()
    this.pieces = tiles.map((t, i) => {
      const root = new THREE.Group()
      const cell = CELLS[i]!
      root.position.set(cell.x, 0, cell.y)
      const base = new THREE.Mesh(this.tileGeo, new THREE.MeshStandardMaterial({ color: COLORS.cream, roughness: 0.55 }))
      base.castShadow = base.receiveShadow = true
      const stack = new THREE.Group()
      stack.position.set(0, TILE_H, -0.14)
      const prop = makeProp(t.market)
      prop.scale.setScalar(1.02)
      stack.add(prop)
      root.add(base, stack)
      this.board.add(root)
      return { root, base, stack, prop, chips: [], owner: null, users: 0, lit: true, lift: 0, color: new THREE.Color(COLORS.cream), dim: 0 }
    })
    this.sync(tiles)
    if (!animate) return
    await Promise.all(this.pieces.map(async (p, i) => {
      const cell = CELLS[i]!
      p.root.visible = false
      await wait(60 + Math.hypot(cell.x, cell.y) * 110)
      p.root.visible = true
      await tween(520, (k) => {
        p.root.position.y = (1 - ease.drop(k)) * 5
      })
    }))
  }

  sync(tiles: Tile[]) {
    tiles.forEach((t, i) => this.setTile(i, t.owner, t.users))
  }

  private setTile(i: number, owner: PlayerId | null, users: number) {
    const p = this.pieces[i]!
    if (owner !== p.owner) {
      p.owner = owner
      for (const c of p.chips) {
        if (owner !== null) c.material = this.chipMats[owner]!
      }
    }
    while (p.chips.length > users) p.stack.remove(p.chips.pop()!)
    while (p.chips.length < users) {
      const chip = new THREE.Mesh(this.chipGeo, this.chipMats[owner ?? 0]!)
      const n = p.chips.length
      chip.castShadow = chip.receiveShadow = true
      // Hand-stacked, but the same every time.
      chip.position.set(Math.sin(n * 4.1 + i) * 0.018, CHIP_H * (n + 0.5), Math.cos(n * 2.7 + i) * 0.018)
      chip.rotation.y = n * 1.3 + i
      p.stack.add(chip)
      p.chips.push(chip)
    }
    p.users = users
    p.prop.position.y = users * CHIP_H
  }

  /** Chips rain onto (or blow off) one market, one by one. `onChip` gets the running count. */
  async land(i: number, owner: PlayerId | null, users: number, onChip: (n: number, owner: PlayerId | null) => void) {
    const p = this.pieces[i]!
    const flip = owner !== p.owner
    if (flip || users < p.users) {
      const from = p.owner
      const lost = flip ? p.users : p.users - users
      for (let n = 0; n < lost; n++) {
        this.burst(i, from === null ? COLORS.cream : COLORS.player[from], 7)
        this.setTile(i, from, p.users - 1)
        onChip(p.users, from)
        this.shake(0.05)
        await wait(85)
      }
      if (flip) this.setTile(i, owner, 0)
    }
    while (p.users < users) {
      this.setTile(i, owner, p.users + 1)
      const chip = p.chips.at(-1)!
      const rest = chip.position.y
      const prop = p.prop.position.y
      onChip(p.users, owner)
      await tween(130, (k) => {
        chip.position.y = rest + (1 - ease.drop(k)) * 1.4
        p.prop.position.y = prop + (1 - ease.drop(k)) * 1.55
      })
      this.shake(0.02)
    }
  }

  // ---------------------------------------------------------- staging

  /** Lift the markets that can be named; everything else sinks back. null = all normal. */
  setLit(tiles: number[] | null, alsoVisible: number[] = []) {
    this.pieces.forEach((p, i) => {
      p.lit = tiles?.includes(i) ?? false
      p.dim = tiles && !p.lit && !alsoVisible.includes(i) ? 1 : 0
    })
  }

  /** Move in on one market. `drop` lowers the view by that many CSS px to clear room for the cards. */
  focus(i: number | null, drop = 0) {
    this.drop = drop
    if (i === null) {
      this.focusAt.set(0, 0, 0)
      this.zoom = 1
      return
    }
    const c = CELLS[i]!
    this.focusAt.set(c.x * 0.45, 0, c.y * 0.7)
    this.zoom = 1
  }

  /** Pop a chain of markets in order, for a finished deal. */
  async ripple(path: number[]) {
    await Promise.all(path.map(async (i, n) => {
      await wait(n * 140)
      this.burst(i, COLORS.cream, 12)
      const r = this.pieces[i]!.root
      await tween(420, (k) => {
        r.position.y = Math.sin(k * Math.PI) * 0.55
      })
    }))
  }

  async jolt(tiles: number[]) {
    await Promise.all(tiles.map((i) => {
      const r = this.pieces[i]!.stack
      return tween(520, (k) => {
        r.rotation.z = Math.sin(k * 28) * 0.13 * (1 - k)
      })
    }))
  }

  shake(amount: number) {
    this.shakeAmount = Math.min(0.5, this.shakeAmount + amount)
  }

  burst(i: number, color: string, count: number) {
    this.spray(this.pieces[i]!.root.position, color, count, 1)
  }

  confetti(player: PlayerId) {
    for (let n = 0; n < 14; n++) {
      void wait(n * 130).then(() => {
        if (!this.disposed) {
          this.spray(
            new THREE.Vector3((Math.random() - 0.5) * 8, 0.5, (Math.random() - 0.5) * 4),
            n % 3 ? COLORS.player[player] : COLORS.cream,
            42,
            2
          )
        }
      })
    }
  }

  private spray(at: THREE.Vector3, color: string, count: number, force: number) {
    const max = 900
    if (!this.bits) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.02, 0.09), new THREE.MeshStandardMaterial({ roughness: 0.5 }), max)
      mesh.frustumCulled = false
      mesh.castShadow = true
      for (let n = 0; n < max; n++) {
        mesh.setMatrixAt(n, new THREE.Matrix4().makeScale(0, 0, 0))
        mesh.setColorAt(n, new THREE.Color(color))
      }
      this.scene.add(mesh)
      this.bits = { mesh, p: new Float32Array(max * 3).fill(-9), v: new Float32Array(max * 3), life: 0 }
    }
    const b = this.bits
    const c = new THREE.Color(color)
    for (let n = 0; n < count; n++) {
      const j = b.life++ % max
      const a = Math.random() * 6.28
      const r = Math.random() * 1.9 * force
      b.p.set([at.x, 0.7, at.z], j * 3)
      b.v.set([Math.cos(a) * r, (2.4 + Math.random() * 2.6) * Math.sqrt(force), Math.sin(a) * r], j * 3)
      b.mesh.setColorAt(j, c)
    }
    b.mesh.instanceColor!.needsUpdate = true
  }

  // ---------------------------------------------------------- camera and frame

  /** Free screen area (CSS px from each edge) the board must fit inside. */
  setRegion(r: Region) {
    this.region = r
    this.resize()
  }

  private resize() {
    this.width = Math.max(1, this.host.clientWidth)
    this.height = Math.max(1, this.host.clientHeight)
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
  }

  private frame(dt: number) {
    this.clock += dt / 1000
    const s = 1 - Math.exp(-dt / 170)
    this.view.at.lerp(this.focusAt, s)
    this.view.zoom += (this.zoom - this.view.zoom) * s
    this.view.drop += (this.drop - this.view.drop) * s

    // Distance at which the 9.1 x 7.4 board fits the free region.
    const w = Math.max(1, this.width - this.region.left - this.region.right)
    const h = Math.max(1, this.height - this.region.top - this.region.bottom)
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const perPx = Math.max(8.95 / w, 5.9 / h)
    const dist = (perPx * this.height) / (2 * tan) / this.view.zoom
    const spin = this.idle ? Math.sin(this.clock * 0.22) * 0.35 : 0
    const sh = this.shakeAmount
    this.shakeAmount *= Math.exp(-dt / 130)
    const jx = (Math.random() - 0.5) * sh
    const jy = (Math.random() - 0.5) * sh
    this.camera.position.set(
      this.view.at.x + Math.sin(spin) * Math.cos(ELEVATION) * dist + jx,
      Math.sin(ELEVATION) * dist + jy,
      this.view.at.z + Math.cos(spin) * Math.cos(ELEVATION) * dist
    )
    this.camera.lookAt(this.view.at.x + jx, 0.25, this.view.at.z)
    this.camera.setViewOffset(
      this.width,
      this.height,
      (this.region.right - this.region.left) / 2,
      (this.region.bottom - this.region.top) / 2 - this.view.drop,
      this.width,
      this.height
    )

    const felt = new THREE.Color(COLORS.felt)
    for (const p of this.pieces) {
      const goal = new THREE.Color(p.owner === null ? COLORS.cream : COLORS.player[p.owner]).lerp(felt, p.dim * 0.5)
      p.color.lerp(goal, s)
      p.base.material.color.copy(p.color)
      p.lift += ((p.lit ? 0.16 : 0) - p.lift) * s
      p.base.position.y = p.lift
      p.stack.position.y = TILE_H + p.lift
      p.prop.rotation.y = p.lit ? Math.sin(this.clock * 2.2 + p.root.position.x) * 0.28 : p.prop.rotation.y * (1 - s)
    }
    if (this.bits) {
      const b = this.bits
      const m = new THREE.Matrix4()
      const q = new THREE.Quaternion()
      const e = new THREE.Euler()
      for (let n = 0; n < b.p.length / 3; n++) {
        const y = b.p[n * 3 + 1]!
        if (y < -1) continue
        b.v[n * 3 + 1]! -= (7 * dt) / 1000
        for (let a = 0; a < 3; a++) b.p[n * 3 + a]! += (b.v[n * 3 + a]! * dt) / 1000
        const on = b.p[n * 3 + 1]! > 0
        if (!on) b.p[n * 3 + 1] = -9
        q.setFromEuler(e.set(y * 5 + n, y * 3, n))
        m.compose(new THREE.Vector3(b.p[n * 3]!, b.p[n * 3 + 1]!, b.p[n * 3 + 2]!), q, new THREE.Vector3().setScalar(on ? 1 : 0))
        b.mesh.setMatrixAt(n, m)
      }
      b.mesh.instanceMatrix.needsUpdate = true
    }
    this.renderer.render(this.scene, this.camera)
    this.onFrame()
  }

  /** Container position (CSS px) of a market's front edge, where its label sits. */
  anchor(i: number): { x: number; y: number } {
    const p = this.pieces[i]!
    const v = new THREE.Vector3(p.root.position.x, p.root.position.y + TILE_H + p.lift, p.root.position.z + 0.56).project(this.camera)
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height }
  }

  /** Market under a client pointer coordinate, for playing with mouse/touch. */
  hit(clientX: number, clientY: number): number | null {
    const rect = this.canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    const x = clientX - rect.left
    const y = clientY - rect.top
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2((x / rect.width) * 2 - 1, 1 - (y / rect.height) * 2), this.camera)
    const hit = ray.intersectObjects(this.board.children, true)[0]
    if (!hit) return null
    const i = this.pieces.findIndex((p) => {
      let o: THREE.Object3D | null = hit.object
      while (o && o !== p.root) o = o.parent
      return !!o
    })
    return i < 0 ? null : i
  }

  load(s: State) {
    return this.deal(s.tiles)
  }
}

function hexGeometry() {
  const r = 0.9
  const corner = 0.16
  const pts = Array.from({ length: 6 }, (_, i) => new THREE.Vector2(Math.sin((i * Math.PI) / 3) * r, Math.cos((i * Math.PI) / 3) * r))
  const s = new THREE.Shape()
  pts.forEach((p, i) => {
    const a = pts[(i + 5) % 6]!
    const b = pts[(i + 1) % 6]!
    const inn = p.clone().lerp(a, corner)
    const out = p.clone().lerp(b, corner)
    if (i) s.lineTo(inn.x, inn.y)
    else s.moveTo(inn.x, inn.y)
    s.quadraticCurveTo(p.x, p.y, out.x, out.y)
  })
  const g = new THREE.ExtrudeGeometry(s, { depth: TILE_H - 0.1, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 8 })
  g.rotateX(-Math.PI / 2)
  g.translate(0, 0.05, 0)
  return g
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function chipMaterials(color: string): THREE.Material[] {
  const side = canvasTexture(512, 32, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 512, 32)
    c.fillStyle = COLORS.cream
    for (let i = 0; i < 8; i++) c.fillRect(i * 64 + 18, 0, 28, 32)
    c.fillStyle = 'rgba(0,0,0,.28)'
    c.fillRect(0, 28, 512, 4)
  })
  const top = canvasTexture(256, 256, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 256, 256)
    c.translate(128, 128)
    c.fillStyle = COLORS.cream
    for (let i = 0; i < 8; i++) {
      c.save()
      c.rotate((i * Math.PI) / 4)
      c.fillRect(-16, -128, 32, 34)
      c.restore()
    }
    c.strokeStyle = COLORS.cream
    c.lineWidth = 7
    c.beginPath()
    c.arc(0, 0, 82, 0, 7)
    c.stroke()
  })
  const edge = new THREE.MeshStandardMaterial({ map: side, roughness: 0.45 })
  const cap = new THREE.MeshStandardMaterial({ map: top, roughness: 0.45 })
  return [edge, cap, cap]
}

function feltTexture() {
  const t = canvasTexture(512, 512, (c) => {
    c.fillStyle = COLORS.felt
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,.022)' : 'rgba(0,0,0,.035)'
      c.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(16, 16)
  return t
}
