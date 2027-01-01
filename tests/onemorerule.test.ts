import { expect, test } from 'bun:test'
import { blunder, LEVELS } from '../app/games/onemorerule/bot'
import { COMPUTER, MATCHES, Match, PACES, PLAYERS } from '../app/games/onemorerule/engine'
import { at, hasKing, inDanger, moves, pass, play, reach, type Laws, type Piece, type Position, type Side, type Type } from '../app/games/onemorerule/moves'
import { CARDS, deal, lawsOf, type CardId, type Played } from '../app/games/onemorerule/rules'

const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647
const laws = (...ids: (CardId | Played)[]) => lawsOf([{ id: 'grow' as const, round: 0 }, ...ids.map(id => typeof id === 'string' ? { id, round: 0 } : id)])
/** A board from a list such as 'K' for a white king and 'k' for a black one */
const LETTERS: Record<string, Type> = { p: 'pawn', r: 'rook', k: 'king', n: 'knight', b: 'bishop', q: 'queen', c: 'cannon', a: 'archer', o: 'bomb' }
function board(men: Record<string, [number, number][]>, turn: Side = 0): Position {
  const cells: (Piece | null)[] = Array.from({ length: 64 }, () => null)
  let id = 0
  for (const [letter, spots] of Object.entries(men)) {
    for (const [x, y] of spots) cells[at(x, y)] = letter === '*' ? { id: id++, side: 2, type: 'cow' } : { id: id++, side: letter < 'a' ? 0 : 1, type: LETTERS[letter.toLowerCase()]! }
  }
  return { cells, turn, round: 0, last: [-1, -1] }
}
const goes = (position: Position, x: number, y: number, under: Laws) => reach(position, at(x, y), under).sort((a, b) => a - b)
const spots = (...list: [number, number][]) => list.map(([x, y]) => at(x, y)).sort((a, b) => a - b)

test('every piece moves the way its card says', () => {
  const plain = laws()
  expect(goes(board({ P: [[3, 4]], p: [[2, 3], [4, 3]] }), 3, 4, plain)).toEqual(spots([2, 3], [3, 3], [4, 3]))
  expect(goes(board({ P: [[3, 4]], p: [[3, 3]] }), 3, 4, plain)).toEqual([])
  expect(goes(board({ p: [[3, 4]] }), 3, 4, plain)).toEqual(spots([3, 5]))
  expect(goes(board({ R: [[0, 0]], P: [[2, 0]], p: [[0, 2]] }), 0, 0, plain)).toEqual(spots([1, 0], [0, 1], [0, 2]))
  expect(goes(board({ N: [[0, 0]] }), 0, 0, plain)).toEqual(spots([1, 2], [2, 1]))
  expect(goes(board({ B: [[0, 0]], p: [[2, 2]] }), 0, 0, plain)).toEqual(spots([1, 1], [2, 2]))
  expect(goes(board({ Q: [[3, 3]] }), 3, 3, plain)).toHaveLength(27)
  expect(goes(board({ K: [[0, 0]] }), 0, 0, plain)).toHaveLength(3)
  // Over exactly one: not the first, not the third.
  expect(goes(board({ C: [[0, 0]], p: [[2, 0], [4, 0], [6, 0], [0, 1]] }), 0, 0, plain)).toEqual(spots([1, 0], [4, 0]))
  expect(goes(board({ A: [[0, 0]], p: [[1, 0], [2, 0], [2, 2]] }), 0, 0, plain)).toEqual(spots([0, 1], [1, 1], [2, 0], [2, 2]))
  expect(goes(board({ O: [[0, 0]], p: [[1, 0]] }), 0, 0, plain)).toEqual(spots([0, 1], [1, 1]))
  // The small board ends a square earlier.
  expect(goes(board({ R: [[1, 1]] }), 1, 1, lawsOf([]))).toEqual(spots([2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [1, 2], [1, 3], [1, 4], [1, 5], [1, 6]))
})

test('the odd rules', () => {
  const pawn = board({ P: [[3, 4]], p: [[3, 3], [2, 3]] })
  expect(goes(pawn, 3, 4, laws('crooked'))).toEqual(spots([3, 3], [4, 3]))
  expect(goes(pawn, 3, 4, laws('sidestep'))).toEqual(spots([2, 3], [2, 4], [4, 4]))
  expect(goes(board({ K: [[0, 0]], P: [[1, 0]] }), 0, 0, laws('sprint'))).toEqual(spots([0, 1], [0, 2], [1, 1], [2, 2]))
  const water = { id: 'water' as const, round: 0, cells: spots([2, 0], [1, 2]) }
  expect(goes(board({ R: [[0, 0]], P: [[0, 1]] }), 0, 0, laws(water))).toEqual(spots([1, 0]))
  expect(goes(board({ N: [[0, 0]] }), 0, 0, laws(water))).toEqual(spots([2, 1]))
  expect(goes(board({ R: [[0, 0]], P: [[0, 1]], p: [[6, 0]] }), 0, 0, laws('around'))).toEqual(spots([1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0]))
  // A free lap ends where it began.
  expect(new Set(goes(board({ R: [[0, 0]] }), 0, 0, laws('around'))).has(0)).toBe(false)
  const hungry = board({ R: [[0, 0]], K: [[7, 7]], r: [[0, 5]] })
  expect(moves(hungry, laws('hunger'))).toEqual([{ from: 0, to: at(0, 5) }])
  const again = { ...hungry, last: [0, -1] as [number, number] }
  expect(moves(again, laws('encore')).every(({ from }) => from === at(7, 7))).toBe(true)
})

test('trades follow one another', () => {
  expect(laws('trade').like).toMatchObject({ rook: 'bishop', bishop: 'rook', knight: 'knight' })
  expect(laws('trade', 'trade2').like).toMatchObject({ knight: 'queen', queen: 'knight' })
  expect(laws('trade', 'trade2', 'merry').like).toMatchObject({ rook: 'queen', knight: 'rook', bishop: 'knight', queen: 'bishop' })
  expect(goes(board({ R: [[0, 0]] }), 0, 0, laws('trade'))).toEqual(goes(board({ B: [[0, 0]] }), 0, 0, laws()))
})

test('what a move does to the board', () => {
  const at2 = (position: Position, x: number, y: number) => position.cells[at(x, y)]?.type
  // The archer stays where it is.
  const shot = play(board({ A: [[0, 4]], p: [[2, 4]] }), { from: at(0, 4), to: at(2, 4) }, laws())
  expect([at2(shot, 0, 4), at2(shot, 2, 4)]).toEqual(['archer', undefined])
  // The bomb takes everything with it, except the cow.
  const bang = play(board({ 'R': [[0, 4]], 'o': [[4, 4]], 'k': [[5, 5]], 'P': [[3, 3]], '*': [[4, 5]], 'K': [[7, 7]] }), { from: at(0, 4), to: at(4, 4) }, laws())
  expect(bang.cells.filter(Boolean).map(piece => piece!.type).sort()).toEqual(['cow', 'king'])
  expect(hasKing(bang, 1)).toBe(false)
  // An archer is far enough away.
  expect(at2(play(board({ A: [[2, 4]], o: [[4, 4]] }), { from: at(2, 4), to: at(4, 4) }, laws()), 2, 4)).toBe('archer')
  const taken = board({ Q: [[0, 4]], p: [[4, 4]], K: [[7, 7]], r: [[7, 6]] })
  expect(at2(play(taken, { from: at(0, 4), to: at(4, 4) }, laws('copy')), 4, 4)).toBe('pawn')
  expect(at2(play(taken, { from: at(7, 7), to: at(7, 6) }, laws('copy')), 7, 6)).toBe('king')
  expect(at2(play(board({ P: [[3, 1]] }), { from: at(3, 1), to: at(3, 0) }, laws('crown')), 3, 0)).toBe('queen')
  expect(at2(play(board({ P: [[3, 1]] }), { from: at(3, 1), to: at(3, 0) }, laws()), 3, 0)).toBe('pawn')
  const tunnel = laws({ id: 'doors', round: 0, cells: [at(1, 2), at(6, 5)] })
  expect(at2(play(board({ R: [[1, 0]] }), { from: at(1, 0), to: at(1, 2) }, tunnel), 6, 5)).toBe('rook')
  expect(at2(play(board({ R: [[1, 0]], p: [[6, 5]] }), { from: at(1, 0), to: at(1, 2) }, tunnel), 1, 2)).toBe('rook')
  // The belt and the cow move after the round, not after white.
  const fair = board({ 'P': [[7, 3]], 'p': [[0, 4]], '*': [[2, 7]] })
  expect(at2(pass(fair, laws('belt')), 7, 3)).toBe('pawn')
  const round = pass({ ...fair, turn: 1 }, laws('belt'))
  expect([at2(round, 0, 3), at2(round, 7, 4), at2(round, 2, 0), round.round]).toEqual(['pawn', 'pawn', 'cow', 1])
  expect(at2(pass({ ...board({ '*': [[2, 7]], 'P': [[2, 0]] }), turn: 1 }, laws()), 2, 7)).toBe('cow')
})

test('the deck starts with chess and ends in the dark', () => {
  for (let seed = 1; seed < 60; seed++) {
    const deck = deal(seeded(seed))
    expect(new Set(deck).size).toBe(deck.length)
    expect(deck).toHaveLength(23)
    expect(deck.slice(0, 3).sort()).toEqual(['bishop', 'crown', 'knight'])
    expect(deck[3]).toBe('grow')
    // Nothing is taken for granted before the dots are gone, and the book shuts before the masks go on.
    const place = (id: CardId) => deck.indexOf(id)
    expect(place('dark')).toBeLessThan(Math.min(...(['encore', 'copy', 'belt', 'cow', 'crooked', 'hunger', 'trade'] as const).map(id => place(id) < 0 ? 99 : place(id))))
    expect(place('shut')).toBeLessThan(place('mask'))
    for (const id of deck) expect(CARDS[id].icon ?? CARDS[id].piece).toBeDefined()
  }
})

const begin = (names: string[], seed = 5, solo = false) => {
  const match = new Match('RULE-TEST', false, solo, seeded(seed))
  const ids = names.map(name => match.add(name) as number)
  match.start(1000)
  return { match, ids }
}
/** Skip to this rule, as if everything before it had been played. */
function skipTo(match: Match, id: CardId) {
  const { deck, view } = match
  view.cards = deck.slice(0, deck.indexOf(id) + 1).map(id => ({ id, round: 0, cells: ['water', 'doors'].includes(id) ? [] : undefined }))
  match.laws = lawsOf(view.cards)
}

test('wrong moves are free with the dots on, and burn a match after that', () => {
  const { match, ids: [ann, bo] } = begin(['Ann', 'Bo'])
  const { view } = match
  expect(view).toMatchObject({ phase: 'move', mover: ann, matches: [MATCHES, MATCHES] })
  const wrong = { from: at(1, 5), to: at(1, 2) }
  expect(match.command(ann!, true, wrong, 2000)).toBe(false)
  expect(match.command(bo!, false, { from: at(1, 2), to: at(1, 3) }, 2000)).toBe(false)
  skipTo(match, 'dark')
  const { end, serial } = view
  expect(match.command(ann!, true, wrong, 2000)).toBe(true)
  expect(view.matches).toEqual([2, 3])
  expect(view.slip).toMatchObject({ who: 'Ann', side: 0, text: 'That’s a pawn. It can’t go there.' })
  // Still your turn, and the clock doesn't stop for it.
  expect(view).toMatchObject({ mover: ann, end, serial: serial + 1 })
  match.command(ann!, true, wrong, 2000)
  match.command(ann!, true, wrong, 2000)
  expect(view).toMatchObject({ phase: 'final', result: { winner: 1, why: 'White lost track' } })
  match.command(ann!, true, { again: true }, 3000)
  expect(view).toMatchObject({ phase: 'lobby', cards: [], result: undefined })
})

test('it says why a move isn’t allowed', () => {
  const { match } = begin(['Ann', 'Bo'])
  const say = (under: Laws, position: Position, from: [number, number], to: [number, number]) => {
    Object.assign(match, { laws: under, position })
    return match.why({ from: at(...from), to: at(...to) })
  }
  const men = board({ 'R': [[0, 0]], 'K': [[7, 7]], 'p': [[0, 5]], '*': [[3, 0]], 'P': [[5, 5]] })
  expect(say(laws(), men, [3, 3], [4, 4])).toContain('no piece')
  expect(say(laws(), men, [0, 5], [0, 6])).toContain('other side')
  expect(say(laws(), men, [3, 0], [3, 1])).toContain('cow')
  expect(say(laws(), men, [0, 0], [3, 0])).toBe('Nobody takes the cow.')
  expect(say(laws(), men, [7, 7], [5, 5])).toContain('your own')
  expect(say(laws('trade'), men, [0, 0], [0, 3])).toBe('That’s a rook, and it moves like a bishop now.')
  expect(say(laws('hunger'), men, [0, 0], [1, 0])).toContain('must take')
  expect(say(laws('encore'), { ...men, last: [0, -1] }, [0, 0], [1, 0])).toContain('No encores')
  expect(say(laws({ id: 'water', round: 0, cells: [at(1, 0)] }), men, [0, 0], [1, 0])).toContain('water')
  expect(say(laws('crooked'), men, [5, 5], [5, 4])).toContain('diagonally')
})

test('a clock that runs out burns a match and passes the turn', () => {
  const { match } = begin(['Ann', 'Bo'])
  const { view } = match
  expect(match.tick(view.end - 1)).toBe(false)
  expect(match.tick(view.end)).toBe(true)
  expect(view).toMatchObject({ matches: [2, 3], turn: 1, mover: 1 })
  for (let i = 0; i < 20 && view.phase !== 'final'; i++) match.tick(view.end)
  expect(view.result).toEqual({ winner: 1, why: 'White lost track' })
})

test('a rule is shown one round before it starts, and the clock waits while you read', () => {
  const { match, ids } = begin(['Ann', 'Bo'])
  const { view } = match
  let now = 2000
  const step = () => {
    const move = moves(match.position, match.laws).find(({ to }) => !match.position.cells[to])!
    match.command(view.mover, true, { ...move }, now += 10)
  }
  while (view.phase === 'move') step()
  expect(view).toMatchObject({ phase: 'card', round: PACES[1].gaps[0] - 1, cards: [], left: 22 })
  const { id } = view.next!
  match.command(ids[0]!, true, { ready: true }, now)
  expect(view.phase).toBe('card')
  match.command(ids[1]!, false, { ready: true }, now)
  expect(view).toMatchObject({ phase: 'move', turn: 0, next: { id } })
  const before = match.position.cells.filter(Boolean).length
  step()
  step()
  expect(view.cards.map(card => card.id)).toEqual([id])
  expect(match.position.cells.filter(Boolean)).toHaveLength(before + (id === 'crown' ? 0 : 2))
})

test('behind a mask nobody can see who is who, and soot hides whose it is', () => {
  const { match, ids: [ann] } = begin(['Ann', 'Bo'])
  const show = () => {
    match.pause(0, false)
    ;(match as unknown as { show: () => void }).show()
    return JSON.stringify(match.view.cells)
  }
  expect(show()).toContain('"king"')
  skipTo(match, 'mask')
  expect(show()).not.toMatch(/king|rook|pawn/)
  expect(show()).toContain('"side":1')
  skipTo(match, 'soot')
  expect(show()).not.toMatch(/"side":[01]/)
  // When it's over, the masks come off.
  match.view.matches = [1, 1]
  match.command(ann!, true, { from: at(1, 5), to: at(1, 1) }, 2000)
  expect(match.view.phase).toBe('final')
  expect(JSON.stringify(match.view.cells)).toContain('"king"')
})

test('teammates take turns, and the computer fills an empty side', () => {
  const { match, ids } = begin(['Ann', 'Bo', 'Cas'])
  const { view } = match
  expect(view.people.map(({ side }) => side)).toEqual([0, 1, 0])
  const movers: number[] = []
  for (let now = 2000; movers.length < 5; now += 10) {
    if (view.phase === 'card') match.tick(view.end)
    movers.push(view.mover)
    match.command(view.mover, true, { ...moves(match.position, match.laws).find(({ to }) => !match.position.cells[to])! }, now)
  }
  expect(movers).toEqual([0, 1, 2, 1, 0])
  while (match.position.turn !== 1) match.tick(view.end)
  // Whoever leaves is replaced on the spot.
  match.leave(ids[1]!)
  expect(view.mover).toBe(COMPUTER)
  // And somebody new takes the emptiest side.
  expect(match.person(match.add('Dee') as number)!.side).toBe(1)
  while (view.people.length < PLAYERS) match.add('Ann')
  expect(match.add('Ann')).toBe('full')
  expect(new Set(view.people.map(({ name }) => name)).size).toBe(PLAYERS)
})

test('the lobby: sides for everyone, settings for the leader', () => {
  const match = new Match('RULE-TEST', false, true, seeded(3)), ann = match.add('Ann') as number
  expect(match.command(ann, false, { pace: 2 }, 0)).toBe(false)
  expect(match.command(ann, true, { pace: 9 }, 0)).toBe(false)
  for (const data of [{ pace: 2 }, { level: 2 }, { side: 1 }]) expect(match.command(ann, true, data, 0)).toBe(true)
  match.command(ann, true, { start: true }, 0)
  // Every round a rule, so the first one is there at once. Alone you read as long as you like.
  expect(match.view).toMatchObject({ phase: 'card', end: 0 })
  match.command(ann, true, { ready: true }, 0)
  expect(match.view).toMatchObject({ phase: 'move', turn: 0, mover: COMPUTER })
  match.command(ann, true, { pause: true }, 0)
  expect(match.tick(1e9)).toBe(false)
  match.command(ann, true, { pause: false }, 5000)
  expect(match.tick(match.view.end)).toBe(true)
  expect(match.view.mover).toBe(ann)
})

/** The computer against itself, with every rule checked along the way */
function selfPlay(seed: number, pace: number, level: number) {
  const match = new Match('RULE-TEST', false, false, seeded(seed)), { view } = match
  match.add('Ann')
  Object.assign(view, { pace, level })
  match.start(0)
  view.people = []
  let now = 0, rules = 0
  for (let turns = 0; turns < 1500 && view.phase !== 'final'; turns++) {
    const threatened = inDanger(match.position, 1, match.laws)
    now = Math.max(now, view.end || now) + 1
    if (view.mover === COMPUTER && view.phase === 'card' && !view.end) throw new Error('nobody to read the card')
    match.tick(now)
    const { cells } = match.position
    for (const cell of match.laws.water) expect(cells[cell]).toBeNull()
    const ids = cells.flatMap(piece => piece ? [piece.id] : [])
    expect(new Set(ids).size).toBe(ids.length)
    const arrived = view.cards.length > rules && ['knight', 'bishop', 'queen', 'cannon', 'archer', 'bomb', 'grow'].includes(view.cards.at(-1)!.id)
    rules = view.cards.length
    // A present never decides the game.
    if (arrived && !threatened && view.phase !== 'final') expect(hasKing(match.position, 1)).toBe(true)
  }
  return match
}
for (const pace of [0, 1, 2]) {
  test(`every game ends (${PACES[pace]!.name.toLowerCase()})`, () => {
    for (let seed = 1; seed <= 12; seed++) expect(selfPlay(seed * 101, pace, seed % 2).view.result).toBeDefined()
  }, 30000)
}

test('nobody can play forever: the clock runs down after the last rule', () => {
  const { match } = begin(['Ann', 'Bo'])
  const first = match.seconds
  skipTo(match, 'soot')
  match.position.round = 60
  expect(match.seconds).toBeLessThan(first / 2)
  match.position.round = 500
  expect(match.seconds).toBe(1)
})

test('the computer forgets rules like anybody', () => {
  const position = board({ R: [[0, 0]], K: [[7, 7]], k: [[7, 0]] }), played = (['grow', 'trade'] as const).map(id => ({ id, round: 0 }))
  const slip = blunder(position, played, lawsOf(played), seeded(4))!
  expect(moves(position, lawsOf(played))).not.toContainEqual(slip)
  expect(slip.from).toBe(0)
  expect(LEVELS[0].slips).toBeGreaterThan(LEVELS[2].slips)
})

/** A running match with this board and these rules, and nothing left in the box */
function staged(men: Record<string, [number, number][]>, ...ids: CardId[]) {
  const match = new Match('RULE-TEST', false, false, seeded(5))
  match.add('Ann')
  match.add('Bo')
  match.add('Cas')
  match.start(0)
  match.deck = []
  match.view.cards = (['grow', ...ids] as CardId[]).map(id => ({ id, round: 0 }))
  match.view.next = undefined
  match.laws = lawsOf(match.view.cards)
  match.position = board(men)
  match.view.phase = 'move'
  match.view.mover = 0
  return match
}

test('a lone king may move again after a skipped turn', () => {
  const match = staged({ K: [[3, 6]], k: [[3, 0]], r: [[0, 0], [7, 1]] }, 'encore'), turns = [0, 0]
  for (let i = 0; i < 12; i++) {
    turns[match.position.turn]!++
    match.attempt(moves(match.position, match.laws).find(({ to }) => !match.position.cells[to])!, i)
  }
  expect(match.view.phase).toBe('move')
  expect(turns[0]).toBeGreaterThan(3)
  // Two lone kings wait for each other, and nobody burns a match for it.
  const kings = staged({ K: [[3, 6]], k: [[3, 0]] }, 'encore')
  for (let i = 0; i < 12; i++) kings.attempt(moves(kings.position, kings.laws)[0]!, i)
  expect(kings.view.matches).toEqual([MATCHES, MATCHES])
  expect(kings.position.round).toBeGreaterThan(5)
})

test('whoever was skipped can still read it', () => {
  const match = staged({ K: [[3, 7]], k: [[3, 0]], r: [[0, 0]] }, 'encore')
  match.attempt({ from: at(3, 7), to: at(4, 7) }, 1)
  match.attempt({ from: at(0, 0), to: at(0, 1) }, 2)
  expect(match.position.turn).toBe(1)
  expect(match.view.note).toContain('White had no move')
  match.attempt({ from: at(3, 0), to: at(2, 0) }, 3)
  expect(match.position.turn).toBe(0)
  expect(match.view.note).toContain('White had no move')
  match.attempt({ from: at(4, 7), to: at(3, 7) }, 4)
  expect(match.view.note).toBeUndefined()
})

test('a pause stays when the player to move leaves', () => {
  const match = staged({ K: [[3, 7]], k: [[3, 0]] })
  match.view.end = Date.now() + 9000
  match.pause(Date.now(), true)
  match.leave(0)
  expect(match.view.paused).toBeGreaterThan(9000)
  expect(match.view.mover).toBe(2)
})

test('an archer that copies a pawn on the far side is crowned', () => {
  const next = play(board({ A: [[3, 0]], p: [[5, 0]], K: [[0, 7]], k: [[7, 7]] }), { from: at(3, 0), to: at(5, 0) }, laws('copy', 'crown'))
  expect(next.cells[at(3, 0)]).toMatchObject({ type: 'queen', side: 0 })
})
