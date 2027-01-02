import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'One More Rule – escalating rule-adding chess in your browser',
  description: 'Start with a pawn, a rook and a king on a tiny board, then add one new rule every few rounds — cannons, tunnels, a wandering cow, swapped moves and lights out.',
  about: [
    'One More Rule begins as the simplest chess imaginable — a pawn, a rook and a king on a small board — and steadily piles on extra rules that never go away. First come familiar pieces (knights, bishops, promoted pawns and an 8×8 board), then strange pieces and hazards (cannons, archers, bombs, flooded squares, tunnels, conveyor belts and a wandering cow), and finally the helpers disappear: move dots vanish, check warnings stop, and pieces swap moves or put on masks.',
    'A match takes six to fifteen minutes for 1 to 8 players — solo against a computer that also occasionally forgets rules, one against one, or two teams of up to four taking turns. Works on mouse, keyboard or touch, with full TV board support.'
  ],
  steps: [
    {
      title: 'Pick a rule pace and learn the first cards',
      body: 'Choose Steady, Wild (a new rule every round) or Slow pace before starting. Every incoming rule card is shown one full round before it takes effect so nobody loses a king to a surprise. While the rulebook is still open, tap any active rule card along the side to reread its exact wording.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Opening One More Rule 6×6 chessboard with pawns, a rook and a king on each side, and a yellow preview card announcing Crowned pawns next round',
        caption: 'Round one starts simple on a 6×6 board, while the yellow banner warns you one round ahead about the next rule joining the table.'
      }
    },
    {
      title: 'Adapt as odd pieces and board hazards stack up',
      body: 'Early cards add Knights, Bishops, Crowned pawns and grow the board to 8×8 with a second Rook. Next come curveballs: Cannons jump exactly one piece to capture; Archers shoot two squares away without moving; Bombs blow up whoever captures them plus every adjacent square (kings included); High water floods marked squares; The belt shifts the two middle rows every round; and A cow walks one square toward White’s side every round, blocking anyone in her path.'
    },
    {
      title: 'Keep your head when Lights out turns off the dots',
      body: 'Mid-game, Lights out removes legal-move dots — from then on, attempting an illegal move burns one of your matches. Keep tracking movement restrictions like No encores (never move the same piece twice in a row), Hungry (if you can capture, you must), Crooked pawns (step diagonally, capture straight) and move-swaps like Rooks and bishops trade or Merry-go-round.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Mid-game One More Rule 8×8 board with red wraparound edges and six active rules, with Lights out highlighted as next round’s rule',
        caption: 'Six rules in: the board has grown to 8×8 with wraparound sides, and Lights out is about to turn off move dots so illegal tries burn a match.'
      }
    },
    {
      title: 'Outlast your opponent’s memory or take their king',
      body: 'Late cards strip away check warnings (Nobody says check), halve your turn clock (Hurry up), rotate the board a quarter turn each round (The turntable), shut the rulebook, mask every piece so all look identical, and turn both sides grey with Covered in soot. Win by capturing the enemy king or holding onto your matches after your opponent burns their last one on an illegal move.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Late-game One More Rule board with 12 active rules including Queens, Archers, Copycats and Nobody says check, and Rooks and bishops trade coming next',
        caption: 'Twelve rules stacked at once: queens, archers, crooked pawns and copycats collide while Rooks and bishops trade looms next round.'
      }
    }
  ],
  mistakes: [
    'Ignoring the one-round preview banner. High water drowns any piece still standing on the marked squares when the water arrives, so step off during the warning round.',
    'Capturing a Bomb with a valuable piece — or next to your own king. Taking a Bomb destroys the attacker and every piece on the eight surrounding squares, kings included.',
    'Forgetting the order of move swaps. Rooks and bishops trade, Knights and queens trade, and Merry-go-round stack in the exact order they were dealt, changing what each silhouette can legally do.',
    'Moving automatically after Hungry enters play. If any legal capture exists on the board, trying a quiet developing move burns a match once Lights out is active.'
  ],
  together: [
    'Join a public match (/games/onemorerule?join=PUBLIC) for 1v1 games cycling through Steady, Wild and Slow rule paces, with a computer opponent ready if no human joins immediately.',
    'Press Open a room for a private RULE-XXXX code for 1v1 or two teams of up to four players taking turns for their side. Put the board on a TV with Play on TV while everyone taps moves from their own phone.'
  ],
  faq: [
    {
      question: 'Can a newly dealt rule immediately kill my king without warning?',
      answer: 'No. Every new rule card is announced one full round before it starts, giving both sides a turn to react — for example, moving off squares marked for High water.'
    },
    {
      question: 'Does the computer cheat by remembering every rule perfectly?',
      answer: 'No. The computer opponent is deliberately built to forget tricky rules occasionally too, especially once multiple constraints and swaps stack up.'
    },
    {
      question: 'What happens when I try an illegal move after Lights out?',
      answer: 'Before Lights out, legal target dots guide you. After Lights out, an illegal move burns one of your matches (and once The last match appears, a single illegal move loses the game immediately).'
    },
    {
      question: 'How does team play work with more than two players?',
      answer: 'Up to eight players split into White and Black teams and alternate taking turns for their side, so teammates have to keep track of every rule together.'
    }
  ]
}

export default guide
