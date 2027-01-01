import type { Laws, Type } from './moves'

export type CardId = 'knight' | 'bishop' | 'crown' | 'grow' | 'queen' | 'cannon' | 'archer' | 'bomb' | 'sidestep' | 'sprint' | 'water' | 'around' | 'doors'
  | 'encore' | 'copy' | 'belt' | 'cow' | 'crooked' | 'hunger' | 'trade' | 'trade2' | 'merry'
  | 'dark' | 'hush' | 'hurry' | 'spin' | 'shut' | 'mask' | 'last' | 'soot'
export interface Card {
  title: string
  text: string
  /** A few words, for when you need it back in a hurry */
  short: string
  icon?: string
  piece?: Type
}
/** A rule that is on the table: since when, and on which squares */
export interface Played { id: CardId; round: number; cells?: number[] }

export const CARDS: Record<CardId, Card> = {
  // New pieces
  knight: { title: 'The knight', text: 'Each side gets a knight. It jumps two squares straight and one to the side, over everything in between.', short: 'Jumps two straight, one aside', piece: 'knight' },
  bishop: { title: 'The bishop', text: 'Each side gets a bishop. It slides diagonally, as far as it likes.', short: 'Slides diagonally', piece: 'bishop' },
  queen: { title: 'The queen', text: 'Each side gets a queen. She slides straight and diagonally, as far as she likes.', short: 'Slides in all directions', piece: 'queen' },
  cannon: { title: 'The cannon', text: 'Each side gets a cannon. It rolls like a rook. To take a piece it must fire over exactly one other piece, of either side.', short: 'Rolls straight, takes over one piece', piece: 'cannon' },
  archer: { title: 'The archer', text: 'Each side gets an archer. It walks one step in any direction. It shoots at exactly two squares, over anything, and stays where it is.', short: 'Walks one, shoots at two', piece: 'archer' },
  bomb: { title: 'The bomb', text: 'Each side gets a bomb. It walks one step in any direction and can’t take. Whoever takes it goes up with it, and so does everything on the squares around it. Kings too.', short: 'Walks one, blows up when taken', piece: 'bomb' },
  // New ways to move
  crown: { title: 'Crowned pawns', text: 'A pawn that reaches the far side becomes a queen. She slides straight and diagonally, as far as she likes.', short: 'A pawn at the far side becomes a queen', icon: 'mdi:crown' },
  sidestep: { title: 'Sidestep', text: 'Pawns may also step one square to the left or the right. They can’t take that way.', short: 'Pawns may step sideways', icon: 'mdi:arrow-left-right' },
  sprint: { title: 'Running kings', text: 'Kings may go two squares in a straight or diagonal line, when the way is free.', short: 'Kings go up to two squares', icon: 'mdi:run-fast' },
  crooked: { title: 'Crooked pawns', text: 'Pawns turn it around: they step diagonally, and take straight ahead.', short: 'Pawns step diagonally, take straight', icon: 'mdi:arrow-decision' },
  trade: { title: 'Rooks and bishops trade', text: 'Rooks now move like bishops, and bishops move like rooks. They still look the same.', short: 'Rooks and bishops trade moves', icon: 'mdi:swap-horizontal-bold' },
  trade2: { title: 'Knights and queens trade', text: 'Knights now move like queens, and queens jump like knights. They still look the same.', short: 'Knights and queens trade moves', icon: 'mdi:swap-vertical-bold' },
  merry: { title: 'Merry-go-round', text: 'Everybody takes over the moves of the next one. The rook gets what the knight had, the knight what the bishop had, the bishop what the queen had, and the queen what the rook had.', short: 'Rook ← knight ← bishop ← queen ← rook', icon: 'mdi:rotate-3d-variant' },
  // The board
  grow: { title: 'A bigger board', text: 'The board grows to eight by eight, and each side gets a second rook.', short: 'Eight by eight squares', icon: 'mdi:arrow-expand-all' },
  water: { title: 'High water', text: 'The marked squares fill up with water. Nobody can stand in it or slide through it. Whoever is still there when it comes, drowns.', short: 'No standing in it, no sliding through', icon: 'mdi:waves' },
  around: { title: 'Round the back', text: 'The left and the right edge are joined. Go off on one side and you come back on the other.', short: 'Left and right edge are joined', icon: 'mdi:earth' },
  doors: { title: 'The tunnel', text: 'The marked squares become the two ends of a tunnel. Step in at one end and you come out at the other, unless someone is standing there.', short: 'In at one end, out at the other', icon: 'mdi:tunnel' },
  belt: { title: 'The belt', text: 'The two middle rows are on a belt. After every round, the upper one moves a square to the right and the lower one a square to the left. What falls off comes back on the other side.', short: 'Middle rows move one square each round', icon: 'mdi:swap-horizontal' },
  cow: { title: 'A cow', text: 'A cow wanders onto the board. Nobody can take her or pass through her. After every round she walks one square towards White’s side, and then starts again at Black’s. If someone is in her way, she waits.', short: 'Walks one towards White each round', piece: 'cow' },
  // Manners
  encore: { title: 'No encores', text: 'You can’t move the same piece twice in a row.', short: 'Never the same piece twice in a row', icon: 'mdi:repeat-off' },
  copy: { title: 'Copycats', text: 'A piece that takes another turns into what it took. Kings stay kings.', short: 'You become what you take', icon: 'mdi:content-copy' },
  hunger: { title: 'Hungry', text: 'If you can take something, you must take something.', short: 'If you can take, you must', icon: 'mdi:silverware-fork-knife' },
  // The help goes away
  dark: { title: 'Lights out', text: 'The board stops showing where a piece can go. From now on, a move that isn’t allowed burns a match.', short: 'No more dots. Wrong moves burn a match', icon: 'mdi:lightbulb-off' },
  hush: { title: 'Nobody says check', text: 'You no longer get a warning when your king is in danger.', short: 'No more warnings', icon: 'mdi:volume-off' },
  hurry: { title: 'Hurry up', text: 'You get half the time for every move.', short: 'Half the time', icon: 'mdi:timer-sand' },
  spin: { title: 'The turntable', text: 'After every round, the whole board turns a quarter. Your pawns still walk the way they walked.', short: 'The board turns a quarter each round', icon: 'mdi:rotate-right' },
  shut: { title: 'The book is shut', text: 'You can’t look up the rules any more. Have one last look.', short: 'No more looking things up', icon: 'mdi:book-lock' },
  mask: { title: 'Masked ball', text: 'Every piece puts on a mask, kings too. Remember who is who.', short: 'All pieces look alike', icon: 'mdi:drama-masks' },
  last: { title: 'The last match', text: 'Both sides keep one match. One mistake and it’s over.', short: 'One mistake and it’s over', icon: 'mdi:fire' },
  soot: { title: 'Covered in soot', text: 'Both sides turn the same grey. Remember who is whose.', short: 'Both sides look alike', icon: 'mdi:circle-half-full' }
}

/** The piece a card brings along */
export const ARRIVES: Partial<Record<CardId, Type>> = { knight: 'knight', bishop: 'bishop', queen: 'queen', cannon: 'cannon', archer: 'archer', bomb: 'bomb', grow: 'rook' }
/** Rules somebody can forget. Forget one and you try something that isn't allowed. */
export const FORGETTABLE: CardId[] = ['sidestep', 'crooked', 'water', 'around', 'encore', 'hunger', 'trade', 'trade2', 'merry', 'sprint']
/** Rules about how to play; the others only take away help. */
export const isHelp = (id: CardId) => ['dark', 'hush', 'hurry', 'spin', 'shut', 'mask', 'last', 'soot'].includes(id)

function shuffled<T>(list: T[], random: () => number) {
  const deck = [...list]
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!]
  }
  return deck
}
/** Slowly at first: real chess pieces, then odd ones, then rules you have to remember, then the lights go out. */
export function deal(random: () => number): CardId[] {
  const chess = shuffled<CardId>(['knight', 'bishop', 'crown'], random)
  const odd = shuffled<CardId>(['queen', 'cannon', 'archer', 'bomb', 'sidestep', 'sprint', 'water', 'around', 'doors'], random)
  const tricky = shuffled<CardId>(['encore', 'copy', 'belt', 'cow', 'crooked', 'hunger'], random)
  return [
    ...chess, 'grow', odd[0]!, odd[1]!, 'dark', odd[2]!, tricky[0]!, tricky[1]!, 'hush', odd[3]!, 'trade', tricky[2]!,
    'hurry', tricky[3]!, 'spin', 'trade2', 'shut', 'mask', 'merry', 'last', 'soot'
  ]
}

const TYPES: Type[] = ['pawn', 'rook', 'king', 'knight', 'bishop', 'queen', 'cannon', 'archer', 'bomb', 'cow']
/** All the rules on the table, added up. Trades follow one another, so their order counts. */
export function lawsOf(played: readonly Pick<Played, 'id' | 'cells'>[]): Laws {
  const has = (id: CardId) => played.some(card => card.id === id), cells = (id: CardId) => played.find(card => card.id === id)?.cells ?? []
  const like = Object.fromEntries(TYPES.map(type => [type, type])) as Record<Type, Type>
  for (const { id } of played) {
    const { rook, knight, bishop, queen } = like
    if (id === 'trade') Object.assign(like, { rook: bishop, bishop: rook })
    else if (id === 'trade2') Object.assign(like, { knight: queen, queen: knight })
    else if (id === 'merry') Object.assign(like, { rook: knight, knight: bishop, bishop: queen, queen: rook })
  }
  return {
    big: has('grow'), crown: has('crown'), sidestep: has('sidestep'), crooked: has('crooked'), sprint: has('sprint'), around: has('around'),
    encore: has('encore'), copy: has('copy'), hunger: has('hunger'), belt: has('belt'), water: cells('water'), doors: cells('doors'), like,
    dots: !has('dark'), warn: !has('hush'), book: !has('shut'), masked: has('mask'), soot: has('soot')
  }
}
