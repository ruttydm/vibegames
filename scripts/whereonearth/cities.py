# /// script
# requires-python = ">=3.11"
# dependencies = ["shapely>=2.1"]
# ///
"""The city plans of Where on Earth, drawn from OpenStreetMap.

    uv run scripts/whereonearth/cities.py <folder for the downloads> [city]

(c) OpenStreetMap contributors, Open Database License 1.0 (openstreetmap.org/copyright). The plans in server/assets/whereonearth/cities.json are
a derived database under the same licence. Downloads come from the public Overpass servers, one at a time and only once: they stay in the folder.
No name of a street or of anything else is kept.
"""
import gzip
import json
import math
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from shapely import STRtree, set_precision
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union
from shapely.validation import make_valid

HERE = Path(__file__).resolve().parents[2]
STORE = Path(sys.argv[1])
CITIES = {name: (float(lat), float(lon), float(km)) for name, lat, lon, km in (line.split(':') for line in (HERE / 'scripts/whereonearth/cities.txt').read_text().split())}
HOSTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
# A plan is a square of 1000 by 1000, seen from above, with north at the top.
SIDE = 1000
FRAME = box(0, 0, SIDE, SIDE)
BIG, SMALL = {'motorway', 'trunk', 'primary'}, {'secondary', 'tertiary'}


def download(name):
    path = STORE / f'{name}.json.gz'
    if path.exists():
        return json.loads(gzip.decompress(path.read_bytes()))['elements']
    lat, lon, km = CITIES[name]
    dy, dx = km / 111.32, km / 111.32 / math.cos(math.radians(lat))
    roads = 'motorway|trunk|primary|secondary' + ('|tertiary' if km < 7 else '')
    query = f'''[out:json][timeout:120][bbox:{lat - dy:.5f},{lon - dx:.5f},{lat + dy:.5f},{lon + dx:.5f}];
(way[highway~"^({roads})$"][!tunnel];way[railway=rail][!service][!tunnel];way[natural=coastline];way[natural=water];relation[natural=water];
way[waterway~"^(river|canal)$"];way[leisure=park];relation[leisure=park];);out geom;'''
    for host in HOSTS * 3:
        try:
            request = urllib.request.Request(host, data=urllib.parse.urlencode({'data': query}).encode(), headers={'User-Agent': 'map-build-script/1.0'})
            answer = urllib.request.urlopen(request, timeout=180).read()
            path.write_bytes(gzip.compress(answer))
            time.sleep(5)
            return json.loads(answer)['elements']
        except OSError as problem:
            print(name, problem)
            time.sleep(20)
    raise SystemExit(f'No data for {name}')


def lines(geometry):
    if isinstance(geometry, LineString):
        return [geometry]
    return [line for part in getattr(geometry, 'geoms', []) for line in lines(part)]


def areas(geometry):
    if isinstance(geometry, Polygon):
        return [geometry]
    return [part for other in getattr(geometry, 'geoms', []) for part in areas(other)]


def plan(name):
    lat, lon, km = CITIES[name]
    wide = math.cos(math.radians(lat))

    def place(points):
        return [((p['lon'] - lon) * wide * 111.32 / km * SIDE / 2 + SIDE / 2, SIDE / 2 - (p['lat'] - lat) * 111.32 / km * SIDE / 2) for p in points if p]

    big, small, rail, rivers, coast = [], [], [], [], []
    water, parks = [], []
    for item in download(name):
        tags = item.get('tags', {})
        if item['type'] == 'relation':
            loops = {'outer': [], 'inner': []}
            for member in item.get('members', []):
                if member['type'] == 'way' and len(member.get('geometry') or []) > 1:
                    loops['inner' if member.get('role') == 'inner' else 'outer'].append(LineString(place(member['geometry'])))
            outer = unary_union([make_valid(part) for part in polygonize(unary_union(loops['outer']))]) if loops['outer'] else None
            if outer is not None and loops['inner']:
                outer = outer.difference(unary_union([make_valid(part) for part in polygonize(unary_union(loops['inner']))]))
            if outer is not None:
                (water if tags.get('natural') == 'water' else parks).append(outer)
            continue
        points = place(item.get('geometry') or [])
        if len(points) < 2:
            continue
        kind = tags.get('highway')
        if kind:
            (big if kind in BIG else small).append(LineString(points))
        elif tags.get('railway'):
            rail.append(LineString(points))
        elif tags.get('natural') == 'coastline':
            coast.append(LineString(points))
        elif tags.get('waterway'):
            if not tags.get('tunnel'):
                rivers.append(LineString(points))
        elif len(points) > 3:
            area = make_valid(Polygon(points))
            (water if tags.get('natural') == 'water' else parks).append(area)
    if coast:
        # In OpenStreetMap the land is on the left of a coastline, and here south is down, so the sea is on the other side.
        cut = [line for line in lines(unary_union([line.intersection(FRAME) for line in coast])) if not line.is_empty]
        faces = list(polygonize(unary_union([*cut, FRAME.exterior])))
        tree, votes = STRtree(faces), [0.0] * len(faces)
        for line in cut:
            for a, b in zip(line.coords, line.coords[1:]):
                x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                length = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
                nx, ny = (b[1] - a[1]) / length * 0.05, -(b[0] - a[0]) / length * 0.05
                for side, point in ((-1, Point(x + nx, y + ny)), (1, Point(x - nx, y - ny))):
                    for i in tree.query(point, 'within'):
                        votes[i] += side * length
        water += [face for face, vote in zip(faces, votes) if vote > 0]

    def roads(parts, grid, least):
        inside = [line for part in parts for line in lines(part.intersection(FRAME)) if not line.is_empty]
        # On a grid the two halves of a road fall together.
        bare = lines(unary_union(set_precision(MultiLineString(inside), grid))) if inside else []
        joined = linemerge(bare) if len(bare) > 1 else MultiLineString(bare)
        # A short piece between two crossings belongs to a road; a short piece on its own is only dust.
        group = {}

        def head(p):
            while group.setdefault(p, p) != p:
                p = group[p]
            return p
        for line in lines(joined):
            group[head(line.coords[0])] = head(line.coords[-1])
        total = {}
        for line in lines(joined):
            total[head(line.coords[0])] = total.get(head(line.coords[0]), 0) + line.length
        return [[(round(x), round(y)) for x, y in line.simplify(grid * 0.6).coords] for line in lines(joined) if total[head(line.coords[0])] > least]

    def fields(parts, least, soft):
        joined = unary_union([part.buffer(0) for part in parts]).intersection(FRAME) if parts else None
        if joined is None:
            return []
        # Close the gaps of bridges, then drop what is too small to see.
        joined = joined.buffer(1.6).buffer(-1.6).simplify(soft)
        return [[[(round(x), round(y)) for x, y in ring.coords] for ring in (area.exterior, *[hole for hole in area.interiors if Polygon(hole).area > least])] for area in areas(joined) if area.area > least]

    wet = fields(water, 40, 1.1)
    sea = unary_union([part.buffer(3) for part in water]) if water else Polygon()
    streams = [line.difference(sea) for line in rivers]
    return {
        'water': wet, 'rivers': roads(streams, 3, 40), 'big': roads(big, 3, 22), 'small': roads(small, 4, 30), 'rail': roads(rail, 6, 50),
        'parks': fields(parks, 160, 2)
    }


def encode(points):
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


if __name__ == '__main__':
    target = HERE / 'server/assets/whereonearth/cities'
    target.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:] or CITIES:
        drawing = plan(name)
        text = json.dumps({key: [[encode(ring) for ring in part] for part in parts] if key in ('water', 'parks') else [encode(line) for line in parts] for key, parts in drawing.items()}, separators=(',', ':'))
        (target / f'{name}.json').write_text(text)
        print(f'{name:14}{len(text) / 1024:6.1f} KB', {key: len(parts) for key, parts in drawing.items()}, flush=True)
