import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'What Goes Around – orbital mechanics space strategy game',
  description: 'Conquer a live solar system with real orbits, fuel, launch windows, gravity slingshots, aerobraking and thrown asteroids. Play 1–6 players free in browser.',
  about: [
    'What Goes Around is a real-time space war played across a miniature solar system where every planet moves along its orbit and every ship obeys the rocket equation. Build mines, stills, shipyards, batteries, slingers and workshops on your home world, wait for cheap launch windows, send fleets across curved transfer arcs, and hurl asteroids that keep orbiting if they miss.',
    'Designed for players who enjoy orbital physics and patient tactical timing, a full war takes 20 to 35 minutes for 1 to 6 players (with Easy, Normal or Hard computer captains and three game paces). Works on mouse or touchscreen, and scales cleanly onto a TV.'
  ],
  steps: [
    {
      title: 'Build your home economy before building a big fleet',
      body: 'Every player begins on a home world orbiting the same sun — worlds like Ochre, Tarn, Mere, Brine or Dune — while neutral worlds such as metal-rich Cinder or fuel-rich gas giant Bellow wait to be claimed. Tap your planet to build Mines (metal) and Stills (fuel) first, then add a Yard to construct Raiders, Landers and Tugs, and a Workshop to unlock Engines, Guns and Heat shields.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'What Goes Around solar system map showing coloured player planets orbiting the central sun with orbit rings and economy counters',
        caption: 'Early system view: every world orbits at its own speed, so launch windows open and close continuously.'
      }
    },
    {
      title: 'Wait for a cheap launch window instead of forcing a burn',
      body: 'Select a waiting fleet and tap a target world, then let the autopilot preview Cheap or Fast transfer arcs — or drag the target ring and launch-time price curve yourself. Because fuel follows the rocket equation, waiting half a minute for planets to align can cut fuel costs dramatically and let ships arrive with fuel left to brake.'
    },
    {
      title: 'Escort Landers, aerobrake in thick air, or fling asteroids',
      body: 'Raiders carry guns to clear defending ships and Batteries; Landers invade worlds to capture them; Tugs haul extra fuel or push 60-ton rocks. Worlds with atmospheres (like Tarn, Mere and Bellow) let fleets brake in their air instead of burning fuel — research Heat shields in a Workshop to aerobrake safely at any entry speed. You can also build a Slinger to throw rocks directly at enemy worlds.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'What Goes Around mid-war solar system with coloured fleet transfer arcs curving between orbiting worlds and asteroid paths in flight',
        caption: 'Mid-war transfers: curved trajectories show fleets and slung rocks crossing the system on real orbital paths.'
      }
    },
    {
      title: 'Hold every world in the system to win',
      body: 'Fleets only reveal their launch burn once engines ignite — rivals cannot see your plans ahead of time — and any rock that misses stays in orbit around the sun, potentially swinging back around later. Use H (Hurry) to speed up quiet stretches by 3× when everyone agrees, and capture every inhabited world to end the war.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Late-war What Goes Around map with multiple fleets converging across inner and outer orbits toward contested planets',
        caption: 'Late war: upgraded engines and drop-tank boosters let fleets strike across the whole system before defenders can react.'
      }
    }
  ],
  mistakes: [
    'Launching a fleet the instant it finishes building. Firing against an unfavourable planetary alignment burns your whole tank and leaves nothing to capture orbit at arrival.',
    'Sending Landers without Raider escorts. Unarmed Landers are softer targets and get picked off quickly by enemy orbital Batteries.',
    'Trying to enter orbit around gas giant Bellow on rockets alone. Bellow’s huge gravity demands aerobraking in its thick upper air unless you bring enormous fuel reserves.',
    'Ignoring missed asteroids. Every rock you or a rival throws stays in solar orbit — watch returning paths before parking a fleet in its way.'
  ],
  together: [
    'Join a public match (/games/whatgoesaround?join=PUBLIC) for "Small sun" — a brisk three-captain, five-world war designed to finish in about 25 minutes. For up to ten minutes into a war, newcomers can take over straight from a computer captain.',
    'Press Open a room for a private ORB-XXXX code supporting up to six players, choice of Calm, Normal or Quick pace, and Easy, Normal or Hard bots. A TV can display the whole solar system while everyone plots orbits quietly on their own phone or computer.'
  ],
  faq: [
    {
      question: 'Can opponents see my planned orbit before I launch?',
      answer: 'No. Your transfer preview stays completely private until your fleet actually fires its engines and leaves orbit.'
    },
    {
      question: 'What are the three ship classes for?',
      answer: 'Raiders carry the guns for space combat and suppressing Batteries, Landers drop troops to capture planets, and Tugs carry large fuel tanks and push 60-ton asteroids.'
    },
    {
      question: 'What does the Hurry button (H) do?',
      answer: 'When every human player in the game toggles Hurry on, simulation speed runs three times faster so nobody has to sit idle during long orbital coasts.'
    },
    {
      question: 'What do Heat shields unlock?',
      answer: 'Researched at a Workshop, Heat shields let your fleets aerobrake in a planet’s atmosphere at any arrival speed without burning up, saving massive amounts of fuel.'
    }
  ]
}

export default guide
