"""Extract Space Portal combat drones from Beast_Sprayer_drones.png.

Sheet: 2 rows × 3 views (front | 3/4 | side), black → real alpha.
  Row 0 = heavy combat drone  → space_drone_heavy_{front,tq,side}.png
  Row 1 = agile scout drone   → space_drone_scout_{front,tq,side}.png

Space Portal waves only (CONFIG.spacePortal). Alley drones.png stays for City Alley.
Heavy = swarm combat; Scout carries the former DATABOT stun-laser behaviour.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'source_assets' / 'subway' / 'Beast_Sprayer_drones.png'
OUT = ROOT / 'public' / 'assets' / 'sprites' / 'space'
META = ROOT / 'src' / 'spaceDroneFrames.json'
REPORT = ROOT / 'tools' / 'space_drones_report.json'
PAD = 2
BLACK = 22

OUT.mkdir(parents=True, exist_ok=True)

VIEWS = ['front', 'tq', 'side']  # columns: front | 3/4 | side
ROWS = ['heavy', 'scout']


def snap_alpha(arr: np.ndarray, soft=16, hard=245):
    out = arr.copy()
    a = out[..., 3].astype(int)
    a = np.where(a < soft, 0, np.where(a >= hard, 255, a))
    out[..., 3] = a
    out[a == 0, :3] = 0
    return out


def black_key(arr: np.ndarray, thresh=BLACK):
    out = arr.copy()
    lum = out[..., :3].max(axis=2)
    kill = lum < thresh
    out[kill, 3] = 0
    out[out[..., 3] == 0, :3] = 0
    return out


def crop(arr: np.ndarray):
    ys, xs = np.where(arr[..., 3] > 0)
    if len(xs) == 0:
        raise RuntimeError('empty sprite')
    x0 = max(0, int(xs.min()) - PAD)
    x1 = min(arr.shape[1], int(xs.max()) + 1 + PAD)
    y0 = max(0, int(ys.min()) - PAD)
    y1 = min(arr.shape[0], int(ys.max()) + 1 + PAD)
    return arr[y0:y1, x0:x1].copy(), [int(x0), int(y0), int(x1), int(y1)]


def transparency_info(arr: np.ndarray):
    al = arr[..., 3]
    return {
        'has_alpha_channel': True,
        'corner_alpha': [int(al[0, 0]), int(al[0, -1]), int(al[-1, 0]), int(al[-1, -1])],
        'edge_opaque_px': int(
            (al[0] > 200).sum() + (al[-1] > 200).sum() + (al[:, 0] > 200).sum() + (al[:, -1] > 200).sum()
        ),
        'transparent_frac': round(float((al == 0).mean()), 3),
    }


def main():
    im = Image.open(SRC).convert('RGBA')
    A = black_key(np.array(im))
    h, w = A.shape[:2]
    frames = {}
    report = {
        'source': str(SRC.relative_to(ROOT)),
        'source_size': [w, h],
        'layout': '2 rows × 3 views (front / 3-4 / side); black→alpha',
        'mapping': {
            'heavy': 'space swarm combat drone (replaces plain enemies/drones.png in Space Portal)',
            'scout': 'agile scout; keeps DATA DRONE / DATABOT stun-laser behaviour',
        },
        'sprites': {},
    }

    for r, kind in enumerate(ROWS):
        for c, view in enumerate(VIEWS):
            x0, x1 = c * w // 3, (c + 1) * w // 3
            y0, y1 = r * h // 2, (r + 1) * h // 2
            cell = A[y0:y1, x0:x1].copy()
            cell = snap_alpha(cell)
            arr, local_box = crop(cell)
            name = f'space_drone_{kind}_{view}'
            path = OUT / f'{name}.png'
            Image.fromarray(arr).save(path, optimize=True)
            # pivot = visual centre; muzzle ≈ forward gun tip (leftward art → leftmost gold/yellow on side/tq)
            ys, xs = np.where(arr[..., 3] > 180)
            ax = float(xs.mean())
            fy = float(ys.max())  # draw pivot near underside
            # muzzle: leftmost opaque in lower 55% for left-facing profiles; centre for front
            if view == 'front':
                mx = float(xs.mean())
                my = float(np.percentile(ys, 62))
            else:
                lo = ys > arr.shape[0] * 0.35
                mx = float(xs[lo].min()) if lo.any() else float(xs.min())
                my = float(ys[lo][xs[lo].argmin()]) if lo.any() else float(ys.mean())
            frames[f'{kind}_{view}'] = {
                'w': int(arr.shape[1]), 'h': int(arr.shape[0]),
                'ax': round(ax, 1), 'fy': round(fy, 1),
                'mx': round(mx, 1), 'my': round(my, 1),
            }
            abs_box = [x0 + local_box[0], y0 + local_box[1], x0 + local_box[2], y0 + local_box[3]]
            report['sprites'][name] = {
                'file': f'assets/sprites/space/{name}.png',
                'kind': kind, 'view': view,
                'cell': [x0, y0, x1, y1],
                'source_bounds': abs_box,
                'size': [int(arr.shape[1]), int(arr.shape[0])],
                'transparency': transparency_info(arr),
                'anchors': frames[f'{kind}_{view}'],
            }
            print(name, arr.shape[1], 'x', arr.shape[0], 'box', abs_box)

    META.write_text(json.dumps(frames, indent=2) + '\n')
    REPORT.write_text(json.dumps(report, indent=2) + '\n')
    print('wrote', META.relative_to(ROOT), REPORT.relative_to(ROOT))


if __name__ == '__main__':
    main()
