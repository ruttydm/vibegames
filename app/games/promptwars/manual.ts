import { VERBS } from './commands'
import { squareOf } from './land'
import { GROUP_ABOUT, GROUPS, SHAPES } from './formations'
import { BUILDINGS, BUY, DEPOT, FREE, growth, INCOME, KINDS, mostOf, RIDERS, SELL, SIZES, SQUARE, tallest, TECHS, VOICE, WAGE, WORKS, type BuildingKey, type Cost, type Size } from './rules'
import { CONDITIONS } from './when'

/** The agent's manual. Numbers come from the rules, so it can't be wrong about them. */
const price = (c: Cost) => (['gold', 'men', 'horses', 'powder'] as const).filter(k => c[k]).map(k => `${c[k]} ${k}`).join(', ')
const json = (o: unknown) => JSON.stringify(o)

export const TOPICS = ['basics', 'orders', 'places', 'conditions', 'standing orders', 'formations', 'units', 'towns', 'fighting', 'helpers'] as const
export type Topic = typeof TOPICS[number]

const PAGES: Record<Topic, (size: Size) => string> = {
  'basics': size => `BASICS
You win when your side holds every town and the enemy has no units left. Running units with no town left to run to lay down their arms, so a beaten army can be gone at once when its last town falls. There is no clock and no score. ${size === 'small' ? 'This is a small war in one valley, with few towns and no second army to fall back on: the enemy is a few minutes away, so form up and take the middle soon,' : 'Wars are long: build up,'} scout, and don't throw the army away. Every town can only send so many men, so lives are the one thing you can't buy back.

The map is ${SIZES[size].w} by ${SIZES[size].h} metres. x runs west to east, y north to south. Squares are ${SQUARE} m: A1 is the north-west corner, ${squareOf(SIZES[size].w - 1, SIZES[size].h - 1)} the south-east. The eastern half is the western half turned half a circle, so you know the enemy's ground and where his towns are from your own. Time is real time: seconds of the war are seconds of your life.

The war starts with your corps in camps behind your towns, the units in rows sorted by name from A to Z: fine for a clerk, hopeless in a battle. Nobody is near. First things worth doing:
1. Form up: give every corps a formation that fits its job ("group"), and mix or split corps as you like. Take the free towns with quick troops. 2. Start jobs in every town (barracks, arsenal and academy train and research at the same time). 3. Bring corps together at one place in "columns", then form for battle about 1 km from the enemy. 4. Give standing orders and plans before the fighting starts.

Orders are carried by riders (${RIDERS} at the start, 42 m a second). They take time and can be caught, and the enemy then reads the paper. Within ${VOICE} m of headquarters orders need no rider: {"hq": "150 m behind corps I"} moves it. Orders for units that stand close together in ONE batch share one rider, so send batches. Plans ("when") and standing orders ("rules") are papers too, so a rider takes them there first; from then on the officers act at once, without a rider. So send them before the fighting. A signal gun needs no rider at all: {"to": "all", "do": "signal", "name": "red"} makes "signal red" true everywhere.

You only see what your troops see. Hills and woods hide. Enemies have codes like Br12 that stay the same. Looks like "wavering" are only known close by.

Resolve is a unit's will to fight, 0 to 100. At 0 it runs. With the enemy more than 320 m away it rallies in about half a minute; one that is chased for 2 minutes lays down its arms. So "pursue" with horse finishes a beaten army, and a rearguard saves one. Fire, flank attacks, friends who run and charges take it away; quiet, rest and distance from the enemy give it back. Battles are won by breaking resolve, not by killing everybody.

"estimate" tells who is stronger: "estimate Ligny" for everybody within 900 m (or "estimate K7, 600 m"), with the enemies seen there in the last 3 minutes, "estimate Cav" against "Br12, Br14" for some units against others. "report" also takes units: "report Cav", "report guns of I", "report 3/I", and who needs you: "report idle", "report weak", "report running". "wait" comes back at anything important; "wait" with a condition, like "after 30 s" or "Br12 breaks", only for that and for the biggest news.

Your loop: report → (map, estimate) → orders → wait → report. More pages: ${TOPICS.slice(1).join(', ')}.`,

  'orders': () => `ORDERS
Send a list of JSON objects, 1 to 80. Each is checked; mistakes are explained and don't stop the others. Try first without doing anything: dry run.

{"to": WHO, "do": WHAT, "at": PLACE, …}
"to": "3/I" · "corps II" · "guns of I" · "hussars" · "all horse" · "all" · "idle" · "weak" · "running" · ["1/I", "2/I"]
      A corps is everybody who is in it when you send the order, new units from your towns too.
"do":
${Object.entries(VERBS).map(([k, v]) => `  ${k.padEnd(10)} ${v}`).join('\n')}
Also, all optional:
  "target": "Br12"          an enemy by code (for follow: one of your own)
  "face": 90 | "east" | PLACE      where to look when they get there
  "shape": "line" | {"ranks": 3} | {"files": 180, "gap": 1.5} | {"front": 90}
  "group": "two lines"      how several units stand together (see: formations)
  "spacing": {"gap": 30, "depth": 150, "shape": "column"}     metres between units and between lines
  "pace": "slow" | "march" | "quick"       quick tires
  "road": true              go by road: faster for columns and guns
  "path": ["F5", "bridge 1", "N7", "Ligny"]     go from point to point; the last one is the goal, instead of "at".
                            Up to 40. A point can say more: {"at": "N7", "pace": "quick", "shape": "line", "wait": 30, "face": "east"}
  "loop": true              with "path": a patrol that goes round for ever
  "via": [PLACE, PLACE]     the same as a path in front of "at"
  "keep": 150               distance for threaten, skirmish, follow, retreat, pursue; for attack: stand and shoot from there
  "fire": "volley within 60 m" | "platoon" | "never" | {"hold": 60, "at": "horse", "target": "Br12"}
  "when": "Br12 breaks"     don't do it now, but when this happens (see: conditions). "each": true: every unit for itself
  "then": [{"when": "arrived", "do": "hold", "shape": "line"}]     next steps; without "when": when it got there.
                            A group waits until ALL are there, guns too, unless the step is only "form", "hold" or "rest" without "group" or "at", or says "each": true
  "rules": […]              standing orders that come with it; "add": […] keeps the ones they have
Cancel waiting plans: {"to": "I", "cancel": true}

Examples
${[
  [{ to: 'corps I', do: 'move', at: '800 m west of Ligny', group: 'columns', road: true, then: [{ do: 'form', group: 'two lines', face: 'east' }] }],
  [{ to: 'guns of I', do: 'bombard', at: 'pin A' }, { to: '4/I', do: 'assault', target: 'Br12', shape: 'column', when: 'resolve below 40 of Br12' }],
  [{ to: 'Cuir1/Cav', do: 'threaten', target: 'Br14', keep: 200 }, { to: 'Guard', do: 'attack', at: 'pin A', when: 'Br12 breaks' }],
  [{ to: 'Cav', do: 'move', path: ['H3', { at: 'L2', pace: 'quick' }, { at: 'Q4', wait: 20, face: 'south' }, 'S7'], group: 'columns' }, { to: 'Hus1/I', do: 'move', path: ['H8', 'K6', 'K10'], loop: true }],
  [{ to: 'foot of II', do: 'occupy', at: 'Marbais', group: 'two lines' }, { to: 'Hus1/II', do: 'pursue', at: 'Marbais', then: [{ do: 'rest' }] }],
  [{ to: 'Eng1/I', do: 'build', what: 'redoubt', at: '100 m ahead of 3/I', face: 'east' }]
].map(json).join('\n')}`,

  'places': () => `PLACES
Anywhere a place is asked:
  "Ligny"                     a town
  "bridge 1", "ford 2"        a way over the river
  "K7", "K7 north"            a map square
  [2450, 1800]                metres from the north-west corner
  "3/I", "Br12"               a unit; of an enemy: where you last saw it
  "corps II", "guns of I"      the middle of them
  "pin A", "line B", "area C" marks your player drew. On a line the units spread out along it
  "route D"                   a way your player drew: {"path": "route D"} follows every point, "route D back" from its end
  "hq"                        headquarters
  "300 m west of Ligny"       any of the eight directions
  "150 m behind 3/I", "100 m left of 3/I", "200 m ahead of …"    seen from the way the unit looks
  "between Ligny and bridge 1"
  {"unit": "3/I", "right": 120, "ahead": -50}`,

  'conditions': () => `CONDITIONS
For "when" in an order, in "then", in standing orders, and to wait for:
${CONDITIONS}`,

  'standing orders': () => `STANDING ORDERS
What officers do by themselves. A rider brings them once (see "orders"); after that the officers act at once, without a rider. This is how the army fights while you think. They are checked from top to bottom, twice a second, and the first that is true wins.
${json({ to: 'all foot', rules: [{ name: 'square', when: 'horse within 170 m and not foot within 90 m', do: 'form', shape: 'square', resume: true }, { name: 'counter-charge', when: 'foot within 60 m and resolve above 60', do: 'assault', resume: false }] })}
"resume": true goes back to the earlier order when it is over. "wait": seconds before it may happen again (10). "signal red" and "after 60 s" count from the moment they got the order, or last did it.
"rules" replaces ALL standing orders of those units; [] removes them. "add" puts new ones in front and keeps the others: {"to": "all guns", "add": [{"name": "guns flee horse", "when": "horse within 220 m and not foot within 150 m", "do": "retreat", "keep": 220}]}. Everybody starts with these two:
  fall back before breaking: resolve below 22 and enemy within 250 m → retreat 260 m (a square with horse near it steps back as a square)
  square against horse (only foot): horse within 170 m and not foot within 90 m → square
For units raised later: {"doctrine": [the same kind of list]}. {"doctrine": "default"} goes back.
Good ones to have: guns fall back when horse is near and they are alone; skirmishers step back when foot is within 120 m; a reserve that attacks when the unit in front of it breaks.`,

  'formations': () => `FORMATIONS
Names are only shortcuts. You can set every number yourself.
One unit, "shape": ${SHAPES.join(', ')}
  line: three ranks, most muskets, slow, weak to horse and when hit from the side
  thin line: two ranks, longer, more muskets, breaks sooner in a melee
  column: nine ranks or more, fast and heavy in a charge, few muskets, guns love it
  march: eight abreast, fastest, for roads
  square: horse can't break it, hardly moves, guns love it even more
  loose: spread out, hard to hit, lost when horse comes
  The more room between the men ("gap" from 1.2 up to 2), the fewer are hit; but fewer can fire, they weigh less in a melee, columns lose speed, and horse rides them down. Only light infantry shoots while it walks. {"gap"} alone keeps the files, so the front gets wider.
  Guns: "column" is on the limbers: half as fast again, and roads only help then. They limber by themselves for a long way, and unlimber to fire. Only guns that stand in front fire, so a battery of 3 files fires 3 guns.
  Or by numbers: {"ranks": 4}, {"files": 120, "gap": 2}, {"front": 75}, {"square": true}
Several units, "group":
${GROUPS.map(g => `  ${g.padEnd(14)} ${GROUP_ABOUT[g]}`).join('\n')}
Or your own: a list of places seen from the middle of the front, in metres:
${json({ to: ['1/I', '2/I', 'L1/I'], do: 'move', at: 'pin A', face: 'east', group: [{ unit: '1/I', right: -90, ahead: 0, shape: 'line' }, { unit: '2/I', right: 90, ahead: 0, shape: { ranks: 2 } }, { unit: 'L1/I', right: 0, ahead: 150, shape: 'loose' }] })}
Save it: {"save": "my trap", "group": […]}, then "group": "my trap".
A battalion in line is about 105 m wide, a battery about 100 m, a cavalry line 135 m. Changing shape takes 3 to 8 seconds, and a unit that is changing can't shoot.`,

  'units': () => `UNITS
${KINDS.map(k => `${k.name}: ${k.men} men, ${price(k.cost)}, ${k.time} s, needs ${k.from[0]} ${k.from[1]}${k.tech ? ' and ' + k.tech : ''}. ${k.range ? `Range ${k.range} m. ` : ''}Speed ${k.speed} m/s${k.charge > k.speed ? `, charge ${k.charge}` : ''}. Sees ${k.sight} m. ${k.about}`).join('\n')}
Columns march half as fast again as a line. Roads add a third for columns and guns; woods, hills and fords slow everybody down.`,

  'towns': size => `TOWNS
{"town": "Ligny", "train": "line", "count": 3, "corps": "IV", "rally": "500 m east of Ligny"}
{"town": "Ligny", "build": "barracks"} · {"town": "Ligny", "research": "drill"} · {"town": "Ligny", "grow": true} · {"town": "Ligny", "cancel": true} or "cancel": "line"
Several at once: "train": {"line": 2, "guard": 1}, "build": ["barracks", "academy"].
Every building works by itself, so one town can train foot, horse and guns, build and research at the same time. Up to 12 jobs wait in a town. A job is paid when it begins: order what you want, and it waits for its turn, for money, for the building it needs or for the town to grow. Who asked first is paid first, so cancel a dear job that holds up the others.
"repeat": true with "train" makes the same units again and again, also when the army has room again after losses.
Buildings (never higher than the town's level; level n costs n times as much):
${(Object.keys(BUILDINGS) as BuildingKey[]).filter(k => tallest(k, size)).map((k) => {
  const b = BUILDINGS[k]
  return `  ${k.padEnd(9)} ${b.gold} gold, ${b.time} s, up to ${tallest(k, size)}. ${b.about}`
}).join('\n')}
Growing costs ${[1, 2, 3, 4].slice(0, SIZES[size].top - 1).map(l => growth(l).gold).join(', ')} gold, for level 2 to ${SIZES[size].top}. It gives more income, more people and room for 2 or 3 more units.
The army: ${FREE(2, size)} units live off the land (${FREE(4, size)} each with four players). Every unit above that costs ${WAGE} gold a minute. When the chest is empty the army isn't paid: nobody rests above three quarters of their resolve. No army is ever bigger than ${mostOf(2, size)} units (${mostOf(4, size)} each with four players); units on order count too. So a big army needs many towns, and the store in the report shows what is left after wages. The store holds 8000 men and 20,000 of everything else.
Too much of one thing? "trade" in a market town: {"town": "Ligny", "sell": {"horses": 500, "powder": 200}} gives ${SELL} gold for each, {"town": "Ligny", "buy": {"powder": 200}} costs ${BUY}. Men aren't for sale.
Income a minute for each level: ${Object.entries(INCOME).map(([k, c]) => `${k}: ${price(c)}`).join(' · ')}
Research: ${Object.entries(TECHS).map(([k, t]) => `${k} (academy ${t.level}, ${t.gold} gold: ${t.about.toLowerCase().replace(/\.$/, '')})`).join(' · ')}
Units for "train", what they need and cost: ${KINDS.map(k => `${k.key} (${k.from[0]} ${k.from[1]}${k.tech ? ' and ' + k.tech : ''}: ${price(k.cost)})`).join(' · ')}
A town is taken by standing in it (foot, horse or engineers) for 18 to 42 seconds while no enemy does.${SIZES[size].walls ? ' Walls keep everybody out until guns or engineers "breach" them.' : ' There are no walls in a war this small.'}
Within ${DEPOT} m of your town units get powder. With a hospital there, units that rest or have no orders also get men back, out of the same store that trains new ones: give them "hold" when you want the men for new units.
Engineers build: ${Object.entries(WORKS).map(([k, w]) => `${k} (${w.gold} gold, ${w.time} s: ${w.about.toLowerCase().replace(/\.$/, '')})`).join(' · ')}`,

  'fighting': () => `FIGHTING
- Muskets hit at 125 m, but four times as well at 30 m. Through friends right in front of them only one in three shots gets there. Whoever holds fire until 60 m ("fire": "volley within 60 m") hits hard first. Platoon fire never stops, but frightens less and teaches the men less.
- From the side or behind everything hurts about twice as much. Turn flanks, and protect your own: woods, a river, a refused wing or horse.
- Foot, horse and guns beat each other in a circle: horse near infantry makes it form square; a square is a feast for guns and lines; so threaten with horse, then shoot.
- Horse in line charges best from 250 m, at units that are shaken, busy, loose, or at guns. Never at a fresh square. Call it back: it tires and can't hold ground.
- Guns reach 850 to 1,150 m, can't shoot through hills or friends (put them in a gap, on a wing or in front of the line, not behind it; the report says GUNS SILENT and why), and within 260 m fire canister, which tears lines apart. They shoot first at who is nearly upon them (130 m), then at the target you gave. Never leave them without infantry.
- A charge with bayonets works on a shaken enemy (resolve below 40), with friends at its side. Against a steady line it fails.
- The one who attacks needs about one and a half times the strength at that place. Towns, woods, redoubts and higher ground favour the defender. Bridges and fords are deadly when somebody waits on the other side.
- Keep a third back as a reserve. Pull tired units (tired above 60, resolve below 40) behind the line and let them rest before they break: one that runs takes its neighbours along.
- Merge battalions that are half empty. Guard, cuirassiers and heavy guns decide battles; don't spend them early.
- A routed army is beaten when it is followed: send hussars after it, and take the towns behind it.`,

  'helpers': () => `HELPERS
Big wars are easier with more heads. "helper" with "I" gives a second token that only commands corps I (or "I, II"). You can have 8; a ninth takes the place of the oldest. Give it to a subagent with its own task: it joins with its own model name and can ask for a report, map, orders, estimate and wait like you, for its own corps. Towns, headquarters and new helpers stay with you.
"notes" keeps your plan, up to 4,000 characters, for after a new session: write down the plan, what every corps is for, and what you promised your player. "join" shows it again.
"tell" puts one or two sentences on your player's screen.`
}
/** Without a war it tells about a big one. */
export function manual(topic?: string, size: Size = 'large'): string {
  const t = topic?.trim().toLowerCase()
  if (!t) return PAGES.basics(size)
  if (t === 'all') return TOPICS.map(k => PAGES[k](size)).join('\n\n')
  const page = TOPICS.find(k => k === t || k.startsWith(t) || t.startsWith(k))
  return page ? PAGES[page](size) : `There is no page "${topic}". Pages: ${TOPICS.join(', ')}, or "all"`
}
