/** What people, judges and newspapers say. Short, and true in every game. */
import { FEATURE, HOODS, NAMES_OF_MONTHS, type Crime, type Feature } from './rules'

export interface Why { kind: 'has' | 'better' | 'cheaper' | 'down' | 'pair' | 'bugs' | 'dear' | 'nothing' | 'nicer'; feature?: Feature; /** Two features that fit together */ other?: Feature }
export const because = ({ kind, feature, other }: Why) => ({
  has: `They have ${feature ? FEATURE[feature].name : 'it'}!`,
  better: `Better ${feature ? FEATURE[feature].name : 'stuff'}!`,
  cheaper: 'Cheaper!',
  down: 'Your site is down!',
  pair: `${feature && other ? `${FEATURE[feature].name} and ${FEATURE[other].name}` : 'Two things'}, together!`,
  bugs: 'So many bugs!',
  dear: 'Too expensive!',
  nothing: 'I don’t need this.',
  nicer: 'Nicer people!'
})[kind]

export interface Customer { name: string; who: string; looks: number }
export const CUSTOMERS: Customer[] = [
  { name: 'Nordic Fish', who: 'Sells fish. Smells like it.', looks: 1 },
  { name: 'Royal Umbrella', who: 'Two hundred years of rain.', looks: 2 },
  { name: 'Uncle Concrete', who: 'Solid. Slow. Very rich.', looks: 3 },
  { name: 'Maison Baguette', who: 'Everything must be crispy.', looks: 4 },
  { name: 'Big Pillow', who: 'They call back after their nap.', looks: 5 },
  { name: 'Lost Luggage Air', who: 'Your bags are in Peru.', looks: 6 },
  { name: 'Grandma & Sons', who: 'Grandma decides.', looks: 7 }
]
/** One thing they let slip, for every feature */
export const HINTS: Record<Feature, string> = {
  chat: '“Our people love to talk. They never stop.”',
  viral: '“My whole family should hear about this.”',
  video: '“We have a camera and nobody to stop us.”',
  pay: '“Money should come in. Preferably by itself.”',
  login: '“Somebody lost the password. Again.”',
  ai: '“The board keeps asking about AI.”'
}
export const TAUNTS: Record<Crime, string> = {
  burglary: 'Somebody was in our office at night.',
  robots: 'Those robots didn’t buy themselves.',
  patent: 'That feature looks awfully familiar.',
  promise: 'They sold something that doesn’t exist.'
}
export const CRIME: Record<Crime, string> = { burglary: 'Burglary', robots: 'Robots', patent: 'A stolen patent', promise: 'A broken promise' }
export const VERDICTS = {
  real: ['Well. That’s clear, then.', 'I’ve seen enough. I’d like to see it again.', 'Guilty. And bad at it.'],
  empty: ['This folder is empty.', 'You brought me… a lunch menu?', 'I woke up for this?'],
  settled: ['Very wise. Lunch.', 'They paid. I don’t want to know why.', 'Money changes hands. Justice shrugs.'],
  calm: ['Nobody sues anybody. Suspicious.', 'A quiet quarter. I’ll be asleep.']
}
const month = (n: number) => NAMES_OF_MONTHS[(n - 1) % 12]!
const list = (names: string[]) => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? 'Nobody'
export const news = {
  opening: (a: string, b: string) => `${a} and ${b} open on the same day. Awkward`,
  month: (n: number) => `${month(n)} begins`,
  ships: (who: string, feature: Feature) => `${who} launches ${FEATURE[feature].name}. ${list(HOODS.filter(({ wants }) => (wants as readonly Feature[]).includes(feature)).map(({ name }) => name))} look up`,
  better: (who: string, feature: Feature) => `${who} has ${FEATURE[feature].name} 2. It’s like ${FEATURE[feature].name} 1, but bigger`,
  price: (who: string, price: number) => [`${who} goes cheap. Customers discover legs`, `${who} finds a normal price`, `${who} is premium now. Same thing, nicer box`][price]!,
  robots: (who: string, hood: number) => `Something with red eyes is walking towards ${HOODS[hood]!.name}. ${who} looks nervous`,
  down: (who: string, hood: number) => `${who} is down in ${HOODS[hood]!.name}. Robots love it too much`,
  bounced: (who: string) => `${who} hired a bouncer. The robots weren’t on the list`,
  patent: (who: string, feature: Feature) => `${who} now owns the idea of ${FEATURE[feature].name}`,
  alarm: (who: string) => `Alarm at ${who}! Somebody is inside`,
  caught: (thief: string, who: string) => `${thief} was found inside ${who}’s office. “I was looking for the toilet”`,
  escaped: (who: string) => `Whoever it was is gone. ${who} counts its laptops`,
  broke: (who: string) => `${who} can’t pay its wages. Somebody quits loudly, and leaves a bug`,
  signed: (who: string, customer: string) => `${customer} signs with ${who}`,
  broken: (who: string, customer: string) => `${customer} waited for a feature that never came. ${who} blames the weather`,
  kept: (who: string) => `${who} delivered what it promised. Experts are baffled`,
  refused: (who: string) => `${who} won’t sell. One quarter to catch up`
}
export type Line = { text: string; kind: 'city' | 'good' | 'bad' | 'dirty'; side?: 0 | 1 }
