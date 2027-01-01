/**
 * Speaks every line of Heavy Starch that has no recording yet: bun scripts/voices/say.ts [who …] [--again]
 * The words come from script.ts, the voices from scripts/voices/cast. Needs a Mac with the voice model of the explainer-video skill.
 * Writes public/games/heavystarch/voices/*.mp3 and app/games/heavystarch/voices.ts, and removes recordings nobody uses.
 */
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { everyLine, type Line } from '../../app/games/heavystarch/script'
import { RATE } from '../../app/games/heavystarch/plan'

const args = process.argv.slice(2), who = args.filter(a => !a.startsWith('--')), again = args.includes('--again')
const out = resolve('public/games/heavystarch/voices'), share = join(homedir(), '.local/share')
mkdirSync(out, { recursive: true })
/** The same words give the same name, so a browser may keep a recording forever. */
const name = ([who, text]: Line) => `${who}-${(Bun.hash.crc32(text) >>> 0).toString(16).padStart(8, '0')}.mp3`
const lines = everyLine(), todo = lines.filter(line => (!who.length || who.includes(line[0])) && (again || !existsSync(join(out, name(line)))))
console.log(`${lines.length} lines, ${todo.length} to speak`)
if (todo.length) {
  const work = Bun.spawn([join(share, 'mlx-tts/.venv/bin/python'), 'scripts/voices/say.py', join(share, 'pocket-tts/.venv/bin/python')], { stdin: new Blob([JSON.stringify(todo.map(line => ({ who: line[0], text: line[1], mood: line[2], out: join(out, name(line)) })))]), stdout: 'inherit', stderr: 'inherit' })
  if (await work.exited) process.exit(1)
}
const used = new Set(lines.map(name))
for (const file of readdirSync(out)) if (!used.has(file)) rmSync(join(out, file))
const clips = lines.map((line) => {
  const seconds = Number(Bun.spawnSync(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(out, name(line))]).stdout.toString())
  if (!(seconds > .2)) throw new Error(`No recording of ${line[0]}: ${line[1]}`)
  return `  ${JSON.stringify(`${line[0]}: ${line[1]}`).replace(/^"|"$/g, '\'')}: ['${name(line)}', ${Math.ceil(seconds * RATE)}]`
})
await Bun.write('app/games/heavystarch/voices.ts', `// Written by scripts/voices/say.ts. Who says what: the recording, and its length in ticks.\nexport const CLIPS: Record<string, [file: string, ticks: number]> = {\n${clips.join(',\n')}\n}\n`)
