import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Liquid War – online 32-player fluid army strategy game',
  description: 'Play Liquid War free in your browser on 184 classic maps with up to 32 armies. Guide thousands of fighters like water, surround rivals and convert every colour.',
  about: [
    'Liquid War is a fast real-time strategy game where your entire army behaves like a single liquid flowing toward your cursor. There are no unit orders or build queues: you move one beacon, thousands of pixel fighters stream around walls along the shortest route, and any enemy fighter they trap gets converted into your colour until only one army survives.',
    'Built directly on the deterministic Liquid War 5 engine compiled to WebAssembly, it includes all 184 maps with their original artwork, sound effects and music. Matches take three to ten minutes for 1 to 32 armies (human or computer generals) on keyboard, mouse, touchscreen or TV.'
  ],
  steps: [
    {
      title: 'Choose a map, number of armies and rule sliders',
      body: 'Press Play to pick from twelve featured arenas or toggle All 184 maps to search the full library — including 67 original painted maps and 117 textured labyrinths. Set how many computer generals join (up to 32 total armies) and optionally tune Attack, Defence, New health, Number influence, Army size and Cursor speed before pressing Start.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Liquid War match on the World 1 map showing eight bright fluid armies spreading across continents separated by dark ocean walls',
        caption: 'World 1: eight armies surge across chokepoints and landmasses, each flowing relentlessly toward its leader’s cursor.'
      }
    },
    {
      title: 'Move your cursor to pull your entire army around walls',
      body: 'Steer your cursor with Arrow keys or WASD, click or tap any open floor spot to jump straight there, or drag on a phone like a joystick. Every tick the engine recalculates the shortest path from your cursor around every obstacle, so placing the beacon behind a wall bends your army cleanly around corners.'
    },
    {
      title: 'Surround and pinch rivals rather than clashing nose-to-nose',
      body: 'Fighters only attack when all five forward movement steps are blocked. A direct hit deals full Attack damage, while a blocked fighter can still chip sideways for a fraction of it and heal teammates in contact. Because converted fighters instantly switch sides, wrapping around an enemy puddle attacks it from two or three fronts at once and collapses its centre fast.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Liquid War battle on the Dog map with coloured fluid armies clashing along narrow corridors and open chambers',
        caption: 'Narrow corridors create stalemates head-on; pulling your cursor back lets an enemy spill out so you can wrap round their flanks.'
      }
    },
    {
      title: 'Break stalemates and swallow the last colour',
      body: 'When two big armies lock in a doorway, drag your cursor slightly behind your own front line to let the enemy push into an open room, then swing around behind them. Watch brightness: brighter pixels are healthy fighters, darker pixels are close to converting. Absorb every rival fighter on the map to win the match.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Liquid War match on Random Islands showing colourful armies streaming through gaps between dark obstacle islands',
        caption: 'Open island maps reward sweeping flanks — keep your cursor ahead of the wave so your army stays dense when it makes contact.'
      }
    }
  ],
  mistakes: [
    'Parking your cursor right on top of the enemy army. Your fighters bunch into a tight ball and stop wrapping around the opponent’s flanks.',
    'Trying to brute-force a one-pixel corridor head-on. Only the very front row can fight in a choke point; pull back into wider ground to bring more fighters into contact.',
    'Moving your cursor far across the map while your army is still mid-fight. Your front line turns around to chase the beacon and gives the enemy free hits on its back.',
    'Ignoring the smaller weakened armies while duelling the leader. Swallowing a dying puddle takes seconds and hands you fresh fighters for the main clash.'
  ],
  together: [
    'Join a public match (/games/liquidwar?join=PUBLIC) to drop straight into rotating 6- to 32-army battles across 24 phone-friendly maps, cycling through classic, crowded, big armies, fast cursors and full house rules. Computer generals fill open slots and hand over to latecomers.',
    'Press Open a room for a private LIQ-XXXX code with any of the 184 maps and custom rule sliders. Use Play on TV or Laptop and TV to put the whole arena on a shared screen while players steer from phones or computers.'
  ],
  faq: [
    {
      question: 'Is this the original Liquid War 5?',
      answer: 'Yes. The simulation engine and computer generals are compiled to WebAssembly from the classic Liquid War 5 rules (GNU GPL v3), complete with all 184 maps and their original artwork, sound effects and music.'
    },
    {
      question: 'How many armies can fight on one map?',
      answer: 'Up to 32 armies can fight at once, mixing human players and computer generals named after historical commanders.'
    },
    {
      question: 'What does the Number influence slider change?',
      answer: 'At the default setting of 8, every fighter has the same strength regardless of army size. Turning it above 8 makes larger armies hit harder per fighter; turning it below 8 gives smaller underdog armies a boost.'
    },
    {
      question: 'Can I change cursor speed during a solo match?',
      answer: 'Yes. Cursor speed ranges from 1 to 5 pixels per tick in the room setup, and in solo play you can also adjust it from the Pause menu.'
    }
  ]
}

export default guide
