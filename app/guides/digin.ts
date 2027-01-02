import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Dig In – co-op zombie night-defence strategy game in pixels',
  description: 'Dig ditches, build walls, traps and turrets by day, and hold the lamp against 30+ zombie types and bosses by night. Play solo or 4-player co-op in your browser.',
  about: [
    'Dig In is a pixel-art zombie defence game played around one warm lamp in a dark field. By day there is no rush (except in public matches): dig ditches, raise timber or earth walls, place lamps, turrets, wire and oil, and steer where the dead will have to walk. Ring the bell when ready, and by night your guns fire automatically toward wherever you aim while zombies climb out of the graves.',
    'A full run lasts 20 to 45 minutes across seven maps for one to four players (with helpful computer companions if you play alone). Plays on keyboard and mouse or dual-thumb touch, saves solo runs in your browser, and supports TV display.'
  ],
  steps: [
    {
      title: 'Dig a funnel and keep your camp inside the light',
      body: 'You begin with a Handgun (endless ammo), a Spade, one lamp, and a small purse of earth, wood, scrap and fuel. Press B to build anywhere inside range — nobody needs to walk to a workbench. Dig ditches, throw up walls or earth banks, and leave one guarded chokepoint rather than sealing yourself off completely, because smart zombies like the Postman always march straight for the open gap.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Dig In fortified square camp on foggy Night 9 with timber walls, watchtowers, flame traps and defenders holding back zombies',
        caption: 'Foggy Night 9: tightly layered walls, traps and lamps turn one open path into a killing zone.'
      }
    },
    {
      title: 'Aim your auto-firing weapons and throw consumables',
      body: 'Press R to ring the bell and start the night. Your guns fire by themselves whenever you point with the mouse or right thumb (let go on a phone and you automatically target the nearest zombie). Use keys 1 through 7 to throw bottles, dynamite or alarm clocks. Stay near your camp: dead zombies drop teeth, wood, scrap and fuel that fly straight to you in the light — and anything left outside arrives at dawn.'
    },
    {
      title: 'Pick upgrade cards and adapt to new zombie specialists',
      body: 'Collected teeth level up your squad and unlock card picks (key C): new weapons (Shotgun, Hunting rifle, Tommy gun, Crossbow, Weed burner, Fire hose, Spark gun, Thumper, Harpoon), rank-3 branching perks, and rank-5 golden evolutions paired with camp buildings. Every few nights introduces new dead — Butchers who shrug off frontal bullets, Brewers who explode against walls, Gravediggers who tunnel under ditches unless stopped by brick floors, and a boss every fifth night.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Dig In Night 7 Double shift on an open green field with dozens of zombies closing in on a wooden compound under turret and gunfire',
        caption: 'Double shift on Night 7: hundreds of dead surge across the grass while turrets, wire and rifles thin the crowd.'
      }
    },
    {
      title: 'Dynamite the graves and defeat the Landlord',
      body: 'Weather and night cards starting from Night 6 twist the rules — Full moon speeds the dead, Rain fills ditches, Frost freezes moats, and Fog shrinks sight to six cells. Only venturing out with dynamite to seal the graves moves you toward the finish: closing the final grave wakes the Landlord (2,500 HP), whose hands rise from every hole you ever dug. Bring him down to win the run.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Dig In Night 11 sandy desert compound glowing under camp lamps as fortified walls and traps face an approaching horde',
        caption: 'Different maps reshape your layout — on open sand, clean sightlines and layered defences buy time for heavy bosses.'
      }
    }
  ],
  mistakes: [
    'Running far into the dark during a night to pick up dropped wood or scrap. Everything dropped in the dark automatically comes to camp at dawn, whereas getting downed far away leaves an armed "Old friend" zombie behind.',
    'Leaving a one-cell ditch once Huntsmen arrive on Night 11. Their dogs leap a single-cell ditch cleanly — widen key moats to two cells.',
    'Building only wooden walls once Masons (Night 6) and Brewers (Night 5) appear. Masons chew walls five times faster, while earth banks give them nothing to eat and Brewers should be popped well outside the fence.',
    'Forgetting brick floors and a listening post before Gravediggers arrive on Night 8 to tunnel straight under your perimeter into the yard.'
  ],
  together: [
    'Join a public co-op match (/games/digin?join=PUBLIC) for up to four defenders; public games put a gentle clock on daytime building so nobody stalls the lobby, and computer companions fill empty slots.',
    'Press Open a room for a private DIG-XXXX code with unlimited daytime planning, choice of seven maps and three difficulty settings. You can also connect a TV screen via Play on TV or Laptop and TV.'
  ],
  faq: [
    {
      question: 'Do I have to walk out at night to gather loot?',
      answer: 'No. Teeth and resources dropped inside the light fly straight to you, and anything left out in the dark is delivered automatically at dawn. The only reason to leave camp is to dynamite graves.'
    },
    {
      question: 'How do you actually win a run of Dig In?',
      answer: 'Blow up every grave on the map with dynamite. Sealing the last grave summons the Landlord — defeating him ends the run in victory.'
    },
    {
      question: 'Why did my guns keep firing without me clicking?',
      answer: 'That is by design: every gun fires automatically while you only steer your feet and aim direction, keeping your hands free to dodge, toss gear and watch the perimeter.'
    },
    {
      question: 'Does a solo Dig In camp save between sessions?',
      answer: 'Yes. Your solo progress saves automatically in your browser (or your account when signed in) so you can press Carry on next time you open the page.'
    }
  ]
}

export default guide
