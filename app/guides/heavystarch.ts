import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Heavy Starch – two-potato walking war-machine game for TV and laptops',
  description: 'Run inside a three-deck walking potato mech: shovel coal, load Fry, Mash and Tots shells, dodge TV-telegraphed attacks, then weld both halves for a co-op finale.',
  about: [
    'Heavy Starch puts each player as a tiny potato scurrying across three interior decks of a walking war machine. On your own laptop you shovel coal into the boiler, haul three kinds of shells from the racks into the cannon, put out fires and hit defensive stations — while the shared TV outside shows both giant mechs stomping toward each other and telegraphs every incoming attack.',
    'Play solo against a computer sibling or grab two laptops and a TV for a 15- to 25-minute campaign: duel your brother across two rounds with workbench upgrades in between, then weld both halves of the war machine back together to take on the county side by side.'
  ],
  steps: [
    {
      title: 'Learn the three decks and every station inside your hull',
      body: 'Run with WASD or Arrow keys, climb the central ladder, press Down on a trapdoor to drop fast, and hold E to grab, load or work stations. Deck 0 holds Coal, the Boiler and the Jump pad; Deck 1 holds three shell racks (Fry, Mash and Tots), the Cannon and the Hatch; Deck 2 holds the Shield lever and the Whistle.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Cross-section of Heavy Starch’s three wooden decks showing a potato beside the shell racks, cannon, coal boiler, jump pad, shield lever and whistle',
        caption: 'Inside your half of the war machine: coal and jump pad on the bottom deck, shell racks and cannon in the middle, shield and whistle up top.'
      }
    },
    {
      title: 'Keep the boiler fed and counter each shell on the TV',
      body: 'Watch the shared TV (or press Tab without a TV to enlarge the outside view) because only the outside camera shows the wind-up of incoming shots. Every shell has one exact counter: pull the Shield lever on Deck 2 against fast Fry shots, hit Space on the Deck 0 Jump pad to hop the whole machine over heavy Mash shells, and blow the Deck 2 Whistle against Tots.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Heavy Starch TV duel showing red and blue walking potato war machines facing off across Yukon and Sons Scrap with a purple shell arcing overhead',
        caption: 'The TV shows the driveway duel from outside — spot the shell’s colour during wind-up to reach the right defensive station in time.'
      }
    },
    {
      title: 'Pick workbench upgrades between duels',
      body: 'After the first and second duels, choose upgrades from the workbench — including Double loaders, Springs, Magnets, Pressure boosts, Conveyor belts and Sprinklers — to streamline your deck routes and turn your clunky tin can into a smooth artillery platform.'
    },
    {
      title: 'Weld both halves together for the co-op county finale',
      body: 'Once the sibling rivalry settles, both war-machine halves weld into one giant mech for the finale against the county. Use F to toss coal, shells or starch straight through the central hatch to your partner’s side so one potato can keep the boiler roaring while the other fires and dodges.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Heavy Starch finale showing both potato war machines firing up at a giant flying County Repo briefcase drone and helicopter in the desert',
        caption: 'When the county arrives to repossess the yard, both potatoes fight together against flying repo drones and toss supplies through the hatch.'
      }
    }
  ],
  mistakes: [
    'Staring only at your interior laptop screen without glancing at the TV. Incoming shell wind-ups only telegraph outside, so reacting late guarantees hull damage and deck fires.',
    'Trying to counter every shot with the Shield lever. Only Fry shells are blocked by the shield — Mash shells require the Jump pad and Tots require the Whistle.',
    'Letting the Boiler go cold while chasing one last cannon shot. Without steam pressure, stations slow down right when you need to climb to Deck 2.',
    'Forgetting the F throw key. Tossing coal or shells across decks — and through the hatch during the welded finale — saves huge amounts of ladder climbing.'
  ],
  together: [
    'Built for two players on two laptops with one shared TV (room code SPUD-XXXX), or solo against a computer sibling (press Tab anytime to toggle the enlarged outside view when playing without a TV).',
    'Open Play on TV on the big screen or add a TV window from a laptop room so both potatoes see the outside battlefield while running frantically inside their own cross-section.'
  ],
  faq: [
    {
      question: 'Can I play Heavy Starch without a TV?',
      answer: 'Yes. Press Tab during play to toggle a large outside view right on your laptop, though having a shared TV lets both players see the battlefield at all times without switching.'
    },
    {
      question: 'Which station stops which incoming shell?',
      answer: 'The Shield lever (top deck) stops Fry shells, the Jump pad (bottom deck, press Space) leaps over Mash shells, and the Whistle (top deck) counters Tots.'
    },
    {
      question: 'Is Heavy Starch competitive or cooperative?',
      answer: 'Both. You duel your sibling across the driveway first, then weld your two halves into one shared machine to fight the county together.'
    },
    {
      question: 'How do you drop down a deck quickly without taking the ladder?',
      answer: 'Stand on either trapdoor (middle or top deck) and press Down to drop straight through to the deck below.'
    }
  ]
}

export default guide
