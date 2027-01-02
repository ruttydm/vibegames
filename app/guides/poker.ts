import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Matchstick Poker – 21 kinds of free browser poker for matches',
  description: 'Play 21 poker variants free for matchsticks — Texas hold’em, Omaha, Short deck, Stud, Razz, Draw, Badugi and Dealer’s choice — solo, online or around a TV.',
  about: [
    'Matchstick Poker is a full poker table played strictly for matchsticks, never real money. It includes 21 complete variants across four families — Hold’em (Texas, Limit, Short deck, Pineapple, Crazy pineapple, Irish), Omaha (Omaha, Hi-lo, Five-card), Stud (Seven-card, Hi-lo, Razz) and Draw (Five-card, Triple draw, Badugi and more) — plus rotating HORSE, Surprise and Dealer’s choice tables.',
    'A table seats up to eight players (with smart computer opponents filling empty chairs), runs 8 to 15 minutes for a knockout table, and supports private phone hands around a shared TV as well as instant public matches.'
  ],
  steps: [
    {
      title: 'Pick any of 21 poker games — or Dealer’s choice',
      body: 'Press Play to sit straight down against computer opponents or open a room and pick any of the 21 variants, HORSE rotation, Surprise or Dealer’s choice. Every variant includes a short plain-English card summary on screen explaining its exact deal, betting limit (no-limit, pot-limit or fixed-limit) and winning hand rules.'
    },
    {
      title: 'Bet, check, raise or draw on your turn',
      body: 'The server deals every card and keeps hole cards strictly private to each player’s own screen. Act with taps or shortcuts: F to fold, C to check or call, R to bet or raise, and the slider or Up/Down arrows to pick how many matches to push in. In draw, Pineapple or Irish rounds, tap cards (or keys 1–5) to select discards.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Matchstick Poker green felt table showing four seats with matchstick stacks, private Ace-Jack hole cards, and Fold, Call and Raise controls',
        caption: 'Pre-flop at a Texas hold’em table: your hole cards sit privately at the bottom beside quick pot-fraction buttons and the matchstick raise slider.'
      }
    },
    {
      title: 'Watch the variant-specific rules that catch players out',
      body: 'Different games flip familiar instincts: in Omaha you MUST use exactly two of your own cards and three from the board (never one or three); in Short deck (6 through Ace) a flush beats a full house and A-6-7-8-9 counts as a straight; in Hi-lo games the low hand requires five distinct cards of eight or lower (Ace = 1) or the high hand scoops the entire pot; in Stud games there are no community cards and the best visible hand acts first.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Matchstick Poker turn betting round with four community cards on the felt, a 28-match pot and Blaze pushing an 18-match raise',
        caption: 'On the turn, the pot climbs to 28 matches and Blaze pushes a heavy raise — weigh your pair against what the shared board makes possible.'
      }
    },
    {
      title: 'Collect the table’s matches to win the knockout',
      body: 'Blinds and antes push the action forward so nobody can fold forever. Read computer and human betting patterns, avoid calling big raises in pot-limit or fixed-limit spots without real equity, and take every opponent’s last match to win the table.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Matchstick Poker river showdown with five community cards revealed and Wick winning a 16-match pot with two pair, tens and eights',
        caption: 'Showdown on the river: winning cards highlight automatically and the pot slides straight across the felt.'
      }
    }
  ],
  mistakes: [
    'Playing Omaha like Texas hold’em with four cards. Having four spades on the board and one ace of spades in your hand is NOT a flush in Omaha — you must always use exactly two hole cards.',
    'Forgetting that a flush beats a full house in Short deck poker because stripping twos through fives makes flushes much rarer.',
    'Chasing a weak low hand in Hi-lo variants. If you tie for low or miss an eight-or-better qualifier, you get quartered or scooped completely.',
    'Calling raises out of habit in fixed-limit games on the turn and river, where the bet size doubles.'
  ],
  together: [
    'Join a public knockout for six (/games/poker?join=PUBLIC), rotating across Texas hold’em, Omaha, HORSE, Dealer’s choice and Surprise with computer players filling empty seats.',
    'Press Open a room for a private CARD-XXXX table seating up to eight friends with any of the 21 games. Put the table on a TV with Play on TV so the board, pot and showdowns sit in the middle of the room while every player peeks at their secret hole cards on their own phone.'
  ],
  faq: [
    {
      question: 'Is any real money or gambling involved in Matchstick Poker?',
      answer: 'No. Every table is played strictly for matchsticks with zero deposits, cash value or real-money wagers.'
    },
    {
      question: 'Can other players see my cards when we play around a TV?',
      answer: 'No. The server sends open community and up-cards to the TV view and delivers each player’s private face-down cards exclusively to their own device.'
    },
    {
      question: 'Do I need to know the rules of odd variants like Razz or Badugi beforehand?',
      answer: 'No. Every one of the 21 variants displays a concise, plain-words summary of its deal, betting structure and winning hand right at the table.'
    },
    {
      question: 'What happens if a friend drops offline mid-hand?',
      answer: 'The table preserves their stack and seat so they can rejoin the same CARD-XXXX room without losing their matches.'
    }
  ]
}

export default guide
