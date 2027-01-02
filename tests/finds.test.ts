import { expect, test } from 'bun:test'
import { useGames } from '../app/composables/useGames'
import { INKS } from '../app/finds/ink'
import { DRAWN, PICTURES, findSvg, hole, paint, pictureOf } from '../app/finds'
import { stampOf } from '../app/finds/dress'
import { loadPicture } from '../app/finds/load'
import { PICTURE_OF, rarity } from '../app/utils/finds'

const finds = PICTURES.flatMap(picture => picture.finds.map(find => ({ ...find, picture })))

test('pictures of twelve finds: six common, four uncommon and two rare', () => {
  for (const { finds } of PICTURES) expect(finds.map((_, i) => rarity(i)).join(' ')).toBe('common '.repeat(6) + 'uncommon '.repeat(4) + 'rare rare')
  for (const key of ['id', 'name', 'text'] as const) expect(new Set(finds.map(find => find[key])).size).toBe(PICTURES.length * 12)
  expect(new Set(PICTURES.map(({ id }) => id)).size).toBe(PICTURES.length)
  for (const { id, name, text, place } of finds) {
    // An id goes into the database and into a URL, so it never changes
    expect(id).toMatch(/^[a-z]{3,12}$/)
    expect(name.length).toBeLessThanOrEqual(30)
    expect(text.length).toBeLessThanOrEqual(44)
    expect(place).toMatch(/^[a-z]/)
  }
})

// A new game joins the picture that fits its style, or brings one of its own.
test('every game gives finds from one picture', () => {
  const games = useGames().getAllGames().map(({ slug }) => slug)
  expect(PICTURES.flatMap(({ games }) => games).sort()).toEqual([...games].sort())
  for (const game of games) expect(PICTURE_OF[game]).toEqual([pictureOf(game)!.id, pictureOf(game)!.title])
  expect(pictureOf('snake')?.id).toBe('garden')
})

test('a find is a small flat drawing in our own inks', () => {
  for (const { id, art } of DRAWN.flatMap(({ finds }) => finds)) {
    for (const [ink] of art.matchAll(/#[0-9a-f]+/gi)) expect([id, INKS.includes(ink!)]).toEqual([id, true])
    expect([id, /<(?!\/?(g|path|rect|ellipse|circle)\b)/.test(art)]).toEqual([id, false])
    expect([id, /url|href|NaN|undefined|Infinity/.test(art)]).toEqual([id, false])
    expect([id, art.length < 5500]).toEqual([id, true])
  }
})

// Otherwise people see an older drawing than the one in the source.
test('a picture with a look was baked after its last change: bun scripts/finds-bake.ts', async () => {
  for (const picture of DRAWN.filter(({ look }) => look)) {
    const { of: from, finds } = await Bun.file(`app/finds/baked/${picture.id}.json`).json()
    expect([picture.id, from]).toEqual([picture.id, stampOf(picture)])
    expect(Object.keys(finds)).toEqual(picture.finds.map(({ id }) => id))
  }
  for (const { look, back, finds } of PICTURES.filter(({ look }) => look)) {
    for (const { art, cut } of finds) {
      expect(art.length).toBeLessThan(60000)
      if (look === 'pixel') expect(art).not.toContain('<image')
      else expect([art.startsWith('<image href="data:image/webp'), !!cut]).toEqual([true, true])
    }
    expect(back).toStartWith('<image href="data:image/webp')
  }
})

test('every tag in a drawing closes, also in a whole picture', () => {
  const check = (svg: string) => {
    const open: string[] = []
    for (const [, end, tag, alone] of svg.matchAll(/<(\/?)([a-z]+)[^>]*?(\/?)>/g)) {
      if (end) expect(open.pop()).toBe(tag!)
      else if (!alone) open.push(tag!)
    }
    expect(open).toEqual([])
  }
  for (const find of finds) check(findSvg(find))
  for (const picture of PICTURES) check(paint(picture, () => true))
})

test('everything lies in its picture, and no two finds in the same place', () => {
  for (const { finds } of PICTURES) {
    for (const [i, { id, at: [x, y, size] }] of finds.entries()) {
      // Big enough to recognise on a phone, and with its middle well inside
      expect([id, size >= 0.7 && size <= 2.5, x > 40 && x < 920, y > 40 && y < 570]).toEqual([id, true, true, true])
      for (const { id: other, at } of finds.slice(i + 1)) expect([id, other, Math.hypot(at[0] - x, at[1] - y) > 45]).toEqual([id, other, true])
    }
  }
})

test('a hole has one ink, and only a finished picture moves', () => {
  const [picture] = PICTURES, [first] = picture!.finds
  expect(new Set([...hole(first!.art, '#151a2e').matchAll(/#[0-9a-f]+/g)].map(String))).toEqual(new Set(['#151a2e']))
  const some = paint(picture!, id => id === first!.id)
  expect(some.match(/data-find/g)).toHaveLength(1)
  for (const picture of PICTURES) {
    expect(paint(picture, id => id !== picture.finds[3]!.id)).not.toContain(' class="mv-on')
    expect(paint(picture, () => true)).toContain(' class="mv-on')
  }
})

test('a browser can load every picture by itself', async () => {
  for (const picture of PICTURES) expect(await loadPicture(picture.id)).toEqual(picture)
  expect(await loadPicture('nothing')).toBeUndefined()
})
