import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Auld Lang Sea – pirate poker and island-conquering party game',
  description: 'Send pirate fleets across an archipelago, bluff for islands with secret poker hands and out-earn rival captains before midnight. Solo, online or TV with phones.',
  about: [
    'Auld Lang Sea blends island-conquest strategy with Texas hold’em bluffing. Up to eight pirate captains place ships across a map of island groups, launch up to three raids per round, and settle every contested landing with a poker showdown using secret hole cards and shared sea cards — while mermaids guard unclaimed waters.',
    'A voyage lasts four, six or eight rounds (about 8 to 15 minutes), ending at the stroke of midnight when every island pays out and the richest captain wins. Plays solo against colourful computer captains, online, or with a shared TV map and secret hands on phones.'
  ],
  steps: [
    {
      title: 'Place your ships and plan up to three raids',
      body: 'Each hour (round) begins with Orders: drop fresh ships onto islands you already hold, then tap an island and its neighbour to send raiding ships along with a doubloon bet (up to three sails per round). Every captain starts with 10 doubloons, and holding a complete island group pays a 3-doubloon bonus at each bell.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Auld Lang Sea orders screen showing the archipelago map of islands and ships beside private poker cards, three nines on the board and Ready button',
        caption: 'Orders phase: place ships and trace raids across neighbouring islands while checking your private hole cards and the sea cards.'
      }
    },
    {
      title: 'Read the toast and answer incoming raids',
      body: 'Every round opens with a New Year’s toast that tweaks the waters — Champagne for all (+2 ships), Mermaid song (+1 pearl), Fireworks (+5 doubloons for winning with a straight or better), Spring tide (double bets), Auld acquaintance (+6 doubloons to the poorest captains), Dead calm (no fleet-size bonus cards), or The last hour (double bets and double island payouts at midnight). Defenders choose to Flee, Fight, or Double the stakes, and raiders decide whether to Call or Back down.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Auld Lang Sea map with dotted raid arrows between islands as fleets sail out and the fourth shared sea card turns face up',
        caption: 'Once orders lock in, fleets sail across the dotted lanes and another shared sea card flips before contested landings answer.'
      }
    },
    {
      title: 'Outbluff rivals at the poker showdown',
      body: 'Contested raids resolve one by one on the shared board: your two secret cards combine with the community sea cards, and bringing a larger fleet draws extra cards (unless Dead calm is active) — though a bold double on a weak hand can chase off a bigger fleet before cards ever flip. Unclaimed islands are defended by mermaids with their own visible sea hand.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Auld Lang Sea four-way poker showdown for Siren Rock showing Mermaids, Captain Fizz, Barnacle Bea and Salty Pete comparing full houses',
        caption: 'Showdown for Siren Rock: every captain’s secret cards reveal side by side against the mermaids, with the winning hand claiming the island and doubloons.'
      }
    },
    {
      title: 'Cash in at midnight to finish richest',
      body: 'After showdowns finish, every island tolls its income and the clock ticks one hour closer to midnight. Because The last hour doubles both bets and island payouts, holding a full group of islands into the final bell — or pulling off one clean bluff in the last round — often swings the whole voyage.'
    }
  ],
  mistakes: [
    'Spreading your fleet thin across four disconnected islands instead of completing one archipelago group for its 3-doubloon recurring bonus.',
    'Calling every Double just because you hold a big fleet. Extra fleet cards help, but chasing a doubled pot with a weak pair drains your doubloons fast.',
    'Forgetting to check the mermaid hand before raiding neutral islands. Mermaids flip real poker cards, so raiding with rubbish cards wastes ships.',
    'Ignoring The last hour’s doubled payouts. Saving a few ships and doubloons for the final round lets you steal high-paying islands right before midnight.'
  ],
  together: [
    'Join a public voyage (/games/auldlangsea?join=PUBLIC) for "Four hours to midnight" with five captains — computer captains like Captain Fizz, Barnacle Bea and Salty Pete fill open chairs and step aside for late arrivals.',
    'Press Open a room for a private SEA-XXXX code seating up to eight captains and choosing 4, 6 or 8 hours. Put the map on a TV or laptop while each captain joins on their own phone so hole cards and raid orders stay completely private on the server.'
  ],
  faq: [
    {
      question: 'Can other captains see my poker cards on a shared TV?',
      answer: 'No. The server keeps every captain’s hole cards private and sends them only to that captain’s own phone or browser until the showdown reveals them.'
    },
    {
      question: 'What advantage does sending a bigger fleet give in a battle?',
      answer: 'In normal rounds (except during a Dead calm toast), bringing more ships into a raid earns extra cards to build a stronger five-card poker hand.'
    },
    {
      question: 'How do you win Auld Lang Sea?',
      answer: 'The captain holding the most doubloons after the final midnight toll wins the game.'
    },
    {
      question: 'What happens if someone disconnects mid-round?',
      answer: 'The server holds their fleet and lets them rejoin cleanly on the same SEA-XXXX room code without revealing their cards.'
    }
  ]
}

export default guide
