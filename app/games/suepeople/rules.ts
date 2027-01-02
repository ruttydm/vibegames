/** Every number and every name of the game. Money is in dollars, time in milliseconds of the city's own clock. */
export const FEATURES = ['chat', 'viral', 'video', 'pay', 'login', 'ai'] as const
export type Feature = typeof FEATURES[number]
export const FEATURE: Record<Feature, { name: string; ink: string; about: string }> = {
  chat: { name: 'Chat', ink: '#12a06a', about: 'People talk, mostly about you' },
  viral: { name: 'Viral', ink: '#f2702b', about: 'Annoys a customer’s whole family' },
  video: { name: 'Video', ink: '#e23b8f', about: 'Plays with the sound on' },
  pay: { name: 'Pay', ink: '#2f8fd8', about: 'Takes the money' },
  login: { name: 'Login', ink: '#7a5ae0', about: 'Forgets everybody’s password' },
  ai: { name: 'AI', ink: '#ffc527', about: 'Nobody knows, but it’s in there' }
}

/** One month in the city */
export const MONTH = 90000
export const QUARTER = 3
/** What a customer pays a month at a fair price, and how that grows with the quarter */
export const PAYS = 1000
export const WORTH = [1, 1.25, 1.5, 2] as const
/** Cheap, fair, premium */
export const PRICES = [{ name: 'Cheap', times: 0.7 }, { name: 'Fair', times: 1 }, { name: 'Premium', times: 1.4 }] as const
export const PRICE_LOCK = 30000

export const HOODS = [
  { id: 'campus', name: 'Campus', wants: ['chat', 'viral', 'video'], price: 2, pair: ['chat', 'viral'] },
  { id: 'banks', name: 'Banks', wants: ['pay', 'login', 'ai'], price: 0, pair: ['pay', 'login'] },
  { id: 'oldtown', name: 'Old Town', wants: ['login', 'ai', 'chat'], price: 1, pair: ['login', 'chat'] },
  { id: 'arcade', name: 'Arcade', wants: ['viral', 'video', 'pay'], price: 2, pair: ['video', 'pay'] }
] as const satisfies readonly { id: string; name: string; wants: readonly Feature[]; price: number; pair: readonly [Feature, Feature] }[]
export const wants = (hood: number, feature: Feature) => (HOODS[hood]!.wants as readonly Feature[]).includes(feature)
/** Ten people live in each neighbourhood. Half of them like the one company a little more, half the other. */
export const LEANS = [0.7, -0.7, 0.7, -0.7, 1.4, -1.4, 1.4, -1.4, 2.1, -2.1] as const
export const LOOK_EVERY = 30000
/** Less than this and they buy from nobody. */
export const ENOUGH = 2
export const HABIT = 1
/** What a company is worth to a neighbourhood. A fair price is neither good nor bad; where people look at it, cheap adds and premium costs up to two. */
export const APPEAL = { feature: 2, better: 2, pair: 1, bugs: -1, buggy: 4, down: -3, underdog: 1 } as const
export const BEHIND = 0.8

export const START = 14000
/** Prices go up as the city grows, for everybody and for everything. */
export const priced = (amount: number, quarter: number) => Math.round(amount * WORTH[quarter - 1]! / 500) * 500
/** People work in every room, and in a second version twice as many. */
export const WAGES = { office: 1500, room: 1000 } as const
/** The first piece of a month, and a second one in a hurry, which brings bugs along */
export const BUILD = [6000, 12000] as const
export const RUSH_BUGS = 2
export const quarterOf = (month: number) => Math.ceil(month / QUARTER)
/** The first feature of the year is a present. What you copied from the rival needs no work, only room. */
export const costOf = (month: number, built: number, copied: boolean) =>
  month === 1 && !built ? 0 : priced(built ? BUILD[1] - (copied ? BUILD[0] : 0) : copied ? 0 : BUILD[0], quarterOf(month))
/** Nobody placed it? Then the staff do, and something always goes wrong. */
export const HAND = 30000
export const CLEARS = 2
/** A company is worth so many months of income, and what is in the bank. */
export const MULTIPLE = 6

/** Something new every month at first. The number is the month it opens in. */
export const OPENS = { build: 1, price: 1, pitch: 2, heist: 3, patent: 4, robots: 4 } as const

export const HEIST = { cost: 3000, every: 2, staff: 0.65, print: 0.5, staffTakes: 15000, sell: 5000 } as const
export const SEARCH = 25000
export const ROBOTS = { cost: 8000, every: 2, travel: 15000, lasts: 30000, bouncer: 4000, traced: 0.5 } as const
export const PATENT = { cost: 5000, months: 3, fee: 2000 } as const

/** When the big customer walks in, in an even month */
export const PITCH_AT = 32000
export const PITCH = { meet: 9000, offer: 22000, show: 6000, signed: 8000, rounds: 3, months: 3, pays: [2000, 3000, 4000] } as const

export const COURT = { file: 20000, answer: 16000, verdict: 11000, calm: 5000, settle: 5000, guilty: 10000, empty: 5000 } as const
export const CRIMES = ['burglary', 'robots', 'patent', 'promise'] as const
export type Crime = typeof CRIMES[number]
/** Evidence is good for the quarter it is from and the next. */
export const FRESH = 1

/** A hopeless match may end with an offer. */
export const BUYOUT = { from: 2, times: 2.5, offer: 15000, answer: 20000 } as const

export const LENGTHS = [{ quarters: 2, name: 'Short', about: '6 months, about 13 minutes' }, { quarters: 4, name: 'Full year', about: '12 months, about 25 minutes' }] as const
export const LEVELS = [
  { name: 'Intern', about: 'Forgets what it was doing' },
  { name: 'Manager', about: 'Plays a decent year' },
  { name: 'Shark', about: 'Reads your footprints' }
] as const
export const NAMES_OF_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const
export const COMPANIES = ['Purrpay', 'Meowly', 'Toastly', 'Blobbify', 'Quackbase', 'Sockdrop', 'Yodelpay', 'Fridgely', 'Moopoint', 'Wobblr', 'Nappio', 'Hugstack', 'Spoonr', 'Gooselane', 'Burpless', 'Plopify'] as const

export const money = (dollars: number) => {
  const size = Math.abs(dollars), sign = dollars < 0 ? '-' : ''
  return sign + (size >= 999500 ? `$${(size / 1e6).toFixed(1)}M` : size >= 99500 ? `$${Math.round(size / 1000)}k` : size >= 1000 ? `$${(size / 1000).toFixed(1).replace('.0', '')}k` : `$${Math.round(size)}`)
}
