/**
 * Release what is on main to https://games.gingermedia.biz without stopping a game. See DEPLOYMENT.md.
 *
 *   bun infra/release.ts             build, start a new copy, test it, and send new visitors there
 *   bun infra/release.ts --status    which copies run, and how many people play in each
 *   bun infra/release.ts --to b      send new visitors to another copy that is still running (roll back)
 *   bun infra/release.ts --auto      for the timer: release when there is something to release, and tell GitHub
 *
 * This runs with the rights of an operator, and everybody who may merge can change main. So nothing from main runs here
 * outside a container: this file and the job come from the checkout, which has to have the same infra/ as main.
 *
 * It ends with 75 when people play in every copy it could replace: try again later.
 */
import { $ } from 'bun'
import { mkdtempSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { COPIES, inCopy, type Copy } from '../app/utils/copies'

const ROOT = join(import.meta.dir, '..'), JOB = 'vibegames-production', FILE = join(ROOT, 'infra/production.nomad.hcl'), REPOSITORY = 'ruttydm/vibegames'
// A practice run sets these to a Nomad on the box itself.
const SITE = process.env.SITE ?? 'https://games.gingermedia.biz', NOMAD = (process.env.NOMAD_COMMAND ?? 'ginger-nomad --operator').split(' ')
const practice = process.env.PRACTICE_IMAGE
/** Runs the smoke test */
const NODE = 'node:22.23.5-alpine@sha256:4e5e4d771c83a7427bf92fa7706b43a3bb0e0374ff2583319a4af2e46e05e694'
/** What may only change after an operator looked at it */
const OURS = ['infra', 'app/utils/copies.ts']
$.cwd(ROOT)

class Stop extends Error {
  constructor(message: string, public code = 1) {
    super(message)
  }
}
const say = (text: string) => console.log(`${new Date().toTimeString().slice(0, 8)} ${text}`)
const nomad = (args: string[]) => $`${NOMAD} ${args}`.nothrow().quiet()
async function ask(args: string[]) {
  const { exitCode, stdout, stderr } = await nomad(args)
  if (exitCode) throw new Stop(`nomad ${args.slice(0, 2).join(' ')} failed: ${stderr.toString().trim().slice(-600)}`)
  return stdout.toString()
}

interface Running { copy: Copy; image: string; current: boolean; version?: string; /** People in this copy; unknown when it doesn't answer */ playing?: number }
interface Group { Name: string; Services: { Name: string }[] | null; Tasks: { Config: { image: string } }[] }

/** What Nomad runs now */
async function look(): Promise<Running[]> {
  const found = await nomad(['job', 'inspect', '-namespace=apps', JOB])
  if (found.exitCode) {
    if (/No job/.test(found.stderr.toString())) return []
    throw new Stop('could not read the job: ' + found.stderr.toString().trim().slice(-400))
  }
  const groups: Group[] = JSON.parse(found.stdout.toString()).Job.TaskGroups
  const allocs: { ID: string; TaskGroup: string; ClientStatus: string; DesiredStatus: string }[] = JSON.parse(await ask(['job', 'allocs', '-namespace=apps', '-json', JOB]))
  return Promise.all(groups.filter(({ Name }) => (COPIES as readonly string[]).includes(Name)).map(async ({ Name, Services, Tasks }) => {
    const running: Running = { copy: Name as Copy, image: Tasks[0]!.Config.image, current: !!Services?.some(({ Name }) => Name === JOB) }
    const alloc = allocs.find(({ TaskGroup, ClientStatus, DesiredStatus }) => TaskGroup === Name && ClientStatus === 'running' && DesiredStatus === 'run')
    // Nobody can play in a copy that is down.
    if (!alloc) return { ...running, playing: 0 }
    const said = await nomad(['alloc', 'exec', '-namespace=apps', '-task', 'web', alloc.ID, 'sh', '-c', 'wget -qO- http://127.0.0.1:$PORT/_copy'])
    try {
      const { version, playing } = JSON.parse(said.stdout.toString())
      return { ...running, version, playing }
    } catch {
      return running
    }
  }))
}
const tell = (copies: Running[]) => copies.forEach(({ copy, version, playing, current }) => say(`copy ${copy}: ${version?.slice(0, 7) ?? 'no answer'}, ${playing ?? '?'} playing${current ? ', for new visitors' : ''}`))

/** Run the job with these images. Only the copies in `touched` may start again; anything else would end somebody's game. */
async function run(images: Partial<Record<Copy, string>>, current: Copy, touched: Copy[]) {
  const vars = [...Object.entries(images).map(([copy, image]) => `-var=${copy}=${image}`), `-var=current=${current}`]
  const plan = await nomad(['job', 'plan', '-no-color', ...vars, FILE]), text = plan.stdout.toString()
  // 1 means that there is something to change.
  if (plan.exitCode > 1 || (plan.exitCode && !text)) throw new Stop('the plan failed: ' + (plan.stderr.toString() || text).trim().slice(-800))
  if (/WARNING: Failed to place|Job Warnings/i.test(text)) throw new Stop('the plan has warnings; nothing was changed\n' + text)
  for (const [, name, what = ''] of text.matchAll(/^\S*\s*Task Group: "([^"]+)"(?: \((.*)\))?$/gm)) {
    // `web` is the one copy from before there were three.
    if (/create|destroy|migrate|stop|canary/.test(what) && name !== 'web' && !touched.includes(name as Copy)) throw new Stop(`the plan would also restart copy ${name} (${what}); nothing was changed`)
  }
  const index = text.match(/^Job Modify Index: (\d+)/m)?.[1]
  if (!index) throw new Stop('the plan has no index:\n' + text)
  await ask(['job', 'run', '-check-index', index, ...vars, FILE])
}

/** Is this what a visitor gets? */
async function reached(copy: Copy, version: string) {
  for (let i = 0; i < 20; i++) {
    try {
      const now = await (await fetch(SITE + '/api/copy', { signal: AbortSignal.timeout(5000) })).json() as { copy: string; version: string }
      if (now.copy === copy && now.version === version) break
    } catch {
      // The router is just changing over.
    }
    if (i === 19) return false
    await Bun.sleep(1000)
  }
  for (const path of ['/up', '/', '/games', '/multiplayer', '/api/next', '/api/matches', '/api/me']) {
    const response = await fetch(SITE + path, { signal: AbortSignal.timeout(20000) }).catch(() => undefined)
    if (!response?.ok) return false
  }
  return true
}
async function smoke(base: string, commit: string) {
  const test = await $`git show ${practice ? 'HEAD' : commit}:tests/smoke.mjs`.text()
  const { exitCode, stdout, stderr } = await $`docker run --rm -i --cap-drop ALL --security-opt no-new-privileges --memory 1g ${practice ? ['--network', 'host'] : []} ${NODE} node --input-type=module - ${base} < ${new Response(test)}`.nothrow().quiet()
  if (exitCode) say((stdout.toString() + stderr.toString()).slice(-2500))
  return !exitCode
}

async function build(commit: string) {
  if (practice) return practice
  const store = await Bun.file(join(process.env.GINGER_INFRA ?? join(homedir(), 'Projects/ginger-infra'), '.secrets/platform.env')).text()
  const value = (name: string) => store.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.replace(/["']/g, '') ?? ''
  const registry = value('REGISTRY_HOST'), login = mkdtempSync(join(tmpdir(), 'vibegames-'))
  try {
    const { exitCode } = await $`docker --config ${login} login ${registry} --username ${value('REGISTRY_USERNAME')} --password-stdin < ${new Response(value('REGISTRY_PASSWORD'))}`.nothrow().quiet()
    if (exitCode) throw new Stop('could not log in to ' + registry)
    const tag = `${registry}/apps/vibegames:${commit}`, built = await $`git archive ${commit} | docker build --platform linux/amd64 --build-arg VERSION=${commit} --tag ${tag} -`.nothrow().quiet()
    if (built.exitCode) throw new Stop('the image was not built: ' + built.stderr.toString().slice(-1500))
    const pushed = await $`docker --config ${login} push --quiet ${tag}`.nothrow().quiet()
    if (pushed.exitCode) throw new Stop('the image was not pushed: ' + pushed.stderr.toString().slice(-600))
    const digests: string[] = JSON.parse(await $`docker image inspect --format ${'{{json .RepoDigests}}'} ${tag}`.text())
    const image = digests.find(digest => digest.startsWith(`${registry}/apps/vibegames@sha256:`))
    if (!image) throw new Stop('the registry gave no digest')
    return image
  } finally {
    rmSync(login, { recursive: true, force: true })
  }
}
/** The newest commit on main */
async function newest() {
  if (practice) return process.env.PRACTICE_VERSION!
  await $`git fetch --quiet origin main`
  return (await $`git rev-parse origin/main`.text()).trim()
}
const checks = async (commit: string) => (await $`gh api ${`repos/${REPOSITORY}/commits/${commit}/check-runs`} --jq ${'any(.check_runs[]; .name == "verify" and .conclusion == "success")'}`.text()).trim() === 'true'
/** Is the tool in this checkout the one that main has? */
const ours = async (commit: string) => !(await $`git diff --quiet HEAD ${commit} -- ${OURS}`.nothrow().quiet()).exitCode

const imagesOf = (copies: Running[]) => Object.fromEntries(copies.map(({ copy, image }) => [copy, image])) as Partial<Record<Copy, string>>
/** Where the new version can go: an empty place first, then the copy where nobody has played the longest. Never the current one. */
function place(copies: Running[], current?: Copy): Copy | undefined {
  // They take turns, so the one that comes round next is the oldest.
  const turn = current ? COPIES.indexOf(current) : -1, order = COPIES.map((_, i) => COPIES[(turn + 1 + i) % COPIES.length]!).filter(copy => copy !== current)
  return order.find(copy => !copies.some(other => other.copy === copy)) ?? order.find(copy => copies.find(other => other.copy === copy)!.playing === 0)
}

async function release(commit: string) {
  if (!practice) {
    if ((await $`git status --porcelain`.text()).trim()) throw new Stop('the working tree has changes')
    if (!await ours(commit)) throw new Stop(`${OURS.join(' or ')} is different on main. Look at what changed and update this checkout first`)
    if (!await checks(commit)) throw new Stop(`the check 'verify' has not passed on ${commit}`)
  }
  let copies = await look()
  tell(copies)
  const now = copies.find(({ current }) => current)
  if (now?.version === commit) return say('this commit is live already')
  const full = () => new Stop('people are playing in every copy that could be replaced; nothing was changed', 75)
  if (!place(copies, now?.copy)) throw full()
  const image = await build(commit)
  say('image ' + image)
  // Somebody may have started a game while it was built.
  copies = await look()
  const copy = place(copies, now?.copy)
  if (!copy) throw full()
  say(`starting ${commit.slice(0, 7)} in copy ${copy}`)
  await run({ ...imagesOf(copies), [copy]: image }, now?.copy ?? copy, [copy])
  await Bun.sleep(practice ? 3000 : 6000)
  // Once more when it fails: a slow answer from the other side of an ocean is no reason to give up.
  if (!await smoke(SITE + inCopy('', copy), commit) && !await smoke(SITE + inCopy('', copy), commit)) {
    // Nobody was ever there, so make room for the next version.
    const { [copy]: _, ...rest } = imagesOf(await look())
    if (now) await run(rest, now.copy, [copy])
    throw new Stop(`the new version failed its test in copy ${copy}. Visitors never saw it`)
  }
  say('the new copy passed its test')
  if (now) await switchTo(copy, commit, now)
  else if (!await reached(copy, commit)) throw new Stop('the site does not answer as it should')
  say(`released ${commit}`)
  if (!practice) await mark(commit, 'success', 'On games.gingermedia.biz')
}
/** New visitors go to this copy from now on. Nobody who plays notices. */
async function switchTo(copy: Copy, version: string, back?: Running) {
  const images = imagesOf(await look())
  await run(images, copy, [])
  if (await reached(copy, version)) return
  if (!back) throw new Stop('the site does not answer as it should')
  await run(images, back.copy, [])
  throw new Stop(`the site did not answer as it should, so new visitors go to copy ${back.copy} again`)
}

const mark = (commit: string, state: 'pending' | 'success' | 'error' | 'failure', description: string) =>
  $`gh api ${`repos/${REPOSITORY}/statuses/${commit}`} -f context=live -f state=${state} -f description=${description}`.nothrow().quiet()
/** For the timer. GitHub remembers how it went, as the commit status `live`. */
async function auto() {
  const commit = await newest(), now = await fetch(SITE + '/api/copy', { signal: AbortSignal.timeout(10000) }).then(response => response.json()).catch(() => undefined) as { version?: string } | undefined
  // A site that doesn't answer is no reason to start something new.
  if (!now?.version || now.version === commit) return
  const said: { state: string; description: string }[] = JSON.parse(await $`gh api ${`repos/${REPOSITORY}/commits/${commit}/statuses`} --jq ${'[.[] | select(.context == "live") | {state, description}]'}`.text())
  const tries = said.filter(({ state }) => state === 'error').length
  const wait = async (description: string) => {
    if (said[0]?.description !== description) await mark(commit, 'pending', description)
  }
  if (said[0]?.state === 'failure' || !await checks(commit)) return
  if (!await ours(commit)) return wait('The release itself changed: an operator looks at it first')
  try {
    await release(commit)
  } catch (error) {
    if (error instanceof Stop && error.code === 75) return wait('People are playing in every copy: goes live when one is free')
    if (tries < 2) await mark(commit, 'error', `Did not go live, trying again (${tries + 1} of 3)`)
    else await mark(commit, 'failure', 'Did not go live. The version before it stays')
    throw error
  }
}

try {
  const [what, to] = process.argv.slice(2)
  if (what === '--status') tell(await look())
  else if (what === '--to') {
    const copies = await look(), goal = copies.find(({ copy }) => copy === to)
    if (!goal?.version) throw new Stop(`copy ${to} is not running`)
    await switchTo(goal.copy, goal.version)
    say(`new visitors go to copy ${goal.copy}, ${goal.version.slice(0, 7)}`)
  } else if (what === '--auto') await auto()
  else if (what) throw new Stop('usage: bun infra/release.ts [--status | --to a|b|c | --auto]')
  else await release(await newest())
} catch (error) {
  if (!(error instanceof Stop)) throw error
  console.error('error: ' + error.message)
  process.exit(error.code)
}
