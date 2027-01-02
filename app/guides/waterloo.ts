import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Waterloo Mini – Napoleonic tin-soldier battle in your browser',
  description: 'Command infantry, guards, cavalry and cannon across five mirrored Napoleonic battlefields. Form square against horse, break enemy nerve, solo or with 8 players.',
  about: [
    'Waterloo Mini is a real-time tactical battle fought with regiments of tin soldiers across an old map. Four unit types — Infantry (36 men), Guards (36 men, tougher nerve and steel), Cavalry (18 fast riders) and Cannon (12 crew, long range and deadly canister close up) — clash over five symmetric fields: Mont-Saint-Jean, The hill, Two bridges, Bossu Wood and Open ground.',
    'A battle runs four to seven minutes for one to eight generals sharing two armies (French versus Allied), either against the computer, online with friends, or in public battles. Plays smoothly with mouse or touch, with optional TV display.'
  ],
  steps: [
    {
      title: 'Hold the ridge, woods and farmhouses early',
      body: 'Deploy from your baseline and drag regiments straight onto hills, woods and central stone farmhouses. Drag a single regiment to march it, or drag across several (or right-drag) to draw a whole battle line facing the enemy. High ground and stone farm walls steady nerve and blunt incoming volleys.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Opening lines in Waterloo Mini with blue French and red Allied tin-soldier regiments arrayed across green ridges around stone farmhouses',
        caption: 'Opening lines on Mont-Saint-Jean: grab the ridge and central farmhouses before enemy regiments settle into them.'
      }
    },
    {
      title: 'Use line, column and square for the right moment',
      body: 'Line delivers full musket volleys across a wide front; Column marches faster to seize a farm or push a charge; Square (key S) turns infantry and guards into an all-round hedgehog that breaks cavalry charges cold, though cannon tear tightly packed squares apart. Keys 1 through 4 pick infantry, cavalry, cannon or everyone at once.'
    },
    {
      title: 'Flank with cavalry and soften lines with cannon',
      body: 'Keep your cannon slightly behind the main ridge where they can fire downrange at 400 units — or switch to devastating canister shot if enemy regiments close within 130 units. Sweep cavalry around the flanks to hit muskets from the side or rear, where morale cracks fastest, and press C to send fresh guards in with the bayonet once a rival line wavers.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Mid-battle Waterloo Mini clash with white musket smoke billowing across the central ridge as regiments trade volleys around the farmhouses',
        caption: 'Mid-battle: musket smoke thickens along the ridge while flanked regiments lose nerve and start to bend.'
      }
    },
    {
      title: 'Break the opposing army’s nerve to win',
      body: 'Every regiment tracks its own nerve alongside headcount: regiments that lose heart rout back toward the edge, though intact units can rally if given breathing room. Watch the French and Allied strength bars at the top — when an army falls below 22% of its starting strength, it breaks and the field is yours.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Late-battle Waterloo Mini scene showing shattered flanks, routing regiments near the edge and one side’s strength bar nearing collapse',
        caption: 'Late battle: once a flank folds, push cavalry into the rear batteries to tip the enemy army below its breaking point.'
      }
    }
  ],
  mistakes: [
    'Leaving infantry in line when enemy cavalry gallop into view. Pressing S a second too late lets riders smash straight through a stretched line.',
    'Keeping regiments stuck in square under artillery fire. Square saves you from horse, but cannonballs rip through the dense block — shake back into line once cavalry peel away.',
    'Charging uphill into fresh Guards without weakening them by volley or cannon first. Tired attackers lose melee quickly against rested defenders.',
    'Leaving your own cannon unguarded on a wing. One enemy cavalry regiment sweeping round the trees can wipe out an entire battery in seconds.'
  ],
  together: [
    'Join a public battle (/games/waterloo?join=PUBLIC) for quick multiplayer clashes where computer generals fill open commands and hand over cleanly to late arrivals.',
    'Press Open a room for a private WAT-XXXX room seating up to eight generals split across the two armies — either fighting each other or teaming up on one side against the computer. Put the whole map on a TV with Play on TV or Laptop and TV while players issue orders from phones or laptops.'
  ],
  faq: [
    {
      question: 'When does a Waterloo Mini battle end?',
      answer: 'An army gives up once fewer than 22% of its starting soldiers remain standing on the field (routing regiments that leave the field are gone for good).'
    },
    {
      question: 'Are both sides given identical terrain?',
      answer: 'Yes. Every hill, wood, farmhouse and bridge on all five battlefields is mirrored so neither army starts with better ground.'
    },
    {
      question: 'Can routing regiments come back into the fight?',
      answer: 'Yes. A broken regiment runs back from the fighting and may rally if it avoids further fire before walking off the map edge.'
    },
    {
      question: 'How do I draw a curved or angled line for several regiments?',
      answer: 'Drag a selection box around multiple regiments (or press 1–4 by unit type), then right-drag across the map to lay them out in a clean line facing the direction you want.'
    }
  ]
}

export default guide
