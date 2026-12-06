"""Extract portal transition sprites from source_assets/portal/.

Portal_Drone.png / Spray_Can_portal.png — 1×3 sheets (left | center | right).
Uses the sheets' real alpha (soft snap); optional near-black key for residual
opaque black pads. Writes public/assets/sprites/portal/*.png + src/portalFrames.json.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'source_assets' / 'portal'
OUT = ROOT / 'public' / 'assets' / 'sprites' / 'portal'
META = ROOT / 'src' / 'portalFrames.json'
REPORT = ROOT / 'tools' / 'portal_extract_report.json'
PAD = 3
OUT.mkdir(parents=True, exist_ok=True)


def extract_thirds(path: Path, prefix: str, names: list[str], soft=16, hard=250, black_key=False, black_thresh=14):
    A = np.array(Image.open(path).convert('RGBA'))
    if black_key:
        A = A.copy()
        lum = A[..., :3].max(axis=2)
        A[lum < black_thresh, 3] = 0
        A[A[..., 3] == 0, :3] = 0
    h, w = A.shape[:2]
    frames = {}
    report = []
    for i, name in enumerate(names):
        x0, x1 = i * w // 3, (i + 1) * w // 3
        cell = A[:, x0:x1].copy()
        a = cell[..., 3].astype(int)
        a = np.where(a < soft, 0, np.where(a >= hard, 255, a))
        cell[..., 3] = a
        cell[a == 0, :3] = 0
        ys, xs = np.where(a > 0)
        xa0 = max(0, int(xs.min()) - PAD)
        xa1 = min(cell.shape[1], int(xs.max()) + 1 + PAD)
        ya0 = max(0, int(ys.min()) - PAD)
        ya1 = min(cell.shape[0], int(ys.max()) + 1 + PAD)
        arr = cell[ya0:ya1, xa0:xa1].copy()
        fname = f'{prefix}_{name}.png'
        Image.fromarray(arr).save(OUT / fname, optimize=True)
        ys2, xs2 = np.where(arr[..., 3] > 140)
        meta = {
            'w': int(arr.shape[1]), 'h': int(arr.shape[0]),
            'ax': round(float(xs2.mean()), 1),
            'fy': round(float(ys2.max()), 1),
            'cy': round(float(ys2.mean()), 1),
        }
        frames[f'{prefix}_{name}'] = meta
        al = arr[..., 3]
        report.append({
            'file': fname, 'size': [meta['w'], meta['h']],
            'corners': [int(al[0, 0]), int(al[0, -1]), int(al[-1, 0]), int(al[-1, -1])],
            'transparent_frac': round(float((al == 0).mean()), 3),
            'anchors': meta,
        })
        print(fname, meta['w'], 'x', meta['h'])
    return frames, report


def main():
    f1, r1 = extract_thirds(SRC / 'Portal_Drone.png', 'portal_drone', ['left', 'center', 'right'], black_key=False)
    f2, r2 = extract_thirds(SRC / 'Spray_Can_portal.png', 'spray_can_portal', ['left', 'center', 'right'], black_key=True)
    frames = {**f1, **f2}
    META.write_text(json.dumps(frames, indent=2) + '\n')
    REPORT.write_text(json.dumps({'portal_drone': r1, 'spray_can': r2, 'frames': frames}, indent=2) + '\n')
    print('wrote', META.relative_to(ROOT))


if __name__ == '__main__':
    main()
