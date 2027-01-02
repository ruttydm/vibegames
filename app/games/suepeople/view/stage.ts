/** The one renderer, which shows one scene at a time, and what every scene needs: light, sky, a camera that fits and letters on a board. */
import { CanvasTexture, Color, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Vector3, WebGLRenderer, type Matrix4, type Scene } from 'three'

export interface Shown {
  scene: Scene
  camera: PerspectiveCamera
  /** Called before every frame with the seconds since the last one */
  frame: (dt: number, now: number) => void
}
export const LETTERS = '"Dela Gothic One", sans-serif'

export function sky(scene: Scene, top: string, low: string) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!
  canvas.width = 2
  canvas.height = 256
  const fade = pen.createLinearGradient(0, 0, 0, 256)
  fade.addColorStop(0, top)
  fade.addColorStop(1, low)
  pen.fillStyle = fade
  pen.fillRect(0, 0, 2, 256)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  scene.background = texture
}
export function light(scene: Scene, { warm = '#fff1da', power = 3, from = [-9, 18, 11] as [number, number, number], reach = 14, sky = '#dbe9ff', ground = '#8d98b8', fill = 1.7 } = {}) {
  const sun = new DirectionalLight(warm, power)
  sun.position.set(...from)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(2048)
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 70 })
  scene.add(sun, sun.target, new HemisphereLight(sky, ground, fill))
  return sun
}
/** A board with words on it */
export function board(scene: Scene, at: Matrix4, wide: number, high: number, ground: string, ink: string) {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!, texture = new CanvasTexture(canvas)
  canvas.width = Math.round(wide * 180)
  canvas.height = Math.round(high * 180)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  const mesh = new Mesh(new PlaneGeometry(wide, high), new MeshBasicMaterial({ map: texture }))
  mesh.applyMatrix4(at)
  scene.add(mesh)
  let said: string | undefined
  return (text: string) => {
    if (text === said) return
    said = text
    pen.fillStyle = ground
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.fillStyle = ink
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    let size = canvas.height * 0.62
    pen.font = `${size}px ${LETTERS}`
    size *= Math.min(1, canvas.width * 0.9 / pen.measureText(text).width)
    pen.font = `${size}px ${LETTERS}`
    pen.fillText(text, canvas.width / 2, canvas.height / 2 + size * 0.03)
    texture.needsUpdate = true
  }
}

const point = new Vector3()
export class Stage {
  private renderer: WebGLRenderer
  private size = [0, 0]
  private watcher: ResizeObserver
  constructor(private canvas: HTMLCanvasElement, readonly still: boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.renderer.setClearColor(new Color('#0b1a3a'))
    this.watcher = new ResizeObserver(() => this.fit())
    this.watcher.observe(canvas)
    this.fit()
  }
  private fit() {
    const { clientWidth: wide, clientHeight: high } = this.canvas
    if (!wide || !high || (wide === this.size[0] && high === this.size[1])) return
    this.size = [wide, high]
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    this.renderer.setSize(wide, high, false)
  }
  /** Draw a scene. `wide` is the view that must always fit: its width in degrees at the camera's own shape. */
  draw(shown: Shown, dt: number, now: number) {
    const { camera, scene } = shown, [wide, high] = this.size as [number, number], aspect = wide / Math.max(1, high)
    if (!wide || !high) return
    const { ratio, fov } = camera.userData as { ratio: number; fov: number }
    camera.aspect = aspect
    // Narrower than it was made for? Then look wider, so nothing falls off the sides.
    camera.fov = aspect >= ratio ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * ratio / aspect) * 180 / Math.PI
    camera.updateProjectionMatrix()
    shown.frame(dt, now)
    this.renderer.render(scene, camera)
  }
  /** Where a place in the scene is on the canvas, in pixels */
  spot(camera: PerspectiveCamera, x: number, y: number, z: number): [number, number] {
    point.set(x, y, z).project(camera)
    return [(point.x + 1) / 2 * this.size[0]!, (1 - point.y) / 2 * this.size[1]!]
  }
  /** And back: which place on the ground is under this pixel */
  ground(camera: PerspectiveCamera, x: number, y: number): [number, number] {
    point.set(x / this.size[0]! * 2 - 1, 1 - y / this.size[1]! * 2, 0.5).unproject(camera).sub(camera.position)
    const far = -camera.position.y / point.y
    return [camera.position.x + point.x * far, camera.position.z + point.z * far]
  }
  dispose() {
    this.watcher.disconnect()
    this.renderer.dispose()
  }
}
export function looking(from: [number, number, number], to: [number, number, number], fov: number, ratio: number) {
  const camera = new PerspectiveCamera(fov, ratio, 0.5, 120)
  camera.position.set(...from)
  camera.lookAt(...to)
  Object.assign(camera.userData, { ratio, fov, from, to })
  return camera
}
