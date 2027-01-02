# The data of Where on Earth

Only the server reads what is in this folder. A screen gets a flag or a plan under a token that says nothing, and the map without names.

| What | Where | From | Licence |
| --- | --- | --- | --- |
| City plans | `cities/*.json` | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), through the Overpass API | [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| The map | `public/games/whereonearth/world.json`, and `geo.json` here | [Natural Earth](https://www.naturalearthdata.com) 1:10m, v5.1.2 | Public domain |
| Areas of countries | `area` in `geo.json` | [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) | CC0 |
| Flags | `flags.json`, and their inks in words in `inks.json` | [flag-icons](https://github.com/lipis/flag-icons) 7.10.0 | MIT, below |
| Facts | `app/games/whereonearth/countries.ts` and `cities.ts` | Our own sentences. Each line names the article on English Wikipedia that says so | |

## City plans

`cities/` is a derived database of OpenStreetMap and is offered under the same licence, the ODbL. A plan is a square of 1000 by 1000 with north at
the top, with the water, the parks, the railways and the larger streets in it, simplified and without one name. The game shows
"© OpenStreetMap contributors" with a link wherever a plan is on the screen. Keep that.

To make them again, with the places in `scripts/whereonearth/cities.txt`:

    uv run scripts/whereonearth/cities.py <folder for the downloads> [city]

It asks for one city at a time and only once. Be kind to those servers: they are free and shared.

## The map

    uv run scripts/whereonearth/world.py <folder for the downloads>

The countries are the 193 members of the United Nations and its two observers, the Holy See and Palestine (`scripts/whereonearth/members.json`).
Whatever Natural Earth marks as disputed becomes a shape of its own: the map hatches it, and no question is about it. The order of the
countries never changes, because browsers keep what a player knows by that number. A new country goes behind the last one.

## Flags

    bun add --no-save svgo@4.0.0
    bun scripts/whereonearth/flags.ts <folder of the npm package flag-icons>

flag-icons is Copyright (c) 2013 Panayiotis Lipiridis, under the MIT License:

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
> "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
> distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
> following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
> MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
> CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
> SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Facts

After a change of a fact, this looks up whether its words are still in the article:

    bun scripts/whereonearth/facts.ts <folder for the articles> [code …]
