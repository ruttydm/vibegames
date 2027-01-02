/** A browser without a window, over its own debugging protocol, so this needs no package. */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

export const wait = (seconds: number) => new Promise(done => setTimeout(done, seconds * 1000))

/** The real graphics card, only when somebody asks for it: a page can hang a Mac's so badly that the whole machine restarts. */
export const ON_CARD = process.platform !== 'linux' && process.env.GPU === '1'
/** What every browser without a window gets: the processor draws, unless `ON_CARD`. */
export const GRAPHICS = ON_CARD ? ['--use-angle=metal', '--enable-unsafe-webgpu'] : [
  '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
  ...process.platform === 'linux' ? ['--no-sandbox'] : ['--use-angle=swiftshader', '--disable-accelerated-2d-canvas']
]
/** Where the browser is. */
export function chrome() {
  if (process.env.CHROME) return process.env.CHROME
  const caches = [
    [join(homedir(), '.cache/ms-playwright'), 'chromium-*/chrome-linux*/chrome'],
    [join(homedir(), 'Library/Caches/ms-playwright'), 'chromium-*/chrome-mac*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing']
  ] as const
  const places = [
    ...caches.flatMap(([dir, glob]) => existsSync(dir) ? [...new Bun.Glob(glob).scanSync(dir)].sort().reverse().map(path => join(dir, path)) : []),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/chromium', '/usr/bin/google-chrome'
  ]
  const found = places.find(path => existsSync(path))
  if (!found) throw new Error('No browser found. Say where it is with CHROME.')
  return found
}

/** What the keyboard calls a key */
const CODES: Record<string, [code: string, key: string, number: number]> = {
  Space: ['Space', ' ', 32], Enter: ['Enter', 'Enter', 13], Escape: ['Escape', 'Escape', 27], Tab: ['Tab', 'Tab', 9], Shift: ['ShiftLeft', 'Shift', 16],
  ArrowLeft: ['ArrowLeft', 'ArrowLeft', 37], ArrowUp: ['ArrowUp', 'ArrowUp', 38], ArrowRight: ['ArrowRight', 'ArrowRight', 39], ArrowDown: ['ArrowDown', 'ArrowDown', 40]
}
const keyOf = (name: string) => {
  const [code, key, number] = CODES[name] ?? [/\d/.test(name) ? `Digit${name}` : `Key${name.toUpperCase()}`, name, name.toUpperCase().charCodeAt(0)]
  return { code, key, windowsVirtualKeyCode: number, text: key.length === 1 ? key : undefined }
}

export class Page {
  constructor(private browser: Browser, private session: string, readonly width: number, readonly height: number) {}
  send<T = unknown>(method: string, params: object = {}) {
    return this.browser.send<T>(method, params, this.session)
  }

  /** Run something in the page. Waits for a promise. */
  async run<T = unknown>(expression: string) {
    const { result, exceptionDetails } = await this.send<{ result: { value: T }; exceptionDetails?: { text: string; exception?: { description?: string } } }>('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }

  async go(url: string) {
    await this.send('Page.navigate', { url })
    await this.until('document.readyState === "complete" && !!window.useNuxtApp?.()?._hydrated || !document.querySelector("#__nuxt")?.__vue_app__ === false', 30)
  }

  /** Wait until this is true in the page. */
  async until(expression: string, seconds = 30) {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(0.25)) if (await this.run(`!!(${expression})`).catch(() => false)) return
    throw new Error(`Waited ${seconds} seconds for ${expression}`)
  }

  /** Press the button that says this, or that this selector finds. */
  async press(what: string, seconds = 30) {
    const find = /^[.#[]/.test(what)
      ? `document.querySelector(${JSON.stringify(what)})`
      : `[...document.querySelectorAll('button, a, label, [role=button]')].find(b => b.checkVisibility() && !b.disabled && (b.getAttribute('aria-label') ?? b.textContent).trim().replace(/\\s+/g, ' ').toLowerCase().startsWith(${JSON.stringify(what.toLowerCase())}))`
    await this.until(find, seconds)
    await this.run(`${find}.click()`)
  }

  has(text: string) {
    return this.run<boolean>(`document.body.innerText.toLowerCase().includes(${JSON.stringify(text.toLowerCase())})`)
  }

  /** Fill in the first text field. */
  async type(text: string, field = 'input:not([type=hidden]):not([type=checkbox]):not([type=range])') {
    await this.until(`document.querySelector(${JSON.stringify(field)})`)
    await this.run(`(() => { const field = document.querySelector(${JSON.stringify(field)}); field.value = ${JSON.stringify(text)}; field.dispatchEvent(new Event('input', { bubbles: true })) })()`)
  }

  down(key: string) {
    return this.send('Input.dispatchKeyEvent', { type: 'keyDown', ...keyOf(key) })
  }
  up(key: string) {
    return this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...keyOf(key), text: undefined })
  }
  async hold(key: string, seconds = 0.08) {
    await this.down(key)
    await wait(seconds)
    await this.up(key)
  }

  /** The mouse, in parts of the screen: 0.5, 0.5 is the middle. */
  mouse(type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', x: number, y: number, button: 'left' | 'right' | 'none' = 'left', buttons = type === 'mouseReleased' ? 0 : button === 'right' ? 2 : 1) {
    return this.send('Input.dispatchMouseEvent', { type, x: x * this.width, y: y * this.height, button: type === 'mouseMoved' ? 'none' : button, buttons, clickCount: type === 'mouseMoved' ? 0 : 1 })
  }
  async click(x: number, y: number, button: 'left' | 'right' = 'left') {
    await this.mouse('mouseMoved', x, y, 'none', 0)
    await this.mouse('mousePressed', x, y, button)
    await wait(0.05)
    await this.mouse('mouseReleased', x, y, button)
  }
  async drag(from: [x: number, y: number], to: [x: number, y: number], seconds = 0.4, button: 'left' | 'right' = 'left') {
    await this.mouse('mouseMoved', ...from, 'none', 0)
    await this.mouse('mousePressed', ...from, button)
    for (let i = 1; i <= 12; i++) {
      await this.mouse('mouseMoved', from[0] + (to[0] - from[0]) * i / 12, from[1] + (to[1] - from[1]) * i / 12, button)
      await wait(seconds / 12)
    }
    await this.mouse('mouseReleased', ...to, button)
  }
  async wheel(x: number, y: number, by: number) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x * this.width, y: y * this.height, deltaX: 0, deltaY: by })
  }

  async shot(path: string) {
    const { data } = await this.send<{ data: string }>('Page.captureScreenshot', { format: 'png' })
    await Bun.write(path, Buffer.from(data, 'base64'))
  }
}

export class Browser {
  pages: Page[] = []
  private next = 1
  private waiting = new Map<number, { yes: (result: never) => void; no: (error: Error) => void }>()
  private constructor(private view: ReturnType<typeof Bun.spawn>, private profile: string, private socket: WebSocket) {
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data as string) as { id?: number; result: never; error?: { message: string } }
      const asked = message.id ? this.waiting.get(message.id) : undefined
      if (!asked) return
      this.waiting.delete(message.id!)
      if (message.error) asked.no(new Error(message.error.message))
      else asked.yes(message.result)
    }
  }

  static async start() {
    const profile = mkdtempSync(join(tmpdir(), 'pictures-'))
    const view = Bun.spawn([chrome(), '--headless=new', ...GRAPHICS, '--remote-debugging-port=0', '--mute-audio', '--hide-scrollbars', '--no-first-run',
      '--autoplay-policy=no-user-gesture-required', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--force-device-scale-factor=1',
      '--use-fake-ui-for-media-stream', `--user-data-dir=${profile}`, 'about:blank'], { stderr: 'ignore', stdout: 'ignore' })
    const port = join(profile, 'DevToolsActivePort')
    for (let i = 0; i < 200 && !existsSync(port); i++) await wait(0.1)
    await wait(0.1)
    const [number, path] = readFileSync(port, 'utf8').split('\n')
    const socket = new WebSocket(`ws://127.0.0.1:${number}${path}`)
    await new Promise((yes, no) => {
      socket.onopen = yes
      socket.onerror = no
    })
    return new Browser(view, profile, socket)
  }

  send<T>(method: string, params: object = {}, sessionId?: string) {
    const id = this.next++
    return new Promise<T>((yes, no) => {
      this.waiting.set(id, { yes: yes as never, no })
      this.socket.send(JSON.stringify({ id, method, params, sessionId }))
    })
  }

  async page(width = 960, height = 540, { touch = false } = {}) {
    const { browserContextId } = await this.send<{ browserContextId: string }>('Target.createBrowserContext')
    const { targetId } = await this.send<{ targetId: string }>('Target.createTarget', { url: 'about:blank', width, height, browserContextId, newWindow: true })
    const { sessionId } = await this.send<{ sessionId: string }>('Target.attachToTarget', { targetId, flatten: true })
    const page = new Page(this, sessionId, width, height)
    await page.send('Page.enable')
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    if (touch) await page.send('Emulation.setTouchEmulationEnabled', { enabled: true })
    this.pages.push(page)
    return page
  }

  async stop() {
    this.socket.close()
    this.view.kill()
    await this.view.exited
    rmSync(this.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}
