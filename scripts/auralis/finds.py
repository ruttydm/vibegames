"""Packs the painted finds of Auralis: uv run --with pillow --with numpy --with scikit-image python scripts/auralis/finds.py [folder with the paintings]
Writes app/finds/baked/cupboard.json, and the shape of every hole into app/finds/cupboard.ts. Painted with: one thing each, 1254 px, no background."""
import base64, io, json, os, re, subprocess, sys
import numpy as np
from PIL import Image
from skimage.measure import approximate_polygon, find_contours

SOURCE = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/.local/share/auralis-art/finds')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
PAINTING = {'redpotion': 'potion', 'inkfeather': 'feather', 'crabclaw': 'claw', 'ninelands': 'map', 'goatbell': 'bell', 'roadboots': 'boots', 'plumed': 'helmet', 'sirencomb': 'comb', 'goldscarab': 'scarab', 'wiseowl': 'owl', 'warmegg': 'egg', 'tenthstone': 'stone'}
HIGH, WIDE, FOOT, PIXELS = 97, 112, 46, 2.5

def webp(image, quality):
    out = io.BytesIO()
    image.save(out, 'webp', quality=quality, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(out.getvalue()).decode()

finds, shapes = {}, {}
for find, name in PAINTING.items():
    image = Image.open(f'{SOURCE}/{name}.png').convert('RGBA')
    seen = np.argwhere(np.array(image)[:, :, 3] > 60)
    (top, left), (bottom, right) = seen.min(0), seen.max(0) + 1
    scale = min(HIGH / (bottom - top), WIDE / (right - left))
    wide, high = (right - left) * scale, (bottom - top) * scale
    small = image.crop((left, top, right, bottom)).resize((round(wide * PIXELS), round(high * PIXELS)), Image.LANCZOS)
    finds[find] = f'<image href="{webp(small, 72)}" x="{-wide / 2:.1f}" y="{FOOT - high:.1f}" width="{wide:.1f}" height="{high:.1f}"/>'
    alpha = np.pad(np.array(small)[:, :, 3] / 255, 1)
    path = ''
    for line in find_contours(alpha, 0.5):
        line = approximate_polygon(line - 1, 1.1)
        if len(line) < 5 or abs(np.sum(line[:-1, 0] * line[1:, 1] - line[1:, 0] * line[:-1, 1])) < 90: continue
        path += 'M' + 'L'.join(f'{x / PIXELS - wide / 2:.1f} {y / PIXELS + FOOT - high:.1f}'.replace('.0', '') for y, x in line[:-1]) + 'Z'
    shapes[find] = path

back = Image.open(f'{SOURCE}/cupboard.png').convert('RGB').resize((1280, 853), Image.LANCZOS).crop((0, 27, 1280, 827))
source = f'{ROOT}/app/finds/cupboard.ts'
text = open(source).read()
for find, path in shapes.items():
    text, n = re.subn(rf"(id: '{find}'.*art: flat\()'[^']*'", lambda m: f"{m[1]}'{path}'", text)
    assert n == 1, find
open(source, 'w').write(text)
stamp = subprocess.run(['bun', '-e', "import { stampOf } from './app/finds/dress'; import { cupboard } from './app/finds/cupboard'; process.stdout.write(stampOf(cupboard))"], cwd=ROOT, check=True, capture_output=True, text=True).stdout
baked = {'of': stamp, 'back': f'<image href="{webp(back, 68)}" width="960" height="600"/>', 'finds': finds}
open(f'{ROOT}/app/finds/baked/cupboard.json', 'w').write(json.dumps(baked, indent=1) + '\n')
print({k: (len(v), len(shapes[k])) for k, v in finds.items()}, len(baked['back']))
