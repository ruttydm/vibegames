import type { ZoneId } from './zones'

/**
 * Who you meet and what they want. Fifty years ago nine mages held the world together, one for each land and one for the town.
 * Then it broke. Eight stones on the hill above Hearthmere went dark, and each of the Nine was caught in what they loved most.
 * You light the stones again, one land at a time, and find out who put them out.
 */
export type Step =
  | { do: 'win'; beast: string; n: number }
  | { do: 'bring'; item: string; n: number }
  | { do: 'go'; place: string }
  | { do: 'talk'; who: string }
  | { do: 'make'; what: 'piece' | 'plus'; n: number }
  | { do: 'tame'; n: number }
export interface Quest {
  id: string
  title: string
  /** Who asks, and who thanks you */
  who: string
  to?: string
  level: number
  /** Only after these */
  after?: string[]
  ask: string
  steps: (Step & { say: string })[]
  thanks: string
  /** Experience as a part of the level you're on, and money as a part of what a beast of that level leaves, times ten */
  xp: number
  gold: number
  items?: [id: string, n: number][]
  /** One of the nine stones lights up */
  stone?: ZoneId
}
export interface Folk { id: string; name: string; zone: ZoneId; role: string; /** What they say when you come up to them; the last one that fits */ hello: [after: string | undefined, text: string][]; /** What you can ask */ asks: [question: string, answer: string, after?: string][]; does?: 'shop' | 'forge' | 'inn' | 'laurels' }

export const FOLK: Folk[] = [
  {
    id: 'thorne', name: 'Elder Thorne', zone: 'town', role: 'Keeper of the stones',
    hello: [
      [undefined, 'Nine stones on that hill, and eight of them are dark. I come up here every evening to count them. You’d think I would stop.'],
      ['steppe4', 'One more light on the hill tonight. I had forgotten what two looks like.'],
      ['boreal4', 'Elderoak used to beat me at chess. Slowly. Thank you for letting him rest.'],
      ['dark4', 'Five lit. People in the square are looking up again. I can hear them from here.'],
      ['tundra4', 'So she told you. Sit down. I should have told you myself, on the first day.'],
      ['arena4', 'Nine stones. I’ll count them once more, and then I’ll go to bed early. You know where the key is.']
    ],
    asks: [
      ['What are the nine stones?', 'The world is nine lands that don’t really want to be one world. A frozen sea next to a desert, a jungle next to a pine wood. Nine of us held them together, each with a stone. It took all day, every day. We were proud of it.'],
      ['What happened?', 'Fifty years ago, in one night, eight of them went out. We called it the Sundering, because that sounds better than “we don’t know”. Each of the others was caught in the thing they loved most. Only mine stayed lit.'],
      ['Why yours?', 'I have asked myself that for fifty years. I don’t like any of the answers.'],
      ['Why didn’t you stop him?', 'He was my friend, and he was crying. I thought he would stop by himself. That’s the whole story. It’s short, for something that took fifty years.', 'tundra4']
    ]
  },
  {
    id: 'brunna', name: 'Brunna', zone: 'town', role: 'Smith', does: 'forge',
    hello: [[undefined, 'If it’s broken, I can fix it. If it isn’t, I can make it hit harder. If it’s a relationship, try the inn.'], ['brunna1', 'There you are. Put it on the anvil and stand back. Further. I have all my eyebrows and I’d like you to keep yours.']],
    asks: [
      ['How does the forge work?', 'Bring me what the beasts leave and what grows there, and I’ll make you a piece of that land’s gear. How good it gets, neither of us knows until it’s done. Then I can work on it: plus one, plus two, up to ten.'],
      ['Can it go wrong?', 'From plus two on, sometimes. Then the materials are gone and the piece is as it was. Every time it fails I learn something, so the next try goes better. Never let a smith tell you she melted your sword by accident. That one is lying.'],
      ['What about gear I don’t want?', 'I take it apart and you get materials back. Zara gives you money for it. She’ll tell you it was worth less than you thought.']
    ]
  },
  {
    id: 'zara', name: 'Mystic Zara', zone: 'town', role: 'Merchant', does: 'shop',
    hello: [[undefined, 'Welcome, welcome! Everything here is rare, ancient, or blue. Some things are only blue, but it’s a very good blue.']],
    asks: [
      ['Which potion should I get?', 'The red one, for when you’re losing. The blue one, for when you’re losing and it’s your own fault. You can say below which health you drink by yourself, so you don’t have to think about it. I find most people like not thinking about it.'],
      ['Were you ever a mage?', 'I sold a mage his hat once. He came back to complain about the weather inside it. So, professionally speaking: yes.']
    ]
  },
  {
    id: 'odo', name: 'Odo', zone: 'town', role: 'Innkeeper', does: 'inn',
    hello: [[undefined, 'Come in, sit down, mind the step. Somebody is always looking for company for the road. I keep a list.'], ['arena4', 'The Ninth drinks for free here. I decided that just now. It may ruin me.']],
    asks: [
      ['What kind of company?', 'Other heroes. They’re out there themselves, or asleep, but a bit of them walks along with you for half an hour and fights the way they do. They get a coin for it. Nobody has ever explained to me how it works and I stopped asking.'],
      ['Any news?', 'Something very large was seen again. It’s always something very large. When the bell rings, everybody who can hold a stick goes and has a look. You should go too: they share what it leaves.'],
      ['Do you have a room?', 'I have eleven, and one of them is good. You rest by yourself out there too, though. Just stand still for a bit. Everybody forgets that.']
    ]
  },
  {
    id: 'tamsin', name: 'Tamsin', zone: 'steppe', role: 'Herder',
    hello: [[undefined, 'You’re not a lion. Good. That was the first thing on my list today.'], ['steppe4', 'The herd sleeps through the night now. I don’t, I keep getting up to check that it’s true.']],
    asks: [
      ['Aren’t you young to be out here?', 'I’m fourteen and I have two hundred and six goats. How many do you have?'],
      ['Who was Harrow?', 'My grandmother’s neighbour. He could talk with a herd as if it was one person. When the sky broke he called the animals to him so they’d be safe. They came. He never stopped calling.'],
      ['What is it with the cowbells?', 'If I can hear them, nothing is eating them. It’s not complicated.']
    ]
  },
  {
    id: 'pell', name: 'Old Pell', zone: 'beach', role: 'Fisherman',
    hello: [[undefined, 'Mind the crabs. Mind the gulls. The jellyfish you don’t have to mind, they mind nothing, that’s the trouble with them.'], ['beach4', 'I took the boat out this morning. First time in years. Caught nothing. Lovely day.']],
    asks: [
      ['Who sings at night?', 'We don’t talk about her. We do leave the windows open.'],
      ['What was the “Ninth Hope”?', 'Maris’ ship. She was one of the Nine, the one for the sea. On the night it all broke she went out to hold the water back. The ship came home. She wasn’t on it. Something else is, now.'],
      ['Do you ever catch anything?', 'A cold, mostly.']
    ]
  },
  {
    id: 'sylvan', name: 'Sylvan Oakenheart', zone: 'boreal', role: 'Keeper of the grove',
    hello: [[undefined, 'Walk softly. The forest has been awake for fifty years, and it is getting short with people.'], ['boreal4', 'Listen. Nothing. That is the sound of a forest asleep. I had only read about it.']],
    asks: [
      ['Is Elderoak evil?', 'No. He put his roots into every tree so nothing could ever be taken from them. Then somebody forgot to tell him it was over. He is not angry. He is holding on.'],
      ['Are you an elf?', 'On my mother’s side. On my father’s side I am a dentist.'],
      ['Can I pick things here?', 'Resin, yes. Berries, yes. A fight with the moose, I wouldn’t.']
    ]
  },
  {
    id: 'isolde', name: 'Isolde Fenn', zone: 'jungle', role: 'Explorer',
    hello: [[undefined, 'Oh, splendid, a person! Hold this. No, by the other end. That one bites.'], ['jungle4', 'I am on chapter forty. Chapter one is still about ants, I’m afraid, but they are very good ants.']],
    asks: [
      ['What are you looking for?', 'A temple to a serpent that is not in the book I am writing, which is a problem, because the book is about everything in this jungle.'],
      ['Who was Ixa?', 'One of the Nine. The stories say she raised a snake by hand, and it grew. When the world broke, it wrapped itself around her to keep her safe. I think it still does. I think that is the saddest thing I have ever written down, and I once wrote about a wet library.'],
      ['Aren’t you afraid?', 'Constantly! It keeps one’s handwriting lively.']
    ]
  },
  {
    id: 'mott', name: 'Mott', zone: 'dark', role: 'Gravedigger',
    hello: [[undefined, 'Good evening. It is always evening here. I hope you’re not staying. I mean that kindly, in my trade.'], ['dark4', 'They’re lying still, all of them. I went round with my hat off. First quiet round in fifty years.']],
    asks: [
      ['Who is the lady with the lantern?', 'Orla. One of the Nine, for the dead and the dark. Somebody has to walk in front with a light, she used to say, or they get lost. She still walks in front. She has just stopped looking who is behind her.'],
      ['Is the candle on your hat practical?', 'It leaves both hands for the spade. And when it goes out, I go home.'],
      ['Do the dead bother you?', 'They were never any trouble. It’s the living who argue about the price.']
    ]
  },
  {
    id: 'qadira', name: 'Qadira', zone: 'desert', role: 'Leader of the caravan',
    hello: [[undefined, 'You walked here? Across that? Sit, drink. Then explain to me what is wrong with you.'], ['desert4', 'The dunes lay still last night. My camels were so confused that none of them slept.']],
    asks: [
      ['Where does the caravan go?', 'To Qasr, the city under the nine towers. My grandmother started the journey. It turned out that the city was no longer there. We have been on our way ever since. It’s a good caravan, we got used to it.'],
      ['What happened to the city?', 'Qasim was its mage, one of the Nine. When the ground opened he told the sand to close over the city and keep it safe. The sand obeyed. It did it with what it had, and what it had was the worm.'],
      ['Is that dagger for show?', 'Everything is for show, until somebody doesn’t look.']
    ]
  },
  {
    id: 'lyralei', name: 'Lyralei the Frostbound', zone: 'tundra', role: 'One of the Nine',
    hello: [[undefined, 'Come closer. I can’t stand up, and I would rather not shout. I am one of the Nine. Most of me is ice. We have all had a long winter.'], ['tundra4', 'It is getting warmer. I can feel two of my toes. They hurt. It’s wonderful.']],
    asks: [
      ['You’re still alive?', 'I froze myself before it could take hold of me. I thought: a day or two, until the others fix it. Nobody fixed it. Then the dragon came and lay down around me. I think she was cold too.'],
      ['Do you know who did it?', 'Velith. He had a daughter, and then he didn’t. He had read that the warmth of nine stones together could bring one person back. So he took it. All of it, in one night, from all of us. It didn’t work. It doesn’t work like that.', 'tundra3'],
      ['Where is he now?', 'Where the noise is. He still needs warmth, and he found a place where people give it away for free, by the thousands, shouting. Go to the arena. And ask Thorne why his stone was never touched.', 'tundra4']
    ]
  },
  {
    id: 'cassia', name: 'Cassia', zone: 'arena', role: 'Mistress of the games', does: 'laurels',
    hello: [[undefined, 'A new face! Turn around. Mm. We’ll put you in the morning programme. Can you fall convincingly? No matter, you’ll learn.'], ['arena4', 'You burned down half my arena and ended my best act. The crowd adored it. Same time next week?']],
    asks: [
      ['How do the duels work?', 'You against somebody of your own strength, in front of everybody. They don’t even have to be awake: you fight the way they fight. Win and the crowd likes you more. Lose and it likes you a little less. It’s fickle, it’s the only thing I have in common with it.'],
      ['What do I get?', 'Laurels. And my quartermaster sells things for laurels that you won’t find anywhere else. I know, because I take a cut.'],
      ['Who pays for all this?', 'A patron, in the royal box. He never comes down and it’s always very warm in there. I don’t ask. That’s the service.']
    ]
  }
]

const q = (zone: ZoneId | 'town', rows: Omit<Quest, 'xp' | 'gold'>[], xp = 0.5): Quest[] => rows.map((quest, i) => ({ xp: i === 3 ? 1 : xp, gold: i === 3 ? 6 : 2, ...quest, ...i === 3 && zone !== 'town' && { stone: zone as ZoneId } }))
export const QUESTS: Quest[] = [
  { id: 'start', title: 'Nine stones', who: 'thorne', level: 1, xp: 0.5, gold: 3, items: [['healthpotion', 3]], ask: 'You came up the hill to look at the stones. Nobody does that any more. I am too old to walk to eight lands. You look as if you’d go anyway, so you may as well go for a reason. Start in the steppe, west of here. Ask for Tamsin, and try not to look like a lion.', steps: [{ do: 'talk', who: 'tamsin', say: 'Find Tamsin in the Golden Steppe' }], to: 'tamsin', thanks: 'Thorne sent you? He still counts those stones, doesn’t he. Here, take these. You look like somebody who’s going to need them.' },
  { id: 'brunna1', title: 'Something of your own', who: 'brunna', level: 2, after: ['steppe1'], xp: 0.5, gold: 2, items: [['whetstone', 1]], ask: 'That thing you’re carrying is older than I am, and it was ugly then. Bring me what it takes from the steppe and we’ll make you something of your own. Feathers and pelts from the beasts, copper from the rocks.', steps: [{ do: 'make', what: 'piece', n: 1, say: 'Make a piece of gear in the forge' }, { do: 'make', what: 'plus', n: 2, say: 'Upgrade your gear twice' }], thanks: 'See? It fits, it holds, and it’s yours. Have a whetstone. Use it when it has to go right.' },
  ...q('steppe', [
    { id: 'steppe1', title: 'Two hundred and six goats', who: 'tamsin', level: 1, after: ['start'], ask: 'I had two hundred and eight yesterday. The ostriches kick them for fun and the jackals wait at the other end. Could you make a bit of noise over there?', steps: [{ do: 'win', beast: 'ostrich', n: 3, say: 'Beat wild ostriches' }, { do: 'win', beast: 'jackal', n: 3, say: 'Beat steppe jackals' }], thanks: 'Two hundred and six, and it stays two hundred and six. I’m putting you on the list of things that aren’t lions.' },
    { id: 'steppe2', title: 'What the grass is for', who: 'tamsin', level: 2, after: ['steppe1'], ask: 'Old Harrow made a smoke from sweetgrass that calmed the whole herd. I know how it goes, my grandmother sang it. I just can’t leave the goats to pick it. And keep your eyes on the ground. That’s where the vipers are.', steps: [{ do: 'bring', item: 'sweetgrass', n: 3, say: 'Bring sweetgrass' }, { do: 'win', beast: 'viper', n: 3, say: 'Beat grass vipers' }], thanks: 'It smells like her kitchen. Half of it is for the herd. The other half is for later. You’ll see.' },
    { id: 'steppe3', title: 'He never stopped calling', who: 'tamsin', level: 4, after: ['steppe2'], ask: 'Harrow was the one who kept this land together. When the sky broke he called every animal to him. Go and look in the ring of stones where he stood. I don’t want you to fight him before you know who he was.', steps: [{ do: 'go', place: 'steppe:sight', say: 'Look at the ring of stones' }, { do: 'win', beast: 'boar', n: 3, say: 'Beat dust boars' }], thanks: 'So he’s in there. In the big one. All those years I was afraid of it, and it was him.' },
    { id: 'steppe4', title: 'Thunder', who: 'tamsin', to: 'thorne', level: 5, after: ['steppe3'], ask: 'I lit the sweetgrass. They’re calm, all but him. You have to make him so tired that he can hear us again. Don’t hate him. And don’t stand in front.', steps: [{ do: 'win', beast: 'thunderhorn', n: 1, say: 'Beat the Thunderhorn' }, { do: 'talk', who: 'thorne', say: 'Tell Thorne on the hill' }], thanks: 'Harrow. Yes. He would have called them all, he couldn’t do otherwise. Look up. No, there: the second stone. You did that.' }
  ]),
  ...q('beach', [
    { id: 'beach1', title: 'Breakfast', who: 'pell', level: 4, after: ['steppe1'], ask: 'I go to my nets, the crabs are in them. I chase the crabs, the gulls have my breakfast. I’m seventy-one. Would you be so kind?', steps: [{ do: 'win', beast: 'crab', n: 3, say: 'Beat shore crabs' }, { do: 'win', beast: 'gull', n: 3, say: 'Beat robber gulls' }], thanks: 'Bread, cheese, and nobody took it. That hasn’t happened since I had hair.' },
    { id: 'beach2', title: 'A light under water', who: 'pell', level: 5, after: ['beach1'], ask: 'Want to look inside the wreck? You need light that doesn’t mind getting wet. The jellyfish have it. They won’t give it, but they won’t hold it against you either.', steps: [{ do: 'win', beast: 'jellyfish', n: 3, say: 'Beat glow jellyfish' }, { do: 'bring', item: 'glowjelly', n: 4, say: 'Bring glow jelly' }], thanks: 'In the jar with it. Look at that. You could read a letter by it, if anybody still wrote.' },
    { id: 'beach3', title: 'The Ninth Hope', who: 'pell', level: 7, after: ['beach2'], ask: 'Take the light down to the old ship and read what’s on the bow. I know what’s on it. I’d like somebody else to know it too. The crew is still there, by the way. They aren’t good company.', steps: [{ do: 'go', place: 'beach:sight', say: 'Read the name on the shipwreck' }, { do: 'win', beast: 'sailor', n: 4, say: 'Beat drowned sailors' }], thanks: 'Maris was my aunt. She taught me to swim. And then half of her ship got legs and walked into the cave.' },
    { id: 'beach4', title: 'Half a ship with legs', who: 'pell', to: 'thorne', level: 8, after: ['beach3'], ask: 'The stone is in the hull, where she hid it. And the hull is on a crab the size of a church. I’d come with you, but then there’d be two of us running.', steps: [{ do: 'win', beast: 'hermit', n: 1, say: 'Beat the Wreck Hermit' }, { do: 'talk', who: 'thorne', say: 'Tell Thorne on the hill' }], thanks: 'Maris held the sea back with a ship and bad language. It’s lit. Three. I need more fingers for this, which is a nice problem.' }
  ]),
  ...q('boreal', [
    { id: 'boreal1', title: 'Short with people', who: 'sylvan', level: 8, after: ['beach1'], ask: 'The small ones feel it first. The foxes have grown thorns and the owls don’t sleep by day. Bring them some peace. In this forest that means you have to win first.', steps: [{ do: 'win', beast: 'bramble', n: 4, say: 'Beat bramble foxes' }, { do: 'win', beast: 'owl', n: 4, say: 'Beat greathorn owls' }], thanks: 'They went to sleep. One of them on my hat. It can stay.' },
    { id: 'boreal2', title: 'Something to close a wound', who: 'sylvan', level: 9, after: ['boreal1'], ask: 'A tree closes its wounds with resin. What is wrong with Elderoak is a wound. I need resin for it, and a piece of antler to spread it with. It is an old recipe. The moose isn’t fond of it.', steps: [{ do: 'bring', item: 'resin', n: 5, say: 'Bring pine resin' }, { do: 'bring', item: 'antler', n: 3, say: 'Bring pieces of antler' }], thanks: 'This will do. Don’t touch your face for the rest of the day.' },
    { id: 'boreal3', title: 'The last game', who: 'sylvan', level: 11, after: ['boreal2'], ask: 'He had a place where he sat with his friends, before. The trees grew around it. Go and see whether anything is left that he might remember. The troll there was his gardener. He takes the job seriously.', steps: [{ do: 'win', beast: 'troll', n: 3, say: 'Beat moss trolls' }, { do: 'go', place: 'boreal:sight', say: 'Find where Elderoak sat with his friends' }], thanks: 'A chess board? With a game on it? Then he was in the middle of something. That is how it always is, isn’t it.' },
    { id: 'boreal4', title: 'You can let go', who: 'sylvan', to: 'thorne', level: 12, after: ['boreal3'], ask: 'Tell him it’s over. He won’t hear you the first time. He won’t hear you until he has no strength left to hold on. I will carry the resin. You carry the rest.', steps: [{ do: 'win', beast: 'elderoak', n: 1, say: 'Beat Elderoak' }, { do: 'talk', who: 'thorne', say: 'Tell Thorne on the hill' }], thanks: 'You found our chess board. It was his move. For fifty years it was his move. Four stones. Excuse me, it’s the wind.' }
  ]),
  ...q('jungle', [
    { id: 'jungle1', title: 'Everything in this jungle', who: 'isolde', level: 12, after: ['boreal1'], ask: 'Chapter two is birds, chapter three is teeth. I have drawings of neither, because they won’t hold still. Could you make them hold still? Gently! Well. Gently-ish.', steps: [{ do: 'win', beast: 'parrot', n: 4, say: 'Beat tropical parrots' }, { do: 'win', beast: 'raptor', n: 4, say: 'Beat moss raptors' }], thanks: 'Marvellous. Look, I got the whole beak. And here it says something very rude, in its own words.' },
    { id: 'jungle2', title: 'The night orchid', who: 'isolde', level: 14, after: ['jungle1'], ask: 'The temple steps are covered in dreams. I mean that literally, it’s the pollen. Night orchid keeps you awake. So does a mantis that looks exactly like one, in its own way.', steps: [{ do: 'bring', item: 'orchid', n: 5, say: 'Bring night orchids' }, { do: 'win', beast: 'mantis', n: 4, say: 'Beat orchid mantises' }], thanks: 'I have been awake since Tuesday! I wrote nine pages about moss. They are the best nine pages about moss.' },
    { id: 'jungle3', title: 'A face in the leaves', who: 'isolde', level: 16, after: ['jungle2'], ask: 'There is a stone head, about the size of a house. I walked past it for a week, I thought it was a hill with an opinion. I think it’s her. Ixa. Would you see what it says underneath?', steps: [{ do: 'go', place: 'jungle:sight', say: 'Read what it says under the stone head' }, { do: 'win', beast: 'python', n: 4, say: 'Beat jade pythons' }], thanks: '“She fed it from her hand.” Oh. So nobody prayed to the serpent at all. They were just glad that she had company.' },
    { id: 'jungle4', title: 'Company', who: 'isolde', to: 'thorne', level: 17, after: ['jungle3'], ask: 'It won’t let anybody near her. It thinks the night of the Sundering is still going on. Somebody has to tell it that it’s morning. I’ll draw. From here. With a telescope.', steps: [{ do: 'win', beast: 'serpent', n: 1, say: 'Beat the Feathered Serpent' }, { do: 'talk', who: 'thorne', say: 'Tell Thorne on the hill' }], thanks: 'Ixa brought that snake to dinner once. In her sleeve. It was this long, and it ate my soup. Five lights. Well, well.' }
  ]),
  ...q('dark', [
    { id: 'dark1', title: 'A quiet round', who: 'mott', level: 17, after: ['jungle1'], ask: 'I go round every night and put them back. By morning they’re up again. The hound digs, and the little lights lead everybody in circles. If you take the lights, I’ll take the spade.', steps: [{ do: 'win', beast: 'wisp', n: 4, say: 'Beat will-o’-the-wisps' }, { do: 'win', beast: 'hound', n: 4, say: 'Beat grave hounds' }], thanks: 'Eleven stayed down. That’s a record. I’ll write it on something.' },
    { id: 'dark2', title: 'Silver and thread', who: 'mott', level: 19, after: ['dark1'], ask: 'Her lantern burns cold. To get near it you need silver, and something to hang the silver on that doesn’t burn or break. The widow makes it. She doesn’t sell it.', steps: [{ do: 'bring', item: 'silver', n: 5, say: 'Bring silver ore' }, { do: 'bring', item: 'silk', n: 4, say: 'Bring widow silk' }], thanks: 'Hang it round your neck, under your shirt. It won’t make you brave. It just makes the light look away for a moment.' },
    { id: 'dark3', title: 'Guardians of the lost grove', who: 'mott', level: 21, after: ['dark2'], ask: 'The stone guardians stood in a circle around the grove, faces outwards. Now their faces are turned in. I’m only a gravedigger, but I know when somebody is lying the wrong way round.', steps: [{ do: 'win', beast: 'golem', n: 3, say: 'Free stone guardians' }, { do: 'go', place: 'dark:sight', say: 'Look inside the ruined chapel' }], thanks: 'Names on every wall, in her handwriting. She wrote down everybody she ever walked home. And then, at the bottom, over and over: Velith’s girl. Velith’s girl.' },
    { id: 'dark4', title: 'Put out the light', who: 'mott', to: 'thorne', level: 22, after: ['dark3'], ask: 'She’s on the lake. She won’t stop until she has found one particular child, and that child has been at rest for fifty years. I dug the grave myself. I never told Orla. It was my first week.', steps: [{ do: 'win', beast: 'ladylantern', n: 1, say: 'Beat Lady Lantern' }, { do: 'talk', who: 'thorne', say: 'Tell Thorne on the hill' }], thanks: 'Velith’s girl. Yes. She was seven. She used to sit on my stone and ask why it was warm. Six. Go on, please. Go on before I change my mind about talking.' }
  ]),
  ...q('desert', [
    { id: 'desert1', title: 'Water rights', who: 'qadira', level: 22, after: ['dark1'], ask: 'This is the last well for nine days. The scorpions hold the left side and the lizards hold the right, and both of them bite. I would like the middle.', steps: [{ do: 'win', beast: 'scorpion', n: 4, say: 'Beat desert scorpions' }, { do: 'win', beast: 'lizard', n: 4, say: 'Beat frill lizards' }], thanks: 'You drink first. That’s the custom. We also have a custom where the guest does the dishes, but you’ve earned a day off.' },
    { id: 'desert2', title: 'The smell of home', who: 'qadira', level: 24, after: ['desert1'], ask: 'In Qasr they burned sage at every door, and the worm never came. My grandmother told me that. She also told me that camels can lie. Both are true. Bring me sage, and some sunglass to burn it in.', steps: [{ do: 'bring', item: 'sage', n: 5, say: 'Bring desert sage' }, { do: 'bring', item: 'sunglass', n: 4, say: 'Bring sunglass' }], thanks: 'There. Close your eyes. That’s what the gate smelled like. I have never been there and I miss it every day.' },
    { id: 'desert3', title: 'Nine towers', who: 'qadira', level: 26, after: ['desert2'], ask: 'There is a hand sticking out of the sand, as big as a house. It points down. Everybody always laughs about it: look, it’s pointing at nothing! Go and see what it’s pointing at.', steps: [{ do: 'win', beast: 'tombguard', n: 4, say: 'Beat tomb guards' }, { do: 'go', place: 'desert:sight', say: 'Look where the statue points' }], thanks: 'Roofs? You saw roofs? With washing on them? He did it, then. He really kept it safe. He just never found out how to give it back.' },
    { id: 'desert4', title: 'Give it back', who: 'qadira', to: 'thorne', level: 27, after: ['desert3'], ask: 'The worm goes round and round above the city, and as long as it goes round the sand stays closed. I have sixty years of questions for the people down there. So if you wouldn’t mind.', steps: [{ do: 'win', beast: 'sandworm', n: 1, say: 'Beat the Ancient Sandworm' }, { do: 'talk', who: 'thorne', say: 'Tell Thorne on the hill' }], thanks: 'A whole city, asleep under a blanket. Qasim never did anything by halves. Seven. You’re going north now, aren’t you. Dress warmly. And be kind to her.' }
  ]),
  ...q('tundra', [
    { id: 'tundra1', title: 'The ones who smell warmth', who: 'lyralei', level: 27, after: ['desert1'], ask: 'They can smell that I’m thawing. The wolves are only hungry. The harpies take it personally. Give me one night without visitors and I’ll tell you something you’ll want to hear.', steps: [{ do: 'win', beast: 'frostwolf', n: 4, say: 'Beat frost fang wolves' }, { do: 'win', beast: 'harpy', n: 4, say: 'Beat snow owl harpies' }], thanks: 'I slept. Actually slept. Then the first thing: it was no accident. Somebody took the warmth out of the stones. It was one of us.' },
    { id: 'tundra2', title: 'A hundred years for this much', who: 'lyralei', level: 29, after: ['tundra1'], ask: 'Lichen for the blood and ice crystal to draw the cold out. I used to have people for this. I used to have a whole palace for this. It was made of ice as well, now that I think of it. I see a pattern.', steps: [{ do: 'bring', item: 'lichen', n: 5, say: 'Bring snow lichen' }, { do: 'bring', item: 'icecrystal', n: 5, say: 'Bring ice crystals' }], thanks: 'It tastes of boots. Good. That means it works. I can turn my head again. I have been looking at that wall for fifty years.' },
    { id: 'tundra3', title: 'Letters in the ice', who: 'lyralei', level: 31, after: ['tundra2'], ask: 'A ship came for me, in the first winter. The ice took it. There must have been a letter on board. I would like to know who still thought of me. Mind the climbers. They mean well. They are just very cold.', steps: [{ do: 'go', place: 'tundra:sight', say: 'Find the letter in the frozen ship' }, { do: 'win', beast: 'wight', n: 4, say: 'Beat frost wights' }], thanks: '“I am sorry. I thought it would only take a little from each of you. V.” That is his hand. Ask me now, and I’ll tell you his name.' },
    { id: 'tundra4', title: 'The only warm thing in the north', who: 'lyralei', to: 'thorne', level: 32, after: ['tundra3'], ask: 'The dragon sleeps on my stone. She isn’t wicked, she is old, and it’s the only warm thing in the north. Wake her. Gently won’t work, I’m sorry. And don’t let her see that you’re sorry.', steps: [{ do: 'win', beast: 'hoarfrost', n: 1, say: 'Beat Hoarfrost' }, { do: 'talk', who: 'thorne', say: 'Ask Thorne about his stone' }], thanks: 'He left mine because I was there. He stood in front of it that night, and we looked at each other, and he couldn’t do it. And I let him walk away. I told everybody I saw nothing. Eight stones. Now you know who owes you the ninth.' }
  ]),
  ...q('arena', [
    { id: 'arena1', title: 'The morning programme', who: 'cassia', level: 32, after: ['tundra1'], ask: 'You want to speak to the patron. Everybody wants to speak to the patron. Nobody sees him before the crowd knows their name. Start at the bottom, dear. Scissor and Thraex are free this morning.', steps: [{ do: 'win', beast: 'scissor', n: 4, say: 'Beat Scissor' }, { do: 'win', beast: 'thraex', n: 4, say: 'Beat Thraex' }], thanks: 'They’re asking who you are! I told them you’re a prince who was raised by otters. Don’t correct it, it sells.' },
    { id: 'arena2', title: 'Dressed for the occasion', who: 'cassia', level: 34, after: ['arena1'], ask: 'You can’t stand in front of forty thousand people in that. Red silk, and a few laurels for your hair. Take the silk from Retiarius. He has better taste than he deserves.', steps: [{ do: 'bring', item: 'laurel', n: 5, say: 'Bring laurel leaves' }, { do: 'bring', item: 'redsilk', n: 5, say: 'Bring red silk' }], thanks: 'Now that’s an entrance. Do you notice how warm it gets when they cheer? And how cold right after? I used to think that was just me.' },
    { id: 'arena3', title: 'Under the sand', who: 'cassia', level: 37, after: ['arena2'], ask: 'All right. I went to look. There are pipes under the arena floor, and it’s the shouting that goes through them. It goes up to his box. I don’t know how you put shouting into a pipe, and I don’t like that I know it now. Look for yourself. Secutor guards the stairs.', steps: [{ do: 'win', beast: 'secutor', n: 4, say: 'Beat Secutor' }, { do: 'go', place: 'arena:sight', say: 'Look under the arena' }], thanks: 'A child’s bed? And he keeps it warm? With us? Oh, that poor, stupid man. Open the gate. I’ll say it’s part of the show.' },
    { id: 'arena4', title: 'The Ninth', who: 'cassia', to: 'thorne', level: 39, after: ['arena3'], ask: 'He’s coming down. He has never come down before. I’ve put you last on the programme, and for the first time in my life I don’t know how it ends.', steps: [{ do: 'win', beast: 'velith', n: 1, say: 'Beat Velith of the Flames' }, { do: 'talk', who: 'thorne', say: 'Go up the hill once more' }], thanks: 'Is he at rest? With her? Good. Good. Then I can put this down as well. I was never much of a Ninth, I was only the one who stayed. This one was warm when I came up here tonight, and it wasn’t because of me. Put your hand on it. There. Now it takes all day, every day, but between us: most of it is walking around and talking to people. You’ve been doing it for months.', items: [['laurels', 100]] }
  ]),
  // Beside the road
  { id: 'friend1', title: 'Made a friend', who: 'tamsin', level: 2, after: ['steppe1'], xp: 0.4, gold: 2, items: [['honeycake', 2]], ask: 'You don’t have to fight them for ever, you know. If you keep coming back and you’re fair about it, they start to like you. It took me a year with my dog. He’s a jackal. Don’t tell him.', steps: [{ do: 'tame', n: 1, say: 'Win the trust of a creature' }], thanks: 'I knew you could. Give it a honey cake. Give it two, and it’ll never leave you alone again.' },
  { id: 'sing1', title: 'Windows open', who: 'pell', level: 8, after: ['beach2'], xp: 0.6, gold: 3, items: [['lure', 1]], ask: 'If you ever hear her. I’m not asking anything. But if you do, would you tell me what it’s about? We’ve been guessing for thirty years.', steps: [{ do: 'win', beast: 'mermaid', n: 1, say: 'Hear the Tide Singer out' }], thanks: 'A shopping list? She sings a shopping list? No. No, I won’t tell the others. Let them have it.' },
  { id: 'lynx1', title: 'It wanted to be seen', who: 'sylvan', level: 12, after: ['boreal2'], xp: 0.6, gold: 3, items: [['honeycake', 2]], ask: 'There is a silver one. I have lived here for two hundred years and I have seen her three times. I would like to hear that she is well.', steps: [{ do: 'win', beast: 'lynx', n: 1, say: 'Meet the Silver Lynx' }], thanks: 'And she let you go? Then you’re all right. She is a better judge than I am.' },
  { id: 'jaguar1', title: 'The last page', who: 'isolde', level: 17, after: ['jungle2'], xp: 0.6, gold: 3, items: [['whetstone', 1]], ask: 'I leave one page empty for what I haven’t seen. It’s about forty pages by now. But there is one I’m sure of: every evening something looks at my tent, and it isn’t looking at the tent.', steps: [{ do: 'win', beast: 'jaguar', n: 1, say: 'Find the Night Jaguar' }], thanks: 'Black? All black? With spots that you only see when it’s too late? I’ll need more ink.' },
  { id: 'moth1', title: 'Something nice for a change', who: 'mott', level: 21, after: ['dark2'], xp: 0.6, gold: 3, items: [['lure', 1]], ask: 'There’s one thing here that isn’t dead, sad or hungry. It comes to my candle, some nights. I’d like to know that it’s real. I’m alone a lot.', steps: [{ do: 'win', beast: 'moth', n: 1, say: 'Follow the Moon Moth' }], thanks: 'It is real. Well. That’s the best news I’ve had at work.' },
  { id: 'phoenix1', title: 'The camels can lie', who: 'qadira', level: 26, after: ['desert2'], xp: 0.6, gold: 3, items: [['whetstone', 1]], ask: 'One of my camels says it has seen a burning bird. The others say it’s making that up. I want this settled, they haven’t spoken for a week.', steps: [{ do: 'win', beast: 'phoenix', n: 1, say: 'Find the Phoenix' }], thanks: 'So it told the truth. Now I have to apologise to a camel. You have no idea what that costs.' },
  { id: 'fox1', title: 'What the sky dances with', who: 'lyralei', level: 31, after: ['tundra2'], xp: 0.6, gold: 3, items: [['honeycake', 3]], ask: 'When I was young the northern lights had a tail. I thought I had dreamt it. Would you look? I have a very good view here, but only of the one wall.', steps: [{ do: 'win', beast: 'aurorafox', n: 1, say: 'Find the Aurora Fox' }], thanks: 'Seven tails? I had counted six. But I was five. I was a very precise child.' },
  { id: 'murmillo1', title: 'By name', who: 'cassia', level: 37, after: ['arena2'], xp: 0.7, gold: 5, items: [['laurels', 40]], ask: 'The Murmillo has never lost. It’s becoming a problem, people only bet on one side. He comes when the crowd calls him. Make them call.', steps: [{ do: 'win', beast: 'murmillo', n: 1, say: 'Beat the Murmillo' }], thanks: 'You should have heard them. First nothing at all, and then everything. He shook my hand afterwards. He asked whether he could go home now. I said yes.' }
]
const byId = new Map(QUESTS.map(quest => [quest.id, quest])), folks = new Map(FOLK.map(one => [one.id, one]))
export const questOf = (id: string) => byId.get(id)
export const folkOf = (id: string) => folks.get(id)
/** What stands in the places you can look at, and in the nine stones */
export const SIGHTS: Record<string, { title: string; text: string }> = {
  'steppe:sight': { title: 'The ring of stones', text: 'The grass inside the ring has been trampled flat for fifty years, always in the same circle. In the middle lies a shepherd’s crook. Somebody cut words into it, for himself: “Call until they all are here. Then stop.” The last word has been rubbed away.' },
  'beach:sight': { title: 'The shipwreck', text: 'You hold up the jar of light. On the bow it says “Ninth Hope”, and under it, in smaller letters, painted by a child: “and Pell”. The back half of the ship is missing. It was not broken off. It was worn, like a coat.' },
  'boreal:sight': { title: 'The last game', text: 'A table of stone with roots grown around it. On it stands a game of chess. White can win in two moves. On the black side, in the moss, is a dent where somebody rested his elbow for a very long time, thinking about how to say so.' },
  'jungle:sight': { title: 'The stone head', text: 'It isn’t a goddess. She has a scar through one eyebrow and she looks as if she’s about to laugh. Under the chin somebody carved: “Ixa. She fed it from her hand.” There is a bowl in front of it. The bowl is clean.' },
  'dark:sight': { title: 'The chapel', text: 'Names, from the floor to the roof, thousands of them, each with a date and a small drawn lantern. On the last wall the handwriting changes. One line, a hundred times: “Velith’s girl. Not found. Look again.”' },
  'desert:sight': { title: 'The hand in the sand', text: 'You lie down where the finger points, and you look along it. The sand there is glass. Deep under it are roofs, and streets, and a lamp in a window. On one of the roofs hangs the washing. It hasn’t moved in fifty years, and it’s still clean.' },
  'tundra:sight': { title: 'The frozen ship', text: 'In the captain’s cabin everything stands ready for a guest: a fur, two cups, a letter. The letter says that somebody is sorry. It is signed with one letter, and the paper is scorched where he held it.' },
  'arena:sight': { title: 'Under the arena', text: 'The pipes are as thick as your arm and they hum when the crowd cheers. They all come together in one small room. There’s a bed in it, a doll, a lamp with a paper moon. The bed is warm. It is empty, and somebody makes it every morning.' }
}
