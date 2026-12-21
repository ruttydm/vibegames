import type { Card, Guest } from '../../app/games/party/protocol'

const dilemmas = [
  ['Gets handed the aux at midnight. What goes on?', 'A guilty pleasure', 'Their own remix'],
  ['Is caught sneaking out of the party with…', 'The cheese board', 'The disco ball'],
  ['Has to delete one thing forever.', 'Voice notes', 'Group chats'],
  ['Wakes up famous tomorrow. For what?', 'Saving a dolphin', 'Fighting a mascot'],
  ['Gets one superpower for tonight.', 'Teleport home', 'Undo the last 10 seconds'],
  ['Has to perform at midnight.', 'Solo karaoke', 'An interpretive dance'],
  ['Gets to see one thing from the future.', 'Their next crush', 'Their bank balance'],
  ['Chooses a partner for a heist.', 'A very smart dog', 'A very rich idiot'],
  ['Sends “I have news” at 3 a.m. What happened?', 'Booked a flight', 'Got a tattoo'],
  ['Gets a surprise day off tomorrow.', 'Road trip at dawn', 'Stay horizontal'],
  ['Has to share one thing on the TV.', 'Last five photos', 'Last five searches'],
  ['What would get them kicked out of a wedding?', 'Stealing the mic', 'Starting a conga line'],
  ['Can have one thing on tap all year.', 'Espresso', 'Gravy'],
  ['Finds a time machine under the sofa.', 'Fix the past', 'Spoil the future'],
  ['Would rather live for a year with…', 'A laugh track', 'A personal narrator'],
  ['Chooses the dress code for next year.', 'Black tie, no shoes', 'Full medieval armour'],
  ['Gets one free pass tonight.', 'Skip all the dishes', 'Skip all the small talk'],
  ['Has to give up one for a year.', 'Takeaway', 'Streaming'],
  ['Opens a business tomorrow.', 'Cat café', 'Underground nightclub'],
  ['Is stranded at the airport overnight.', 'Makes ten friends', 'Builds a blanket fort'],
]
const headlines = [
  'Local party shut down after guests discover ___',
  'Police confirm the disco ball was actually ___',
  'Scientists name the first hangover cure. It’s ___',
  'This group chat finally made the news for ___',
  'The first thing banned in the new year is ___',
  'Tonight’s host has been secretly paying us in ___',
  'Breaking news! Midnight postponed due to ___',
  'Neighbours demand an explanation for ___',
]
const sketches = [
  'A dinosaur trying to take a selfie',
  'A hungover disco ball',
  'A pigeon at a rave',
  'A hot dog with a secret identity',
  'A very glamorous potato',
  'A ghost doing karaoke',
  'A cat stealing the fireworks',
  'A champagne bottle on a first date',
  'A frog on the red carpet',
  'An octopus trying to toast everyone',
  'A penguin making a dramatic exit',
  'A deeply suspicious cake',
]
const toasts = [
  'To another year of pretending we know how to ___',
  'May our friendships last longer than ___',
  'Let this be the year we finally stop ___',
  'To the people in this room, the only ones who could ___',
  'Here’s to more ___ and fewer apologies!',
  'Our group resolution, effective immediately, is ___',
]
export function shuffle<T>(values: T[]) {
  const copy = [...values]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}
export function playlist(guests: Guest[], previous: Card[]): Card[] {
  const fresh = <T>(list: T[], label: (v: T) => string) => {
    const mixed = shuffle(list)
    const used = (v: T) => Number(previous.some((c) => c.prompt === label(v)))
    return mixed.sort((a, b) => used(a) - used(b))
  }
  const pick = (list: string[]) => fresh(list, (s) => s)[0]!
  const questions = fresh(dilemmas, (q) => q[0]!)
  const seats: Card[] = shuffle(guests).map((g, i) => {
    const question = questions[i]!
    return { act: 'read', prompt: question[0]!, choices: question.slice(1), star: g.id }
  })
  const split = Math.ceil(seats.length / 2)
  const target = shuffle([4, 5, 6, 7, 8].filter((t) => !previous.some((c) => c.target === t)))[0]!
  return [
    ...seats.slice(0, split),
    { act: 'write', prompt: pick(headlines) },
    { act: 'drop', prompt: 'Hold your nerve', target },
    ...seats.slice(split),
    { act: 'draw', prompt: pick(sketches) },
    { act: 'toast', prompt: pick(toasts) },
  ]
}
