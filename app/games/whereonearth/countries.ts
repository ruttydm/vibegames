/**
 * Every country in the game, for the server only: a screen must never get this list, because it has the answers.
 * The countries are the 193 members of the United Nations and its two observers. A name is the short one that the UN uses, or the everyday English one.
 *
 * A line: code | name | part of the world | how many people know it, from 1 (everybody) to 5 | capital | a fact | where to look it up on
 * English Wikipedia | words that are in that article. `bun scripts/whereonearth/facts.ts` reads the articles and checks those words.
 */
export type Part = 'europe' | 'africa' | 'asia' | 'america'
export const PARTS: Part[] = ['europe', 'africa', 'asia', 'america']
export interface Country { iso: string; name: string; part: Part; fame: number; capital: string; fact: string; source: string; check: string }

const LINES = `
AF|Afghanistan|asia|3|Kabul|Kabul is one of the old ones: people have lived there for more than 3,500 years.|Kabul|3,500 years
AL|Albania|europe|3|Tirana|Albanians call it Shqipëria, which many read as “land of the eagles”. There is one on the flag, with two heads.|Albania|land of the eagles
DZ|Algeria|africa|3|Algiers|The largest country in Africa. More than four fifths of it is desert.|Algeria|largest (country|nation) in Africa
AD|Andorra|europe|4|Andorra la Vella|It has two princes, and one of them is the president of France.|Andorra|president of France
AO|Angola|africa|3|Luanda|Luanda is the biggest capital where people speak Portuguese. Lisbon is a lot smaller.|Luanda|most populous Portuguese-speaking national capital
AG|Antigua and Barbuda|america|5|St. John’s|People here say they have 365 beaches, one for every day of the year.|Tourism in Antigua and Barbuda|365 beaches
AR|Argentina|america|1|Buenos Aires|The name comes from argentum, the Latin word for silver.|Argentina|argentum
AM|Armenia|asia|4|Yerevan|It was the first country to make Christianity its official religion, around the year 301.|Armenia|first state in the world to adopt Christianity
AU|Australia|asia|1|Canberra|Sydney and Melbourne both wanted to be the capital. So they built Canberra, in between.|Canberra|compromise between Sydney and Melbourne
AT|Austria|europe|2|Vienna|The oldest zoo in the world that is still open is in Vienna. It started in 1752.|Tiergarten Schönbrunn|oldest zoo still in operation
AZ|Azerbaijan|asia|4|Baku|Almost half of all the mud volcanoes on Earth are here.|Azerbaijan|mud volcanoes
BS|Bahamas|america|4|Nassau|On these islands Columbus first set foot in the Americas, in 1492.|The Bahamas|1492
BH|Bahrain|asia|4|Manama|The name is Arabic for “two seas”.|Bahrain|two seas
BD|Bangladesh|asia|3|Dhaka|It lies in the largest river delta in the world, where the Ganges meets the sea.|Ganges Delta|largest river delta
BB|Barbados|america|4|Bridgetown|On 30 November 2021 the Queen made way here for a president.|Barbados|30 November 2021
BY|Belarus|europe|3|Minsk|About two fifths of the country is forest.|Belarus|40% of Belarus is covered by forests
BE|Belgium|europe|2|Brussels|The saxophone is named after a Belgian: Adolphe Sax, born in Dinant.|Adolphe Sax|Dinant
BZ|Belize|america|4|Belmopan|The only country in Central America where English is the official language.|Belize|only Central American country where English is the official language
BJ|Benin|africa|4|Porto-Novo|Until 1975 it was called Dahomey, after an old kingdom.|Benin|Dahomey
BT|Bhutan|asia|4|Thimphu|It measures how happy people are, and calls that Gross National Happiness.|Bhutan|Gross National Happiness
BO|Bolivia|america|3|La Paz|It has no coast, and it does have a navy. That sails on Lake Titicaca.|Bolivian Navy|Lake Titicaca
BA|Bosnia and Herzegovina|europe|3|Sarajevo|Named after a river, the Bosna, and a duke. Herzegovina means the land of the herzog.|Bosnia and Herzegovina|herzog
BW|Botswana|africa|3|Gaborone|More elephants live here than in any other country.|Wildlife of Botswana|(largest|most|highest)[^.]{0,60} elephant
BR|Brazil|america|1|Brasília|It touches every country in South America except Chile and Ecuador.|Brazil|except Ecuador and Chile
BN|Brunei|asia|4|Bandar Seri Begawan|A small country in two pieces. To walk from one to the other you go through Malaysia.|Brunei|Limbang
BG|Bulgaria|europe|3|Sofia|The oldest gold jewels in the world were found here, in graves near Varna.|Varna Necropolis|oldest gold
BF|Burkina Faso|africa|4|Ouagadougou|The name means something like “land of honest people”.|Burkina Faso|honest
BI|Burundi|africa|4|Gitega|In 2019 the capital moved from Bujumbura, on the lake, to Gitega, in the middle.|Gitega|Bujumbura
CV|Cabo Verde|africa|5|Praia|Nobody lived on these islands until Portuguese sailors came in the 15th century.|Cape Verde|uninhabited until the 15th century
KH|Cambodia|asia|4|Phnom Penh|Angkor Wat is on the flag. It is the largest religious building in the world.|Angkor Wat|largest religious
CM|Cameroon|africa|3|Yaoundé|Named after shrimps: Portuguese sailors called a river here Rio dos Camarões.|Cameroon|Rio dos Camarões
CA|Canada|america|1|Ottawa|No country has a longer coast.|Canada|longest coastline
CF|Central African Republic|africa|4|Bangui|Named after the place where it lies: right in the middle of Africa.|Central African Republic|landlocked country in Central Africa
TD|Chad|africa|4|N’Djamena|Named after Lake Chad, and “chad” itself means lake. So that is Lake Lake.|Chad|Lake Chad
CL|Chile|america|2|Santiago|Very long and very thin: more than 4,000 kilometres from top to bottom, and about 177 from side to side.|Chile|177
CN|China|asia|1|Beijing|It is wide enough for five time zones, and uses only one.|Time in China|five
CO|Colombia|america|2|Bogotá|The only country in South America with a beach on the Pacific and on the Caribbean.|Colombia|Pacific
KM|Comoros|africa|5|Moroni|The name comes from the Arabic word for moon.|Comoros|moon
CG|Congo|africa|4|Brazzaville|Two capitals look at each other across the river here: Brazzaville and Kinshasa.|Brazzaville|Kinshasa
CD|DR Congo|africa|3|Kinshasa|The Congo is the deepest river in the world, more than 200 metres in places.|Congo River|deepest
CR|Costa Rica|america|3|San José|It did away with its army in 1948, for good.|Costa Rica|1948
CI|Côte d’Ivoire|africa|3|Yamoussoukro|There is a good chance that your chocolate began here: no country grows more cocoa.|Ivory Coast|cocoa
HR|Croatia|europe|3|Zagreb|The necktie comes from here. “Cravat” is another way to say Croat.|Cravat (early)|Croat
CU|Cuba|america|2|Havana|The largest island in the Caribbean.|Cuba|largest (country|island)
CY|Cyprus|europe|3|Nicosia|The flag has a map of the island on it, in the colour of copper.|Flag of Cyprus|map on the flag is a copper-orange
CZ|Czechia|europe|3|Prague|Nobody drinks more beer per person than the Czechs.|Beer in the Czech Republic|highest
DK|Denmark|europe|2|Copenhagen|The Danish flag is the oldest in the world that a country still uses.|Flag of Denmark|oldest continuously used
DJ|Djibouti|africa|4|Djibouti|Lake Assal is the lowest place in Africa, 155 metres below the sea.|Lake Assal (Djibouti)|lowest point
DM|Dominica|america|5|Roseau|There is a parrot on the flag, and it is partly purple. Hardly any country has purple in its flag.|Flag of Dominica|purple
DO|Dominican Republic|america|3|Santo Domingo|Look closely at the flag: in the middle lies an open Bible.|Flag of the Dominican Republic|Bible
EC|Ecuador|america|3|Quito|The name is simply Spanish for the equator, which runs right through it.|Ecuador|equator
EG|Egypt|africa|1|Cairo|Nearly everybody lives along the Nile. The rest is desert.|Egypt|banks of the Nile
SV|El Salvador|america|4|San Salvador|The only country in Central America without a coast on the Caribbean.|El Salvador|Caribbean
GQ|Equatorial Guinea|africa|5|Malabo|The only country in Africa where Spanish is an official language.|Equatorial Guinea|Spanish
ER|Eritrea|africa|4|Asmara|Named after the Red Sea: erythros is Greek for red.|Eritrea|Red Sea
EE|Estonia|europe|3|Tallinn|A small country with more than 2,000 islands.|Estonia|2,\\d+ (other )?islands
SZ|Eswatini|africa|4|Mbabane|Until 2018 it was called Swaziland.|Eswatini|Swaziland
ET|Ethiopia|africa|3|Addis Ababa|The year has thirteen months here, and runs seven or eight years behind.|Ethiopian calendar|(thirteen|13) months
FJ|Fiji|asia|3|Suva|Its first Olympic medal ever was a golden one: rugby sevens, 2016.|Fiji at the Olympics|rugby sevens
FI|Finland|europe|2|Helsinki|It has more than 160,000 lakes.|Finland|1[68]\\d,000
FR|France|europe|1|Paris|Its longest border is not in Europe. It is with Brazil, in French Guiana.|Brazil–France border|longest
GA|Gabon|africa|4|Libreville|Almost nine tenths of the country is rainforest.|Gabon|forest
GM|Gambia|africa|4|Banjul|The country is not much more than the two banks of one river, with Senegal all around.|The Gambia|surrounds its inland frontiers completely
GE|Georgia|asia|4|Tbilisi|People have made wine here for 8,000 years, in clay jars under the ground.|Georgian wine|at least 8000 years
DE|Germany|europe|1|Berlin|It has nine neighbours. In Europe only Russia has more.|Geography of Germany|nine
GH|Ghana|africa|3|Accra|Lake Volta was made by people, and no lake made by people covers more land.|Lake Volta|largest artificial reservoir
GR|Greece|europe|2|Athens|Thousands of islands, and people live on only 227 of them.|Greece|227
GD|Grenada|america|5|St. George’s|They call it the Spice Island. There is a nutmeg on the flag.|Grenada|nutmeg
GT|Guatemala|america|3|Guatemala City|The name means “place of many trees”.|Guatemala|many trees
GN|Guinea|africa|4|Conakry|A lot of aluminium begins here: no country has more bauxite in the ground.|Guinea|bauxite
GW|Guinea-Bissau|africa|5|Bissau|It put its capital in its name, because there already was a Guinea next door.|Guinea-Bissau|confusion with Guinea
GY|Guyana|america|4|Georgetown|The only country in South America where English is the official language.|Guyana|English (is|as) the official language
HT|Haiti|america|3|Port-au-Prince|People who were slaves here freed themselves, and in 1804 it became a country.|Haiti|1804
HN|Honduras|america|3|Tegucigalpa|The name is Spanish for “depths”, probably after the deep water off its coast.|Honduras|depths
HU|Hungary|europe|3|Budapest|The Rubik’s cube was invented here, in 1974.|Rubik's Cube|1974
IS|Iceland|europe|2|Reykjavík|Its parliament began in the year 930, in the open air.|Althing|930
IN|India|asia|1|New Delhi|Chess grew out of an old Indian game with elephants and chariots, chaturanga.|Chaturanga|chess
ID|Indonesia|asia|2|Jakarta|It has more than 17,000 islands.|Indonesia|17,000 islands
IR|Iran|asia|2|Tehran|Until 1935 the rest of the world called it Persia.|Name of Iran|1935
IQ|Iraq|asia|2|Baghdad|The oldest writing in the world was found here, in clay.|Iraq|writing
IE|Ireland|europe|2|Dublin|Its emblem is a harp. No other country has chosen a musical instrument.|Coat of arms of Ireland|harp
IL|Israel|asia|2||In the Dead Sea you float by yourself: it is almost ten times as salty as the ocean.|Dead Sea|times as salty as the ocean
IT|Italy|europe|1|Rome|There are two whole countries inside it: San Marino and Vatican City.|Italy|are enclaves within Italy
JM|Jamaica|america|3|Kingston|No snow, but a bobsleigh team. It first went to the Winter Olympics in 1988.|Jamaica national bobsleigh team|1988
JP|Japan|asia|1|Tokyo|In 2023 it counted its islands again. There were twice as many as it thought: 14,125.|Japan|14,125
JO|Jordan|asia|3|Amman|The old city of Petra is cut out of pink rock.|Petra|rose
KZ|Kazakhstan|asia|3|Astana|The largest country in the world without an ocean.|Kazakhstan|largest landlocked
KE|Kenya|africa|2|Nairobi|The country is named after a mountain: Mount Kenya.|Kenya|Mount Kenya
KI|Kiribati|asia|5|Tarawa|It lies in all four halves of the Earth at once: north, south, east and west.|Kiribati|eastern and western hemispheres, as well as the northern and southern
KP|North Korea|asia|2|Pyongyang|One of the largest stadiums in the world stands in its capital, with room for more than 100,000 people.|Rungrado 1st of May Stadium|11\\d,000
KR|South Korea|asia|2|Seoul|Its alphabet was made by a king. Sejong finished it in 1443.|Hangul|1443
KW|Kuwait|asia|3|Kuwait City|No money in the world is worth more than one Kuwaiti dinar.|Kuwaiti dinar|highest-valued
KG|Kyrgyzstan|asia|4|Bishkek|In the sun on its flag you look up, through the roof of a yurt.|Flag of Kyrgyzstan|yurt
LA|Laos|asia|4|Vientiane|The only country in Southeast Asia without a sea.|Laos|only landlocked country in Southeast Asia
LV|Latvia|europe|3|Riga|More than half of the country is forest.|Latvia|forest
LB|Lebanon|asia|3|Beirut|The tree on the flag is a cedar. They used to cover its mountains.|Lebanon|cedar
LS|Lesotho|africa|4|Maseru|The highest lowest point of all countries: nowhere are you less than 1,400 metres up.|Lesotho|1,400
LR|Liberia|africa|4|Monrovia|Its capital is named after an American president, James Monroe.|Monrovia|James Monroe
LY|Libya|africa|3|Tripoli|From 1977 to 2011 its flag was green. Just green, with nothing on it.|Flag of Libya|green
LI|Liechtenstein|europe|4|Vaduz|No sea, and no neighbour with a sea. Only one other country has that.|Liechtenstein|doubly landlocked
LT|Lithuania|europe|3|Vilnius|It was the last country in Europe to become Christian, in 1387.|Christianization of Lithuania|1387
LU|Luxembourg|europe|3|Luxembourg|The only grand duchy that is left in the world.|Luxembourg|only (remaining )?(sovereign )?grand duchy
MG|Madagascar|africa|2|Antananarivo|Lemurs live in the wild on this island, and nowhere else.|Lemur|endemic to the island of Madagascar
MW|Malawi|africa|4|Lilongwe|More kinds of fish live in Lake Malawi than in any other lake.|Lake Malawi|more species of fish than any other lake
MY|Malaysia|asia|3|Kuala Lumpur|A country in two halves, with the South China Sea in between.|Malaysia|South China Sea
MV|Maldives|asia|4|Malé|The flattest and lowest country: on average 1.5 metres above the sea.|Maldives|1.5 met
ML|Mali|africa|4|Bamako|The great mosque of Djenné is made of mud, and no building of mud is bigger.|Great Mosque of Djenné|largest (mud|adobe)
MT|Malta|europe|3|Valletta|Its temples are older than the pyramids.|Ġgantija|older than the pyramids
MH|Marshall Islands|asia|5|Majuro|The bikini is named after one of its atolls.|Bikini|Bikini Atoll
MR|Mauritania|africa|4|Nouakchott|One of the longest trains in the world carries iron through this desert. It is up to three kilometres long.|Mauritania Railway|longest
MU|Mauritius|africa|4|Port Louis|This is where the dodo lived, and nowhere else.|Dodo|endemic to Mauritius
MX|Mexico|america|1|Mexico City|Its capital was built on a lake, and is slowly sinking into it.|Mexico City|(sinking|sunk)
FM|Micronesia|asia|5|Palikir|Nan Madol is an old city on islands that people built in the sea themselves.|Nan Madol|artificial islands
MD|Moldova|europe|4|Chișinău|The largest collection of wine in the world lies here, in tunnels under the ground.|Mileștii Mici (winery)|largest wine collection
MC|Monaco|europe|3|Monaco|The whole country would fit inside Central Park in New York.|Monaco|2.0[28]
MN|Mongolia|asia|3|Ulaanbaatar|No country is emptier: about two people for every square kilometre.|Mongolia|most sparsely populated
ME|Montenegro|europe|4|Podgorica|The name means “black mountain”.|Montenegro|black mountain
MA|Morocco|africa|2|Rabat|The university in Fez may be the oldest in the world. It began as a mosque, around 859.|University of al-Qarawiyyin|859
MZ|Mozambique|africa|3|Maputo|The only flag with a modern rifle on it.|Flag of Mozambique|AK-47
MM|Myanmar|asia|3|Naypyidaw|Its capital was built from nothing, and has been the capital since 2005.|Naypyidaw|2005
NA|Namibia|africa|3|Windhoek|The Namib may be the oldest desert in the world.|Namib|oldest desert
NR|Nauru|asia|5|Yaren|With 21 km², it is the smallest country after Vatican City and Monaco.|Nauru|third-smallest country in the world
NP|Nepal|asia|3|Kathmandu|The only country whose flag is not a rectangle.|Flag of Nepal|non-(quadrilateral|rectangular)
NL|Netherlands|europe|2|Amsterdam|About a quarter of the country lies below the sea.|Netherlands|26%
NZ|New Zealand|asia|2|Wellington|The first country where all women could vote, in 1893.|New Zealand|1893
NI|Nicaragua|america|3|Managua|Sharks swim in its biggest lake. They come up the river from the sea.|Lake Nicaragua|shark
NE|Niger|africa|4|Niamey|Niger and Nigeria are both named after the same river.|Niger|Niger River
NG|Nigeria|africa|2|Abuja|No country in Africa has more people.|Nigeria|most populous country in Africa
MK|North Macedonia|europe|4|Skopje|It got the “North” in its name in 2019.|North Macedonia|2019
NO|Norway|europe|2|Oslo|It has the longest road tunnel in the world, 24.5 kilometres. You drive for twenty minutes.|Lærdal Tunnel|longest road tunnel
OM|Oman|asia|3|Muscat|Of all Arab countries this one has been independent the longest.|Oman|oldest
PK|Pakistan|asia|2|Islamabad|Many of the world’s footballs are sewn in one city here, Sialkot.|Sialkot|football
PW|Palau|asia|5|Ngerulmud|In one of its lakes you can swim with millions of jellyfish.|Jellyfish Lake|millions
PA|Panama|america|3|Panama City|Since 1914 ships cut right through it, and skip all of South America.|Panama Canal|1914
PG|Papua New Guinea|asia|3|Port Moresby|More than 800 languages. No country has more.|Papua New Guinea|8\\d\\d
PY|Paraguay|america|3|Asunción|Its flag has a different picture on the back.|Flag of Paraguay|(different|differ)
PE|Peru|america|2|Lima|The potato comes from here, and from just across the border in Bolivia.|Potato|Peru
PH|Philippines|asia|3|Manila|It has more than 7,600 islands.|Philippines|7,641
PL|Poland|europe|2|Warsaw|The largest castle in the world stands here, in Malbork.|Malbork Castle|largest castle
PT|Portugal|europe|2|Lisbon|Half of all the cork in the world grows here, on oaks.|Cork (material)|Portugal
QA|Qatar|asia|3|Doha|The first World Cup in the Middle East was here, in 2022.|2022 FIFA World Cup|first World Cup to be held in the Middle East
RO|Romania|europe|3|Bucharest|The heaviest building in the world is its parliament.|Palace of the Parliament|heaviest building
RU|Russia|europe|1|Moscow|When people in one end go to bed, the other end is getting up: it has eleven time zones.|Russia|eleven time zones
RW|Rwanda|africa|4|Kigali|More than half of its parliament are women. No country has more.|Rwanda|women
KN|Saint Kitts and Nevis|america|5|Basseterre|The smallest country of the Americas.|Saint Kitts and Nevis|smallest sovereign state in the (Western Hemisphere|Americas)
LC|Saint Lucia|america|5|Castries|A country that is named after a real woman, which is very rare: Lucia of Syracuse.|Saint Lucia|named after
VC|Saint Vincent and the Grenadines|america|5|Kingstown|A harbour here played a pirate port in Pirates of the Caribbean.|Saint Vincent and the Grenadines|Pirates of the Caribbean
WS|Samoa|asia|4|Apia|It jumped over the date line in 2011. That year had no 30 December.|Samoa|30 December
SM|San Marino|europe|4|San Marino|It says it is the oldest republic in the world, from the year 301.|San Marino|301
ST|São Tomé and Príncipe|africa|5|São Tomé|Around 1908 nobody grew more cocoa than these two little islands.|São Tomé and Príncipe|largest producer of cocoa
SA|Saudi Arabia|asia|2|Riyadh|The largest country without a single river that always flows.|List of countries without rivers|Saudi Arabia
SN|Senegal|africa|3|Dakar|It has a pink lake. Tiny algae that love salt give it its colour.|Lake Retba|pink
RS|Serbia|europe|3|Belgrade|More than a dozen Roman emperors were born on this ground. Only Italy has more.|Serbia|Roman emperors
SC|Seychelles|africa|4|Victoria|The largest seed in the world grows here. A coco de mer can weigh 25 kilos.|Lodoicea|largest seed
SL|Sierra Leone|africa|4|Freetown|The name means “lion mountains”.|Sierra Leone|lion
SG|Singapore|asia|3|Singapore|The name means “lion city”.|Singapore|Lion City
SK|Slovakia|europe|3|Bratislava|Bratislava lies on the edge: it touches two other countries, and no other capital does.|Bratislava|only (national )?capital (in the world )?(that borders|bordering) two
SI|Slovenia|europe|3|Ljubljana|The white Lipizzaner horses come from a village here, Lipica.|Lipizzan|Lipica
SB|Solomon Islands|asia|4|Honiara|Many people here have dark skin and blond hair, and the blond is their own.|Blond|(Solomon Islands|Melanesia)[^.]{0,200}blond|blond[^.]{0,200}(Solomon|Melanesia)
SO|Somalia|africa|3|Mogadishu|It has the longest coast of Africa’s mainland.|Somalia|longest coastline
ZA|South Africa|africa|1|Pretoria|It has three capitals: Pretoria, Cape Town and Bloemfontein.|South Africa|Bloemfontein is regarded as the judicial capital
SS|South Sudan|africa|4|Juba|The youngest member of the United Nations, since 2011.|South Sudan|most recent(ly)?
ES|Spain|europe|1|Madrid|At football matches the Spanish hum: their anthem has no words.|Marcha Real|no (official )?lyrics
LK|Sri Lanka|asia|3|Colombo|Until 1972 it was called Ceylon, and its tea still is.|Sri Lanka|Ceylon
SD|Sudan|africa|3|Khartoum|It has more pyramids than Egypt.|Nubian pyramids|Egypt
SR|Suriname|america|4|Paramaribo|The only country outside Europe where most people speak Dutch.|Suriname|Dutch
SE|Sweden|europe|2|Stockholm|Nobody has more islands: it counted 267,570 of them.|List of islands of Sweden|267,570
CH|Switzerland|europe|2|Bern|Its flag is a square. Only one other country has that, Vatican City.|Flag of Switzerland|square
SY|Syria|asia|3|Damascus|Damascus is one of the oldest cities where people still live.|Damascus|oldest continuously inhabited
TJ|Tajikistan|asia|4|Dushanbe|More than nine tenths of the country is mountains.|Tajikistan|90%
TZ|Tanzania|africa|3|Dodoma|The highest mountain of Africa stands here, with snow on top: Kilimanjaro.|Mount Kilimanjaro|highest mountain in Africa
TH|Thailand|asia|2|Bangkok|The full name of Bangkok is the longest place name in the world: 168 letters.|Bangkok|168
TL|Timor-Leste|asia|5|Dili|“Timor” comes from the word for east, and “leste” means east. So this is East East.|Timor-Leste|east
TG|Togo|africa|4|Lomé|At the sea it is so narrow that you could cycle along its whole coast in an afternoon.|Togo|coast
TO|Tonga|asia|5|Nuku’alofa|Captain Cook called them the Friendly Islands.|Tonga|Friendly Islands
TT|Trinidad and Tobago|america|4|Port of Spain|The steel drum was invented here, and first made from oil barrels.|Steelpan|Trinidad
TN|Tunisia|africa|3|Tunis|The northernmost point of Africa is here, Ras Angela.|Cape Angela|northernmost point (of|on)[^.]{0,40}Africa
TR|Türkiye|asia|2|Ankara|Its biggest city, Istanbul, stands with one foot in Europe and one in Asia.|Istanbul|two continents
TM|Turkmenistan|asia|4|Ashgabat|In its desert a hole full of fire has burned for decades. People call it the Door to Hell.|Darvaza gas crater|Hell
TV|Tuvalu|asia|5|Funafuti|Websites that end in .tv pay this little country.|Tuvalu|\\.tv
UG|Uganda|africa|3|Kampala|About half of the world’s mountain gorillas live here.|Bwindi Impenetrable Forest|half of the world
UA|Ukraine|europe|2|Kyiv|Only Russia is bigger in Europe.|Geography of Ukraine|second-largest European country, after Russia
AE|United Arab Emirates|asia|3|Abu Dhabi|Seven little monarchies together are one country. Dubai is one of them.|United Arab Emirates|seven emirates
GB|United Kingdom|europe|1|London|A village in Wales has a name of 58 letters. It starts with Llanfair.|Llanfairpwllgwyngyll|58
US|United States|america|1|Washington, D.C.|Alaska is its most northern, its most western and, across the date line, its most eastern state.|Alaska|easternmost
UY|Uruguay|america|3|Montevideo|It hosted the very first World Cup, in 1930, and won it.|1930 FIFA World Cup|Uruguay
UZ|Uzbekistan|asia|4|Tashkent|You cross at least two borders to get from here to the sea. Only Liechtenstein has that too.|Uzbekistan|doubly landlocked
VU|Vanuatu|asia|5|Port Vila|Men jump from wooden towers here with a vine around their feet. Bungee jumping comes from that.|Land diving|bungee
VA|Vatican City|europe|3|Vatican City|The smallest country in the world. You walk around it in under an hour.|Vatican City|smallest
VE|Venezuela|america|3|Caracas|The highest waterfall in the world is here: Angel Falls, 979 metres.|Angel Falls|979
VN|Viet Nam|asia|2|Hanoi|It has the largest cave in the world. A street with tall buildings would fit inside.|Hang Sơn Đoòng|largest
YE|Yemen|asia|3|Sana’a|Mocha coffee is named after its harbour, Mokha.|Mokha|coffee
ZM|Zambia|africa|3|Lusaka|Named after the river Zambezi, which it shares with Victoria Falls.|Zambia|Zambezi
ZW|Zimbabwe|africa|3|Harare|Named after Great Zimbabwe, an old city of stone.|Zimbabwe|Great Zimbabwe
PS|Palestine|asia|3||Jericho is one of the oldest cities in the world.|Jericho|oldest
`
export const COUNTRIES: Country[] = LINES.trim().split('\n').map((line) => {
  const [iso, name, part, fame, capital, fact, source, ...check] = line.split('|')
  return { iso: iso!, name: name!, part: part as Part, fame: Number(fame), capital: capital!, fact: fact!, source: source!, check: check.join('|') }
})
export const COUNTRY = Object.fromEntries(COUNTRIES.map(country => [country.iso, country])) as Record<string, Country>

/** Part of these is disputed, so we don't show their form, their size or their neighbours as a question. Their place, flag and name are fine. */
export const UNSETTLED = new Set(['UA', 'RU', 'RS', 'MA', 'IN', 'PK', 'CN', 'CY', 'SO', 'GE', 'MD', 'IL', 'PS', 'SY', 'SD', 'SS', 'EG'])
/** Another flag than the one at the United Nations is in use. */
export const NO_FLAG = new Set(['AF'])
/** More than one city could be right, or the capital is moving or disputed. */
export const NO_CAPITAL = new Set(['BO', 'ZA', 'SZ', 'LK', 'ID', 'IL', 'PS', 'GQ', 'NR', 'YE', 'BJ', 'CI', 'TZ', 'MY', 'NL'])
/** These are called like their country, or the answer is in the name. */
export const SAME_NAME = new Set(COUNTRIES.filter(({ name, capital }) => capital.includes(name) || name.includes(capital)).map(({ iso }) => iso))
/** Cities that many people take for the capital. None of them has a claim to be one today. */
export const MISTAKES: Record<string, string[]> = {
  AU: ['Sydney', 'Melbourne'], TR: ['Istanbul', 'Izmir'], CA: ['Toronto', 'Montreal'], BR: ['Rio de Janeiro', 'São Paulo'], CH: ['Zürich', 'Geneva'], US: ['New York', 'Los Angeles'],
  NZ: ['Auckland', 'Christchurch'], MA: ['Casablanca', 'Marrakesh'], PK: ['Karachi', 'Lahore'], VN: ['Ho Chi Minh City', 'Da Nang'], KZ: ['Almaty'], NG: ['Lagos', 'Kano'], IN: ['Mumbai', 'Kolkata'],
  CN: ['Shanghai', 'Guangzhou'], AE: ['Dubai', 'Sharjah'], SA: ['Jeddah', 'Mecca'], EC: ['Guayaquil'], CM: ['Douala'], ES: ['Barcelona', 'Seville'], IT: ['Milan', 'Naples'], DE: ['Munich', 'Hamburg'],
  SY: ['Aleppo'], PT: ['Porto'], PL: ['Kraków', 'Gdańsk'], SE: ['Gothenburg'], GB: ['Manchester', 'Birmingham'], FR: ['Lyon', 'Marseille'], JP: ['Osaka', 'Kyoto'], RU: ['Saint Petersburg'], BE: ['Antwerp', 'Ghent'],
  AT: ['Salzburg'], MM: ['Mandalay'], CO: ['Medellín', 'Cali'], AR: ['Córdoba', 'Rosario'], ZM: ['Livingstone'], KE: ['Mombasa'], GR: ['Thessaloniki'], HR: ['Split', 'Dubrovnik'], BZ: ['Belize City'], SD: ['Omdurman']
}
/** Flags that even an expert mixes up: never in one question together */
export const TWINS = [['RO', 'TD'], ['ID', 'MC'], ['NL', 'LU'], ['CO', 'EC'], ['SV', 'NI'], ['RO', 'AD'], ['RO', 'MD'], ['TD', 'MD'], ['IE', 'CI'], ['ID', 'PL'], ['MC', 'PL'], ['SI', 'SK'], ['HN', 'SV'], ['HN', 'NI'], ['RU', 'SI'], ['RU', 'SK']]
/** A border of only 150 metres, too short for the map */
export const SHORT_BORDERS = [['BW', 'ZM']]
/** Borders that not everybody counts: far from home, around a tiny enclave, or in a disputed area. A trip may use them, but the shortest one never needs to. */
export const ODD_BORDERS = [['FR', 'BR'], ['FR', 'SR'], ['ES', 'MA'], ['DJ', 'SO'], ['CN', 'PK'], ['IL', 'SY']]
