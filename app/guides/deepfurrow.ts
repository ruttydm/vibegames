import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Deep Furrow – secret underground potato tunnel war for TV and laptops',
  description: 'Dig secret tunnels on your laptop, grow potato troops, plant fake leaf decoys while the TV shows the hill above, then team up to sink a giant harvester.',
  about: [
    'Deep Furrow is an asymmetric underground strategy war between two potato clans fighting over one sunlit hill. Each player sees their own private underground cross-section on their laptop — carving tunnels through loam and clay, managing water, growing troops and popping up fake leaves — while the shared TV shows only the grassy hill on top, where sprouts break open into brawls.',
    'Play solo against the computer or two laptops plus a TV (15 to 25 minutes): battle across acts for the hill’s landmarks and soil heaps, then drop the feud when a roaring harvester with headlights rolls over the ridge and both clans dig together to collapse the ground beneath it.'
  ],
  steps: [
    {
      title: 'Carve secret tunnels and watch your water meter',
      body: 'Hold the mouse button to dig toward your pointer through soft loam (fast) and thick clay (slower) beneath landmarks like the stump, pump, scarecrow, sunflower, mailbox and well. Water refills slowly up to 10 (plus bonus pockets underground) and fuels everything you grow, flood or fake.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'Deep Furrow underground cross-section showing potato tunnels dug through loam and purple clay beneath a scarecrow, sunflower, water pump and well',
        caption: 'Your private underground view: carve paths through faster loam around thick purple clay and tap water pockets beneath the hill.'
      }
    },
    {
      title: 'Grow troops, plant fake leaves and burst onto the hill',
      body: 'Press E to cycle unlocked potato troops across the acts — Spudlings (cheap fighters), Jackets (tough 95-HP tanks), Rotters and Talkers — and press Space to grow them. Press Q to push up fake leaves above ground (real and fake sprouts take the exact same time to emerge, forcing your rival to guess where an ambush is coming), then press W to pop your hero onto the hill or dive back below.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'Deep Furrow rainy hilltop skirmish showing pink and gold potato clans clashing beside a red scarecrow, sunflower and red mailbox',
        caption: 'The TV shows only what breaks through above ground — both clans spill out of tunnels to fight over landmarks in the rain.'
      }
    },
    {
      title: 'Mind the sun above ground and hold contested heaps',
      body: 'Staying out in direct sunlight slowly turns potatoes green, so pop up to slam rivals (Space), claim soil heaps for the required hold time, and dive back underground before sunburn catches you. You can also spend water to unleash a tunnel flood that washes enemy diggers off course.'
    },
    {
      title: 'Join forces to undermine the giant harvester',
      body: 'In the finale, both laptops stitch side by side beneath one long 144-unit field as a towering harvester rolls across three packed-earth zones. Dig out the dense soil directly beneath its wheels until fewer than 24% of firm cells remain so the whole machine sinks cleanly into the furrow.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Deep Furrow sunset finale showing a towering harvester with glowing headlights cresting the hill between red and gold potato clans',
        caption: 'The harvester finale: drop the clan feud at dusk and tunnel out the packed earth under its wheels before it flattens the hill.'
      }
    }
  ],
  mistakes: [
    'Digging straight through dense clay when a faster loam detour wraps right around it. Clay slows digging almost in half.',
    'Never using Q for fake leaves. Because fake leaves sprout with the exact same 78-tick tell as a real breach, spending 1 water on decoys pulls enemy defenders to the wrong landmark.',
    'Lingering on the sunlit surface after winning a skirmish. Sunlight turns your hero green fast — dive back underground with W as soon as the heap is yours.',
    'Neglecting Jackets once Act 2 opens. Spudlings win early swarms, but a 95-HP Jacket anchors any hill fight and buys time for flanking sprouts.'
  ],
  together: [
    'Best played with two laptops (keeping each clan’s underground tunnel map completely secret) and one shared TV showing the hill above, using a private FURR-XXXX room code.',
    'Solo play pits you against a computer clan and still lets you play all the way through the harvester finale, and a laptop room can also open a TV window for a second display.'
  ],
  faq: [
    {
      question: 'Can my opponent see my underground tunnels on the TV?',
      answer: 'No. The TV only shows the grassy hill above ground, sprouts breaking through and surface battles — your tunnel layout stays private on your own screen.'
    },
    {
      question: 'Can the other player tell fake leaves from a real tunnel breach?',
      answer: 'Not until the ground breaks: both fake leaves (Q) and real breaches sprout for the exact same duration before opening.'
    },
    {
      question: 'Why does the game turn cooperative at the end?',
      answer: 'Once the harvester arrives over the hill, both potato clans share the same giant field and must excavate the packed ground underneath all three zones to sink the machine together.'
    },
    {
      question: 'What happens if I stay above ground too long?',
      answer: 'Direct sunlight gradually turns your potato hero green — duck back into your tunnels with W to recover in the shade.'
    }
  ]
}

export default guide
