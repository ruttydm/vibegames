import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Wing It – multiplayer 3D bird sandbox by the sea',
  description: 'Fly as eight unlockable birds over seaside Little Crumbing. Steal chips, drop on hats, build a nest, raise chicks and finish 36 deeds solo or with 12 friends.',
  about: [
    'Wing It is an unhurried 3D bird sandbox set in the seaside town of Little Crumbing. Start as a Pigeon, Sparrow or Herring gull, then unlock five more birds — Magpie, Swift, Goose, Barn owl and Parrot — each with distinct flight speed, carry strength and quirks. There is no clock, no health bar and nothing to lose.',
    'Drop in for five minutes to snatch chips on the promenade or spend half an hour ticking off 36 deeds, building a five-twig nest and raising named chicks with odd personalities. Runs in the browser with keyboard, mouse or touch, solo or with up to 12 birds sharing the same town — plus a live TV news camera.'
  ],
  steps: [
    {
      title: 'Jump off the clock tower and catch the wind',
      body: 'Press Play, pick a starting bird (Pigeon, Sparrow or Herring gull), and launch off the clock tower. Tap Space to flap, let go to glide, steer with A/D (double-tap for a barrel roll) or click to steer where you look with the mouse, and dive or climb with W/S. Circle inside rising warm-air thermals to gain height effortlessly without burning flaps.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Wing It seaside town view with a gull swooping above the grand hotel and pier as a live Crumbing Tonight news ticker reports a hit',
        caption: 'Swoop above Little Crumbing’s seafront: hit townsfolk, cars or statues with F while Crumbing Tonight reports the mischief.'
      }
    },
    {
      title: 'Eat to refill your belly and pick your ink colour',
      body: 'Press E near food to snatch chips, ice cream, sandwiches, fish, berries, cold beans or wedding cake straight from hands and tables. Eating refills your eight-dot belly (a spare three dots refill automatically, so you never truly run out) and changes your splat colour — white from chips, pink from ice cream or cake, purple from blackberries, green from apples and orange from cold beans.'
    },
    {
      title: 'Tick off the 36 deeds to unlock all eight birds',
      body: 'Open your checklist in the top right for bite-sized deeds like stealing chips, diving past 110 km/h, riding the bus for twenty seconds, carrying a letter to the lighthouse or dropping a football into a goal. Completing 4, 8, 12, 17 and 23 deeds unlocks the Magpie, Swift, Goose, Barn owl and Parrot — and only strong birds like the Goose can haul garden gnomes onto roofs.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Wing It at sunset over Little Crumbing town square and glowing clock tower with a bird gliding toward the rooftops',
        caption: 'Day rolls gently into dusk and night across Little Crumbing, opening deeds like perching on a lit lamp post after dark.'
      }
    },
    {
      title: 'Build a nest, raise chicks and tackle town jobs',
      body: 'Carry five twigs (E) to a roof or ledge to build a nest, sit on your egg for 14 seconds to hatch it, and feed the chick three meals until it flies off with its own name and quirk. In multiplayer, birds can also pitch in on six cooperative town jobs — from covering the square’s statue to staging a three-bird union meeting on one telephone wire.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Wing It player view showing the score counter, checklist button, sunlit red-roofed town, harbour crane, pier, ferris wheel and lighthouse',
        caption: 'Your checklist tracks all 36 deeds across the harbour, promenade, park, church steeple, unfinished building and Cold Crust Hill.'
      }
    }
  ],
  mistakes: [
    'Flapping nonstop instead of gliding. Every bird glides far better when you tap Space rhythmically or ride thermals rather than hammering the key.',
    'Trying to lift a gnome or traffic cone as a Sparrow or Pigeon. Each item has a real weight — wait until you unlock the Herring gull or Goose for heavy mischief.',
    'Landing on open sea as a non-swimming bird. Only the Herring gull and Goose can sit on the water without getting soggy.',
    'Forgetting the call key (C). Honking as a Goose scares townsfolk within 20 metres, and calling as a Parrot makes passers-by answer back.'
  ],
  together: [
    'Join a public Little Crumbing room (/games/wingit?join=PUBLIC) for up to 6 players at a time (up to 12 in private WING-XXXX rooms). There is no open chat — birds speak only with their C call key — and everybody can share wires or chip in on the six town jobs together.',
    'Connect a TV screen with Play on TV or Laptop and TV to turn the living-room display into "Crumbing Tonight", a live local news broadcast that tracks whichever bird is causing the latest commotion.'
  ],
  faq: [
    {
      question: 'How do you unlock all eight birds in Wing It?',
      answer: 'Pigeon, Sparrow and Herring gull are open from the start. Completing deeds from your checklist unlocks Magpie (4), Swift (8), Goose (12), Barn owl (17) and Parrot (23), and your progress saves in your browser.'
    },
    {
      question: 'Is there any way to lose or run out of time?',
      answer: 'No. Wing It has no timer and no game-over state — even if a cat jumps at you or you splash into the sea, you simply shake it off and keep flying.'
    },
    {
      question: 'What does eating different foods change?',
      answer: 'Different foods refill two to five dots in your belly and change the colour of your drops — for example, pink for ice cream or wedding cake, purple for blackberries, green for grapes or apple cores, and orange for cold beans.'
    },
    {
      question: 'What does the TV view show?',
      answer: 'Opening a room on a TV displays Crumbing Tonight, a live broadcast camera that follows active birds around town and prints dry news headlines when someone hits the mayor, a footballer or a passing car.'
    }
  ]
}

export default guide
