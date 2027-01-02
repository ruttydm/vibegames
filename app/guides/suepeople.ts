import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Move Fast, Sue People – two-player startup rivalry strategy game',
  description: 'Build features as office rooms, win four city neighbourhoods, break into your rival’s office at night to copy whiteboards, send robots and bluff in court.',
  about: [
    'Move Fast, Sue People pits two rival startups against each other across one lively city for six months (about 13 minutes) or a full year (about 25 minutes). Every product feature — Chat, Viral, Video, Pay, Login and AI — is a physical room you place onto your office floor, while every bug is a literal hole in the carpet. Customers across four neighbourhoods (Campus, Banks, Old Town and Arcade) pick whichever company suits their tastes and budget best.',
    'New dirty tricks unlock month by month: enterprise pitch meetings in month 2, nighttime office break-ins in month 3, and patents plus swarm robots in month 4 — all culminating in courtroom trials where you can sue with real evidence or a completely empty folder. Plays solo against Intern, Manager or Shark bots, or 1v1 online on two laptops plus an optional TV.'
  ],
  steps: [
    {
      title: 'Place feature rooms to match your target neighbourhoods',
      body: 'Start in January with $14k in the bank and one free feature room. Pick from six features (Chat, Viral, Video, Pay, Login, AI), rotate the room with R and place it on your office floor — or rush a second room in the same month at higher cost and two extra bug holes. Watch the four neighbourhoods: Campus loves Chat+Viral+Video and cheap prices; Banks wants Pay+Login+AI and ignores price; Old Town wants Login+AI+Chat; Arcade wants Viral+Video+Pay.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Move Fast, Sue People city board showing four neighbourhoods with orange and green customers and two rival startup rockets on launch pads',
        caption: 'The city board: customers across Campus, Banks, Old Town and Arcade walk toward whichever startup matches their tastes and price.'
      }
    },
    {
      title: 'Win enterprise pitches and tune Cheap, Fair or Premium pricing',
      body: 'Set your company price to Cheap (0.7×), Fair (1×) or Premium (1.4×) with a 30-second lock between changes, and clear bug holes before they drag your appeal down (four or more bugs hurt badly). Every even month brings a high-paying enterprise Pitch meeting (three rounds paying $2k to $4k/month for three months) — the city clock pauses while both startups make promises to sign the deal.'
    },
    {
      title: 'Break into your rival’s office at night — and guard your own',
      body: 'From month 3 onward, spend $3k to sneak through your rival’s office floor at night (WASD/Arrows to sneak, Shift to run louder and leave footprints) and photograph their whiteboard — letting you build a copied feature for zero development cost, needing only office space. Drag guards around your own floor plan to catch intruders, and from month 4 file three-month Patents ($5k) or send Robots ($8k) to disrupt the rival’s servers unless blocked by a Bouncer.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Nighttime office break-in in Move Fast, Sue People showing a striped burglar copying a corner whiteboard while a guard’s torch beam sweeps a doorway',
        caption: 'Nighttime break-in: slip past the guard’s torch beam to copy a rival’s whiteboard without leaving running footprints behind.'
      }
    },
    {
      title: 'Bluff or prove crimes in court and finish with the highest valuation',
      body: 'Whenever you have fresh evidence from this quarter or last — for Burglary, Robots, Patent infringement or Broken pitch promises — take your rival to court (or bluff with an empty folder!). Settling costs $5k, a guilty verdict costs $10k, and getting caught with an empty folder costs the accuser $5k. At year’s end, valuation equals bank cash plus six months of monthly revenue — or a runaway leader can end a hopeless match early with a buyout offer.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Court of Big Feelings scene titled Meowly against Purrpay with a blindfolded blocky judge, wooden gavel, spectators and an orange evidence folder',
        caption: 'Court of Big Feelings: bring fresh proof of burglary, robots, patent breach or broken promises — or dare your rival to call an empty-folder bluff.'
      }
    }
  ],
  mistakes: [
    'Rushing a second feature every month without clearing bugs. Every rushed room adds two bug holes, and letting bugs pile up tanks your score in every neighbourhood.',
    'Holding Shift to sprint through your rival’s office during a nighttime break-in. Running is louder and leaves footprints that give your opponent courtroom evidence for Burglary.',
    'Ignoring neighbourhood pairs. Each neighbourhood pays a synergy bonus for owning its signature feature pair (Chat+Viral in Campus, Pay+Login in Banks, Login+Chat in Old Town, Video+Pay in Arcade).',
    'Suing with old evidence or too many empty folders. Evidence expires after one extra quarter, and calling an opponent’s empty-folder bluff fines them $5k on the spot.'
  ],
  together: [
    'Play solo against Intern, Manager or Shark computer founders, or press Open a room for a private SUE-XXXX code for one-against-one online matches across two laptops (or phones). Each player’s office layout, evidence folder and copied whiteboards stay strictly private on the server.',
    'Put the room on a TV with Play on TV to show the city skyline, customer flows, meetings and courtroom drama while both founders manage their secret offices on separate screens.'
  ],
  faq: [
    {
      question: 'How is the winning startup decided?',
      answer: 'At the end of 6 months (Short) or 12 months (Full year), each company is valued at its cash in the bank plus six months of current monthly revenue. Highest valuation wins (unless a buyout offer ends a blowout early).'
    },
    {
      question: 'Does the city clock keep ticking during meetings and court trials?',
      answer: 'No. The server pauses the city clock during every Pitch meeting and Court hearing so you never lose build time while negotiating or arguing a case.'
    },
    {
      question: 'Can you sue your rival without actual proof?',
      answer: 'Yes. You can file a lawsuit with an empty folder hoping they pay $5k to settle quietly — if they fight it in court, however, the judge fines you $5k for bringing an empty folder.'
    },
    {
      question: 'What happens if I do not place a feature room before the hand timer runs out?',
      answer: 'Your staff place the room themselves after 30 seconds — and something always goes slightly wrong, so place your own floor tiles whenever you can.'
    }
  ]
}

export default guide
