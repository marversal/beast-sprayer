"""Contact sheet of every separated ray-gun sprite on a checkerboard (shows transparency),
with the per-frame feet line, head anchor (blue) and muzzle (red) markers.
usage: python3 tools/make_raygun_contact_sheet.py OUT.png [--no-markers]"""
import json
import sys
from PIL import Image, ImageDraw

F = json.load(open('src/raygunFrames.json'))
D = 'public/assets/sprites/raygun/'
markers = '--no-markers' not in sys.argv
out = sys.argv[1]

rows = [
    ['bear_f1_run', 'bear_f2_surge', 'bear_f3_shoot', 'bear_still'],
    ['bear_f1_run_left', 'bear_f2_surge_left', 'bear_f3_shoot_left', 'bear_still_left'],
    ['white_horned_f1_run', 'white_horned_f2_surge', 'white_horned_f3_shoot', 'white_horned_still'],
    ['white_horned_f1_run_left', 'white_horned_f2_surge_left', 'white_horned_f3_shoot_left', 'white_horned_still_left'],
    ['gun_point', 'gun_surge', 'gun_shoot', 'laser_short', 'laser_medium', 'laser_long'],
]
CELL_PAD = 24
LABEL = 22
img_rows = []
for r in rows:
    ims = [(n, Image.open(D + n + '.png').convert('RGBA')) for n in r]
    img_rows.append(ims)
row_h = [max(i.height for _, i in ims) + LABEL + CELL_PAD for ims in img_rows]
widths = [sum(i.width + CELL_PAD for _, i in ims) + CELL_PAD for ims in img_rows]
W, H = max(widths), sum(row_h) + CELL_PAD
sheet = Image.new('RGBA', (W, H), (255, 255, 255, 255))
d = ImageDraw.Draw(sheet)
s = 12
for y in range(0, H, s):
    for x in range(0, W, s):
        if (x // s + y // s) % 2:
            d.rectangle([x, y, x + s - 1, y + s - 1], fill=(205, 205, 215, 255))
y = CELL_PAD
for ims, rh in zip(img_rows, row_h):
    x = CELL_PAD
    for n, im in ims:
        d.rectangle([x - 2, y - 2, x + im.width + 1, y + im.height + 1], outline=(255, 0, 255, 255))
        sheet.alpha_composite(im, (x, y))
        base = n[:-5] if n.endswith('_left') else n
        f = F[base]
        left = n.endswith('_left')
        if markers and 'ax' in f:
            ax = f['ax_left'] if left else f['ax']
            mx = f['mx_left'] if left else f['mx']
            d.line([x, y + f['fy'], x + im.width, y + f['fy']], fill=(0, 200, 0, 255), width=1)
            d.line([x + ax, y, x + ax, y + im.height], fill=(0, 90, 255, 255), width=1)
            d.ellipse([x + mx - 4, y + f['my'] - 4, x + mx + 4, y + f['my'] + 4], outline=(255, 0, 0, 255), width=2)
        elif markers and 'mx' in f:
            d.ellipse([x + f['mx'] - 4, y + f['my'] - 4, x + f['mx'] + 4, y + f['my'] + 4], outline=(255, 0, 0, 255), width=2)
        elif markers and 'oy' in f:
            d.ellipse([x - 4, y + f['oy'] - 4, x + 4, y + f['oy'] + 4], outline=(255, 0, 0, 255), width=2)
        d.text((x, y + im.height + 4), f"{n} {im.width}x{im.height}", fill=(0, 0, 0, 255))
        x += im.width + CELL_PAD
    y += rh
sheet.convert('RGB').save(out)
print(out, sheet.size)
