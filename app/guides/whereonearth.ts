import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Where on Earth – adaptive world map, flag and city geography quiz',
  description: 'Find 195 UN countries by map, outline, unfolding flag, capital or street plan, send rivals tricky postcards and travel solo on three tickets. 1–8 players.',
  about: [
    'Where on Earth is a world geography quiz covering all 193 UN member states and two observer states (disputed areas are hatched and never asked). Rounds mix locating countries on an interactive world map, recognising outlines, unveiling flags piece by piece, dropping capital pins, tracing overland border routes, identifying cities from OpenStreetMap street-and-river plans, and sending rivals cheeky postcards.',
    'Its adaptive aid system means everyone gets the exact same country, while each player’s personal hint level adjusts quietly to what they know — letting a beginner beat a geography teacher on merit. Sessions run four to eight minutes for 1 to 8 players on phone, laptop or TV, with both solo three-ticket journeys and public matches.'
  ],
  steps: [
    {
      title: 'Choose solo tickets or set up a group route',
      body: 'Solo play sends you around the world on three tickets (shown in the top-left bar) with extra thinking time and saves your personal world atlas in your browser. In multiplayer rooms (or public matches), pick a round count, optionally filter to a region or the whole world, and choose which question types to include.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Where on Earth Pick the flag round asking Which is the flag of Uruguay with four flags, three solo tickets and an adaptive choice note',
        caption: 'Pick the flag: the adaptive system adjusts how many choices you see based on what you know, while solo play tracks your three tickets.'
      }
    },
    {
      title: 'Pan, zoom and lock in countries, capitals, flags and routes',
      body: 'Drag and pinch (or use Arrow keys and + / −) to move around the projected map, tap a country or press Enter twice to confirm, or choose from options (keys 1–8) when multiple-choice help is active. In The long way rounds, trace a border-to-border chain of neighbouring countries from start to destination; in city rounds, recognise a skyline’s rivers and street grid.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Where on Earth The long way reveal tracing the shortest overland border route from Costa Rica through Panama and Colombia to Brazil',
        caption: 'The long way: connect start and destination across shared land borders, then read the revealed route and distance on the world map.'
      }
    },
    {
      title: 'Stamp a confident answer to double the stakes',
      body: 'Each traveller gets two or three Stamps per match (2 on short games, 3 on longer ones). Before submitting an answer you are sure of, tap Stamp (or press S) to double the points if you nail it — or lose points if you miss. Answers and flags stay hidden on the server under temporary tokens until everyone submits.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Where on Earth Where is it round zooming into the Middle East map with plus and minus buttons asking Where is Kuwait',
        caption: 'Where is it?: pan and zoom the projected map closely around smaller borders before tapping to lock in your country.'
      }
    },
    {
      title: 'Send tricky postcards to rivals and claim territory',
      body: 'In multiplayer Postcard rounds, pick a country from your hand to challenge an opponent: easy countries pay big if they somehow miss (150 points) and little if they get it right, whereas obscure countries pay less to send (40 points) and award the recipient 150 points if they actually know it — turning every postcard into a mind game. Win by finishing with the highest score and most claimed land.'
    }
  ],
  mistakes: [
    'Always sending the most obscure tiny island as a postcard. Obscure postcards pay only 40 points when missed and hand a knowledgeable rival 150 points if they nail it — mid-difficulty countries often trap overconfident players better.',
    'Confirming a map click without zooming in on Europe, the Caribbean or West Africa. Small borders sit tightly together; one quick pinch-zoom prevents costly misclicks.',
    'Forgetting your Stamps until the final round. Using a Stamp on a familiar capital or flag early builds a safe cushion before harder city-plan rounds arrive.',
    'Rushing route rounds without checking landlocked neighbours. Remember sea crossings do not count as shared borders.'
  ],
  together: [
    'Join a public match (/games/whereonearth?join=PUBLIC) for "Around the world" with four travellers; computer travellers like Compass Rose, Lost Larry and Auntie Meridian fill empty seats and step aside cleanly when humans join.',
    'Press Open a room for a private MAP-XXXX code seating up to eight travellers, with region filters and round-type toggles. Put the world map on a TV with Play on TV while everyone taps answers privately on their phones.'
  ],
  faq: [
    {
      question: 'Which countries are included in Where on Earth?',
      answer: 'The quiz follows the UN list of 193 member states plus 2 observer states. Disputed territories are hatched on the map and excluded from questions so every prompt has one unambiguous answer.'
    },
    {
      question: 'How can a beginner compete fairly with a geography expert?',
      answer: 'Every player answers the exact same country each round, while the server adapts each individual’s level of assistance (such as multiple choices versus raw map pinpointing) based on how they are doing.'
    },
    {
      question: 'Does Where on Earth track which countries I have mastered?',
      answer: 'Yes. Your browser keeps a personal world atlas showing the countries you have recognised over time.'
    },
    {
      question: 'Where do the city street plans come from?',
      answer: 'City road and river plans are built from OpenStreetMap data, credited directly wherever a city plan is displayed.'
    }
  ]
}

export default guide
