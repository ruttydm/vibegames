import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Escargo! – Quoridor snail-racing board game with items',
  description: 'Race snails across a 9×9 garden, block rivals with matchstick fences, slide on slime trails and grab Espresso, Runaway shells, Sparks and the Hungry thrush.',
  about: [
    'Escargo! is a turn-based snail-racing board game that combines Quoridor-style wall placement with chaotic kart-cup power-ups. Two to four snails start on opposite edges of a symmetric 9×9 garden — choosing from five courses with cabbages, puddles, ant-trail escalators and drainpipe shortcuts — and race to reach any square on the far side.',
    'A single Lawn sprint or three-garden Grand Prix takes six to fifteen minutes for 1 to 4 players (with computer snails filling empty lanes) on mouse, keyboard, phone or TV.'
  ],
  steps: [
    {
      title: 'Crawl, hop rivals and surf wet slime trails',
      body: 'On your turn, either move your snail or place a two-square matchstick fence between squares (you get 7 fences in a 2-snail race, 5 with 3 snails, and 4 with 4 snails). Every snail leaves a wet slime trail that stays slippery for eight turns: stepping onto any snail’s slime lets you slide straight along it for extra distance — and you can hop straight over an adjacent snail blocking your path.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Early Escargo! 9×9 garden board with red, blue and yellow snails leaving slime trails beside mystery matchboxes and white legal-move dots',
        caption: 'Early lawn: tap a white dot to crawl or slide along wet slime trails while eyeing the mystery matchboxes scattered across the grass.'
      }
    },
    {
      title: 'Place matchstick fences without walling anyone off',
      body: 'Tap a line between squares (or press F then R to rotate on keyboard) to drop a matchstick fence that forces opponents around a long detour. Every garden and fence check forbids sealing off any square completely — every snail must always have at least one legal path to its finish line.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Mid-race Escargo! garden crisscrossed with wooden matchstick fences and curving slime trails as three snails jockey for position',
        caption: 'Matchstick fences bend the garden into a maze — force rivals the long way round while leaving yourself a straight slime expressway.'
      }
    },
    {
      title: 'Open matchboxes for seven garden power-ups',
      body: 'Crawl onto a matchbox square (refills after two rounds) to pocket one of seven items and fire it with E: Espresso grants two moves in a row; Mole lets you crawl straight under fences for a turn; Rain makes the whole garden slippery until your next turn; Runaway shell rolls straight, bounces once and knocks any snail (including you) two squares; Gust of wind rotates a fence a quarter turn; Hungry thrush carries the leading snail four squares back; and Spark ignites a fence — spreading fire through every touching matchstick fence.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Escargo! turn showing a crowded fenced garden and a Runaway shell power-up card displayed in the sidebar',
        caption: 'Opening a matchbox hands you a garden trick — here, a Runaway shell ready to bounce off fences and knock a rival back two squares.'
      }
    },
    {
      title: 'Use ant roads and drainpipes to cross the far edge first',
      body: 'Different gardens add symmetric terrain twists: landing on an ant road carries you one square further in its arrow direction, while ducking into a drainpipe pops you out the paired end across the board. Reach any square on your opposite edge first to win the race (or accumulate the most points across a three-garden Grand Prix).'
    }
  ],
  mistakes: [
    'Building one long chain of touching matchstick fences. A single Spark item ignites every fence touching the target, turning a connected wall into ashes in one turn.',
    'Forgetting that opponents can slide on your own slime trail too. Running straight down the centre lane hands the snail behind you a free expressway.',
    'Spending all your fences on the opening three turns. Keeping one or two fences for the final stretch lets you block a rival one square short of the finish line.',
    'Firing a Runaway shell carelessly near a wall. Shells bounce once — aim carefully so it does not rebound straight back into your own snail.'
  ],
  together: [
    'Join a public cup (/games/escargo?join=PUBLIC) alternating between one-race Lawn sprints and three-garden Grand Prix cups for four snails, with computer snails filling empty seats.',
    'Press Open a room for a private SLOW-XXXX code for two to four players and pick any of the five gardens or a full cup. Put the garden on a TV with Play on TV while everyone takes turns from phones.'
  ],
  faq: [
    {
      question: 'Can I completely box another snail in with fences?',
      answer: 'No. Just like Quoridor, the rules forbid any fence placement or rotation that leaves a snail with no legal route to its goal edge.'
    },
    {
      question: 'How does the Spark item work on fences?',
      answer: 'Point Spark at any matchstick fence and it catches fire, burning away that fence plus every other fence touching its endpoints in a chain reaction.'
    },
    {
      question: 'Are all four starting edges completely fair?',
      answer: 'Yes. Every garden layout is rotationally symmetric after a quarter turn, so cabbages, water, ant roads, drainpipes and matchboxes sit at identical distances for every side.'
    },
    {
      question: 'Can I use an item and still move on the same turn?',
      answer: 'Yes — press E (or tap your item) to use what is in your matchbox, then take your normal crawl or fence placement.'
    }
  ]
}

export default guide
