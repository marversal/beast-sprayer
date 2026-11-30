#!/usr/bin/env python3
"""Extract Beast Speeder frames from Beast_Sprayer_Speeders.png.

Sheet layout (2 rows × 3 views, already with real alpha):
  Row 0 (bear):        3/4-right | front | 3/4-left
  Row 1 (white_horned): 3/4-right | front | 3/4-left

Outputs: public/assets/sprites/space/{bear,white_horned}_{right,front,left}.png
Muzzle tip = brightest yellow glow near the blaster tip (right-side view).
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'source_assets' / 'space_portal' / 'Beast_Sprayer_Speeders.png'
OUT = ROOT / 'public' / 'assets' / 'sprites' / 'space'
META = ROOT / 'src' / 'spaceFrames.json'

VIEWS = ('right', 'front', 'left')  # column order left→right
CHARS = ('bear', 'white_horned')    # row order top→bottom


def pad_crop(A: np.ndarray, ys, xs, pad: int = 6) -> np.ndarray:
  y0, y1 = max(0, ys.min() - pad), min(A.shape[0], ys.max() + 1 + pad)
  x0, x1 = max(0, xs.min() - pad), min(A.shape[1], xs.max() + 1 + pad)
  return A[y0:y1, x0:x1].copy()


def muzzle_offset(crop: np.ndarray, view: str) -> dict:
  """Find gold blaster tip. Right view → tip on right; left → tip on left; front → tip near center-right."""
  r, g, b, a = [crop[..., i].astype(int) for i in range(4)]
  # Gold / yellow glow of blaster tip
  gold = (a > 40) & (r > 180) & (g > 140) & (b < 120) & (r > g) & (g > b)
  if gold.sum() < 8:
    gold = (a > 40) & (r > 160) & (g > 120) & (b < 140)
  ys, xs = np.where(gold)
  h, w = crop.shape[:2]
  if len(xs) == 0:
    # fallback: right/left edge mid, front center
    if view == 'left':
      return {'x': int(w * 0.12), 'y': int(h * 0.55)}
    if view == 'front':
      return {'x': int(w * 0.55), 'y': int(h * 0.62)}
    return {'x': int(w * 0.88), 'y': int(h * 0.55)}
  if view == 'left':
    # leftmost gold cluster
    tip_x = int(xs.min())
    tip_y = int(np.median(ys[xs <= xs.min() + 8]))
  elif view == 'front':
    tip_x = int(np.percentile(xs, 70))
    tip_y = int(np.median(ys[xs >= tip_x - 6]))
  else:
    tip_x = int(xs.max())
    tip_y = int(np.median(ys[xs >= xs.max() - 8]))
  return {'x': tip_x, 'y': tip_y}


def main() -> None:
  A = np.array(Image.open(SRC).convert('RGBA'))
  # Sheet already carries real alpha — do NOT black-key (dark fur would fragment).
  op = A[..., 3] > 40
  lab, n = ndimage.label(op)
  sizes = ndimage.sum(op, lab, range(1, n + 1))
  # Expect 6 large speeder silhouettes
  cores = [i + 1 for i, s in enumerate(sizes) if s >= 50000]
  assert len(cores) == 6, f'expected 6 speeder cores, got {len(cores)} sizes={[int(sizes[i-1]) for i in cores]}'

  # Row band by bbox top (centroids' cy can differ by a few px within a row and
  # scramble left↔right). Then sort by cx → columns: 3/4-right | front | 3/4-left.
  def bbox_top(i: int) -> int:
    ys, _ = np.where(lab == i)
    return int(ys.min())

  def bbox_cx(i: int) -> float:
    _, xs = np.where(lab == i)
    return float(xs.mean())

  tops = {i: bbox_top(i) for i in cores}
  # Two rows: cluster tops (gap >> within-row jitter)
  row0_top = min(tops.values())
  cores = sorted(
    cores,
    key=lambda i: (0 if tops[i] < row0_top + 200 else 1, bbox_cx(i)),
  )
  assert len(cores) == 6
  print('order (row,cx):', [(0 if tops[i] < row0_top + 200 else 1, round(bbox_cx(i))) for i in cores])

  OUT.mkdir(parents=True, exist_ok=True)
  # Remove legacy jetpack glide/surge/shoot frames
  for p in OUT.glob('*_glide*.png'):
    p.unlink()
  for p in OUT.glob('*_surge*.png'):
    p.unlink()
  for p in OUT.glob('*_shoot*.png'):
    p.unlink()

  frames: dict = {}
  if META.exists():
    frames = json.loads(META.read_text())
  # Drop old jetpack keys
  for k in list(frames.keys()):
    if any(k.endswith('_' + p) or k.endswith('_' + p + '_left') for p in ('glide', 'surge', 'shoot')):
      if k.startswith('bear_') or k.startswith('white_horned_'):
        del frames[k]
    if k.endswith('_glide') or k.endswith('_surge') or k.endswith('_shoot'):
      if k.startswith('bear_') or k.startswith('white_horned_'):
        frames.pop(k, None)

  for idx, lab_i in enumerate(cores):
    ch = CHARS[idx // 3]
    view = VIEWS[idx % 3]
    ys, xs = np.where(lab == lab_i)
    crop = pad_crop(A, ys, xs, pad=4)
    # Soften residual dark fringe
    a = crop[..., 3]
    crop[..., 3] = np.where((a > 0) & (a < 30), 0, a).astype(np.uint8)
    name = f'{ch}_{view}'
    Image.fromarray(crop).save(OUT / f'{name}.png')
    h, w = int(crop.shape[0]), int(crop.shape[1])
    mz = muzzle_offset(crop, view)
    # Flight pivot = sprite centre (player.x/y is mid-body in space).
    # Dedicated left/right/front art — no ax_left / mx_left mirrors.
    frames[name] = {
      'w': w,
      'h': h,
      'ax': round(w / 2, 1),
      'fy': round(h / 2, 1),
      'mx': float(mz['x']),
      'my': float(mz['y']),
      'view': view,
      'character': ch,
    }
    print(f'{name}: {w}x{h} muzzle=({mz["x"]},{mz["y"]})')

  META.write_text(json.dumps(frames, indent=2) + '\n')
  print('wrote', META)


if __name__ == '__main__':
  main()
