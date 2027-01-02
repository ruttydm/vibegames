import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Over the Top – 1914 pixel trench warfare strategy game',
  description: 'Command a WWI trench front from August 1914 until tanks break the deadlock. Dig deep dugouts, build rear factories, research 24 inventions and blow the whistle.',
  about: [
    'Over the Top is a side-scrolling pixel-art trench war starting in August 1914, accompanied by period band music from public-domain sheet music. Whoever plays always sits on the left looking right across no-man’s-land: dig trenches up to five levels deep, string barbed wire, build factories, stations, hospitals and labs behind the front, research 24 historical inventions, and blow the whistle to send men over the top.',
    'By design, the line barely budges through 1914 and 1915 no matter how many Riflemen you throw into machine-gun fire — until Sappers, heavy barrages, Tanks, Storm troops, Fast tanks and combined arms crack the stalemate. A full war lasts 15 to 25 minutes for 1 to 6 generals across two armies on mouse, touch or keyboard, with a storytelling TV camera.'
  ],
  steps: [
    {
      title: 'Hold the mud and build behind the front first',
      body: 'In August 1914 you start with Riflemen, Cavalry and basic barrages. Rather than wasting supplies on doomed early charges, press T to invest behind your lines in Factories (more supplies per second), Barracks (higher squad cap and training speed), a Station (fresh troops disembark closer to the front) and a Laboratory (cheaper, faster inventions). Dig your front trench deeper (D) and string barbed wire (W) as soon as you research it.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Over the Top player view in June 1915 showing blue trenches on the left under observation balloons, troop training buttons, Build, Ideas and the red Over the top whistle button',
        caption: 'June 1915: hold the front line on the left while spending supplies on rear buildings, deep trenches, wire and ideas.'
      }
    },
    {
      title: 'Follow the calendar, seasons and 24 wartime inventions',
      body: 'Press I to track inventions unlocking along the timeline: Barbed wire and Machine guns arrive within months, followed by Sappers, Poison gas (check the wind flag first), Gas masks, Deep dugouts, Steel helmets, Heavy guns, Tunnels and — from month 25 (1916) — Tanks. Watch the seasons too: Winter freezes the ground (slow digging, firm footing for tanks), Summer favours attacks, and Autumn rain bogs tanks in mud. Expect a brief Christmas Eve truce in December 1914.'
    },
    {
      title: 'Coordinate barrages, wire-cutting and the whistle',
      body: 'Train squads with keys 1 through 9: Machine guns and Anti-tank guns stay in the trench to defend, while Riflemen, Sappers, Storm troops, Tanks, Fast tanks and enormous Land ships advance when you press Space to blow the whistle. Always soften a defended trench first with a Barrage (B) or Creeping barrage to pin defenders down, and send Sappers or Tanks to flatten the wire ahead of infantry.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Over the Top in February 1918 with four blue tanks massed behind the front trench and the whistle button reading Over the top! 18 men, 4 tanks',
        caption: 'February 1918: once Tanks unlock, line them up with infantry and blow the whistle to crush enemy wire and force the stalemate open.'
      }
    },
    {
      title: 'Break the deadlock and take the enemy headquarters',
      body: 'There is no countdown clock and no surrender button — only capturing every trench up to the opposing headquarters wins the war. Once a side researches All together (combined arms: tanks, planes, shells and radio-linked assaults from two trenches at once), concrete bunkers lose their invincibility and momentum snowballs cleanly across the final lines.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Over the Top TV storyteller view of a rainy November 1918 night assault lit by white flares as blue tanks and soldiers push into red trenches',
        caption: 'Night fighting under flares on the TV camera: combined arms, heavy barrages and armour gradually grind the line toward enemy headquarters.'
      }
    }
  ],
  mistakes: [
    'Blowing the whistle in 1914–1915 straight into barbed wire and Machine guns. Early Riflemen get cut down in seconds; invest in Factories, Labs and Machine guns of your own until heavier tools unlock.',
    'Releasing Poison gas without checking the wind flag. Gas drifts strictly with the wind and can blow straight back into your own front trench.',
    'Sending first-generation Tanks forward in Autumn rain without Anti-tank suppression or Tank works. Mud bogs early tanks down; Wait for dry Summer ground, frozen Winter dirt, or Fast tanks.',
    'Building five Factories without upgrading Stations or Hospitals. If fresh troops have to march all the way from headquarters, your front line collapses before reinforcements arrive.'
  ],
  together: [
    'Join a public war (/games/overthetop?join=PUBLIC) to command alongside or opposite strangers while computer generals fill open posts.',
    'Press Open a room for a private TOP-XXXX code supporting up to six generals divided between the two armies (co-op in the same trenches or head-to-head across no-man’s-land). Connect a TV screen via Play on TV or Laptop and TV for a dedicated storyteller camera that pans to the action and prints front-line telegrams.'
  ],
  faq: [
    {
      question: 'Why does the front barely move during the first couple of years?',
      answer: 'That is deliberate: Machine guns, barbed wire and deep trenches make 1914–1915 defence overwhelming. Build up your factories, laboratories and dugouts until tanks, tunnels, creeping barrages and storm troops unlock to break the line.'
    },
    {
      question: 'How do you win a game of Over the Top?',
      answer: 'Capture every trench all the way to the enemy headquarters. There is no timer and no automatic stalemate ending.'
    },
    {
      question: 'Which side am I on when playing online?',
      answer: 'Every player always sees their own army on the left pushing rightward, so your controls and rear-line buildings stay consistent regardless of which army you command.'
    },
    {
      question: 'Does the Christmas truce actually happen?',
      answer: 'Yes. On Christmas Eve 1914 shooting pauses briefly while both sides receive identical parcels (supplies, cake, warm socks or volunteers), and later Christmases have roughly an even chance of another truce.'
    }
  ]
}

export default guide
