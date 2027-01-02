import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Gut Feeling – guessing and estimation party quiz for 1–12 players',
  description: 'A party quiz where nobody needs trivia facts: count flashing scenes, spot mistakes, stop an invisible clock, eyeball measurements and read the room.',
  about: [
    'Gut Feeling is a lively guessing and estimation party game designed for people who know zero trivia. Instead of dates or capitals, it tests observation, estimation and nerve across nine round formats: five-second glimpses of busy pictures, parades of passing figures, spot-the-mistake scenes, missing objects, visual measuring, an invisible stopwatch, wild real-world numbers, gut hunches and secret questions about the room.',
    'Rounds take four to seven minutes (10, 15 or 20 rounds) for 1 to 12 players, shining brightest on a shared TV with phones in hand — though it plays just as cleanly solo on keyboard, mouse or touchscreen.'
  ],
  steps: [
    {
      title: 'Pick 10, 15 or 20 rounds and pay attention during brief glimpses',
      body: 'Start solo or gather up to 12 guests in a room. Every session opens with a Glimpse round: a busy illustrated farm, street or market flashes onto the screen for a few seconds before disappearing, and only then do you learn what you were supposed to count — how many sheep, how many spots on the cow, or which colour hat appeared most.'
    },
    {
      title: 'Master the nine alternating round types',
      body: 'No two consecutive rounds repeat the same format. Expect Glimpse (memory snapshots), Parade (count moving passers-by), Wrong (spot the impossible detail like a second sun), Gone (notice what vanished), Eye (pour, cut or place a marker by eyeball), Clock (press Space to stop an invisible timer at an exact number of seconds), Guess (real-world numbers), Hunch (pick the truth by instinct) and — with three or more players — Room rounds.'
    },
    {
      title: 'Read the room in secret confession and vote rounds',
      body: 'When at least three players are in the lobby, Room rounds mix in secret Yes/No confessions (everyone answers quietly, the server never reveals who said yes, and you guess how many people in the room answered yes) and group votes about who in the room fits a prompt best.'
    },
    {
      title: 'Aim close for base points and the +30 closest bonus',
      body: 'Numerical and eyeballing rounds award up to 100 points based on how close your estimate lands, plus a 30-point bonus to whoever came closest in the room — while the reveal playfully calls out the wildest guess. At the end, everyone gets a personalised award and a breakdown of what their gut did best.'
    }
  ],
  mistakes: [
    'Counting only the most obvious object during a five-second Glimpse. Scan quickly across foreground, background and sky — the question might ask about birds, chimneys or spots instead of sheep.',
    'Counting seconds too quickly in your head during Clock rounds. Most people rush under pressure; steady two-syllable beats keep you closer to the target second.',
    'Overthinking extreme Guess numbers into wild outliers. Even when you have no clue, bracketing a sensible order of magnitude still earns solid closeness points.',
    'Forgetting that Room confession answers stay completely anonymous — honest answers make guessing the room total far funnier.'
  ],
  together: [
    'Press Open a room to create a GUT-XXXX room for up to 12 players (Gut Feeling has no public matchmaking queue — it is made for solo play or friends in a room or call).',
    'Put the game on a TV with Play on TV so the flashing pictures, reveals and scoreboard fill the screen while guests type guesses, drag sliders and tap secret answers on their own phones.'
  ],
  faq: [
    {
      question: 'Does anyone see my individual answer in secret Room rounds?',
      answer: 'No. Secret confession answers never leave the server — only the total count of how many players answered yes is revealed.'
    },
    {
      question: 'Do I need general-knowledge trivia to do well?',
      answer: 'Not at all. Most rounds reward quick observation, visual estimation, rhythm and reading your friends rather than memorised facts.'
    },
    {
      question: 'How does scoring work when nobody hits the exact number?',
      answer: 'Everyone earns up to 100 points based on closeness to the true value, and in multiplayer the closest player (or tied closest players) earns a 30-point bonus.'
    },
    {
      question: 'Can I play Gut Feeling by myself?',
      answer: 'Yes. Solo play runs all visual, timing, estimation and hunch rounds (swapping Room rounds for extra Guess rounds when fewer than three people are playing).'
    }
  ]
}

export default guide
