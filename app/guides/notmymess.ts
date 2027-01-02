import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Not My Mess – TV and phone party game for up to 8 players',
  description: 'Your phone is a room under a shared TV street. Flick junk up into other players’ phones, stroke the cat, hold balloons and lift pianos. Free in your browser.',
  about: [
    'Not My Mess turns a TV into a row of houses and every player’s phone into one room directly underneath it. Junk drops off the street into your room; you grab it with a finger or mouse and flick it straight up through the top edge of your screen, arcing over the roofs into someone else’s phone.',
    'A match lasts three 60-second rounds — roughly four minutes from lobby to final scores. Low score wins: at each bell you count the mess left in your room, plus or minus street bonuses, and whoever ends with the highest total does the dishes. It is built for two to eight players around a TV, and also works solo or online with the street shown above your room.'
  ],
  steps: [
    {
      title: 'Line up on the sofa and start Round 1',
      body: 'In a TV room, every phone joins via the QR code or MESS-XXXX room code, then uses Move left and Move right so the colour order on the TV matches where everyone sits. Point the top of your phone toward your name on the screen. Round 1 starts with five pieces of plain junk — sneakers, pizza, socks, bananas, teddies, cacti, rubbish bags and rubber ducks — worth 1 mess each.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Not My Mess showing the green rubbish truck driving across the street with a minus-one popup, a rubbish bag arcing over the roofs, and a room full of junk below',
        caption: 'Without a TV, the street sits above your room. Landing a thrown item in the green rubbish truck takes an extra point (−1) off your mess.'
      }
    },
    {
      title: 'Flick junk out — and aim for the rubbish truck',
      body: 'Grab any piece of plain junk and flick it fast through the ceiling. Straight up comes right back down on you unless you angle your flick left or right toward a neighbour’s roof. Three times each round a rubbish truck rolls across the street: landing a piece inside it deletes the junk and knocks an extra 1 point off your mess. Keep an eye on alarm clocks — if one rings in your room after 13 to 18 seconds, it adds 3 penalty mess.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Junk arcing in dotted trails across the Not My Mess street past four coloured houses while the rubbish truck drives off to the right',
        caption: 'Flick left or right to arc sneakers, pizza and teddies over the rooftops into neighbouring rooms instead of straight back into your own.'
      }
    },
    {
      title: 'Handle cats, chewing gum and balloons in Round 2',
      body: 'Round 2 introduces three special guests that punish mindless flicking. A cat counts for 2 mess and cannot be thrown — stroke it until it purrs and walks next door on its own. Chewing gum sticks to up to two plain items you roll onto it so you can launch all three in one throw (and score triple if you hit the truck). A balloon is worth −3 mess, the only thing you want to keep, so hold it down or it floats away to a neighbour.'
    },
    {
      title: 'Survive Moving day and lift the pianos in Round 3',
      body: 'In the final round, junk falls faster from the sky and grand pianos jam between two neighbouring shafts. When a piano hangs over your room, shout to the neighbour beside you: both of you must hold and push up together for a full second to hoist it away for −1 mess each. Let the timer run out and it crashes into both rooms for +3 mess apiece. After the third bell, the lowest total wins.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'A crowded Not My Mess room containing an alarm clock, cactus, pizza, sneakers and teddies while junk arcs overhead and the rubbish truck crosses the street',
        caption: 'When a red alarm clock drops into your room, flick it out immediately before it rings for +3 extra mess.'
      }
    }
  ],
  mistakes: [
    'Flicking straight up. With no sideways angle, an item shoots out of your shaft and drops straight back into your own room.',
    'Trying to throw the cat or flicking away the balloon. Cats only leave when stroked; balloons take 3 points off your mess if you hold onto them.',
    'Ignoring an alarm clock while chasing plain junk. A ringing clock costs +3 mess, three times as much as a sneaker or sock.',
    'Skipping sofa order in the lobby. Taking five seconds to match your seats left-to-right makes throwing at the person beside you click right away.'
  ],
  together: [
    'The best way to play is in one room: open Not My Mess on a TV or laptop with Play on TV (/games/notmymess?create=1&tv=1), then scan the QR code on each phone. Up to eight phones can join; with fewer than three people, computer neighbours move into the empty houses.',
    'You can also play alone against three computer neighbours (Mrs Crumb, Old Bert and The twins), open a private room online (/games/notmymess?create=1) without a TV, or jump into a 4-room public match (/games/notmymess?join=PUBLIC) that starts within 20 seconds.'
  ],
  faq: [
    {
      question: 'Do I need a TV to play Not My Mess?',
      answer: 'No. A TV with phones is the classic setup, but solo play, private online rooms and public matches draw the street right above your room on a single screen.'
    },
    {
      question: 'Is a high score or a low score better?',
      answer: 'Lower is better. Your score is the mess left in your room at each bell plus any penalties and minus truck, balloon or piano bonuses. Even negative totals are possible.'
    },
    {
      question: 'How do you get rid of the cat and the piano?',
      answer: 'Stroke the cat smoothly until it purrs and strolls into another room. For a piano, both neighbours under it must hold and push up at the same time for one full second.'
    },
    {
      question: 'Can I play on a laptop with a mouse or trackpad?',
      answer: 'Yes. Click and drag to flick junk, stroke cats, hold balloons and push pianos just like a finger on a phone.'
    }
  ]
}

export default guide
