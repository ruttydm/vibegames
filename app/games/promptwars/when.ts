/** Conditions in plain words, such as "horse within 200 m and resolve below 60". Used by standing orders, by `when` in an order, and by `wait`. */
export type Who = 'enemy' | 'foot' | 'horse' | 'guns'
export type Leaf =
  | { k: 'within' | 'beyond'; who: Who; m: number; of?: string }
  | { k: 'stat'; what: 'resolve' | 'men' | 'powder' | 'tired'; below: boolean; n: number; of?: string }
  | { k: 'state'; what: 'breaks' | 'dies' | 'arrives' | 'fights' | 'flanked' | 'shot' | 'seen' | 'idle'; of?: string }
  | { k: 'reaches'; of?: string; place: string }
  | { k: 'town'; what: 'taken' | 'lost' | 'attacked'; town: string }
  | { k: 'after'; seconds: number }
  | { k: 'signal'; name: string }
  | { k: 'always' }
export type Cond = Leaf | { k: 'all' | 'any'; of: Cond[] } | { k: 'not'; of: Cond }

const WHO: Record<string, Who> = { enemy: 'enemy', enemies: 'enemy', anyone: 'enemy', foot: 'foot', infantry: 'foot', horse: 'horse', cavalry: 'horse', guns: 'guns', artillery: 'guns', cannon: 'guns' }
export const CONDITIONS = `enemy within 300 m · horse within 200 m · foot beyond 400 m · guns within 900 m of pin A
resolve below 40 · men below 50% · powder below 15 · tired above 70 · resolve below 30 of 2/II
breaks · B12 breaks · 3/I dies · flanked · under fire · fighting · arrived · idle
3/I reaches pin A · Ligny taken · Ligny lost · Ligny attacked
after 90 s · after 3 min · signal red · always
Combine with "and", "or" and "not". Without a name it is about the unit that has the order.`

/** Read a condition, or say what is wrong with it. */
export function readCond(text: string, known: { town: (name: string) => string | undefined }): Cond | string {
  const s = text.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!s || s.length > 300) return 'Empty or too long condition'
  for (const [word, k] of [[' or ', 'any'], [' and ', 'all']] as const) {
    if (!s.includes(word)) continue
    const of: Cond[] = []
    for (const part of s.split(word)) {
      const cond = readCond(part, known)
      if (typeof cond === 'string') return cond
      of.push(cond)
    }
    return { k, of }
  }
  if (s.startsWith('not ')) {
    const of = readCond(s.slice(4), known)
    return typeof of === 'string' ? of : { k: 'not', of }
  }
  let m: RegExpMatchArray | null
  if (s === 'always') return { k: 'always' }
  if ((m = s.match(/^(\w+) (within|beyond|closer than|further than) (\d+) ?(?:m|metres|meters)?(?: of (.+))?$/)) && WHO[m[1]!]) return { k: /within|closer/.test(m[2]!) ? 'within' : 'beyond', who: WHO[m[1]!]!, m: Number(m[3]), of: m[4] }
  if ((m = s.match(/^(?:(.+?) )?(resolve|morale|men|powder|ammo|tired|fatigue) (below|under|above|over) (\d+) ?%?(?: of (.+))?$/))) {
    const what = ({ morale: 'resolve', ammo: 'powder', fatigue: 'tired' } as Record<string, string>)[m[2]!] ?? m[2]
    return { k: 'stat', what: what as 'resolve', below: /below|under/.test(m[3]!), n: Number(m[4]), of: m[5] ?? m[1] }
  }
  if ((m = s.match(/^after (\d+) ?(s|sec|seconds?|m|min|minutes?)$/))) return { k: 'after', seconds: Number(m[1]) * (m[2]!.startsWith('m') ? 60 : 1) }
  if ((m = s.match(/^signal ([a-z0-9 _-]{1,20})$/))) return { k: 'signal', name: m[1]!.replace(/_/g, ' ') }
  if ((m = s.match(/^(?:(.+?) )?(?:reaches|is at|reached|at) (.+)$/))) return { k: 'reaches', of: m[1], place: m[2]! }
  if ((m = s.match(/^(.+) (?:is )?(taken|captured|lost|attacked|threatened)$/))) {
    const town = known.town(m[1]!)
    if (town) return { k: 'town', town, what: m[2] === 'captured' ? 'taken' : m[2] === 'threatened' ? 'attacked' : m[2] as 'taken' }
  }
  const states: [RegExp, 'breaks' | 'dies' | 'arrives' | 'fights' | 'flanked' | 'shot' | 'seen' | 'idle'][] = [
    [/^(?:(.+?) )?(?:breaks|broken|routs|routed|runs|flees)$/, 'breaks'], [/^(?:(.+?) )?(?:dies|dead|destroyed|gone)$/, 'dies'], [/^(?:(.+?) )?(?:arrived|arrives|done)$/, 'arrives'],
    [/^(?:(.+?) )?(?:is )?(?:fighting|in melee|fights|charged)$/, 'fights'], [/^(?:(.+?) )?(?:is )?flanked$/, 'flanked'], [/^(?:(.+?) )?(?:is )?(?:under fire|shot at|hit)$/, 'shot'],
    [/^(?:(.+?) )?(?:is )?(?:seen|spotted|in sight)$/, 'seen'], [/^(?:(.+?) )?(?:is )?idle$/, 'idle']
  ]
  for (const [test, what] of states) if ((m = s.match(test))) return { k: 'state', what, of: m[1] }
  return `I can't read the condition "${text}". Examples:\n${CONDITIONS}`
}
