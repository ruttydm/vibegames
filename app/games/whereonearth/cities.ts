/**
 * The cities that have a plan in server/assets/whereonearth/cities, for the server only: a plan travels without its name.
 * A line: file | name | country | how many people know it, from 1 to 5 | what the plan has most of: sea, river, both, canal or land | a fact | article | words in it
 */
export interface City { key: string; name: string; iso: string; fame: number; water: string; fact: string; source: string; check: string }

const LINES = `
amsterdam|Amsterdam|NL|1|canal|The canals lie in half circles around the old harbour. They were dug in the 17th century.|Canals of Amsterdam|17th century
paris|Paris|FR|1|river|The districts are numbered in a spiral from the middle, like the house of a snail.|Arrondissements of Paris|spiral
venice|Venice|IT|1|canal|More than a hundred small islands, and you see it at once: it has the form of a fish.|Venice|1[12]\\d small islands
newyork|New York|US|1|both|The streets of Manhattan were drawn with a ruler in 1811, before most of them existed.|Commissioners' Plan of 1811|1811
barcelona|Barcelona|ES|1|sea|Every block in the new part has its corners cut off, so that trams could turn.|Eixample|(chamfered|octagonal)
rio|Rio de Janeiro|BR|1|sea|The name means January River. There is no river: it is a bay, found in January.|Guanabara Bay|January
istanbul|Istanbul|TR|1|both|The water in the middle is the border between Europe and Asia.|Bosporus|Asia
brasilia|Brasília|BR|3|both|From above it looks like an airplane, or a bird. It was built in less than four years.|Brasília|(airplane|bird)
budapest|Budapest|HU|2|river|Buda lies on one side of the Danube and Pest on the other. In 1873 they became one.|Budapest|1873
london|London|GB|1|river|Follow the big bend: that is the Thames. The oldest underground in the world runs beneath it.|London Underground|world's first underground
rome|Rome|IT|1|river|The small country inside it, Vatican City, lies just left of the river.|Vatican City|Tiber
sanfrancisco|San Francisco|US|2|sea|The long green strip is Golden Gate Park. It is bigger than Central Park.|Golden Gate Park|Central Park
sydney|Sydney|AU|2|sea|Its harbour is a valley where the sea came in, and that is why it has so many arms.|Port Jackson|drowned
tokyo|Tokyo|JP|2|both|Until 1868 it was called Edo.|Tokyo|Edo
moscow|Moscow|RU|2|river|The big roads lie in rings around the Kremlin.|Moscow|ring
berlin|Berlin|DE|2|river|Until 1989 a wall ran through this city. All around the west it was 155 kilometres long.|Berlin Wall|155
vienna|Vienna|AT|2|river|The round street in the middle stands where the city wall was.|Vienna Ring Road|wall
prague|Prague|CZ|2|river|People have walked over the Charles Bridge since about 1400.|Charles Bridge|1357
petersburg|Saint Petersburg|RU|3|both|Peter the Great began it in 1703, in a swamp.|Saint Petersburg|1703
copenhagen|Copenhagen|DK|3|sea|The name means “merchants’ harbour”.|Copenhagen|merchants
stockholm|Stockholm|SE|3|both|The city lies on fourteen islands.|Stockholm|fourteen islands
lisbon|Lisbon|PT|2|both|In 1755 an earthquake, a wave and a fire destroyed most of it. The straight streets by the water came after that.|1755 Lisbon earthquake|tsunami
singapore|Singapore|SG|3|sea|A quarter of the country was sea before. They made the land themselves.|Land reclamation in Singapore|25%
hongkong|Hong Kong|CN|2|sea|No city has more skyscrapers.|Hong Kong|skyscrapers
dubai|Dubai|AE|1|sea|That palm in the sea was made of sand from the bottom of the sea.|Palm Jumeirah|sand
cairo|Cairo|EG|2|river|The islands in the Nile are the quietest places in the largest city of the Arab world.|Cairo|largest city .*Arab world
capetown|Cape Town|ZA|2|sea|The big empty piece in the middle is Table Mountain.|Table Mountain|Cape Town
washington|Washington, D.C.|US|2|river|Streets like a grid, avenues like a star. A Frenchman drew it in 1791.|L'Enfant Plan|1791
chicago|Chicago|US|2|sea|That is not the sea but a lake. And the river runs backwards since 1900, because people made it.|Chicago River|revers
neworleans|New Orleans|US|3|river|They call it the Crescent City, after the bend in the Mississippi.|New Orleans|Crescent City
vancouver|Vancouver|CA|3|sea|The green tip is Stanley Park, a forest in the middle of the city.|Stanley Park|forest
geneva|Geneva|CH|3|both|The Rhône flows into the lake at one end, and leaves it here.|Rhône|Geneva
bern|Bern|CH|4|river|The old town lies in a loop of the river Aare, with water on three sides.|Bern|Aare
bruges|Bruges|BE|4|canal|It still has the form of an egg, because the canals follow the old walls.|Bruges|canals
antwerp|Antwerp|BE|3|river|The docks at the top are the start of the second largest port in Europe.|Port of Antwerp|second-largest
seoul|Seoul|KR|3|river|The Han runs through the middle, and is about a kilometre wide here.|Han River (Korea)|kilomet
bangkok|Bangkok|TH|3|canal|It had so many canals that sailors called it the Venice of the East.|Bangkok|Venice of the East
buenosaires|Buenos Aires|AR|3|sea|One of its streets is among the widest in the world: 9 de Julio, 140 metres across.|9 de Julio Avenue|widest
canberra|Canberra|AU|4|land|Two architects from Chicago won a contest in 1912, and drew it with circles and triangles.|Canberra|Chicago
milan|Milan|IT|3|land|Two rings of streets show where its walls stood.|Walls of Milan|walls
newdelhi|New Delhi|IN|4|land|The British built this capital with six-sided roads, and finished it in 1931.|New Delhi|1931
beijing|Beijing|CN|3|land|Rings around the Forbidden City, and everything straight from north to south.|Beijing|Forbidden City
kyoto|Kyoto|JP|4|river|The straight streets were drawn in the year 794, after a Chinese example.|Heian-kyō|794
mumbai|Mumbai|IN|3|sea|Once these were seven islands. People filled up the sea in between.|Seven Islands of Bombay|seven islands
havana|Havana|CU|3|sea|The harbour is like a bottle: a narrow neck, and then it opens.|Havana|harbor
porto|Porto|PT|4|both|Portugal is named after this city.|Porto|name
rotterdam|Rotterdam|NL|3|river|The largest port of Europe begins here, and runs for 40 kilometres to the sea.|Port of Rotterdam|largest seaport in Europe
bordeaux|Bordeaux|FR|4|river|They call it the Port of the Moon, after the bend in the river.|Bordeaux|Port of the Moon
madrid|Madrid|ES|2|land|One of the highest capitals of Europe, about 650 metres up.|Madrid|6\\d\\d m
`
export const CITIES: City[] = LINES.trim().split('\n').map((line) => {
  const [key, name, iso, fame, water, fact, source, ...check] = line.split('|')
  return { key: key!, name: name!, iso: iso!, fame: Number(fame), water: water!, fact: fact!, source: source!, check: check.join('|') }
})
