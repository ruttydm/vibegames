import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Peel Out – two-potato 3D kitchen escape game for two laptops and a TV',
  description: 'Escape a weeping giant cook’s six kitchen rooms as bickering potatoes Violetta and Lump. Hide from his sight, throw each other, and fight for the gold sticker.',
  about: [
    'Peel Out is a 3D cooperative-yet-petty kitchen escape starring two rival potatoes — Violetta and Lump — trying to flee a giant weeping cook named Bernard across six towering rooms (from the sink, stove and colander to the freezer and final gate). You have to boost, throw and rescue each other to open every exit, yet only one potato can carry the coveted Grade A gold sticker through the door.',
    'Designed for two laptops and an optional TV (which tracks Bernard the cook’s sweeping gaze) — or solo practice with a computer partner — a full escape takes 10 to 20 minutes on keyboard and mouse or touch.'
  ],
  steps: [
    {
      title: 'Run, jump, roll and play dead when Bernard looks',
      body: 'Move with WASD or Arrow keys, jump with Space, hold and drag the mouse to look around, and tap Shift while moving for a fast dash-roll. Most importantly, stand completely still and hold Shift whenever Bernard’s shadow or gaze sweeps across the counter: after a split second you pass for an ordinary unmoving potato.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Peel Out TV view showing giant chef Bernard peering over a soapy kitchen sink while two tiny potatoes navigate a yellow sponge toward a dangling gold sticker',
        caption: 'On the TV, giant chef Bernard sweeps the sink and tiled counter while both potatoes scramble across sponges toward the gold Grade A sticker.'
      }
    },
    {
      title: 'Grab and throw your partner — or the gold sticker',
      body: 'Press E near your partner to pick them up and press E again to heave them onto high shelves, across soapy sinks or over bubbling pans (and if they grab you first, mash keys to wriggle free). Whoever carries the gold sticker moves slightly slower, making them a tempting target for a mid-room tackle right before the exit.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Peel Out laptop perspective behind purple crowned potato Violetta on a yellow sponge overlooking brown potato Lump wading near the chrome faucet',
        caption: 'Each laptop gives its own close third-person camera — line up throws across the sink or time a tackle for the sticker.'
      }
    },
    {
      title: 'Survive hazards across all six kitchen rooms',
      body: 'Every room adds new kitchen slapstick: soapy bubbles in the Sink, sizzling heat and butter slicks on the Stove, blinding flour clouds and sieves in the Colander, freezing ice blocks in the Freezer, and Bernard’s frantic final chase. If Bernard scoops your partner under a sieve or freezes them solid, run over to free them — neither potato opens the big doors alone.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Peel Out Freezer room covered in frost and rolling green peas as Lump dashes forward carrying the glowing gold Grade A sticker under Bernard’s gaze',
        caption: 'Later rooms raise the stakes: icy counters, rolling peas and Bernard watching closely while one potato tries to keep the gold sticker.'
      }
    },
    {
      title: 'Survive together, then settle the gold sticker at the gate',
      body: 'Between rooms, short voiced-text cutscenes let whoever stole the gold sticker gloat while the other sulks. Keep cooperating through the final confrontation with Bernard — and decide at the very last gate whether to share the spotlight or dash through wearing the Grade A sticker yourself.'
    }
  ],
  mistakes: [
    'Running while Bernard is looking straight at your counter. Moving fills his detection meter fast; stopping dead and holding Shift hides you in plain sight.',
    'Refusing to free your partner from a sieve or ice block out of spite. Every room’s big mechanisms require two potatoes, so leaving your rival trapped stalls your own escape too.',
    'Carrying the gold sticker straight across wide butter or flour hazards while your partner sprints unencumbered behind you — carrying slows your speed to 78%, making you easy to tackle.',
    'Forgetting you can roll (Shift while moving) to clear wide counter gaps or duck behind jars just before Bernard turns around.'
  ],
  together: [
    'Open a private PEEL-XXXX room for two laptops (each player gets their own full 3D third-person camera) plus an optional shared TV via Play on TV or Laptop and TV that shows Bernard’s towering kitchen view.',
    'If you want to practise before playing with a friend, solo mode pairs you with a computer-controlled potato partner who throws, rescues and bickers right alongside you.'
  ],
  faq: [
    {
      question: 'How do you hide from Bernard the cook?',
      answer: 'Stop moving and hold Shift. After a brief moment of stillness, your potato looks like an ordinary vegetable on the counter until Bernard looks away.'
    },
    {
      question: 'Can you escape the kitchen solo without a second human?',
      answer: 'Yes. Solo mode gives you a computer partner so you can play through all six rooms, practise throws and learn every hazard before inviting a friend.'
    },
    {
      question: 'What does the gold sticker actually do?',
      answer: 'Carrying the Grade A gold sticker through each room’s exit wins you bragging rights (and smug cutscene lines) while slightly slowing your running speed so your partner can try to tackle it back.'
    },
    {
      question: 'What happens if Bernard catches you?',
      answer: 'He traps you under a sieve until your partner frees you (or until the timer lets you wriggle out), dropping the gold sticker if you were holding it.'
    }
  ]
}

export default guide
