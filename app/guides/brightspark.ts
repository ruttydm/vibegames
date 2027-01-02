import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Bright Spark – multiplayer browser IQ test for up to 12 players',
  description: 'Take a 12-, 18- or 24-question IQ test across patterns, numbers, spatial folding, memory, words and general knowledge. Strike matches to double points.',
  about: [
    'Bright Spark turns a classic multi-section IQ test into a brisk group competition for up to 12 players. Every test draws balanced questions from six papers — Patterns (visual matrices), Numbers (sequences), Space (mental rotation and paper folding), Memory (brief study grids), Words (analogies and odd-one-out) and Knowledge — and finishes by plotting everyone on a shared bell curve with a per-paper breakdown.',
    'A test takes four to eight minutes (12, 18 or 24 questions), runs on TV with phones or solo on any computer or phone, and keeps every answer safely on the server until the reveal.'
  ],
  steps: [
    {
      title: 'Pick a test length and settle in for six papers',
      body: 'Start solo (12 questions by default) or open a room for up to 12 candidates and pick 12, 18 or 24 questions (two, three or four questions from each of the six papers, scaling from Level 1 to Level 3). Every question gives one try, with generous timers ranging from 15 seconds on quick knowledge questions up to 50 seconds on harder pattern, number and spatial puzzles.'
    },
    {
      title: 'Answer quickly for full points — without guessing blind',
      body: 'Level 1, 2 and 3 questions are worth 100, 150 and 200 base points respectively. Answering within the first 15% of the clock earns full points; after that, the reward tapers linearly down to half points at the final second. Tap an option or press keys 1 through 6 to lock in your answer.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Bright Spark Patterns question showing a 3×3 matrix of rotating yellow shapes, a burning matchstick timer, options A to F and the Strike a match button',
        caption: 'Patterns paper: spot how shapes and directions change across rows and columns before the matchstick timer burns down.'
      }
    },
    {
      title: 'Strike a match on your strongest paper',
      body: 'Every candidate carries three matches for the entire test. Before choosing your answer, tap Match (or press M) to double the points if you get it right — at the risk of losing points if you miss. Save your matches for high-value Level 3 questions in the paper you trust most.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Bright Spark Words question showing the anagram PACIOTR worth 150 points with six category choices and three matches ready to strike',
        caption: 'Words paper: higher-value questions are the right moment to strike one of your three matches for double points.'
      }
    },
    {
      title: 'Read the explanation and see your spot on the bell curve',
      body: 'After everyone answers (or time expires), Bright Spark reveals the right answer, a short plain-language explanation of the rule behind it, and who struck a match. At the end of the test, everyone sees their party IQ score (scaled between 55 and 160 around an average of 100) plotted on the curve alongside accuracy for all six papers.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Bright Spark Memory reveal highlighting the right answer in yellow with +100 points and a plain-words explanation underneath',
        caption: 'Every reveal highlights the right choice and prints the exact logic behind it before moving to the next question.'
      }
    }
  ],
  mistakes: [
    'Burning all three matches on early Level 1 questions worth 100 points instead of holding them for Level 3 puzzles worth 200.',
    'Clicking the first plausible option on a visual matrix before checking both rows and columns. One wrong click costs you the entire question — taking five extra seconds for full certainty barely dents your time bonus.',
    'Overthinking Memory study rounds. Focus on grouping shapes or positions by corners and pairs during the brief study phase rather than trying to memorise every cell individually.',
    'Forgetting to read the short "why" line on reveals — pattern and number rules often share families across later questions.'
  ],
  together: [
    'Press Open a room to generate an IQ-XXXX code for up to 12 players (Bright Spark has no public matchmaking queue; it is built for solo play or friends together).',
    'Put the room on a TV with Play on TV so the figures, timers, explanations and final bell curve fill the big screen while everyone taps 1–6 secretly on their own phone or laptop.'
  ],
  faq: [
    {
      question: 'What six categories are included in Bright Spark?',
      answer: 'Every test covers Patterns, Numbers, Space (folding and rotation), Memory, Words and Knowledge, with an equal number of questions from each paper.'
    },
    {
      question: 'Can anyone inspect the page to cheat on answers?',
      answer: 'No. The server holds both the right answer and its explanation until every player has locked in or the timer finishes.'
    },
    {
      question: 'How does the party IQ score work?',
      answer: 'It scales your score relative to the maximum non-match score into a bell-curve rating from 55 to 160, centred on 100 for an average run, purely for fun alongside your per-paper accuracy.'
    },
    {
      question: 'How many matches do you get per test?',
      answer: 'Three matches per player, regardless of whether the test is 12, 18 or 24 questions long.'
    }
  ]
}

export default guide
