import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Auralis – persistent painted browser RPG and monster hunt',
  description: 'Explore nine painted lands in one shared browser world. Pick Fire Mage, Gladiator, Tidecaller or Beastwarden, tame beasts, forge gear and hunt even while away.',
  about: [
    'Auralis is a persistent fantasy world that stays open for everyone at once — no rooms, no invite codes and nothing for sale. Pick one of four classes (Fire Mage, Gladiator, Tidecaller or Beastwarden), set out from the village of Hearthmere across eight wild lands from Golden Steppe to The Arena (levels 1 to 40), battle creatures in seeded skill-based fights, tame what you defeat and forge zone gear sets.',
    'Play for five minutes or return over days: your hero keeps hunting while you are away and saves cleanly whether you start as a guest or move your hero into an account later. Runs on mouse, keyboard or phone, solo-friendly from start to finish with optional co-op parties and arena duels.'
  ],
  steps: [
    {
      title: 'Create your hero in Hearthmere and pick a class',
      body: 'Open Auralis and choose your class: Fire Mage (highest attack), Gladiator (high health and heavy armour), Tidecaller (balanced attack and magic) or Beastwarden (sturdy armour and 25% stronger tamed companions). Visit Hearthmere’s folk (Elder Thorne, Brunna, Mystic Zara and Odo), check the notice board and forge, then take a road signpost or press L (The nine lands) to walk out to the Golden Steppe (levels 1–5).',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Painted village map of Hearthmere in Auralis showing the central stone well, Brunna’s smithy, Mystic Zara’s cart, Odo’s inn, Notice board and quest card',
        caption: 'Hearthmere: meet the village folk, pick up your first quest from Elder Thorne and step out along the roads to the wild lands.'
      }
    },
    {
      title: 'Walk painted roads, gather and fight with six skills',
      body: 'Tap anywhere along the painted map to walk between camps, herbs, ore veins, sights and monster lairs — every zone holds five regular creatures, one elusive rare creature (guaranteed within 35 wins at most), and one zone champion. In combat, trigger skills with keys 1 through 6 (or toggle automatic skill casting), drink health or mana potions with Q and E, and press Tab to switch targets when pairs attack.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Painted Golden Steppe map in Auralis showing Tamsin’s lantern-lit yurt camp with Wild Ostrich and Steppe Jackal lairs waiting along the dusk road',
        caption: 'Golden Steppe: walk out from Tamsin’s camp along painted trails to gather herbs and ore or challenge creature lairs.'
      }
    },
    {
      title: 'Tame beaten creatures and forge matching gear sets',
      body: 'Defeat the same common beast 8 times (3 for rares, 6 for champions) to tame it as a loyal companion that fights beside you, gains bond hearts up to five levels, and earns up to three stars. Spend gathered herbs, ore and drops at the Forge (key F) to craft and upgrade gear up to +10 across four rarities (Plain, Fine, Rare, Epic) — wearing 2, 4 or 6 pieces from the same zone grants bonus health, attack, luck and haste.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Auralis painted combat scene on the Golden Steppe showing a Fire Mage casting Fireball against a level-1 Wild Ostrich with health, mana and potion buttons below',
        caption: 'Combat on the Golden Steppe: weave skills on keys 1–6 and keep Q health and E mana potions handy while chipping down beasts and champions.'
      }
    },
    {
      title: 'Unlock all nine lands and keep hunting while away',
      body: 'Each new road opens as soon as you reach the starting level of the next land: Sunlit Beach (4), Boreal Forest (8), Emerald Jungle (12), Dark Forest (17), Dune Desert (22), Frozen Tundra (27) and The Arena (32–40). When you close the tab, your hero continues away-hunting safely until you return — and if you start as a guest, you can claim that exact hero into an account later by its tag.'
    }
  ],
  mistakes: [
    'Pushing into the next zone before forging at least a two- or four-piece set from your current land. Zone gear scales to the top level of its land and makes a dramatic difference against champions.',
    'Forgetting to bring a tamed companion — especially as a Beastwarden, whose class passive boosts tamed beast stats by 25%.',
    'Fighting rare or champion lairs without potions stocked on Q and E. Early potions are cheap and prevent wasted walks back to Hearthmere.',
    'Thinking you need a full group to progress. Every quest, land and champion from level 1 to 40 is balanced so a solo player can clear the entire world alone.'
  ],
  together: [
    'Auralis is one persistent world (`world` in the catalog) with no room codes, no TV mode and no game-night rotation — everyone simply appears together in the same lands and at the well in Hearthmere.',
    'There is no open free-text chat (only expressive phrases and moods), nobody can attack you outside the Arena, and inviting nearby heroes to hunt together scales the fight smoothly while sharing the spoils.'
  ],
  faq: [
    {
      question: 'Do I need an account before trying Auralis?',
      answer: 'No. You can create a guest hero immediately — your browser keeps a seal for it, and you can move that exact hero into a VibeGames account later using its tag.'
    },
    {
      question: 'Is there any pay-to-win or real-money shop?',
      answer: 'No. Nothing in Auralis is for sale; every piece of gear, upgrade, skill and tamed beast is earned strictly by playing.'
    },
    {
      question: 'Can other players attack me while I am exploring?',
      answer: 'No. Player-versus-player fights only happen inside The Arena — everywhere else, heroes can only team up against beasts.'
    },
    {
      question: 'What happens to my hero while I am offline?',
      answer: 'Your hero continues safe away-hunting in the background and hands you the accumulated experience and drops next time you open Auralis.'
    }
  ]
}

export default guide
