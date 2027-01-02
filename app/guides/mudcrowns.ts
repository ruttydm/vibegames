import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Mud & Crowns – medieval town-building RTS for browser and phone',
  description: 'Gather food, wood, gold and stone, advance from Mud Age to Crown Age, train spears, archers, knights, monks and catapults, and raze rival halls. 1–8 players.',
  about: [
    'Mud & Crowns is a crisp, flat-ink medieval real-time strategy game built to play cleanly on both phones and desktops. Start in the Mud Age with a single Hall and a handful of villagers, gather Food, Wood, Gold and Stone, expand through the Manor Age into the Crown Age, and knock down every opposing Hall to win.',
    'Matches run 15 to 30 minutes for up to eight towns — solo against computer lords, free-for-all, two teams, or co-op against the computer. Everything runs in lockstep in your browser with fog of war, a diamond minimap, touch or mouse controls, and optional TV view.'
  ],
  steps: [
    {
      title: 'Put every Mud Age villager to work immediately',
      body: 'Open your match by keeping your Hall continuously training Villagers (50 Food each) while sending starting workers to berries, nearby trees and farms. Build Houses (50 Wood, +8 population) before you hit your cap, drop Storehouses right beside forests and gold veins to cut walking time, and press I anytime to jump straight to idle villagers.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Mud & Crowns early Mud Age village with red-roofed Hall, Houses, Barracks, berry bushes, trees, stone and gold piles, and bottom action bar',
        caption: 'Early Mud Age: place a Storehouse near trees and build Houses early so villager production never stalls.'
      }
    },
    {
      title: 'Farm steadily and advance to the Manor Age',
      body: 'Berries run dry fast, so lay Farms (50 Wood each, endless food for one villager) around your Hall as soon as timber flows. Once you bank 400 Food, open Learn (L) at your Hall to advance to the Manor Age — unlocking Archers, Knights, Monks, Rams, Towers, extra Halls, and the Smithy for Blades, Armour and Tools upgrades.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Mud & Crowns growing town with wheat farms around the central Hall, villagers gathering wood and gold, and spearmen on guard',
        caption: 'Farms around the Hall keep food income steady while you save 400 Food for the Manor Age.'
      }
    },
    {
      title: 'Build a counter-balanced army and upgrade at the Smithy',
      body: 'Every unit has sharp counters: Spearmen cost no gold and deal 5× damage to Knights; Swordsmen carve through Spearmen; Archers pick off Spearmen from five tiles away but crumble against charging Knights; Monks heal allies or convert enemies; and Rams shrug off arrow fire while dealing 7× damage to buildings. Upgrade Blades, Armour and Tools at the Smithy before major clashes.'
    },
    {
      title: 'Reach the Crown Age, bring siege and level rival Halls',
      body: 'Save 700 Food and 350 Gold for the Crown Age to unlock Catapults (range 8 splash siege) and Castles (4,200 HP, four simultaneous arrows, +10 beds). Remember your own people walk straight through your stone Walls while enemies are blocked. Escort Rams or Catapults with mixed troops and destroy every enemy Hall to knock that lord out of the match.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Mud & Crowns Manor Age town featuring stone-towered Hall, Archery range with targets, Smithy, Workshop, gold miners and soldiers',
        caption: 'Manor Age town: combine Archery ranges, Workshops and Smithy upgrades before marching across the fog.'
      }
    }
  ],
  mistakes: [
    'Stopping villager training at 10 or 12 workers. A booming economy easily out-trains an early stalled town — keep the Hall busy until your fields and mines are full.',
    'Sending bare Knights straight into a line of cheap Spearmen. Spearmen hit Knights for five times normal damage and cost zero gold.',
    'Throwing Archers or Swordsmen against a Castle or Hall without Rams or Catapults. Arrows deal only 0.3× damage to buildings and melt under Castle fire.',
    'Forgetting to spend Stone on Walls, Towers or a second Hall. Losing your last Hall eliminates you instantly, even if you still have an army standing.'
  ],
  together: [
    'Join a public match (/games/mudcrowns?join=PUBLIC) for multi-town battles where computer lords fill empty thrones and newcomers can step in.',
    'Press Open a room for a private MUD-XXXX code seating up to eight players — free-for-all, two teams, or friends teamed up against computer lords (population cap scales to 80 per town for 2 towns, 60 for 3–4, and 45 for 5–8). Add a TV screen with Play on TV or Laptop and TV to watch the whole map unfold.'
  ],
  faq: [
    {
      question: 'How do you eliminate another player in Mud & Crowns?',
      answer: 'Destroy their last Hall. As long as a lord has at least one Hall standing (you can build extra Halls from the Manor Age onward), they stay in the war.'
    },
    {
      question: 'Do I need gates in my stone walls?',
      answer: 'No. Your own villagers and soldiers walk straight through your own stone Walls while enemy units are blocked and forced to break them down.'
    },
    {
      question: 'What are the best unit counters?',
      answer: 'Spearmen counter Knights (5× bonus), Swordsmen beat Spearmen, Archers beat Spearmen at range, Knights run down Archers and siege, and Rams or Catapults break Walls, Towers, Halls and Castles.'
    },
    {
      question: 'What do the keyboard shortcuts do on desktop?',
      answer: 'Press B to build, T to train, L to learn upgrades, I to jump to idle villagers, A to select your army, and F to call troops back.'
    }
  ]
}

export default guide
