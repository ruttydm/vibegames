import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Ant Colony Tycoon – browser ant nest builder and co-op simulator',
  description: 'Paint pheromone trails, dig six nest chambers, evolve six trait branches and defend your colony across seven biomes. Play free solo or in 4-player online co-op.',
  about: [
    'Ant Colony Tycoon is a colony-management simulator where you guide ants indirectly by painting pheromone trails on the surface and digging chambers underground. Workers gather Sugar, Protein, Leaves and Water from crumbs, strawberries, aphids, dew and prey while you balance six castes — Workers, Scouts, Soldiers, Majors, Nurses and Engineers — across seven biomes from Backyard to Crystal caverns.',
    'There is no countdown timer, and your nest saves locally between visits. Play at your own pace alone or open a four-player co-op room where everyone paints trails, builds chambers and fends off raids in the same colony. Plays smoothly with mouse or touch, and displays cleanly on a TV.'
  ],
  steps: [
    {
      title: 'Paint your first forage trail from the nest',
      body: 'Start in the Backyard with 24 ants (21 workers and 3 scouts) around the entrance. Select the Forage brush (key 1) and drag a clean scent line from the nest out to the nearby strawberry and crumbs. Workers lock onto the trail immediately and carry food back, keeping your Sugar and Protein flowing.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Ant Colony Tycoon surface view showing painted pheromone trails connecting the nest entrance to nearby food patches and ponds',
        caption: 'Surface view: painted trails send workers straight to strawberries, leaves and dew while scouts reveal the dark edges of the map.'
      }
    },
    {
      title: 'Switch underground and excavate key chambers',
      body: 'Open the Nest view to dig six chambers in order of need: Nursery for faster hatching, Granary to double storage and protect winter reserves, Barracks to train Soldiers and Majors, Fungus garden to convert leaves into sugar and protein, Laboratory to unlock evolution and produce DNA, and finally the Royal chamber.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Ant Colony Tycoon underground nest view showing dug soil chambers, tunnels and ants tending brood below the surface',
        caption: 'Underground view: excavate a Nursery, Granary, Barracks, Fungus garden, Laboratory and Royal chamber as resources build up.'
      }
    },
    {
      title: 'Prepare for weather and five-minute raids',
      body: 'Weather cycles through Clear, Rain, Picnic, Drought and Winter, while predators — Spiders, Beetles, Centipedes, Raiders and Anteaters — strike every five minutes unless Peaceful mode is on. Build a Barracks before the first raid, adjust caste weights to raise Soldiers and Majors, and paint Attack or Repel trails to steer fighters without losing your workers.'
    },
    {
      title: 'Evolve, expand and launch a nuptial flight',
      body: 'Once your Laboratory produces DNA, pick a lineage specialty and invest across six branches: Logistics, Reproduction, Warfare, Agriculture, Intelligence and Engineering (which lets Engineers bridge ponds). Dig a Royal chamber, found a satellite nest, push your population past 100 ants with 10 DNA banked, and launch a flight to carry genes into a new biome.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Ant Colony Tycoon late-colony surface view with busy ant streams, multiple trails and expanded foraging territory',
        caption: 'A thriving colony links distant food patches, bridges ponds and maintains steady streams of workers and soldiers.'
      }
    }
  ],
  mistakes: [
    'Skipping the Barracks until a Spider or Raider wave arrives. Workers alone melt fast against predators, and rebuilding your workforce costs valuable time.',
    'Painting messy overlapping trails everywhere. Use the Erase tool (key 6) to clear exhausted food routes so workers do not keep marching to empty patches.',
    'Ignoring the Granary before Winter. Without doubled storage and reserves, a long cold spell can stall egg laying and shrink the colony.',
    'Leaving caste weights at default forever. Shift weight toward Soldiers before raids and back toward Workers and Nurses while expanding.'
  ],
  together: [
    'Open the Co-op tab inside the game (or press Open a room on the game page) to generate a six-character hex room code for up to four players. Everyone shares one synchronised colony at 20 ticks per second: one player can paint surface trails while another digs chambers or directs soldiers.',
    'Ant Colony Tycoon has no public matchmaking queue — rooms are private by code or shareable link, and a TV can display the colony while players coordinate from laptops or phones.'
  ],
  faq: [
    {
      question: 'How do you win or prestige in Ant Colony Tycoon?',
      answer: 'Build a Royal chamber, place at least one satellite nest, raise 100 or more ants, and bank 10 DNA. You can then launch a nuptial flight to move into another biome with permanent gene bonuses.'
    },
    {
      question: 'Is there a peaceful mode without predator raids?',
      answer: 'Yes. You can toggle Peaceful mode inside the game if you want to focus on trail design, chambers and evolution without five-minute predator attacks.'
    },
    {
      question: 'What are the six pheromone brushes?',
      answer: 'Keys 1 through 6 select Forage, Attack, Return, Explore, Repel and Erase. Shift-drag pans the map and the mouse wheel zooms.'
    },
    {
      question: 'Does my colony save if I close the tab?',
      answer: 'Yes. Solo colonies save automatically in your browser storage so you can pick up where you left off on your next visit.'
    }
  ]
}

export default guide
