import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Midnight Fever – TV and phone New Year’s party game for 2–10 players',
  description: 'Host Midnight Fever on a TV or laptop and join on phones for Hot Seat, Fake News, Bad Art, Blind Drop and Last Toast — complete with a live midnight countdown.',
  about: [
    'Midnight Fever is a living-room party show built for one shared TV or laptop screen and 2 to 10 players holding their phones. Everyone joins with a four-letter code, picks a nickname and emoji avatar, and plays through a fast playlist of five party acts — Hot Seat, Fake News, Bad Art, Blind Drop and Last Toast — with emoji reactions flying onto the big screen and a real New Year’s countdown synced to midnight.',
    'A full show runs four to nine minutes, requires no app install and no account, and keeps everyone voting, sketching, bluffing and timing their taps right from their mobile browser.'
  ],
  steps: [
    {
      title: 'Host the show on a TV or laptop and join on phones',
      body: 'Open /party on the living-room TV or laptop and press Host on this screen to generate a four-letter room code and QR link. Each guest scans the code (or visits /party/CODE/play on their phone), types a nickname up to 16 characters, picks one of twelve emoji faces and taps Join the party. Once at least two guests are online, press Start the show.'
    },
    {
      title: 'Play through five rapid-fire party acts',
      body: 'Each round pulls a card from five distinct acts with brisk timers: Hot Seat (15 seconds to guess about the spotlight guest), Fake News (35 seconds to invent a believable bluff), Bad Art (50 seconds to sketch on your phone canvas and submit your art), Blind Drop (22 seconds to nail an exact blind timing tap), and Last Toast (35 seconds to craft a punchy group toast).',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Midnight Fever TV screen during Hot Seat asking which superpower Ember would pick tonight above two big answer bars and four guest badges',
        caption: 'Hot Seat on the TV: guests guess what the spotlight player will choose while the countdown bar ticks across the screen.'
      }
    },
    {
      title: 'Vote on the big screen and fire live reactions',
      body: 'When submissions close, the TV displays every entry anonymously while guests vote from their phones for the funniest, cleverest or most convincing answer — and tap reaction buttons (🔥 😂 👏 💀 💖) to launch live bursts across the TV.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Midnight Fever Fake News voting screen displaying four anonymous fill-in-the-blank headlines over a starry night skyline',
        caption: 'Fake News voting: everyone’s anonymous punchlines appear side by side on the TV while phones cast votes before the authors are revealed.'
      }
    },
    {
      title: 'Climb the scoreboard and hit the midnight countdown',
      body: 'Points tally after every reveal until the final standings crown the night’s winner. If you are playing on New Year’s Eve, Midnight Fever tracks the real clock toward midnight and breaks into a live countdown celebration when the final seconds tick down — and you can jump straight back to the lobby for another round with the same room.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Midnight Fever Crowd favourite reveal bursting with colourful fireworks over the city skyline, highlighting the winning answer and updated player scores',
        caption: 'Crowd favourite: fireworks burst over the skyline as authors, vote counts and round points appear alongside the live midnight countdown clock.'
      }
    }
  ],
  mistakes: [
    'Starting the show before everyone’s phone shows online in the lobby. Guests cannot join mid-show once the first card starts, so wait until the full room is in.',
    'Leaving the phone screen unlocked in a pocket during Bad Art or Fake News. Timers run 15 to 50 seconds — keep thumbs ready so you never miss submitting an entry.',
    'Writing overly long novels in Fake News or Last Toast. Short, punchy answers read cleanly across a living room TV and win far more votes.',
    'Opening the host link on a tiny phone instead of a TV or laptop. Midnight Fever is designed so the shared screen carries prompts, artwork galleries and reveals while phones stay private.'
  ],
  together: [
    'Midnight Fever is built exclusively for 2 to 10 people playing together (no solo mode and no public matchmaking queue). One screen hosts the TV show at /party/XXXX while every player connects from a phone at /party/XXXX/play.',
    'If a phone briefly disconnects or refreshes, the room preserves their guest ticket so they can drop straight back into the ongoing show without losing their score.'
  ],
  faq: [
    {
      question: 'How many players do you need for Midnight Fever?',
      answer: 'At least 2 players and up to 10 guests on phones, plus one shared TV or laptop screen hosting the show.'
    },
    {
      question: 'Can we play Midnight Fever on a normal night, not New Year’s Eve?',
      answer: 'Yes. The five party acts (Hot Seat, Fake News, Bad Art, Blind Drop and Last Toast) play cleanly any night of the year, and automatically trigger the live midnight countdown if you play across midnight on New Year’s Eve.'
    },
    {
      question: 'Do guests need to download an app or make an account?',
      answer: 'No. Guests scan the code on the TV or type the four-letter code in any mobile browser and join in seconds.'
    },
    {
      question: 'Can new guests join after the show has started?',
      answer: 'No — guests must join while the room is in the lobby, though returning to the lobby after the finale takes one click and lets new players join the next show.'
    }
  ]
}

export default guide
