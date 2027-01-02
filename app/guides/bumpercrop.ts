import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Bumper Crop – two-player aim-and-shoot fruit duel',
  description: 'Play Bumper Crop free against the computer, online or side by side. Aim simultaneously, bounce off hay bales, grab fruit and rosettes, and win three rounds.',
  about: [
    'Bumper Crop is a quick two-player physics duel inspired by classic chat-window games of 2009. Two well-fed farm animals — choose from Truffle the pig, Clover the cow, Dumpling the frog, Puff the sheep, Pudding the cat or Waddle the duck — share one fenced field full of fruit, hay bales and prize rosettes.',
    'Both players aim and release to launch at the exact same moment, with no round timer. A full best-of-five match (first to three rounds) takes two to five minutes, and runs on mouse, touch or shared keyboard — plus TV spectator rooms.'
  ],
  steps: [
    {
      title: 'Pick your animal and drag your aim arrow',
      body: 'Start solo against the computer (three skill levels: Dozy, Nibbles and Gobbles), side by side on one computer, or online in a room. Drag an arrow away from your animal in the direction you want to shoot — or use Arrow keys and Enter (WASD and Space for player two). Every shot launches hard even on a short pull, and reaches full power at a full-length drag.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Bumper Crop arena with two farm animals aiming arrows toward cherries, bananas, grapes and round hay bales',
        caption: 'Both animals aim before launching together — the first player to lock in an arrow earns a bonus point.'
      }
    },
    {
      title: 'Launch together for fruit, bonuses and rosettes',
      body: 'Once both players have set their arrows, both animals fire across the field at the exact same instant. Scoop up cherries, bananas and grapes to add them to your pile, and bank off round hay bales — every bale adds its own lively kick. Locking in your aim first scores an early bonus point, and eating the very last piece of fruit on the field scores a last-bite bonus.'
    },
    {
      title: 'Guard your pile and knock down prize rosettes',
      body: 'Hard animal-to-animal collisions make both animals cough up the top item from their pile, sending it spinning back onto the field as loose fruit. Prize rosettes are the exception: knocking one down scores a point and sits on top of your pile as a shield that never falls off in a crash.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Bumper Crop mid-shot with animals ricocheting off golden hay bales and collecting fruit across the green field',
        caption: 'Hay bales add an extra kick on contact, turning bank shots into long sweeps through clusters of fruit.'
      }
    },
    {
      title: 'Take the last bite and win three rounds',
      body: 'As soon as both animals slow down enough, you aim again immediately until the last piece of fruit is eaten. Whoever holds the bigger pile wins the round (ties count as draws), and the first player to win three rounds takes the match.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Late-round Bumper Crop field with only a few fruits left and both animals lining up for the decisive shot',
        caption: 'With only a few pieces left, claiming the last bite — or knocking a rival’s top fruit loose — swings the round.'
      }
    }
  ],
  mistakes: [
    'Taking too long to line up a geometry-perfect shot. The player who finishes aiming first gets a free bonus point on every launch, which adds up over a round.',
    'Ramming your rival head-on when you have a fruit on top of your pile and they have a rosette on top. Their rosette stays put while your top fruit flies back onto the grass.',
    'Forgetting the extra kick from hay bales. Grazing a bale does not absorb your speed — it actively kicks you away, so aim slightly wide when squeezing past one.',
    'Ignoring the very last piece of fruit on the board. Taking the last bite is worth an extra bonus point on top of the fruit itself.'
  ],
  together: [
    'Press Open a room to get a CROP-XXXX link for a friend on another phone or computer, or pick two players on one shared laptop (Arrow keys + Enter versus WASD + Space). If an opponent disconnects mid-duel, the computer steps in after six seconds and hands control straight back if they return.',
    'In online and solo play, both players see themselves start bottom right with their score on the left. On a TV or shared screen, scores stay on each animal’s own side so spectators can follow cleanly.'
  ],
  faq: [
    {
      question: 'Why did my animal lose a fruit when we collided, while my opponent kept theirs?',
      answer: 'A crash knocks the top item off each player’s pile — unless that top item is a prize rosette, which cannot be knocked loose.'
    },
    {
      question: 'Is there a turn timer in Bumper Crop?',
      answer: 'No. There is no countdown clock, but the first player to lock in their shot each turn earns a bonus point to reward decisive aiming.'
    },
    {
      question: 'Can two people play Bumper Crop on one keyboard?',
      answer: 'Yes. Choose the shared-screen option: one player aims with Arrow keys and shoots with Enter, while the other uses WASD and Space.'
    },
    {
      question: 'Are the physics identical on both players’ screens?',
      answer: 'Yes. Both screens and the server simulate the same deterministic 120-steps-per-second physics from each launch so bounces never disagree.'
    }
  ]
}

export default guide
