/** Example room code per game, used in join forms and agent docs. */
export const ROOM_EXAMPLES: Record<string, string> = {
  auldlangsea: 'SEA-7Q2B',
  brightspark: 'IQ-7Q2B',
  bumpercrop: 'CROP-7Q2B',
  mindthestep: 'STEP-7Q2B',
  deepfurrow: 'FURR-7Q2B',
  digin: 'DIG-7Q2B',
  escargo: 'SLOW-7Q2B',
  asteroids: 'ROCK-7Q2B',
  snake: 'SNAK-7Q2B',
  evosim: 'EVO-3F0A9',
  antcolony: '4C07BE',
  gutfeeling: 'GUT-7Q2B',
  heavystarch: 'SPUD-7Q2B',
  liquidwar: 'LIQ-7Q2B',
  lunar: 'MOON-7Q2B',
  mudcrowns: 'MUD-7Q2B',
  notmymess: 'MESS-7Q2B',
  onemorerule: 'RULE-7Q2B',
  overthetop: 'TOP-7Q2B',
  peelout: 'PEEL-7Q2B',
  pivot: 'PIV-7Q2B',
  poker: 'CARD-7Q2B',
  promptwars: 'WAR-7Q2B',
  treadlightly: 'SAND-7Q2B',
  waterloo: 'WAT-7Q2B',
  whatgoesaround: 'ORB-7Q2B',
  whereonearth: 'MAP-7Q2B',
  wingit: 'WING-7Q2B'
}

/** Games where a second screen can watch an already-open room via ?tv=1&join=CODE. */
export const WATCHABLE_TV: readonly string[] = [
  'snake', 'liquidwar', 'mudcrowns', 'overthetop', 'waterloo', 'asteroids',
  'treadlightly', 'heavystarch', 'deepfurrow', 'digin', 'peelout', 'promptwars', 'wingit'
]

/** Every game has its own code shape, so one box can open any room. */
export function roomPath(input: string): string | null {
  const code = input.trim().toUpperCase()
  if (/^PLAY-[A-Z0-9]{4}$/.test(code)) return `/night/${code}`
  if (/^ROCK-[A-Z0-9]{4}$/.test(code)) return `/games/asteroids?join=${code}`
  if (/^SNAK-[A-Z0-9]{4}$/.test(code)) return `/games/snake?join=${code}`
  if (/^EVO-[A-F0-9]{5}$/.test(code)) return `/games/evosim?join=${code}`
  if (/^[A-F0-9]{6}$/.test(code)) return `/games/antcolony?join=${code}`
  if (/^LIQ-[A-Z0-9]{4}$/.test(code)) return `/games/liquidwar?join=${code}`
  if (/^IQ-[A-Z0-9]{4}$/.test(code)) return `/games/brightspark?join=${code}`
  if (/^CARD-[A-Z0-9]{4}$/.test(code)) return `/games/poker?join=${code}`
  if (/^GUT-[A-Z0-9]{4}$/.test(code)) return `/games/gutfeeling?join=${code}`
  if (/^SEA-[A-Z0-9]{4}$/.test(code)) return `/games/auldlangsea?join=${code}`
  if (/^CROP-[A-Z0-9]{4}$/.test(code)) return `/games/bumpercrop?join=${code}`
  if (/^STEP-[A-Z0-9]{4}$/.test(code)) return `/games/mindthestep?join=${code}`
  if (/^RULE-[A-Z0-9]{4}$/.test(code)) return `/games/onemorerule?join=${code}`
  if (/^SLOW-[A-Z0-9]{4}$/.test(code)) return `/games/escargo?join=${code}`
  if (/^ORB-[A-Z0-9]{4}$/.test(code)) return `/games/whatgoesaround?join=${code}`
  if (/^MAP-[A-Z0-9]{4}$/.test(code)) return `/games/whereonearth?join=${code}`
  if (/^MESS-[A-Z0-9]{4}$/.test(code)) return `/games/notmymess?join=${code}`
  if (/^WAT-[A-Z0-9]{4}$/.test(code)) return `/games/waterloo?join=${code}`
  if (/^MUD-[A-Z0-9]{4}$/.test(code)) return `/games/mudcrowns?join=${code}`
  if (/^DIG-[A-Z0-9]{4}$/.test(code)) return `/games/digin?join=${code}`
  if (/^FURR-[A-Z0-9]{4}$/.test(code)) return `/games/deepfurrow?join=${code}`
  if (/^SAND-[A-Z0-9]{4}$/.test(code)) return `/games/treadlightly?join=${code}`
  if (/^TOP-[A-Z0-9]{4}$/.test(code)) return `/games/overthetop?join=${code}`
  if (/^SPUD-[A-Z0-9]{4}$/.test(code)) return `/games/heavystarch?join=${code}`
  if (/^PEEL-[A-Z0-9]{4}$/.test(code)) return `/games/peelout?join=${code}`
  if (/^WAR-[A-Z0-9]{4}$/.test(code)) return `/games/promptwars?join=${code}`
  if (/^MOON-[A-Z0-9]{4}$/.test(code)) return `/games/lunar?join=${code}`
  if (/^WING-[A-Z0-9]{4}$/.test(code)) return `/games/wingit?join=${code}`
  if (/^PIV-[A-Z0-9]{4}$/.test(code)) return `/games/pivot?join=${code}`
  const party = code.match(/^(?:PRTY-)?([A-Z0-9]{4})$/)
  return party ? `/party/${party[1]}/play` : null
}
