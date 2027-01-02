import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Asteroids – classic browser space shooter solo or 4-player co-op',
  description: 'Play free browser Asteroids solo with three lives or in a 2–4 player online co-op fleet. Break drifting rocks, manage drift on a wrapping screen and survive each wave.',
  about: [
    'Asteroids puts you in a triangular ship in the middle of a wrapping 800×600 rock field. Turn, burn the thruster and break every drifting boulder before it clips your hull. Large rocks split into two medium rocks, medium rocks split into two fast small ones, and clearing the whole screen brings a denser wave.',
    'A run usually lasts three to eight minutes, whether you fly solo with three lives or open a four-ship co-op fleet with a shared score and shared life pool. Everything runs in the browser on keyboard or touchscreen, with optional TV display while pilots steer from phones.'
  ],
  steps: [
    {
      title: 'Hold your spot and clear the first large rocks',
      body: 'Press Play to launch straight into wave one with four large asteroids drifting in from the outer edges. You start in the centre with three seconds of blinking invulnerability. Rather than burning across the screen immediately, rotate in place, fire crisp bursts with Space, and break the nearest large rocks while they are still slow.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Early Asteroids wave with a white triangular ship firing from the centre toward glowing large rocks against a dark starfield',
        caption: 'Early wave: fire from near the centre while the large rocks are slow and predictable.'
      }
    },
    {
      title: 'Break one cluster at a time',
      body: 'Every large rock scores 20 points and splits into two faster medium rocks (50 points each), which split again into two quick small rocks (100 points each) — 520 points for a full boulder chain. Finish off the small fragments from one large rock before cracking the next one so the screen never fills with fast shards from every angle.'
    },
    {
      title: 'Feather the thruster and watch the screen edges',
      body: 'Ships accelerate quickly and barely slow down once moving, so short taps on W or Up keep your drift manageable. Both ships and rocks wrap across every edge with a small off-screen margin, which lets you escape a corner — but also means a rock drifting off the top will reappear at the bottom a moment later.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Mid-run Asteroids wave at Level 2 with medium and small asteroid fragments crossing the starfield and explosion particles fading',
        caption: 'Mid-run wave: clearing fragments quickly keeps open space around your ship before the next wave arrives.'
      }
    },
    {
      title: 'Survive higher waves and share the screen in co-op',
      body: 'Each cleared wave adds one more large rock at the start and grants two seconds of invulnerability. In a co-op fleet, up to four colour-coded ships share one score and three lives per pilot (six lives for two players, up to twelve for four). Split the screen into quadrants so nobody chases the same boulder into a teammate’s line of drift.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Crowded Asteroids wave with multiple small and medium rocks drifting across the wrapping field and active bullet trails',
        caption: 'Later waves pack more rocks onto the screen at once; short thrusts and clean lines of fire keep the fleet alive.'
      }
    }
  ],
  mistakes: [
    'Shooting every large rock first. Splitting four large rocks at once turns them into sixteen fast small shards crossing the screen from every side.',
    'Holding the thruster down. High drift speed makes it hard to turn back when a small rock wraps in from the opposite edge.',
    'Ignoring the off-screen wrap margin. Bullets and rocks pass slightly past the visible edge before wrapping, so firing blindly near a border can miss what is about to re-enter.',
    'Spending invulnerability flying blindly into the edge instead of moving back toward open space.'
  ],
  together: [
    'Press Open a room to start a co-op fleet with a ROCK-XXXX code for two to four human pilots (Asteroids has no computer pilots and no public match queue). Everyone shares the score and three lives per player, and wave one starts with one extra large rock per additional ship.',
    'You can also put the fleet on a TV with Play on TV while players join on phones, or open a room on a laptop and add a TV window so the big screen shows the whole sector.'
  ],
  faq: [
    {
      question: 'Can ships shoot each other in co-op Asteroids?',
      answer: 'No. Co-op is strictly a shared-score fleet against the rock field, so teammates’ bullets do not destroy each other.'
    },
    {
      question: 'How many points is each size of asteroid worth?',
      answer: 'Large asteroids score 20 points, medium ones 50 points, and small fragments 100 points — 520 points in total for clearing one large rock and all of its pieces.'
    },
    {
      question: 'Can I pause an online co-op fleet?',
      answer: 'Solo Asteroids pauses with P or Escape. Online co-op fleets run in live lockstep without pausing.'
    },
    {
      question: 'How do controls work on a phone?',
      answer: 'On touchscreens, Asteroids shows on-screen turn, thrust and fire controls so you can fly solo or join a ROCK-XXXX room from a phone.'
    }
  ]
}

export default guide
