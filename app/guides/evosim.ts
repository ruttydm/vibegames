import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'EvoSim: Nodes – browser evolution sandbox and creature designer',
  description: 'Design microscopic swimmers from 12 cell types, release them across eight ocean habitats, track real neural evolution or race designs in a two-minute arena.',
  about: [
    'EvoSim: Nodes is a browser evolution laboratory where you build single- or multi-cell swimmers and watch their descendants adapt across eight ocean habitats — from Sun lagoon and Kelp forest down to Abyss, Hydrothermal vents and Polar shelf. Every creature carries editable genes (up to 18 cells from 12 part types) and a small neural circuit that mutates as lineages divide.',
    'It suits anyone who likes artificial-life sandboxes, tweaking ecosystems or pit-testing creature designs. Sandbox and Evolution runs have no fixed clock and save in your browser; Arena matches run a quick two-minute head-to-head race. Works on mouse or touchscreen, and you can display a shared ocean on a TV.'
  ],
  steps: [
    {
      title: 'Pick a mode and inspect the living ocean',
      body: 'Press Play to enter a live ocean immediately. Use the Play tab to switch between four modes: Sandbox (full brush access), Evolution (hands-off adaptation), Challenge (seven specific goals such as reaching generation 100 or surviving an ice age at three minutes), and Arena (two designs competing head to head). Tap any swimmer to inspect its cells, energy, lineage and behaviour.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'EvoSim: Nodes ocean view with translucent multi-cell swimmers drifting among algae patches and habitat zones',
        caption: 'Swimmers feed, divide and spread across the ocean’s eight habitats while you pan, zoom or inspect individual lineages.'
      }
    },
    {
      title: 'Design a swimmer from twelve cell parts',
      body: 'Open the creature designer or start from one of five templates — Aurelia, Vesper, Luma, Nacre or Cirrus. Combine up to 18 cells: Mouths eat algae, Chloroplasts harvest light, Flagella push forward, Eyes sense farther, Spikes and Venom hunt rivals, Armor absorbs hits, Batteries store energy, Brood cells speed division, and Glands share food with kin. Every added cell raises mass and energy cost.'
    },
    {
      title: 'Reshape habitats with brushes and overlays',
      body: 'In Sandbox or shared rooms, paint the ocean with eleven active tools: Algae, Reef, Warm, Cool, Current, Radiation, Mutate, Disease, Meteor, Sanctuary and Release. Switch between eleven map views — from Natural and Population to Diversity, Hunters, Heat, Births and Territory — to spot why a strain is thriving or starving.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'EvoSim: Nodes mid-simulation with denser clusters of evolved swimmers spreading across contrasting habitat colours',
        caption: 'As generations pass, mutation shifts cell layouts, colours and neural steering to fit warmer, colder or darker zones.'
      }
    },
    {
      title: 'Follow lineages or race designs in the Arena',
      body: 'Speed the clock up to watch generations climb, watch new strains split off, and save strong swimmers to your local vault. When you have a design that survives on its own, enter Arena mode — solo against a rival template or online in a room — to pit two designs against each other over a two-minute match.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'EvoSim: Nodes mature ecosystem showing multiple distinct swimmer species active across open water and reef pockets',
        caption: 'A mature ocean holds several competing lineages at once, with grazers, photosynthesizers and spiked hunters balancing each other.'
      }
    }
  ],
  mistakes: [
    'Piling all 18 cell slots onto your first swimmer. Heavy creatures burn energy fast and often starve before dividing in sparse water.',
    'Releasing pure Chloroplast swimmers into the Abyss or Hydrothermal vents. Deep zones have almost no sunlight, so grazers with Mouths survive far better there.',
    'Cranking mutation too high early on. High mutation rates break working neural circuits faster than selection can keep useful traits.',
    'Forgetting to check the Food or Heat map overlays when a population crashes — usually a cold snap or algae wipeout is the real cause.'
  ],
  together: [
    'Open the Play tab inside the game (or press Open a room on the game page) to create an EVO-XXXXX room for up to four players. Shared rooms let everyone paint brushes and release swimmers into the same synchronised ocean, or switch to Arena mode to race two custom designs head to head.',
    'You can also put the ocean up on a TV screen so everyone watches the lineages evolve together while tinkering from phones or laptops.'
  ],
  faq: [
    {
      question: 'What are the seven Challenge goals in EvoSim: Nodes?',
      answer: 'The challenges ask you to reach generation 100, evolve a spike from a grazer, keep five lineages alive for two minutes, survive the ice age at three minutes, raise a newborn in the abyss, share food 50 times, or coexist with hunters for three minutes.'
    },
    {
      question: 'Are my custom creatures saved between visits?',
      answer: 'Yes. Designs saved in the creature vault stay in your browser storage so you can release them into future oceans or Arena matches.'
    },
    {
      question: 'How does evolution actually work under the hood?',
      answer: 'When a swimmer stores enough energy to divide, its child can mutate hue, cell positions, cell sizes, cell types (adding or dropping cells within the 1–18 limit) and neural circuit weights. The simulation runs in a background worker so the browser stays responsive.'
    },
    {
      question: 'Can I pause and step the simulation one tick at a time?',
      answer: 'Yes. Press P to pause, full stop (.) to advance a single step, and H to hide the interface for a clean view of the ocean.'
    }
  ]
}

export default guide
