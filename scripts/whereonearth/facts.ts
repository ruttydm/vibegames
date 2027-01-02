/**
 * Is every fact of Where on Earth still in the article that it comes from? bun scripts/whereonearth/facts.ts <folder for the articles> [code …]
 * It asks English Wikipedia for one article at a time, keeps it in the folder, and lists the facts whose words it can't find.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CITIES } from '../../app/games/whereonearth/cities'
import { COUNTRIES } from '../../app/games/whereonearth/countries'

const [folder, ...only] = process.argv.slice(2)
if (!folder) throw new Error('Where do the articles go?')
mkdirSync(folder, { recursive: true })
const facts = [...COUNTRIES.map(({ iso, fact, source, check }) => ({ key: iso, fact, source, check })), ...CITIES].filter(({ key }) => !only.length || only.includes(key))

async function article(title: string) {
  const file = join(folder!, `${title.replace(/[^\p{L}\d]+/gu, '_')}.txt`)
  if (existsSync(file)) return readFileSync(file, 'utf8')
  const query = new URLSearchParams({ action: 'query', prop: 'extracts', explaintext: '1', redirects: '1', format: 'json', formatversion: '2', titles: title })
  for (let tries = 0; tries < 8; tries++) {
    const answer = await fetch(`https://en.wikipedia.org/w/api.php?${query}`, { headers: { 'user-agent': 'map-build-script/1.0' } })
    if (answer.ok) {
      const text = (await answer.json()).query.pages[0].extract ?? ''
      writeFileSync(file, text)
      await Bun.sleep(900)
      return text as string
    }
    await Bun.sleep(1000 * (Number(answer.headers.get('retry-after')) || 10))
  }
  throw new Error(`No answer for ${title}`)
}

let missing = 0
for (const { key, fact, source, check } of facts) {
  const text = (await article(source)).replace(/[  ]/g, ' ').replace(/[–‑]/g, '-')
  const found = new RegExp(check.replace(/[–‑]/g, '-'), 'i').exec(text)
  if (found) {
    if (only.length) console.log(`${key}: …${text.slice(Math.max(0, found.index - 160), found.index + 200).replace(/\n/g, ' ')}…`)
    continue
  }
  missing++
  console.log(`${key} | ${source} (${text.length} characters) | not found: ${check}\n    ${fact}`)
}
console.log(`${facts.length - missing} of ${facts.length} facts found`)
process.exit(missing ? 1 : 0)
