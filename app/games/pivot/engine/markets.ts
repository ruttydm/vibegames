export const MARKETS = [
  'pizza', 'cats', 'robots', 'space', 'coffee', 'dating', 'crypto', 'weddings', 'drones',
  'music', 'dinosaurs', 'grandmas', 'toilets', 'sushi', 'ghosts', 'volcanos', 'icecream', 'beach',
] as const

export type MarketId = (typeof MARKETS)[number]

export const marketName = (id: MarketId) => (id === 'icecream' ? 'ICE CREAM' : id.toUpperCase())

/** Row i holds the startup you get by merging MARKETS[i] with each later market, in order. */
const MASHUPS: string[][] = [
  /* pizza */ ['Purrperoni', 'Dough Bot', 'Orbital Crust', 'Espresso Crust', 'Slice to Meet You', 'Pizza Coin', 'Holy Matri-mozza', 'Pie in the Sky', 'Slice Girls', 'Pizzasaurus', 'Nonna.ai', 'Slice & Flush', 'Tuna Calzone', 'Boo-zza', 'Lava Crust', 'Cold Slice', 'Sandy Crust'],
  /* cats */ ['Robo Meow', 'Cats in Orbit', 'Cat Cafe Pro', 'Purrfect Match', 'Meow Coin', 'I Do, Mew', 'Air Cats', 'Meowzart', 'Catosaurus', 'Cat Lady Cloud', 'Litter as a Service', 'Catnigiri', 'Polter-cats', 'Hot Paws', 'Cat Sundae', 'Giant Sandbox'],
  /* robots */ ['Mars Mechanics', 'Bot Brew', 'Love Bytes', 'Bot Coin', 'Robo Groom', 'Skynet Lite', 'Daft Pumps', 'Mecha Rex', 'Grandma 2.0', 'Smart Throne', 'Roll-bot', 'Ghost in the Shell Co', 'Lava Bots', 'Scoop-bot', 'Tan Machines'],
  /* space */ ['Starbrews', 'Space Dates', 'To the Moon', 'Marry Me on Mars', 'Really High Drones', 'Rocket Man Inc', 'Asteroid Insurance', 'Granny Gravity', 'Zero-G Flush', 'Sushi Saturn', 'Space Spooks', 'Magma Mars', 'Milky Whey', 'Moon Beach'],
  /* coffee */ ['Hot Date', 'Proof of Coffee', 'I Brew', 'Air Espresso', 'Decaf Punk', 'Brontosau-roast', 'Nana Nespresso', 'Express-o Lane', 'Raw Roast', 'Boo Brew', 'Extra Hot Roast', 'Affogato.io', 'Sandy Latte'],
  /* dating */ ['Rug Pull Romance', 'Speed Marriage', 'Love from Above', 'Duet Me', 'Dino Dates', 'Matched by Nana', 'Flush Crush', 'Plenty of Raw Fish', 'Ghosted', 'Too Hot to Date', 'Sweet Hearts', 'Tan & Tinder'],
  /* crypto */ ['Token of Love', 'Air Drop', 'Block Rockers', 'Extinct Coin', 'Nana Coin', 'Liquid Assets', 'Raw Tokens', 'Dead Coin', 'Hot Wallet', 'Cold Wallet', 'Sand Dollar'],
  /* weddings */ ['Drone of Honor', 'First Dance AI', 'Jurassic Spark', 'Grandma of the Bride', 'Something Blue', 'Raw Vows', 'Till Death & After', 'Eruption of Love', 'Just Melted', 'Sand & Ring'],
  /* drones */ ['Drone Bass', 'Ptero-drone-tyl', 'Granny Cam', 'Air Freshener', 'Flying Fish', 'Air Boo & Boo', 'Lava Drop', 'Air Cone', 'Shark Spotter'],
  /* music */ ['Jurassic Spotify', 'Nana Banana Band', 'Flush Mob', 'Sushi Shuffle', 'Boo-tooth Speaker', 'Lava Jams', 'Ice Ice Maybe', 'Surf Rock Cloud'],
  /* dinosaurs */ ['Old & Older', 'T-Flush', 'Sushi Rex', 'Extinct Chat', 'Too Soon Tours', 'Ice Age Scoops', 'Jurassic Shark'],
  /* grandmas */ ['Golden Throne', 'Nana Nigiri', 'Gone Gran', 'Hot Nana', 'Grandma Scoops', 'Bingo Beach'],
  /* toilets */ ['Bad Sushi', 'Haunted Loo', 'Code Brown', 'Brain Freeze Flush', 'Porta Party'],
  /* sushi */ ['Spirit Roll', 'Lava Roll', 'Wasabi Swirl', 'Fresh-ish Catch'],
  /* ghosts */ ['Dead Hot', 'I Scream', 'Haunted Hammock'],
  /* volcanos */ ['Hot Fudge Inc', 'Lava Lounge'],
  /* icecream */ ['Sand Sundae'],
]

export function mashup(a: MarketId, b: MarketId): string {
  const [i, j] = [MARKETS.indexOf(a), MARKETS.indexOf(b)].sort((x, y) => x - y) as [number, number]
  return MASHUPS[i]![j - i - 1]!
}
