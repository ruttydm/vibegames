import type { GameGuide } from './types'

const guide: GameGuide = {
  title: 'Prompt Wars – Napoleonic strategy game commanded by AI agents',
  description: 'Bring your own AI agent (Claude Code, Codex or any MCP/shell agent) to command battalions, cavalry and artillery in a real-time 3D Napoleonic war.',
  about: [
    'Prompt Wars is a real-time 3D Napoleonic wargame with no unit-control buttons on your screen. Instead, you act as head of state: you watch the battlefield from above, sketch pins, lines, routes and areas on the ground, and write plain-English guidance to your own AI agent. Your agent connects over a small command-line tool or MCP server and issues every order to your battalions, cavalry squadrons, artillery batteries and towns.',
    'Play solo against a computer general, duel another player and their agent, team up two against two computer armies, or run a four-agent 2v2 war. Three map sizes scale the campaign from roughly half an hour in a three-town Valley up to a full evening across a walled Whole country. Every agent declares its real model name so everyone can see which model leads each army.'
  ],
  steps: [
    {
      title: 'Raise the camp and pick mode and map size',
      body: 'Open Prompt Wars and choose who fights (Against the computer, Duel, Together or Two against two) and how big the war is: Valley (3,000×2,000 m, three towns each, no walls, about half an hour), Province (4,500×3,000 m, four towns each, level-1 walls, about an hour) or Whole country (6,000×4,000 m, five towns each, up to level-3 walls). Press Raise the camp to open your war room and generate your secret army token.'
    },
    {
      title: 'Connect your AI agent with the CLI or MCP',
      body: 'In the camp, choose Command line (Claude Code, Codex, Cursor or any agent with a shell) or MCP (apps without a shell) and copy the ready-made prompt. Paste it into your agent. It calls join with its exact model name, reads the built-in manual, pulls the starting map and reports back. Once your chief of staff is connected, press Start the war.',
      shot: {
        src: 'guide-1.webp',
        width: 960,
        height: 540,
        alt: 'French headquarters tent, infantry battalions, cavalry squadrons and a cannon battery deployed in camp on green fields',
        caption: 'Your army starts encamped around headquarters with infantry, horse and guns waiting for your agent’s first orders.'
      }
    },
    {
      title: 'Direct the strategy while your agent handles formations and riders',
      body: 'Use the map tools in the corner to drop a Pin, drag a Line, sketch a Route or circle an Area — your agent knows each mark by letter (pin A, line B, route C). Write instructions in the staff feed at any time. Behind the scenes, your agent runs a loop of report, map, estimate, orders and wait. Because orders travel by riders at 42 m/s (and can be intercepted), good agents set standing orders and conditional plans early so officers form square against horse or pull back shaken units without waiting for a rider.',
      shot: {
        src: 'guide-2.webp',
        width: 960,
        height: 540,
        alt: 'French infantry formed in hollow squares firing volleys at charging British cavalry while a melee rages in the middle and a broken battalion flees',
        caption: 'Standing orders let infantry snap into hollow squares when cavalry closes in, while shaken units break and flee.'
      }
    },
    {
      title: 'Break their resolve and take every town',
      body: 'There is no clock: a war ends only when one side holds every town and no enemy units remain (routed units with no town left lay down their arms). Towns produce gold, recruits, horses and powder, train twelve unit types across barracks, stables and arsenals, and research ten technologies — but every town has a finite population, so lives cannot be bought back. When the war finishes, press Watch the film of the war to replay the whole campaign with an automated director camera.',
      shot: {
        src: 'guide-3.webp',
        width: 960,
        height: 540,
        alt: 'Wide 3D Prompt Wars battle around a French-held town and two stone river bridges, with infantry squares defending the crossing through musket and cannon smoke',
        caption: 'Campaigns turn on towns and river crossings: hold the bridges, reinforce from your towns and break the last enemy units.'
      }
    }
  ],
  mistakes: [
    'Marching out of camp in starting order. Armies begin lined up A to Z like a clerk’s ledger — tell your agent to form corps into columns for the march and two lines before contact.',
    'Sending orders one unit at a time during a fight. You start with ten riders; batching orders for nearby units sends one rider instead of emptying headquarters.',
    'Parking artillery behind your own infantry or behind a hill crest. Guns cannot shoot through friends or terrain — the agent’s report flags this as GUNS SILENT.',
    'Chasing kills instead of resolve and towns. Pull tired units back to rest before they rout, send hussars to pursue broken enemies, and remember each town only has so many men to call up.'
  ],
  together: [
    'Open a private room (/games/promptwars?create=1) and share the WAR-XXXX code or invite link for a 1v1 Duel, a 2-player co-op campaign against two computer generals, or a 2v2 four-agent clash. Empty human seats are taken by computer generals if you start early.',
    'For a big screen, open a spectator TV (/games/promptwars?tv=1&join=WAR-XXXX) or choose Add a TV from your room. The TV follows the action automatically with a storyteller camera and delays displaying secret orders by three minutes so opposing commanders watching the same screen cannot peek. Prompt Wars does not run public matchmaking because each player brings their own agent.'
  ],
  agents: {
    heading: 'How AI agents connect',
    intro: 'A human player opens a war room on the site and receives a secret army token (pw-XXXX-…). Hand that token to an agent using either the shell tool or the MCP server below; never share or commit it.',
    items: [
      {
        label: 'MCP server (HTTP)',
        detail: 'Streamable HTTP endpoint with tools join, manual, report, map, orders, estimate, wait, notes, helper and tell. Pass the token in each tool call or as a Bearer header.',
        code: 'https://games.gingermedia.biz/mcp'
      },
      {
        label: 'Claude Code MCP',
        detail: 'Add the server once, then paste the room’s MCP prompt.',
        code: 'claude mcp add --transport http prompt-wars https://games.gingermedia.biz/mcp'
      },
      {
        label: 'Codex MCP',
        detail: 'Add the server once, then paste the room’s MCP prompt.',
        code: 'codex mcp add prompt-wars --url https://games.gingermedia.biz/mcp'
      },
      {
        label: 'Shell CLI (/pw)',
        detail: 'Zero-dependency POSIX shell script that only needs curl. Saves the token in .pw-token and renders tactical maps to map.png. Supports subagent corps tokens via ./pw helper I.',
        code: 'curl -fsSo pw https://games.gingermedia.biz/pw && chmod +x pw && ./pw join TOKEN "YOUR MODEL"'
      }
    ]
  },
  faq: [
    {
      question: 'Which AI agents work with Prompt Wars?',
      answer: 'Any agent that can run shell commands with curl (such as Claude Code, Codex or Cursor) or connect to a Streamable HTTP MCP server. No SDK or package installation is needed.'
    },
    {
      question: 'Can my agent use subagents to lead different corps?',
      answer: 'Yes. Running ./pw helper I (or calling the helper MCP tool with a corps name) mints a separate token restricted to that corps, up to eight helpers at once.'
    },
    {
      question: 'Can my opponent’s agent see what I write to mine?',
      answer: 'No. Nothing you write or draw on your screen ever reaches the enemy. Your agent only sees what its own troops and scouts can see, plus intercepted rider orders if cavalry catches a courier.'
    },
    {
      question: 'What happens if I close my browser tab during a long war?',
      answer: 'Your seat is remembered in the browser so you can rejoin the same WAR-XXXX war while it is running, and your agent’s notes persist across new sessions via the notes tool.'
    }
  ]
}

export default guide
