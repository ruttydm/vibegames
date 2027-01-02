import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'PIVOT! – voice-controlled two-player startup board game',
  description: 'Race a rival startup to $1B across 18 absurd markets by shouting PUSH, SHIP IT, PROVE IT and PIVOT at one shared screen — or tapping from phones.',
  about: [
    'PIVOT! is a loud two-player push-your-luck board game for one shared screen (or a TV with two phones). Two rival startups battle over 18 ridiculous markets — from Pizza, Cats and Robots to Ghosts, Grandmas and Toilets — racing to reach a $1B valuation (100 points, where each user or deal point equals $10M).',
    'Built around local in-browser speech recognition (no audio leaves your device), you can shout any yellow command bubble from the couch — or tap commands silently on your phone or mouse. A full match runs eight to twenty minutes for exactly two players.'
  ],
  steps: [
    {
      title: 'Run the quick practice turn and pick a glowing market',
      body: 'Start on a shared laptop or TV — optionally scanning the PIV-XXXX code on two phones so each founder has their own tap controller. A brief guided first turn teaches the core voice calls (skippable anytime). On your turn, name or tap any glowing yellow market (or one you already own) to target it.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'PIVOT! 3D board showing 18 markets between Electric Noodle and Soggy Banana, glowing yellow target bubbles, open merger deals on the left and 6% crash risk on the right',
        caption: 'Start of a turn: say or tap any glowing yellow market while watching open merger deals on the left and current crash risk on the right.'
      }
    },
    {
      title: 'Push your luck to grow the pot before you crash',
      body: 'Shout PUSH (or press Space) to flip cards from the shared deck — safe cards add 1 to 4 users or a ×2 Viral multiplier to your pot, while Crash cards lurk inside the remaining stack (rising from 1 to 3 Crash cards as the deck reshuffles). Stop whenever your nerve gives out and shout SHIP IT (or press Enter) to bank the pot onto your target market — either growing your own tile (capped at 9 users) or knocking down and capturing a rival’s.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'PIVOT! mid-turn showing a 3 and ×2 Viral card building a pot of 6 users for Crypto at 11% crash risk above yellow PUSH and SHIP IT voice bubbles',
        caption: 'A ×2 Viral card doubles the pot to 6 users for Crypto — shout PUSH to press your luck again, or SHIP IT to lock the valuation in.'
      }
    },
    {
      title: 'Shout PROVE IT to dare your rival — or PIVOT to dodge a crash',
      body: 'When your opponent calls SHIP IT, a brief dare fuse burns down: spend one of your three PROVE IT tokens to force them to flip one more card (if they survive, they earn +2 bonus users; if they crash, they bust everything). When you draw a Crash card yourself, a crash fuse starts burning — spend one of your two PIVOT tokens before the fuse dies to rescue the pot and jump straight onto a different market.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'PIVOT! dare banner reading Soggy Banana: make them flip one more? above a large yellow PROVE IT! button while the pot sits at 7 users',
        caption: 'Dare window: before a rival’s 7-user ship locks in, shout or tap PROVE IT! to force one more flip against a rising crash risk.'
      }
    },
    {
      title: 'Complete merger deals and hit $1B first',
      body: 'Three open merger Deals sit beside the board, pairing two markets for an instant 6-, 8- or 10-point valuation bonus (like merging Pizza and Cats into "Purrperoni", or Space and Coffee into "Starbrews"). Control both named markets to bank the deal automatically, watch for board-wide news events, and be the first startup to reach $1B (100 points) to win.'
    }
  ],
  mistakes: [
    'Hoarding PROVE IT tokens until the final turn. Daring a greedy rival when the deck is thin and Crash odds are high can wipe out an 8-user heist in one card.',
    'Forgetting the user cap of 9 per market. Pushing a massive pot onto a tile that already holds 7 users wastes extra points once it hits the cap — target a rival tile or a fresh Deal tile instead.',
    'Ignoring the three open merger Deals. Banking one 10-point ($100M) Deal is worth more than an entire maxed-out market and can never be stolen back.',
    'Waiting too long to shout PIVOT when a Crash card flips. The crash fuse is short — decide before you pull the card whether that pot is worth spending a Pivot token.'
  ],
  together: [
    'PIVOT! is built specifically for two human founders in the same room (2 players only; no computer opponents and no public queue). Play directly around one laptop or TV using the built-in microphone, click any yellow command bubble, or press Space/Enter/P.',
    'For living-room comfort, open a PIV-XXXX room on the TV and scan the code on two phones: both founders get clean, zero-latency tap controllers for every market and shout.'
  ],
  faq: [
    {
      question: 'Does PIVOT! send my microphone audio to a server?',
      answer: 'No. Speech recognition runs locally inside your browser using an on-device Vosk model, and you can also play entirely by clicking bubbles, using keyboard shortcuts or tapping on phones without a microphone.'
    },
    {
      question: 'Can I play PIVOT! solo against a computer?',
      answer: 'No. PIVOT! is strictly a two-player face-to-face game (either sharing one screen or linking two phones to a TV room).'
    },
    {
      question: 'How do you earn more PIVOT or PROVE IT tokens?',
      answer: 'You start with 2 Pivots and 3 Proves (maximum 4 of each), and capturing specific perk tiles on the 3D board awards extra tokens.'
    },
    {
      question: 'How much is one user worth toward the $1B goal?',
      answer: 'Each user on a market you own — and each point from completed merger Deals — counts as $10M, so 100 total points reaches $1B and wins immediately.'
    }
  ]
}

export default guide
