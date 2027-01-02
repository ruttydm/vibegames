import { SIZE, type Level, type Room } from './engine'

/**
 * The heists, drawn as text from the top room down. Every `target` comes from the solver; tests/sleeponit.test.ts checks them.
 *   # pillar   B bed   o crate   1 2 where you start   D front door   r where you land   * the secret   = the plate that frees it
 */
export interface Heist {
  name: string
  /** Before you start */
  brief: string
  /** What the secret turned out to be */
  secret: string
  target: number
  level: Level
}

const SIDES = ['north', 'east', 'south', 'west']

/** `windows` has one entry per room below the top: a side, and how far along it, from the left or the top. */
export function draw(maps: string[], windows: string[], clock: boolean): Level {
  const level: Level = { rooms: [], start: [0, 0], door: 0, secret: 0, clock }
  maps.forEach((map, r) => {
    const room: Room = { fixed: [], crates: [], bed: -1, windows: [], rug: -1 }
    const cells = [...map.replace(/\s/g, '')]
    if (cells.length !== SIZE * SIZE) throw new Error(`Room ${r} has ${cells.length} cells`)
    cells.forEach((cell, at) => {
      if (cell === '#') room.fixed.push(at)
      else if (cell === 'o') room.crates.push(at)
      else if (cell === 'B') room.bed = at
      else if (cell === 'r') room.rug = at
      else if (cell === '1') level.start[0] = at
      else if (cell === '2') level.start[1] = at
      else if (cell === 'D') level.door = at
      else if (cell === '*') level.secret = at
      else if (cell === '=') level.plate = at
    })
    if (r) {
      const [side, along] = windows[r - 1]!.split(' '), dir = SIDES.indexOf(side!), n = Number(along)
      room.windows.push([dir === 0 ? n : dir === 2 ? SIZE * (SIZE - 1) + n : dir === 1 ? n * SIZE + SIZE - 1 : n * SIZE, dir])
    }
    level.rooms.push(room)
  })
  return level
}

/** The other way round, for the lab */
export function write(level: Level) {
  const maps = level.rooms.map((room, r) => {
    const cells = Array<string>(SIZE * SIZE).fill('.')
    for (const at of room.fixed) cells[at] = '#'
    for (const at of room.crates) cells[at] = 'o'
    if (room.bed >= 0) cells[room.bed] = 'B'
    if (room.rug >= 0) cells[room.rug] = 'r'
    if (!r) {
      level.start.forEach((at, who) => cells[at] = String(who + 1))
      cells[level.door] = 'D'
    }
    if (r === level.rooms.length - 1) {
      cells[level.secret] = '*'
      if (level.plate !== undefined) cells[level.plate] = '='
    }
    return Array.from({ length: SIZE }, (_, y) => cells.slice(y * SIZE, y * SIZE + SIZE).join('')).join(' ')
  })
  const windows = level.rooms.slice(1).map(room => {
    const [at, dir] = room.windows[0]!
    return `${SIDES[dir]} ${dir % 2 ? Math.floor(at / SIZE) : at % SIZE}`
  })
  return { maps, windows, clock: level.clock }
}

export const HEISTS: Heist[] = [
  {
    name: 'Power nap',
    brief: 'One of you goes down for the secret. The other stays up, and shoves the bed when it is time to wake up.',
    secret: 'Grandma’s famous gravy comes from a packet.',
    target: 4,
    level: draw(['#...D .#... ...B2 ..... #.1..', '..... r#..# *.... ..... .#...'], ['north 3'], false)
  },
  {
    name: 'Hold tight',
    brief: 'The way to the secret is full of boxes. A shove moves everything loose, and that includes you, unless you hold on.',
    secret: 'The neighbours’ wifi password is “getyourown”.',
    target: 7,
    level: draw(['#.#.D .1..# 2.B.. ..... ...#.', 'r..o# .#... ..... ..#.. o*#..'], ['north 0'], false)
  },
  {
    name: 'Somebody set the alarm',
    brief: 'The secret is under glass until something stands on the plate. If you both go down, who wakes you? You have one alarm clock.',
    secret: 'The dentist has never flossed. Not once.',
    target: 8,
    level: draw(['...#2 ....1 #.#.B #.D.# .#...', 'r.#=# ..... *#.#. .o#.. .#...'], ['west 1'], true)
  },
  {
    name: 'A dream in a dream',
    brief: 'Three rooms deep. When a shove upstairs makes the next bed slide, the room below that one tilts too.',
    secret: 'There were always two rabbits.',
    target: 9,
    level: draw(['##..D #12.# #.B.# #...# ##.##', '#r..# #.B.. ..... #...# ##.##', '#.r.# #.#*# ..... #...# ##.##'], ['east 1', 'south 2'], false)
  },
  {
    name: 'Deep sleep',
    brief: 'The top bed has room for one shove, and nobody will be there to give it. Set the clock, and be in line when it rings.',
    secret: 'The boss has no plan either.',
    target: 8,
    level: draw(['##### #1B.# #2#.# ###.# ###D#', '#..## r.B.. ##... ##..# #####', 'r.#.. #...* #.#.. ..#.# ...##'], ['east 1', 'south 1'], true)
  }
]
