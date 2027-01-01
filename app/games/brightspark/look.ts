/** One ink per candidate, in the order they sit down. */
const SEATS = [
  ['#d92b1e', 'paper'], ['#14508c', 'paper'], ['#ffcf21', 'ink'], ['#4fc06a', 'ink'], ['#ff9ccb', 'ink'], ['#4a1c9c', 'paper'],
  ['#f58220', 'ink'], ['#0b6f78', 'paper'], ['#63d3f0', 'ink'], ['#8a4b25', 'paper'], ['#a9d13c', 'ink'], ['#151a2e', 'paper']
] as const
export const seatLook = (id: number) => ({ ink: SEATS[id % SEATS.length]![0], on: SEATS[id % SEATS.length]![1] })
export const PRINTS = ['#d92b1e', '#14508c', '#ffcf21', '#151a2e'] as const
export const LETTERS = 'ABCDEF'
