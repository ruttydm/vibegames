import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Mind the Step – two-player house-of-traps burglary duel',
  description: 'Rig your house with 18 coins of marbles, skateboards, paint cans, bed springs and flat irons, plan a raid on your rival’s house, and watch both plans collide.',
  about: [
    'Mind the Step is a slapstick two-player strategy duel where both players defend their own house and plan a nighttime raid on the other’s. Nobody gets hurt — unlucky burglars simply get dizzy, sulk and walk home. First you spend 18 coins rigging rooms with chain-reaction traps; next you inspect your opponent’s receipt, shine a torch into two rooms, and plot your raccoon-and-goose raid; finally both houses play out automatically like a silent comedy film.',
    'Because the outcome from the same traps and raid plan is 100% deterministic with zero dice rolls, clever trap chains and bluffing decide everything. A duel takes four to eight minutes solo against the computer or online against a friend, on mouse, touch or TV.'
  ],
  steps: [
    {
      title: 'Spend 18 coins building chain-reaction traps',
      body: 'During the Rig phase, spend up to 18 coins placing traps anywhere except directly under loot tiles. Marbles (2) slide a burglar until something stops them; Skateboards (2, rotatable with R) launch them in the direction they point; Paint cans (3) deal 1 bump and knock them 2 tiles back; Bed springs (3) deal 1 bump and vault them 3 tiles over walls and sofas; Flat irons (4) deal 2 bumps on the spot; Hot doorknobs (3) trap doors for 1 bump; Honey (2) sticks them for 4 steps and halts slides; and Rubber ducks (1) do nothing except pad your receipt. Press T to test any trap live before locking in.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Isometric house cutaway in Mind the Step showing a raccoon and goose entering rooms rigged with marbles, ducks, bed springs and skateboards',
        caption: 'Rooms rigged with marbles, rubber ducks, bed springs and skateboards wait for the raccoon and goose to step inside.'
      }
    },
    {
      title: 'Read the receipt and peek into two rooms',
      body: 'Before planning your raid on your rival’s house, you receive a sorted shopping receipt showing what traps they bought — never where they placed them — plus two torch peeks to reveal everything inside two rooms of your choice. Use those clues to deduce which hallways hold cheap slide-chains and where heavy Flat irons are hiding.'
    },
    {
      title: 'Plot a 28-step raid with three careful looks',
      body: 'Trace a path through your opponent’s house to grab the loot and escape before the parents come home after 28 steps. Each burglar can survive three bumps before calling it quits, and gets up to three Look moves (key L) to check the next tile safely before stepping onto it. Balance grabbing loot quickly against skirting suspect doors and narrow halls.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Upstairs cutaway in Mind the Step with the goose rolling on a skateboard toward the staircase near a pink piggy bank and golden crown',
        caption: 'The top HUD tracks remaining steps before curfew and each burglar’s three nerve circles while raids wind upstairs toward the loot.'
      }
    },
    {
      title: 'Sit back and watch both break-ins unfold',
      body: 'Once both plans lock in, the server reveals both houses and plays both raids back-to-back in full animation. Chain reactions shine here — a Skateboard sliding a burglar straight onto a Bed spring and into a Flat iron can burn all three points of nerve in one slapstick cascade. Whoever gets out with more loot (and fewer dizzy retreats) wins the duel.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Mind the Step slapstick playback showing a 2 in a row combo banner and Thud impact on the goose while the raccoon slips out of the kitchen with loot',
        caption: 'When traps chain together, a single slide sets off a 2-in-a-row cascade that sends one burglar spinning while the other grabs the kitchen loot.'
      }
    }
  ],
  mistakes: [
    'Dropping every trap singly instead of chaining them. A standalone Marble or Skateboard costs 2 coins and deals 0 bumps by itself — aim slides straight into a Flat iron, Paint can or Honey patch.',
    'Forgetting the Rubber duck bluff. Spending 1 or 2 spare coins on Rubber ducks clutters your receipt and forces a careful opponent to waste precious Look actions checking harmless tiles.',
    'Ignoring the 28-step curfew while walking around every room. Honey stalls a burglar for four whole steps, which can easily run out the clock even if they take zero bumps.',
    'Spending all 18 coins on one trap type. The best houses mix door traps (Hot doorknobs), forced movement (Skateboards, Bed springs) and stalls (Honey) so a single scouting pattern cannot defeat everything.'
  ],
  together: [
    'Play solo against the computer, or press Open a room to create a private STEP-XXXX room for one-against-one online duels. Until the film begins, neither browser ever receives the other house’s trap coordinates — only the sorted receipt and your two torch peeks.',
    'If a friend disconnects mid-duel, the room holds their spot cleanly when they reconnect. You can also display the raids on a TV with Play on TV while both players rig and plan secretly on their own phones.'
  ],
  faq: [
    {
      question: 'Is there any randomness during the break-in?',
      answer: 'None at all. Given the same traps and raid steps, the simulation produces the exact same sequence every time, which is why testing a chain with T while rigging matches the real playback.'
    },
    {
      question: 'Can you place a trap directly underneath a piece of loot?',
      answer: 'No. Traps cannot sit on loot tiles themselves, so you have to guard the approaches, doors and sightlines leading to the loot.'
    },
    {
      question: 'How many hits does it take to send a burglar home?',
      answer: 'Three bumps end a burglar’s nerve — after a third bump, they get dizzy, sulk and head straight home.'
    },
    {
      question: 'What does the Rubber duck actually do?',
      answer: 'Nothing when stepped on — it exists purely as a 1-coin decoy to appear on your receipt and make your opponent second-guess where the real traps are.'
    }
  ]
}

export default guide
