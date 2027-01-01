"""
Turns the paintings of Auralis into what the game loads: `uv run --with pillow --with numpy python scripts/auralis/pack.py [only]`.
The paintings (PNG, 2 MB each) are in ~/.local/share/auralis-art; `orders.ts` says what each of them is. The three poses of one
creature get the same scale and the same feet, so the game can swap them without a jump. Their sizes go into content/art.json.
"""
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps

ART, HERE = Path.home() / '.local/share/auralis-art', Path(__file__).resolve().parents[2]
OUT, SIZES = HERE / 'public/games/auralis/art', HERE / 'app/games/auralis/content/art.json'
# Painted looking to the right; everybody on that side of the field looks to the left
FLIP = {'turtle', 'turtle-hit', 'turtle-hurt', 'frostwolf', 'frostwolf-hit', 'frostwolf-hurt', 'ostrich-hit', 'raptor', 'parrot', 'bear'}
BIG, WORLD = 560, {'kraken', 'roc', 'bonecolossus', 'embertitan'}

def save(im, path, quality=82):
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, 'WEBP', quality=quality, method=6, alpha_quality=88)

def load(path):
    """A figure, cut to what you can see of it, with where its weight is"""
    im = Image.open(path).convert('RGBA'); im = ImageOps.mirror(im) if path.stem in FLIP else im; alpha = np.asarray(im)[..., 3].astype(float) / 255
    alpha[alpha < .06] = 0
    rows, cols = np.where(alpha.sum(1) > 1.5)[0], np.where(alpha.sum(0) > 1.5)[0]
    t, b, l, r = rows[0], rows[-1] + 1, cols[0], cols[-1] + 1
    part = alpha[t:b, l:r]
    return im.crop((l, t, r, b)), part.sum(), (part.sum(0) * np.arange(r - l)).sum() / part.sum()

def figure(kind, name, files):
    poses = {pose: load(path) for pose, path in files.items()}
    stand, area, _ = poses['']
    scale = (BIG * 1.25 if name in WORLD else BIG * 1.1 if kind == 'heroes' else BIG) / max(stand.size)
    parts = {}
    for pose, (im, size, mid) in poses.items():
        s = scale * min(1.3, max(.8, (area / size) ** .5))
        parts[pose] = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS), mid * s
    left = max(mid for _, mid in parts.values()); right = max(im.width - mid for im, mid in parts.values()); tall = max(im.height for im, _ in parts.values())
    w, h = int(left + right) + 8, tall + 6
    for pose, (im, mid) in parts.items():
        page = Image.new('RGBA', (w, h)); page.paste(im, (round(left - mid) + 4, h - 3 - im.height))
        save(page, OUT / kind / f'{name}{"-" + pose if pose else ""}.webp')
    small = parts[''][0].copy(); small.thumbnail((190, 190), Image.LANCZOS); save(small, OUT / 'small' / f'{name}.webp', 80)
    return f'{kind}/{name}', [w, h, round(left + 4), h - 3, parts[''][0].height]

def flat(src, out, size, quality):
    im = Image.open(src).convert('RGB'); im.thumbnail(size, Image.LANCZOS); save(im, out, quality)

def work(job):
    return figure(*job[1:]) if job[0] == 'figure' else flat(*job[1:])

def main():
    only = sys.argv[1] if len(sys.argv) > 1 else ''
    jobs, sizes = [], json.loads(SIZES.read_text()) if SIZES.exists() else {}
    for kind in ('beasts', 'heroes'):
        for path in sorted((ART / kind).glob('*.png')):
            name = path.stem
            if name.endswith(('-hit', '-hurt', '-face', '-clean')): continue
            files = {pose: ART / kind / f'{name}{"-" + pose if pose else ""}.png' for pose in ('', 'hit', 'hurt')}
            clean = ART / kind / f'{name}-clean.png'
            if clean.exists(): files[''] = clean
            if all(file.exists() for file in files.values()): jobs.append(('figure', kind, name, files))
        for path in (ART / kind).glob('*-face.png'): jobs.append(('flat', path, OUT / 'faces' / f'{path.stem[:-5]}.webp', (288, 288), 82))
    for kind, size, quality in (('maps', (1024, 1536), 78), ('fields', (1000, 1500), 76), ('items', (600, 600), 84), ('skills', (480, 480), 84), ('folk', (360, 360), 82)):
        for path in (ART / kind).glob('*.png'):
            # The first town had eight stones, and there are nine.
            if path.stem != 'town-9': jobs.append(('flat', ART / 'maps/town-9.png' if path.stem == 'town' else path, OUT / kind / f'{path.stem}.webp', (1500, 1000) if path.stem.endswith('-wide') else size, quality))
    for path in (ART / 'maps').glob('*[a-z].png'): jobs.append(('flat', path, OUT / 'small' / f'map-{path.stem}.webp', (96, 144), 60))
    for path in ART.glob('title-*.png'): jobs.append(('flat', path, OUT / f'{path.stem}.webp', (1536, 1536), 78))
    if only: jobs = [job for job in jobs if only in str(job[1:])]
    with ProcessPoolExecutor(8) as pool:
        for made in pool.map(work, jobs):
            if made: sizes[made[0]] = made[1]
    SIZES.write_text('{\n' + ',\n'.join(f'  "{key}": {json.dumps(sizes[key])}' for key in sorted(sizes)) + '\n}\n')
    print(len(jobs), 'packed,', round(sum(file.stat().st_size for file in OUT.rglob('*.webp')) / 1e6, 1), 'MB')
if __name__ == '__main__': main()
