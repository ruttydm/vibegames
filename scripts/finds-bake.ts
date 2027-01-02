/**
 * Turns the finds of a picture with a `look` into what its game is made of: bun scripts/finds-bake.ts [picture …]
 * It needs Chrome (CHROME, or the one that Playwright downloaded), and writes `app/finds/baked/<picture>.json`. Run it after every change of
 * such a drawing and commit both: `tests/finds.test.ts` checks that they belong together.
 */
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { DRAWN } from '../app/finds'
import { stampOf, type Baked } from '../app/finds/dress'
import { GRAPHICS } from './pictures/browser'

const wanted = process.argv.slice(2), todo = DRAWN.filter(({ id, look }) => look && look !== 'paint' && (!wanted.length || wanted.includes(id)))
if (!todo.length) throw new Error('No picture with a look by that name')
const chrome = process.env.CHROME ?? [...new Bun.Glob('chromium_headless_shell-*/*/*headless*').scanSync({ cwd: join(homedir(), '.cache/ms-playwright'), onlyFiles: true })].map(path => join(homedir(), '.cache/ms-playwright', path)).filter(path => /shell$/.test(path)).sort().at(-1) ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
if (!existsSync(chrome)) throw new Error('No Chrome. Say where it is with CHROME=')
const built = await Bun.build({ entrypoints: [new URL('./finds-page.ts', import.meta.url).pathname], target: 'browser' })
if (!built.success) throw new AggregateError(built.logs)
const code = await built.outputs[0]!.text()
let over!: () => void
const done = new Promise<void>(yes => over = yes)
const server = Bun.serve({
  port: 0,
  hostname: '127.0.0.1',
  maxRequestBodySize: 2 ** 28,
  async fetch(request) {
    const { pathname, searchParams } = new URL(request.url), id = searchParams.get('id')
    if (pathname === '/page.js') return new Response(code, { headers: { 'content-type': 'text/javascript' } })
    if (pathname === '/todo') return Response.json(todo)
    if (pathname === '/baked') {
      const picture = todo.find(one => one.id === id)!, baked = { of: stampOf(picture), ...await request.json() as Omit<Baked, 'of'> }, text = JSON.stringify(baked, null, 1) + '\n'
      await Bun.write(new URL(`../app/finds/baked/${id}.json`, import.meta.url), text)
      console.log(`${id}: ${Math.round(text.length / 1024)} kB`)
    } else if (pathname === '/over') {
      const wrong = await request.text()
      if (wrong) console.error(wrong)
      process.exitCode = wrong ? 1 : 0
      over()
    } else return new Response('<!doctype html><script type="module" src="/page.js"></script>', { headers: { 'content-type': 'text/html' } })
    return new Response('ok')
  }
})
const profile = mkdtempSync(join(tmpdir(), 'finds-')), view = Bun.spawn([chrome, '--headless', ...GRAPHICS, '--hide-scrollbars', `--user-data-dir=${profile}`, '--remote-debugging-port=0', String(server.url)], { stdout: 'ignore', stderr: 'ignore' })
const late = setTimeout(() => {
  console.error('Nothing after two minutes')
  process.exitCode = 1
  over()
}, 120000)
await done
clearTimeout(late)
view.kill()
await view.exited
rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
await server.stop(true)
