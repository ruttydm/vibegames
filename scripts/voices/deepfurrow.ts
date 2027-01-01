/**
 * Speaks every line of Deep Furrow that is new or changed: bun scripts/voices/deepfurrow.ts [who …] [--again]
 * The words come from script.ts, the voices from scripts/voices/deepfurrow. Needs a Mac with the voice model of the explainer-video skill.
 * Writes public/games/deepfurrow/voices/ and app/games/deepfurrow/voices.ts. To change a voice, see `voices.py cast`.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { everyLine } from '../../app/games/deepfurrow/script'

interface Recording { file: string; seconds: number }
const args = process.argv.slice(2), who = args.filter(a => !a.startsWith('--'))
const out = resolve('public/games/deepfurrow/voices'), lines = everyLine(), work = mkdtempSync(join(tmpdir(), 'voices-')), list = join(work, 'lines.json')
// Marrow and Bramble each say what they say together.
const single = lines.flatMap(line => line.who === 'both' ? ['marrow', 'bramble'].map(who => ({ ...line, who })) : [line])
await Bun.write(list, JSON.stringify(single))
const run = Bun.spawn([join(homedir(), '.local/share/mlx-tts/.venv/bin/python'), 'scripts/voices/voices.py', 'say', 'scripts/voices/deepfurrow/voices.json', list, out, ...who.length ? ['--who', who.join()] : [], ...args.includes('--again') ? ['--again'] : []], { stdout: 'inherit', stderr: 'inherit' })
const failed = await run.exited
rmSync(work, { recursive: true })
if (failed) process.exit(1)

const made: Record<string, Recording> = await Bun.file(join(out, 'manifest.json')).json(), pairs = new Set<string>()
for (const { text } of lines.filter(({ who }) => who === 'both')) {
  const parts = ['marrow', 'bramble'].map(who => made[`${who}: ${text}`]!), long = Math.max(...parts.map(({ seconds }) => seconds))
  const file = `both-${createHash('sha1').update(parts.map(({ file }) => file).join()).digest('hex').slice(0, 10)}.mp3`
  pairs.add(file)
  made[`both: ${text}`] = { file, seconds: long }
  if (existsSync(join(out, file))) continue
  // The quick one takes as long as the slow one, so they end together.
  const [a, b] = parts.map(({ seconds }) => (seconds / long).toFixed(4)), mix = Bun.spawnSync(['ffmpeg', '-v', 'error', '-y', ...parts.flatMap(({ file }) => ['-i', join(out, file)]), '-filter_complex', `[0]atempo=${a}[a];[1]atempo=${b}[b];[a][b]amix=2:normalize=0,volume=.72,alimiter=limit=.89:level=0`, '-ac', '1', '-b:a', '56k', join(out, file)])
  if (mix.exitCode) throw new Error(mix.stderr.toString())
}
for (const file of readdirSync(out)) if (file.startsWith('both-') && !pairs.has(file)) rmSync(join(out, file))
const quote = (text: string) => `'${text.replaceAll('\'', '\\\'')}'`
const clips = lines.map(({ who, text }) => {
  const one = made[`${who}: ${text}`]
  if (!one) throw new Error(`No recording of ${who}: ${text}`)
  return `  ${quote(`${who}: ${text}`)}: ['${one.file}', ${one.seconds.toFixed(2)}]`
})
await Bun.write('app/games/deepfurrow/voices.ts', `// Written by scripts/voices/deepfurrow.ts. Who says what: the recording, and its length in seconds.\nexport const CLIPS: Record<string, [file: string, seconds: number]> = {\n${clips.join(',\n')}\n}\n`)
console.log(`${clips.length} lines in voices.ts`)
