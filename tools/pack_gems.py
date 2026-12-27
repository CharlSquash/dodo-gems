# python pack_gems.py <frames dir> <out.png>: colour-grades the renders and packs one atlas (row = gem, column = spin frame)
import sys
import numpy as np
from PIL import Image, ImageFilter
d, out = sys.argv[1:]
F = 20
N = Image.open(f"{d}/0_00.png").width
sheet = Image.new('RGBA', (N*F, N*8))
for g in range(8):
    for k in range(F):
        m = Image.open(f'{d}/{g}_{k:02d}.png').convert('RGBA')
        a = np.asarray(m).astype(float)/255
        rgb, al = a[..., :3]**.80, a[..., 3:]
        # soft top light and a darker foot, so shapes read from the couch
        y = np.linspace(1, 0, N)[:, None, None]
        rgb = np.clip(rgb*(.86+.30*y)+.05*y, 0, 1)
        body = Image.fromarray((np.concatenate([rgb, al], 2)*255).astype('uint8'), 'RGBA')
        edge = body.getchannel('A').filter(ImageFilter.MaxFilter(3))
        base = Image.new('RGBA', (N, N), (18, 12, 32, 0)); base.putalpha(edge.point(lambda v: int(v*.75)))
        sheet.paste(Image.alpha_composite(base, body), (k*N, g*N))
sheet.save(out, optimize=True)
