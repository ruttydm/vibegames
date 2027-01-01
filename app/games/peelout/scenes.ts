/** The story between the rooms. Lengths are in seconds and belong to the rules: every screen waits for the same scene. */
export type SceneId = 'prologue' | 'sink' | 'stove' | 'colander' | 'freezer' | 'boss' | 'dazed' | 'ending'
/** N tells, V is Violetta, L is Lump, B is Bernard, C the critic. `win` has the sticker, `lose` doesn't. */
export type Voice = 'N' | 'V' | 'L' | 'B' | 'C' | 'win' | 'lose'
export interface Shot {
  /** The camera and the acting, in `view/scenes.ts` */
  id: string
  long: number
  who: Voice
  /** One line, or Violetta's and Lump's own words */
  say: string | [v: string, l: string]
}
const shot = (id: string, long: number, who: Voice, say: Shot['say']): Shot => ({ id, long, who, say })

/** The name of the room, big on every screen. The next kitchen is made ready behind it. */
const title = shot('title', 2.8, 'N', '')
/** Seconds before a scene with a title can be skipped */
export const READY = 4.2

export const SCENES: Record<SceneId, Shot[]> = {
  prologue: [
    title,
    shot('kitchen', 4.5, 'N', 'One famous kitchen.'),
    shot('weeping', 5, 'N', 'One weeping giant.'),
    shot('bitter', 4.5, 'N', 'Two rival potatoes.'),
    shot('doors', 5, 'N', 'Six rooms to the garden.'),
    shot('shadow', 4, 'N', 'Survive together. Fight at the gate.')
  ],
  sink: [
    title,
    shot('gloat', 3.5, 'win', ['Behold, Grade A royalty. Walk behind me.', 'Shiny sticker, shiny boss. Fear the cape.']),
    shot('sulk', 3.5, 'lose', ['You threw me at a spice jar!', 'Only because I tripped on that butter.']),
    shot('over', 4, 'V', 'Bubbles? My purple skin hates laundry.'),
    shot('edge', 3.5, 'L', 'Jump in, princess. I am not carrying you.')
  ],
  stove: [
    title,
    shot('gloat', 3.5, 'win', ['Stand back. Clumsy hands ruin my shine.', 'Hands off. Gold loves a bumpy face.']),
    shot('sulk', 3.5, 'lose', ['I will help you. Straight into the soup.', 'Relax. I will watch your back. Closely.']),
    shot('cook', 4, 'B', 'Stay brave, little whisk. Table four waits.'),
    shot('shake', 3.5, 'V', 'Partners, then. No sudden throws.')
  ],
  colander: [
    title,
    shot('sulk', 4, 'lose', ['My purple skin is white! You traitor!', 'You threw me in flour and ran!']),
    shot('gloat', 3.5, 'win', ['I shared the spotlight. You chose powder.', 'Hey, you made a great hiding cloud.']),
    shot('clap', 4, 'B', 'Two wicked roots! Wait till I fetch butter!'),
    shot('pin', 3.5, 'L', 'Two pins, one sticker. No more nice.')
  ],
  freezer: [
    title,
    shot('heave', 4, 'V', 'Fine. Your rolling actually works.'),
    shot('gloat', 3.5, 'win', ['You nearly won. Terrible style, solid speed.', 'Okay, fancy plans work. Still beat you.']),
    shot('over', 4, 'L', 'Great. Now my cape is a plank.'),
    shot('edge', 3.5, 'V', 'Stay close, Lump. Argue after we thaw.')
  ],
  boss: [
    title,
    shot('thaw', 4, 'lose', ['You gave up your sticker for me?', 'You gave up your sticker. For me?']),
    shot('warm', 4, 'win', ['A star needs a friend. Stay warm.', 'Somebody has to boss me around.']),
    shot('cook', 4, 'B', 'Enough! Tonight, table four gets mash!'),
    shot('butter', 3.5, 'L', 'Butter for his shoes. Then his hat.'),
    shot('together', 4, 'V', 'Together, then. Let us ruin dinner.')
  ],
  dazed: [
    shot('hat', 3.5, 'B', 'My hat! My mash! My fragile soul!'),
    shot('push', 3.5, 'L', 'One more! Now that pepper mill!')
  ],
  ending: [
    shot('leaves', 4.5, 'L', 'Fresh air. No mashers. Just soft leaves.'),
    shot('ruin', 4, 'B', 'My career is over. Bring a box.'),
    shot('critic', 4.5, 'C', 'Magnificent! Daring edible theatre!'),
    shot('saved', 4, 'B', 'Saved! Never another potato, ever again!'),
    shot('crown', 4, 'L', 'Wait. You are giving me your crown?'),
    shot('last', 5.5, 'V', 'Keep the sticker. You’re still lumpy, though.')
  ]
}
