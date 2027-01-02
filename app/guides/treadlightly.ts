import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Tread Lightly – two-player stealth heist on desert sand',
  description: 'Grab copper pots off the sand while a giant underground Landlady hunts by sound. Freeze on rocks, throw pots as bait, and win solo, online or on one keyboard.',
  about: [
    'Tread Lightly is a tense two-player stealth heist set on a sunlit desert above an enormous underground Landlady who hunts purely by ear. Both tinkers race to carry copper pots back to their home rocks: every pot in your arms clanks louder, banking bigger hauls pays triangular points (1, 3, 6, 10 or 15), and getting caught sends your pots flying.',
    'A round lasts at most two minutes — or ends early if someone reaches 30 points. Play solo against the computer, online with a friend, or two players sharing one keyboard, with optional TV view.'
  ],
  steps: [
    {
      title: 'Step onto the sand and learn what the Landlady hears',
      body: 'Start on your home rock at the edge of one of three mirrored desert layouts. Standing still or moving on stone makes zero noise. Walking on sand makes steady footsteps that grow louder with every pot you carry, while holding run (F, K or Space — or dragging farther on a phone) is much louder and slows down as your arms fill up.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Tread Lightly desert map showing two tinkers venturing from their home rocks toward copper pots while ripples track the underground Landlady',
        caption: 'Rocks are silent safe zones; stepping onto open sand sends sound rings toward the Landlady underneath.'
      }
    },
    {
      title: 'Decide how many pots to carry before banking',
      body: 'You can hold up to five copper pots at once. Bringing home one pot scores 1 point, two pots score 3, three score 6, four score 10, and a full five-pot haul scores 15 — half the points needed to win outright. Carrying three or more pots makes you too slow to outrun a direct eruption from right underfoot, so plan your route from rock to rock.'
    },
    {
      title: 'Read the swell and use rocks, throws and shoves',
      body: 'The Landlady always turns toward whichever sound reaches her loudest (distance softens noise, and she speeds up slightly every 30 seconds). When she arrives under a noisy spot off rock, the sand swells with a red dashed ring for 0.6 seconds before she erupts. Hop onto stone, freeze so your rival becomes louder, or press G / L / E to throw a pot onto the sand near your opponent as a loud decoy.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Tread Lightly mid-round with copper pots scattered across the sand and the Landlady surging toward a loud tinker near the middle rocks',
        caption: 'The Landlady chases whoever sounds loudest right now — freezing on stone or tossing a pot instantly redirects her.'
      }
    },
    {
      title: 'Hit 30 points or hold the lead at two minutes',
      body: 'Anyone caught in an eruption drops every carried pot across the sand and sits out at camp for just over two seconds, giving the other tinker a clear sweep. You can also bump your opponent to shove them. First to 30 points wins immediately; otherwise the highest score at two minutes wins (ties go to sudden-death next bank).',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Late-round Tread Lightly duel with scores climbing on both sides and tinkers darting between desert stones with loaded arms',
        caption: 'Late in the two-minute clock, the Landlady hunts faster — a clean three- or four-pot bank often decides the match.'
      }
    }
  ],
  mistakes: [
    'Running everywhere while holding four or five pots. Past three pots, running barely moves faster than walking while making nearly triple the noise.',
    'Getting greedy for a fifth pot across open sand when the Landlady is already nearby. Banking three pots for 6 points beats dropping four pots and losing two seconds in timeout.',
    'Forgetting that throwing a pot is an offensive weapon. Tossing a pot right by your rival’s feet while they are loaded down pulls the Landlady straight onto them.',
    'Freezing on open sand after the red swell circle already appears. Once the sand swells, you have 0.6 seconds to clear the circle or step onto rock — standing still will not cancel the grab.'
  ],
  together: [
    'Play solo against the computer, share one keyboard side by side (WASD + F/G versus Arrow keys + K/L), or press Open a room for a private SAND-XXXX link across two phones or laptops. Because Tread Lightly is strictly a two-seat duel, it has no public match queue.',
    'Open Play on TV or add a TV window from a laptop room to show the full desert on a big screen while both players move from phones.'
  ],
  faq: [
    {
      question: 'Can the Landlady erupt through a rock?',
      answer: 'No. Standing or moving on any rock — including your home camp — makes zero sound, and the Landlady cannot break through stone.'
    },
    {
      question: 'How does pot scoring work?',
      answer: 'Banking pots at home pays triangular points: 1 pot = 1, 2 pots = 3, 3 pots = 6, 4 pots = 10, and the maximum 5 pots = 15 points.'
    },
    {
      question: 'What happens if the score is tied after two minutes?',
      answer: 'Play continues in sudden death until the next pot is banked at home (for up to two extra minutes, after which a level score ends in a draw).'
    },
    {
      question: 'Can two people play on one keyboard?',
      answer: 'Yes. Player one uses WASD to walk, F to run and G to throw a pot; player two uses Arrow keys to walk, K to run and L to throw.'
    }
  ]
}

export default guide
