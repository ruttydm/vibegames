import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Lunar – physics moon lander across nine round worlds',
  description: 'Fly four landers across nine round worlds from Enceladus to Mars. Kill horizontal drift, touch down gently on five pads, climb to orbit or duel up to eight pilots.',
  about: [
    'Lunar is a gravity-and-fuel landing game set on nine round worlds you can fly all the way around: Moon, Mars, Mercury, Europa, Titan, Ganymede, Enceladus, Ceres and Pluto. Each world has its own real surface gravity, radius, horizon and five named flat landing decks, and you choose from four distinct landers — Scout, Standard, Heavy and Interceptor.',
    'A single descent takes one to four minutes, and once you touch down you can lift off again, climb into orbit for a 250-point bonus, or hop straight to the next deck. Play solo or with up to eight pilots sharing one world on keyboard or touch, with optional TV view.'
  ],
  steps: [
    {
      title: 'Pick a world and a lander that fits its gravity',
      body: 'Press Play, choose one of the nine worlds, and pick a lander: Standard is the forgiving all-rounder (110 fuel, 100 hull), Scout is light and nimble with a small tank, Heavy carries a thick 160 hull and 165 fuel but turns slowly, and Interceptor packs the strongest engine. Start on the Moon with Standard to learn the feel of the main thruster before tackling heavy Mars or Mercury.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Lunar descent over the grey cratered Moon under a dark starry sky with engine flame burning and telemetry gauges at the top',
        caption: 'Over the Moon: watch fall speed, sideways drift and fuel while lining up above one of the five flat decks.'
      }
    },
    {
      title: 'Kill sideways drift first, then brake your fall',
      body: 'Turn with A/D or Left/Right and fire the main engine with W or Up. Tap S or Down to use the brake assist, which points your engine directly against your velocity vector so you can cancel sideways drift cleanly. Remember that you are flying around a curved sphere — "up" tilts as you travel across the horizon.'
    },
    {
      title: 'Touch down upright inside the safe limits',
      body: 'A clean soft landing requires downward speed below 5.8 m/s, sideways drift below 4.2 m/s and tilt within about 22 degrees (0.38 radians) on a flat landing deck. Harder touches up to 8.2 m/s still count as rough landings if your hull survives, while anything faster or off-level shatters the lander. Closer to the centre of the named pad scores more points.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Lunar lander descending through dusty orange Mars skies toward red hills and a flat landing pad',
        caption: 'Mars pulls more than twice as hard as the Moon — start your braking burn higher and commit early to a deck.'
      }
    },
    {
      title: 'Lift off for orbit or hop to the next deck',
      body: 'After landing, launch again to keep your run going: climb high and fast enough to establish an orbit for a 250-point bonus, or arc across the hills to the next deck. Press M anytime to zoom out to the whole-world map, or press F when flying with friends to trade gravity-curved shots around the planet.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Lunar lander flying above icy white Europa under a deep blue starry sky with engine plume glowing',
        caption: 'Lighter worlds like Europa and Enceladus let you coast effortlessly into low orbit — tiny burns go a very long way.'
      }
    }
  ],
  mistakes: [
    'Waiting until the ground fills the screen to start braking on Mars or Mercury. Their 3.7 m/s² gravity needs a much earlier vertical burn than the Moon.',
    'Over-burning on tiny worlds like Enceladus (0.113 m/s²) or Ceres. One long thrust can fling you far out into space while burning fuel you will need to come back down.',
    'Trying to land with sideways speed left over. Even a gentle vertical fall will snap a leg or tip you over if you are still sliding faster than 4.2 m/s.',
    'Turning off stabiliser assist without realising it — keeping steady mode on stops your lander from spinning endlessly after every small turn tap.'
  ],
  together: [
    'Press Open a room to create a MOON-XXXX room for up to eight human pilots flying over the same world at once. Everyone flies their own lander, shares the leaderboard, and can either race for clean deck landings and orbits or fire shots (F) that curve under the planet’s gravity.',
    'The room host can switch worlds between flights, and putting the room on a TV zooms out to the whole-world view so everyone can watch every arc and crash across the horizon.'
  ],
  faq: [
    {
      question: 'Which of the nine worlds is easiest to start on?',
      answer: 'The Moon is the balanced baseline (1.625 m/s²). Europa and Ganymede are slightly gentler, while Mars (3.721 m/s²) and Mercury (3.7 m/s²) demand much earlier braking burns.'
    },
    {
      question: 'What are the exact landing speed limits?',
      answer: 'A soft landing needs fall speed under 5.8 m/s, sideways drift under 4.2 m/s, and tilt under 0.38 radians (about 22°). Between 5.8 and 8.2 m/s fall speed is a rough landing that tests your hull; faster than that crashes.'
    },
    {
      question: 'What does the S / Down brake key do?',
      answer: 'Holding S or Down turns your lander so its engine faces directly against your current direction of travel, making it much easier to cancel sideways drift before touchdown.'
    },
    {
      question: 'Can you actually orbit all the way around a planet?',
      answer: 'Yes. Every world is a complete round body with five named pads around its circumference, and climbing into a stable orbit awards 250 bonus points.'
    }
  ]
}

export default guide
