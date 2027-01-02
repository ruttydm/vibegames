import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Snake – solo classic or 16-player online snake battle',
  description: 'Play free browser Snake solo or against up to 15 rivals. Eat apples, sprint by spending length, grab Ghost and Shears, and outlast the closing hedge.',
  about: [
    'Snake on VibeGames runs two ways from the same setup screen. Set computer snakes to zero and you get classic solo Snake on a 30×20 garden or a 60×40 field: three apples at a time, faster with every ten points, with your best score kept in your browser. Add rivals — computer snakes, friends in a room or strangers in a public battle — and it turns into a last-snake-moving arena for up to 16 players.',
    'Rounds move quickly and usually finish in one to three minutes. Everything plays in the browser on a keyboard or touchscreen, and you can put the whole arena on a TV while everyone steers from a phone. No download and no account are required.'
  ],
  steps: [
    {
      title: 'Pick a field and the number of snakes',
      body: 'Press Play to open the setup screen. Choose one of six layouts: Garden (30×20, up to four snakes) or five 60×40 arenas — Meadow, Four gardens, Orchard, Courtyard and Lanes. Drag the Computer snakes slider to 0 for classic solo play, or up to 15 for a crowded battle, then press Start.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Full-field Snake battle on Meadow with eight coloured snakes weaving across the sand grid around red apples and crumbs',
        caption: 'Whole-arena view on Meadow: eight snakes spread out for red apples and crumbs while the timer in the top right counts down to the closing hedge.'
      }
    },
    {
      title: 'Eat to grow and manage your sprint',
      body: 'Steer with Arrow keys or WASD, or swipe anywhere on a phone (one continuous drag can queue several turns). Red apples give 10 points and one cell of length; golden apples appear roughly one in nine times for 30 points and three cells. Hold Space or the on-screen sprint button to surge ahead — in battles you need at least length 5 to sprint, and every fourth cell you sprint drops a piece of your tail behind you as a 5-point crumb.'
    },
    {
      title: 'Use Ghost, Shears and head-to-head weight',
      body: 'In multiplayer battles, a disc power-up spawns every eight seconds. Ghost lets you slip straight through other snakes for six seconds. Shears snip every other living snake longer than five cells in half, scattering their tails as edible crumbs. If two heads enter the same square on the same tick, the longer snake survives — so growing early lets you bully shorter rivals off contested fruit.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Close-up Snake player view with a minimap in the bottom-left corner, crumbs scattered on the sand, and a status note reading Noodle has the shears',
        caption: 'Up close, the camera follows your snake while the top bar tracks lengths, the minimap shows the whole field, and a banner warns when someone grabs Shears.'
      }
    },
    {
      title: 'Move inward before the hedge closes',
      body: 'After 90 seconds, a ring of hedge grows inward from the outer boundary, then another ring every seven seconds after a three-second flashing red warning. Getting your tail clipped only shortens you, but hitting a hedge head-on ends your run. Cut across a rival’s path near the shrinking centre to claim the last square and win the round.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Late-round Snake view with 22 seconds left before the hedge closes, showing a pink Shears power-up disc beside red apples and several long snakes',
        caption: 'With 22 seconds left before the hedge begins closing, snakes contest a pink Shears disc and pack tighter near the middle.'
      }
    }
  ],
  mistakes: [
    'Holding sprint nonstop. In battles it burns a tail cell every four squares, leaving a trail of crumbs for whoever chases you and shrinking you for head-to-head clashes.',
    'Hugging the outer wall past the 80-second mark. When the first hedge ring flashes red, you only have three seconds to turn inside.',
    'Forgetting that tails move first. Following right behind a moving tail is safe, so you do not need to panic and turn into a wall to avoid a tail tip.',
    'Charging head-on into a longer snake. Equal lengths both die, and the shorter snake always loses a head-on collision unless Ghost is active.'
  ],
  together: [
    'For a quick game against strangers, choose Join a public match (or open /games/snake?join=PUBLIC). Public battles run on the five large fields with 8, 12 or 16 snakes, start within 20 seconds, and let computer snakes fill any empty seats. Latecomers can drop straight into a computer snake’s place.',
    'With friends, press Open a room to get a SNAK-XXXX code and share the link. For the living room, press Play on TV on the big screen so everyone scans the code and steers from their own phone — or open a room on a laptop and choose Laptop and TV to keep a zoomed view on your laptop while the TV displays the whole arena.'
  ],
  faq: [
    {
      question: 'Can I play classic single-player Snake without bots?',
      answer: 'Yes. Press Play, drag Computer snakes to 0, and press Start. You get three apples at a time, speed climbs with every ten points, and your high score saves in your browser.'
    },
    {
      question: 'What happens if my phone screen sleeps or I switch tabs online?',
      answer: 'A computer snake takes over while you are away so the battle keeps moving. When you come back, your snake is handed straight back to you.'
    },
    {
      question: 'Why did my room move from Garden to Meadow?',
      answer: 'Garden is 30×20 and seats at most four snakes. Once five or more players and bots are in the room, Snake moves the round to the 60×40 Meadow.'
    },
    {
      question: 'How does the tie-breaker work if the last two snakes crash together?',
      answer: 'If every remaining snake dies on the exact same tick, the one with the higher score wins the round.'
    }
  ]
}

export default guide
