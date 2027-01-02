/** Every drawing of the fair as flat shapes around 0,0: an ink and a path. The field, the page and the label all print these. */
export type Shape = readonly [ink: string, path: string]

export const INK = '#151a2e', PAPER = '#fdfaf0', SUN = '#ffcf21', PLUM = '#8a3fb0', SKY = '#6cc4f5', RED = '#d92b1e'
const f = (n: number) => +n.toFixed(2)
const oval = (x: number, y: number, rx: number, ry = rx) => `M${f(x - rx)} ${f(y)}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`
const both = (draw: (side: number) => string) => draw(-1) + draw(1)
/** Two eyes with a light in each */
const eyes = (x: number, y: number, r = 3.4): Shape[] => [[INK, both(s => oval(s * x, y, r, r * 1.15))], [PAPER, both(s => oval(s * x + 1, y - 1.3, 1.2))]]
const feet = (ink: string): Shape => [ink, both(s => oval(s * 15, 28, 7.5, 6)) + both(s => oval(s * 30, 8, 5.5, 7))]

/** Round and well fed, seen from above, lying on their backs. The body is 31 across from the middle; ears and feet stick out. */
export const ANIMALS: { id: string; name: string; ink: string; shapes: Shape[] }[] = [
  { id: 'pig', name: 'Truffle', ink: '#f78fb3', shapes: [
    ['#e06a95', both(s => `M${s * 7} -25L${s * 23} -36L${s * 26} -17Z`)], feet('#e06a95'), ['#f78fb3', oval(0, 0, 31)], ['#ffc2d6', oval(0, 14, 19, 14)],
    ...eyes(12, -11), ['#e06a95', oval(0, -3, 10, 7)], [INK, both(s => oval(s * 3.8, -3, 1.7, 2.5))], ['#ff6f91', both(s => oval(s * 21, -2, 3.6, 2.4))]
  ] },
  { id: 'cow', name: 'Clover', ink: PAPER, shapes: [
    ['#eec88c', both(s => `M${s * 9} -28Q${s * 12} -40 ${s * 19} -38Q${s * 18} -30 ${s * 17} -25Z`)], ['#3a3f58', both(s => oval(s * 28, -20, 9, 5.5))], feet('#3a3f58'),
    [PAPER, oval(0, 0, 31)], ['#3a3f58', 'M-31 2A31 31 0 0 1 -12 -28.500Q-3 -20 -8 -9Q-16 3 -31 2ZM10 29Q7 17 17 14Q27 10 29.500 9.500A31 31 0 0 1 10 29Z'],
    [PAPER, oval(-12, -12, 5.6, 6)], ...eyes(12, -12), ['#ffb3c7', oval(0, 1, 14, 8.5)], [INK, both(s => oval(s * 5, 0, 1.9, 2.6))], ['#ffb3c7', oval(-4, 20, 7, 5)]
  ] },
  { id: 'frog', name: 'Dumpling', ink: '#8ed04b', shapes: [
    feet('#5da22f'), ['#8ed04b', both(s => oval(s * 15, -24, 10.5))], ['#8ed04b', oval(0, 0, 31)], ['#eaf6b8', oval(0, 13, 21, 15.5)],
    [PAPER, both(s => oval(s * 15, -24, 7.2))], [INK, both(s => oval(s * 14, -23, 3.8, 4.2))], [INK, 'M-17 -7Q0 6 17 -7L18.500 -5Q0 9.500 -18.500 -5Z'], ['#ff8a7a', both(s => oval(s * 22, -4, 3.8, 2.6))]
  ] },
  { id: 'sheep', name: 'Puff', ink: '#fff3d6', shapes: [
    feet('#4b4257'), ['#fff3d6', Array.from({ length: 11 }, (_, i) => oval(26 * Math.cos(i * 0.5712), 26 * Math.sin(i * 0.5712), 9)).join('') + oval(0, 0, 27)],
    ['#4b4257', both(s => oval(s * 18, -12, 8, 4.5))], ['#4b4257', oval(0, -7, 14, 15.5)], ['#fff3d6', oval(-7, -21, 7) + oval(7, -21, 7) + oval(0, -24, 7)],
    [PAPER, both(s => oval(s * 5.5, -9, 3.9, 4.4))], [INK, both(s => oval(s * 5, -8.5, 2.1, 2.6))], ['#ffb3c7', oval(0, 2, 3.6, 2.4)]
  ] },
  { id: 'cat', name: 'Pudding', ink: '#ff9a3c', shapes: [
    ['#ff9a3c', both(s => `M${s * 6} -27L${s * 23} -39L${s * 27} -15Z`)], ['#ffd2a1', both(s => `M${s * 13} -28L${s * 21.5} -33L${s * 23} -21Z`)], feet('#ff9a3c'), ['#ff9a3c', oval(0, 0, 31)],
    ['#c8611a', 'M-3 -31L0 -19L3 -31ZM-13 -28.500L-8 -19L-7.500 -30ZM13 -28.500L8 -19L7.500 -30ZM-31 0L-20 3L-30.500 6ZM31 0L20 3L30.500 6Z'], ['#ffe6c7', oval(0, 15, 18, 13.5)],
    ...eyes(11.5, -10, 3.8), ['#e8577e', 'M-3.500 -3.500H3.500L0 .5Z'], [INK, 'M-6.500 3.500Q-3 5.500 0 1Q3 5.500 6.500 3.500Q3 9 0 4.500Q-3 9 -6.500 3.500Z'],
    [INK, both(s => `M${s * 15} -2L${s * 27} -5V-4L${s * 15} -1ZM${s * 15} 1L${s * 27} 1.500V2.500L${s * 15} 2Z`)]
  ] },
  { id: 'duck', name: 'Waddle', ink: '#ffe14d', shapes: [
    ['#f58220', both(s => `M${s * 8} 26L${s * 7} 37L${s * 14} 35L${s * 21} 36L${s * 19} 24Z`)], ['#f0b91f', both(s => oval(s * 29, 6, 7, 12))], ['#ffe14d', oval(0, 0, 31)],
    ['#ffe14d', 'M-6 -29Q-7 -40 2 -40Q-1 -36 5 -37Q2 -33 6 -29Z'], ['#fff3b0', oval(0, 16, 17, 12)], ...eyes(12, -12),
    ['#f58220', 'M-12 -4Q0 -12 12 -4Q8 6 0 6Q-8 6 -12 -4Z'], ['#b9540d', 'M-11.500 -3.500Q0 -1 11.500 -3.500Q0 2.500 -11.500 -3.500Z']
  ] }
]
export const animal = (id: string) => ANIMALS.find(animal => animal.id === id) ?? ANIMALS[0]!

export const FRUITS: Record<'cherry' | 'banana' | 'grapes', Shape[]> = {
  cherry: [
    ['#3f7d2a', 'M-1 -3Q0 -14 9 -19L10.500 -17Q3 -12 2 -3Z'], [INK, oval(0, 4, 11.5)], [RED, oval(0, 4, 9.5)], ['#ff8a7a', oval(-3.5, 0.5, 2.6, 2)]
  ],
  banana: [
    [INK, 'M9 -17L17 -19L19 -10Q22 9 3 16Q-10 20 -20 13L-20 7Q4 6 9 -17Z'], [SUN, 'M11.500 -12L16.500 -13Q19 7 2 13.500Q-9 17 -17.500 11.500L-17 9Q7 8 11.500 -12Z'],
    ['#e9a51c', 'M17 -6Q17 8 2 13.500Q-9 17 -17.500 11.500Q12 14 17 -6Z'], ['#6b4a1f', 'M11 -15L15.500 -16.500L16.500 -12L11.500 -11.500ZM-17.500 8.500L-14 8.500L-14.500 12.500L-17.500 11.500Z']
  ],
  grapes: [
    ['#3f7d2a', 'M-2 -18L2 -18L2.500 -9L-2.500 -9ZM2 -14Q10 -21 15 -14Q9 -9 2 -12Z'], [INK, [[-8, -6], [0, -7], [8, -6], [-4, 1], [4, 1], [0, 8]].map(([x, y]) => oval(x!, y!, 7)).join('')],
    ['#3aa0e0', [[-8, -6], [0, -7], [8, -6], [-4, 1], [4, 1], [0, 8]].map(([x, y]) => oval(x!, y!, 5.2)).join('')], ['#b5e4ff', [[-9.5, -8], [-1.5, -9], [6.5, -8], [-5.5, -1], [2.5, -1], [-1.5, 6]].map(([x, y]) => oval(x!, y!, 1.6)).join('')]
  ]
}

const star = (r: number, inner = 0.45) => 'M' + Array.from({ length: 10 }, (_, i) => {
  const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * inner : r
  return `${f(Math.cos(a) * q)} ${f(Math.sin(a) * q)}`
}).join('L') + 'Z'
export const STAR = star(10)
const ring = (r: number, width: number) => oval(0, 0, r) + `M${f(r - width)} 0a${f(r - width)} ${f(r - width)} 0 1 1 ${f(2 * width - 2 * r)} 0a${f(r - width)} ${f(r - width)} 0 1 1 ${f(2 * r - 2 * width)} 0Z`

/** A round hay bale from above, as wide as `r` */
export const bale = (r: number): Shape[] => [
  [INK, oval(0, 0, r)], ['#b9801c', oval(0, 0, r - 2.5)], ['#e9b63a', oval(0, 0, r - r * 0.16 - 2)], ['#b9801c', ring(r * 0.62, r * 0.07) + ring(r * 0.36, r * 0.07)], ['#ffdf85', oval(0, 0, r * 0.15)],
  // Loose straw
  ['#ffdf85', [0.3, 1.5, 2.6, 3.9, 5.1].map((a, i) => {
    const q = r * (i % 2 ? 0.74 : 0.49), x = Math.cos(a) * q, y = Math.sin(a) * q, dx = -Math.sin(a) * r * 0.15, dy = Math.cos(a) * r * 0.15
    return `M${f(x - dx)} ${f(y - dy)}L${f(x + Math.cos(a) * 1.4)} ${f(y + Math.sin(a) * 1.4)}L${f(x + dx)} ${f(y + dy)}L${f(x - Math.cos(a) * 1.4)} ${f(y - Math.sin(a) * 1.4)}Z`
  }).join('')]
]
/** A prize rosette: pleats around a star */
export const rosette = (r: number): Shape[] => {
  const pleats = 'M' + Array.from({ length: 32 }, (_, i) => {
    const a = i * Math.PI / 16, q = i % 2 ? r * 0.9 : r
    return `${f(Math.cos(a) * q)} ${f(Math.sin(a) * q)}`
  }).join('L') + 'Z'
  return [[INK, oval(0, 0, r)], [PLUM, pleats], ['#c58be0', ring(r * 0.78, r * 0.07)], ['#5f2480', oval(0, 0, r * 0.64)], [SUN, star(r * 0.52, 0.48)]]
}
