"""Pre-size the landing screenshots (P5) — run once when a screenshot changes.

The frontend builds with `output: 'standalone'` and has no `sharp`, and in that mode
next/image serves originals untouched. So the "See a run" screenshots ship as fixed
AVIF + WebP widths used through <picture srcset>. Source masters stay in
frontend/public/images/product/*.webp (synthetic demo data only).

Usage (any Python with Pillow >= 11.2 built with AVIF, not a project dependency):
    python make_product_variants.py frontend/public/images/product
"""
import sys
from pathlib import Path
from PIL import Image

KEY = [640, 1024]          # + the crop's own width (≈1.5-2x of the ~760 px it renders at)
FULL = [1024]              # + 1600 (zoom dialog)
D = Path(sys.argv[1])
for master in sorted(D.glob('*.webp')):
    if any(c.isdigit() for c in master.stem.split('-')[-1]):
        continue  # a generated variant, not a master
    im = Image.open(master).convert('RGB')
    widths = (KEY if master.stem.endswith('-key') else FULL) + [im.width]
    for w in sorted(set(x for x in widths if x <= im.width)):
        h = round(im.height * w / im.width)
        v = im if w == im.width else im.resize((w, h), Image.LANCZOS)
        v.save(D / f'{master.stem}-{w}.avif', 'AVIF', quality=60, speed=4)
        v.save(D / f'{master.stem}-{w}.webp', 'WEBP', quality=78, method=6)
        print(f'{master.stem}-{w}', (D / f'{master.stem}-{w}.avif').stat().st_size, (D / f'{master.stem}-{w}.webp').stat().st_size)
