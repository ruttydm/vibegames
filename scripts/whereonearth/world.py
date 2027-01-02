# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely>=2.1"]
# ///
"""The world map of Where on Earth, from Natural Earth 1:10m (public domain, naturalearthdata.com).

    uv run scripts/whereonearth/world.py <folder for the downloads>

Writes public/games/whereonearth/world.json (shapes without any name, for the screens) and server/assets/whereonearth/geo.json (which shape is
which country, for the server). A country is a member of the United Nations or one of its two observers. Everything with a disputed status is cut
out of its country and becomes a shape of its own, which the map hatches and no question is about.
"""
import hashlib
import json
import math
import re
import sys
import unicodedata
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

from shapely.geometry import MultiPolygon, Polygon, shape
from shapely.ops import polylabel, unary_union
from shapely.affinity import scale, translate
from shapely.validation import make_valid

HERE = Path(__file__).resolve().parents[2]
STORE = Path(sys.argv[1])
SOURCE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'
UNIT = 1000
TERRITORY = {'GL', 'PR', 'NC', 'FK', 'PF', 'FO', 'GI', 'BM', 'GU', 'CK', 'NU', 'VI', 'VG', 'KY', 'TC', 'AI', 'MS', 'AS', 'MP', 'WF', 'PN', 'SH', 'PM', 'GS', 'TF', 'AW', 'CW', 'SX', 'MF', 'BL', 'JE', 'GG', 'IM', 'AX', 'HK', 'MO', 'NF', 'IO'}
# What belongs together as one hatched shape. Names as in Natural Earth's disputed areas.
DISPUTED = {
    'kashmir': ['Jammu and Kashmir', 'Aksai Chin', 'Gilgit-Baltistan', 'Azad Kashmir', 'Shaksam Valley', 'Siachen Glacier', 'Demchok'],
    'crimea': ['Crimea'], 'sahara': ['W. Sahara'], 'kosovo': ['Kosovo'], 'somaliland': ['Somaliland'], 'cyprus': ['N. Cyprus', 'Cyprus U.N. Buffer Zone'],
    'abkhazia': ['Abkhazia'], 'ossetia': ['South Ossetia'], 'transnistria': ['Transnistria'], 'taiwan': ['Taiwan'], 'golan': ['Golan Heights'],
    'jerusalem': ['East Jerusalem', "No Man's Land (Fort Latrun)", "No Man's Land (Jerusalem)", 'Mount Scopus'], 'abyei': ['Abyei'],
    'halayib': ['Halayib Triangle', 'Bir Tawil'], 'ilemi': ['Ilemi Triangle'], 'ice': ['Southern Patagonian Ice Field']
}
# Borders that are too short to see on the map, or that only some people count. Nobody is told that they are wrong.
MEET = [('BW', 'ZM'), ('DJ', 'SO'), ('ES', 'MA'), ('CN', 'PK'), ('IL', 'SY')]
WHOLE = {'CUB': ['USG'], 'KAZ': ['KAB']}


def load(name):
    path = STORE / f'{name}.geojson'
    if not path.exists():
        urllib.request.urlretrieve(f'{SOURCE}{name}.geojson', path)
    return json.loads(path.read_text())['features']


def polygons(geometry):
    if isinstance(geometry, Polygon):
        return [geometry]
    return [part for part in getattr(geometry, 'geoms', []) for part in polygons(part)]


def join(parts):
    return MultiPolygon([part for part in polygons(unary_union([make_valid(part) for part in parts])) if part.area > 1e-9])


def km2(geometry):
    """A rough area, good enough to compare sizes"""
    total = 0
    for part in polygons(geometry):
        for ring, sign in [(part.exterior, 1), *[(hole, -1) for hole in part.interiors]]:
            xy = list(ring.coords)
            total += sign * abs(sum(math.radians(b[0] - a[0]) * (2 + math.sin(math.radians(a[1])) + math.sin(math.radians(b[1]))) for a, b in zip(xy, xy[1:])) / 2)
    return total * 6371 ** 2


def span(geometry):
    w, s, e, n = geometry.bounds
    return math.hypot((e - w) * math.cos(math.radians((s + n) / 2)), n - s)


disputes = defaultdict(list)
for feature in load('ne_10m_admin_0_disputed_areas'):
    name = feature['properties'].get('BRK_NAME')
    for key, names in DISPUTED.items():
        if name in names:
            disputes[key].append(shape(feature['geometry']))
missing = set(DISPUTED) - set(disputes)
assert not missing, missing
disputes = {key: join(parts) for key, parts in disputes.items()}
cut = unary_union(list(disputes.values())).buffer(1e-6)

raw = {feature['properties']['ADM0_A3']: feature for feature in load('ne_10m_admin_0_countries')}
shapes = {}
members = set(json.loads((HERE / 'scripts/whereonearth/members.json').read_text()))
for key, feature in raw.items():
    iso = feature['properties']['ISO_A2_EH']
    if iso not in members | TERRITORY or key in ('KAB', 'BRI') or (iso in members and feature['properties']['TYPE'] in ('Dependency', 'Lease')):
        continue
    assert iso not in shapes, iso
    body = join([shape(feature['geometry']), *[shape(raw[other]['geometry']) for other in WHOLE.get(key, [])]])
    # Nothing ends at the date line.
    if iso in ('RU', 'FJ'):
        body = join([translate(part, 360) if part.bounds[0] < -150 else part for part in body.geoms])
        body = join([part.buffer(1e-6) for part in body.geoms]) if iso == 'FJ' else join([body.buffer(1e-5, join_style='mitre').buffer(-1e-5, join_style='mitre')])
    if iso == 'US':
        body = join([translate(part, -360) if part.bounds[0] > 100 else part for part in body.geoms])
    if body.intersects(cut):
        body = MultiPolygon([part for part in polygons(body.difference(cut)) if part.area > 1e-5])
    shapes[iso] = body
assert members <= set(shapes), members - set(shapes)
for key, body in disputes.items():
    shapes[f'-{key}'] = body


def keep(key, body):
    """Leave out islets that nobody would see; a country of small islands keeps them."""
    parts = sorted(body.geoms, key=lambda part: -part.area)
    parts = [part for part in parts if part.bounds[1] > -57]
    least = parts[0].area * (0.0015 if parts[0].area > 1 else 0.004 if parts[0].area > 0.05 else 0)
    return [part for i, part in enumerate(parts) if i == 0 or (part.area > (1 if key == 'RU' else least) and i < 60)]


rings = {}
for key, body in shapes.items():
    limit = span(MultiPolygon([max(body.geoms, key=lambda part: part.area)]))
    parts = []
    for part in keep(key, body):
        holes = [hole for hole in part.interiors if key == 'IT' or Polygon(hole).area > part.area * 0.00005]
        parts.append([[(round(x * UNIT), round(y * UNIT)) for x, y in ring.coords[:-1]] for ring in (part.exterior, *holes)])
    rings[key] = [[[p for i, p in enumerate(ring) if p != ring[i - 1]] for ring in part] for part in parts]
    shapes[key] = (body, limit)

# ---- Shared borders become shared arcs, so that neighbours still fit after they are simplified
near = defaultdict(set)
for parts in rings.values():
    for part in parts:
        for ring in part:
            for i, p in enumerate(ring):
                near[p] |= {ring[i - 1], ring[(i + 1) % len(ring)]}
users = defaultdict(set)
for key, parts in rings.items():
    for part in parts:
        for ring in part:
            for i, p in enumerate(ring):
                q = ring[(i + 1) % len(ring)]
                users[(p, q) if p < q else (q, p)].add(key)


def border(p, q):
    return users[(p, q) if p < q else (q, p)]


arcs, index, sizes = [], {}, []


def arc(points):
    """The number of this arc; its complement when it runs the other way"""
    if points[0] == points[-1]:
        # A closed ring can start anywhere, so let it always start in the same place and direction.
        ring = points[:-1]
        at = ring.index(min(ring))
        ring = ring[at:] + ring[:at]
        flipped = ring[1] > ring[-1]
        if flipped:
            ring = [ring[0], *ring[:0:-1]]
        points = [*ring, ring[0]]
        if flipped:
            return ~store(tuple(points))
        return store(tuple(points))
    if points[0] > points[-1]:
        return ~store(tuple(reversed(points)))
    return store(tuple(points))


def store(points):
    if points not in index:
        index[points] = len(arcs)
        arcs.append(points)
        owners = border(points[0], points[1])
        sizes.append((min(shapes[key][1] for key in owners), owners))
    return index[points]


drawn = {}
for key, parts in rings.items():
    drawn[key] = []
    for part in parts:
        loops = []
        for ring in part:
            n = len(ring)
            nodes = [i for i in range(n) if len(near[ring[i]]) > 2 or border(ring[i - 1], ring[i]) != border(ring[i], ring[(i + 1) % n])]
            if not nodes:
                loops.append([arc([*ring, ring[0]])])
                continue
            loop = []
            for a, b in zip(nodes, [*nodes[1:], nodes[0] + n]):
                loop.append(arc([ring[i % n] for i in range(a, b + 1)]))
            loops.append(loop)
        drawn[key].append(loops)


def simplify(points, tolerance):
    """Visvalingam: drop the point that matters least until every triangle is big enough."""
    import heapq
    n = len(points)
    if n < 3:
        return points
    squeeze = math.cos(math.radians(points[n // 2][1] / UNIT))
    left, right, alive = list(range(-1, n - 1)), list(range(1, n + 1)), [True] * n

    def size(i):
        (ax, ay), (bx, by), (cx, cy) = points[left[i]], points[i], points[right[i]]
        return abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) * squeeze / 2 / UNIT ** 2
    heap = [(size(i), i) for i in range(1, n - 1)]
    heapq.heapify(heap)
    now = {i: s for s, i in heap}
    count = n
    least = 5 if points[0] == points[-1] else 2
    while heap and count > least:
        s, i = heapq.heappop(heap)
        if not alive[i] or now[i] != s:
            continue
        if s > tolerance:
            break
        alive[i] = False
        count -= 1
        left[right[i]], right[left[i]] = left[i], right[i]
        for j in (left[i], right[i]):
            if 0 < j < n - 1:
                now[j] = max(size(j), s)
                heapq.heappush(heap, (now[j], j))
    return [p for i, p in enumerate(points) if alive[i]]


def encode(points):
    """Steps between points, as in Google's polylines"""
    out, x, y = '', 0, 0
    for px, py in points:
        for step in (px - x, py - y):
            step = ~(step << 1) if step < 0 else step << 1
            while step >= 0x20:
                out += chr((0x20 | (step & 0x1f)) + 63)
                step >>= 5
            out += chr(step + 63)
        x, y = px, py
    return out


DETAIL = 0.0034
plain = [simplify(list(points), (size * DETAIL) ** 2) for points, (size, _) in zip(arcs, sizes)]
# An order that says nothing about the names
order = sorted(shapes, key=lambda key: (key.startswith('-'), key not in members, hashlib.sha256(f'atlas {key}'.encode()).hexdigest()))
screen, geo = [], {}
touch = defaultdict(float)
for points, (_, owners) in zip(arcs, sizes):
    if len(owners) == 2:
        km = sum(math.hypot((b[0] - a[0]) * math.cos(math.radians(a[1] / UNIT)), b[1] - a[1]) for a, b in zip(points, points[1:])) / UNIT * 111.2
        touch[tuple(sorted(owners))] += km
for key in order:
    body, limit = shapes[key]
    main = max(body.geoms, key=lambda part: part.area)
    squeeze = math.cos(math.radians(main.centroid.y))
    middle = polylabel(scale(main, squeeze, 1, origin=(0, 0)), limit / 200)
    at = [round(middle.x / squeeze, 3), round(middle.y, 3)]
    kind = 2 if key.startswith('-') else 0 if key in members else 1
    screen.append([kind, *at, round(limit, 3), drawn[key]])
    geo[key] = {'at': at, 'size': round(limit, 3), 'km2': round(km2(body)), 'box': [round(v, 2) for v in body.bounds], 'near': sorted(other if first == key else first for first, other in touch if key in (first, other))}
# ---- Where the capitals are, and how big a country is by its own count (Wikidata, CC0)
def letters(name):
    return re.sub('[^a-z]', '', unicodedata.normalize('NFKD', name.replace('ı', 'i')).encode('ascii', 'ignore').decode().lower())


OTHER = {'AD': 'Andorra', 'AG': "Saint John's", 'DK': 'København', 'GD': "Saint George's", 'KZ': 'Nur-Sultan', 'PW': 'Melekeok'}
towns = [feature['properties'] for feature in load('ne_10m_populated_places')]
sizes_known = STORE / 'areas.json'
if not sizes_known.exists():
    query = 'SELECT ?iso ?area WHERE { ?c wdt:P31/wdt:P279* wd:Q3624078; wdt:P297 ?iso; wdt:P2046 ?area }'
    request = urllib.request.Request('https://query.wikidata.org/sparql?' + urllib.parse.urlencode({'query': query}), headers={'Accept': 'application/json', 'User-Agent': 'map-build-script/1.0'})
    sizes_known.write_bytes(urllib.request.urlopen(request, timeout=90).read())
counted = defaultdict(list)
for row in json.loads(sizes_known.read_text())['results']['bindings']:
    counted[row['iso']['value']].append(float(row['area']['value']))
for line in (HERE / 'app/games/whereonearth/countries.ts').read_text().splitlines():
    if not re.match(r'^[A-Z]{2}\|', line):
        continue
    iso, _, _, _, capital = line.split('|')[:5]
    town = [t for t in towns if t['ISO_A2'] == iso and letters(t['NAME']) == letters(OTHER.get(iso, capital))]
    if capital and town:
        geo[iso]['capital'] = [round(town[0]['LONGITUDE'], 3), round(town[0]['LATITUDE'], 3)]
    elif capital and iso != 'NR':
        raise SystemExit(f'Where is {capital}?')
    # Only when the map and the books agree, so that nobody can argue about which one is bigger.
    if counted[iso] and geo[iso]['km2'] and all(abs(area / geo[iso]['km2'] - 1) < 0.1 for area in counted[iso]):
        geo[iso]['area'] = round(sum(counted[iso]) / len(counted[iso]))

lakes = [[encode(simplify([(round(x * UNIT), round(y * UNIT)) for x, y in part.exterior.coords], 0.0006))] for feature in load('ne_50m_lakes') if feature['properties']['scalerank'] <= 1 for part in polygons(shape(feature['geometry'])) if part.area > 0.35]
target = HERE / 'public/games/whereonearth'
target.mkdir(parents=True, exist_ok=True)
text = json.dumps({'arcs': [encode(points) for points in plain], 'shapes': screen, 'lakes': [lake[0] for lake in lakes], 'meet': [[order.index(a), order.index(b)] for a, b in MEET]}, separators=(',', ':'))
(target / 'world.json').write_text(text)
store_at = HERE / 'server/assets/whereonearth'
store_at.mkdir(parents=True, exist_ok=True)
(store_at / 'geo.json').write_text('{\n' + ',\n'.join(f' {json.dumps(key)}: {json.dumps(value)}' for key, value in geo.items()) + '\n}\n')
print(f'{len(order)} shapes, {len(arcs)} arcs, {sum(map(len, plain))} of {sum(map(len, arcs))} points, {len(text) // 1024} KB')
