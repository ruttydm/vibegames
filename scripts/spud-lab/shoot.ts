/**
 * Look at a 3D scene without the site: bun scripts/spud-lab/shoot.ts <scenes.ts> [scene …] [--out=folder] [--size=1600x900] [--tier=high] [--frames=60] [--keep=folder] [--patience=40] [--open]
 * The file calls lab({ name: () => LabScene }). Each scene becomes a PNG; --open serves it to look at by hand.
 * --keep holds on to the browser's compiled shaders, which makes the next pictures much quicker.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chrome, ON_LINUX } from '../pictures/browser'

const args = process.argv.slice(2), flag = (key: string, other: string) => args.find(a => a.startsWith(`--${key}=`))?.split('=')[1] ?? other
const [file, ...names] = args.filter(a => !a.startsWith('--')), out = resolve(flag('out', join(tmpdir(), 'spud-lab')))
if (!file) throw new Error('Which file of scenes?')
const size = flag('size', '1600x900').split('x').map(Number) as [number, number]
mkdirSync(out, { recursive: true })
const built = await Bun.build({ entrypoints: [resolve(file)], target: 'browser', sourcemap: 'inline' })
if (!built.success) throw new AggregateError(built.logs, 'The scenes do not build')
const code = await built.outputs[0]!.text()
/** Scenes that wait for their picture, by name */
const waiting = new Map<string, () => void>()
let failed = false
const server = Bun.serve({
  port: Number(flag('port', '0')),
  hostname: '127.0.0.1',
  maxRequestBodySize: 2 ** 28,
  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/lab.js') return new Response(code, { headers: { 'content-type': 'text/javascript' } })
    if (url.pathname === '/log') console.log(await request.text())
    else if (url.pathname === '/fail') {
      failed = true
      waiting.get(url.searchParams.get('name')!)?.()
    }
    else if (url.pathname === '/shot') {
      const path = join(out, url.searchParams.get('name')!.replace(/\W/g, '-') + '.png')
      await Bun.write(path, await request.arrayBuffer())
      console.log(path)
      waiting.get(url.searchParams.get('name')!)?.()
    } else return new Response(`<!doctype html><style>*{margin:0}html,body{height:100%;background:#111}canvas{display:block;width:${args.includes('--open') ? '100%' : size[0] + 'px'};height:${args.includes('--open') ? '100%' : size[1] + 'px'}}</style><canvas></canvas><script type="module" src="/lab.js"></script>`, { headers: { 'content-type': 'text/html' } })
    return new Response('ok')
  }
})
if (args.includes('--open')) console.log(`${server.url}?scene=${names[0] ?? ''}`)
else {
  const browser = chrome(), graphics = ON_LINUX.length ? ON_LINUX : process.env.SOFTWARE ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-angle=metal', '--enable-unsafe-webgpu'], patience = Number(flag('patience', '40'))
  const todo = names.length ? [...names] : ['']
  // Three at a time: more only makes the graphics card slower.
  await Promise.all([1, 2, 3].slice(0, Number(flag('jobs', '3'))).map(async (job) => {
    for (let name = todo.shift(); name !== undefined; name = todo.shift()) {
      const keep = flag('keep', ''), profile = keep ? join(resolve(keep), 'browser-' + job) : mkdtempSync(join(tmpdir(), 'spud-')), done = new Promise<void>(yes => waiting.set(name!, yes))
      const view = Bun.spawn([browser, '--headless=new', '--mute-audio', ...graphics, '--hide-scrollbars', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--force-device-scale-factor=1', `--user-data-dir=${profile}`, `--window-size=${size[0]},${size[1] + 140}`, `${server.url}?shot=1&frames=${flag('frames', '60')}&tier=${flag('tier', 'high')}&scene=${name}`], { stderr: 'ignore', stdout: 'ignore' })
      const late = setTimeout(() => {
        console.error(`${name}: no picture after ${patience} seconds`)
        failed = true
        waiting.get(name!)!()
      }, patience * 1000)
      await done
      clearTimeout(late)
      view.kill()
      await view.exited
      if (!keep) rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
    }
  }))
  server.stop(true)
  if (failed) process.exit(1)
}
