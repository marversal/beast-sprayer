"""Extract portal transition sprites from source_assets/portal/.

Portal_Drone.png — 1×3 sheet (left | center | right), real alpha.
Winged_Spray_Can_portal.png — 1×3 purple winged spray can (left-tilt | center | right-tilt).
  White pad + sticker-outline halo are flood-keyed so the sprite sits cleanly on dark Space.

Writes public/assets/sprites/portal/*.png + src/portalFrames.json.
Output names stay spray_can_portal_{left,center,right}.png for the game loader.
"""
from __future__ import annotations

import json
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'source_assets' / 'portal'
OUT = ROOT / 'public' / 'assets' / 'sprites' / 'portal'
META = ROOT / 'src' / 'portalFrames.json'
REPORT = ROOT / 'tools' / 'portal_extract_report.json'
PAD = 2
OUT.mkdir(parents=True, exist_ok=True)


def soft_snap_alpha(cell: np.ndarray, soft=16, hard=250) -> np.ndarray:
    out = cell.copy()
    a = out[..., 3].astype(int)
    a = np.where(a < soft, 0, np.where(a >= hard, 255, a))
    out[..., 3] = a
    out[a == 0, :3] = 0
    return out


def crop_opaque(arr: np.ndarray, pad: int = PAD) -> np.ndarray:
    a = arr[..., 3]
    ys, xs = np.where(a > 0)
    if len(xs) == 0:
        return arr
    ya0 = max(0, int(ys.min()) - pad)
    ya1 = min(arr.shape[0], int(ys.max()) + 1 + pad)
    xa0 = max(0, int(xs.min()) - pad)
    xa1 = min(arr.shape[1], int(xs.max()) + 1 + pad)
    return arr[ya0:ya1, xa0:xa1].copy()


def frame_meta(arr: np.ndarray) -> dict:
    ys, xs = np.where(arr[..., 3] > 140)
    return {
        'w': int(arr.shape[1]), 'h': int(arr.shape[0]),
        'ax': round(float(xs.mean()), 1),
        'fy': round(float(ys.max()), 1),
        'cy': round(float(ys.mean()), 1),
    }


def save_frame(arr: np.ndarray, fname: str) -> dict:
    Image.fromarray(arr).save(OUT / fname, optimize=True)
    meta = frame_meta(arr)
    al = arr[..., 3]
    return {
        'file': fname,
        'size': [meta['w'], meta['h']],
        'corners': [int(al[0, 0]), int(al[0, -1]), int(al[-1, 0]), int(al[-1, -1])],
        'transparent_frac': round(float((al == 0).mean()), 3),
        'anchors': meta,
        'meta_key': fname.replace('.png', ''),
    }


def extract_thirds_simple(path: Path, prefix: str, names: list[str], black_key=False, black_thresh=14):
    A = np.array(Image.open(path).convert('RGBA'))
    if black_key:
        A = A.copy()
        lum = A[..., :3].max(axis=2)
        A[lum < black_thresh, 3] = 0
        A[A[..., 3] == 0, :3] = 0
    h, w = A.shape[:2]
    frames, report = {}, []
    for i, name in enumerate(names):
        x0, x1 = i * w // 3, (i + 1) * w // 3
        cell = soft_snap_alpha(A[:, x0:x1])
        arr = crop_opaque(cell)
        fname = f'{prefix}_{name}.png'
        info = save_frame(arr, fname)
        frames[info['meta_key']] = info['anchors']
        report.append(info)
        print(fname, info['size'][0], 'x', info['size'][1])
    return frames, report


def is_pad_white(rgb, a) -> bool:
    if a < 8:
        return True
    mn, mx = int(rgb.min()), int(rgb.max())
    if mn >= 232 and (mx - mn) <= 20:
        return True
    if mn >= 210 and (mx - mn) <= 10:
        return True
    return False


def is_sticker_white(rgb, a) -> bool:
    """Pale sticker-halo pixels eatable from the outside (not black outline / chroma art)."""
    if a < 8:
        return True
    r, g, b = map(int, rgb)
    mn, mx = min(r, g, b), max(r, g, b)
    if mn >= 190 and (mx - mn) <= 35:
        return True
    if mn >= 170 and (mx - mn) <= 18 and (r + g + b) / 3 >= 185:
        return True
    if mn >= 140 and (mx - mn) <= 40 and (r + g + b) / 3 >= 160 and a < 250:
        return True
    return False


def is_black_outline(rgb, a) -> bool:
    if a < 40:
        return False
    return int(rgb.max()) < 55 and int(rgb.mean()) < 40


def clean_winged_cell(cell: np.ndarray) -> np.ndarray:
    """Remove white pad + outer sticker halo; keep black outline and interior chrome."""
    out = cell.copy()
    ch, cw = out.shape[:2]

    # Flood pad / letterbox white from edges + existing transparent
    bg = np.zeros((ch, cw), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    def seed_pad(y, x):
        if not bg[y, x] and is_pad_white(out[y, x, :3], out[y, x, 3]):
            bg[y, x] = True
            q.append((y, x))

    for x in range(cw):
        seed_pad(0, x)
        seed_pad(ch - 1, x)
    for y in range(ch):
        seed_pad(y, 0)
        seed_pad(y, cw - 1)
    ys, xs = np.where(out[..., 3] < 8)
    for y, x in zip(ys.tolist(), xs.tolist()):
        if not bg[y, x]:
            bg[y, x] = True
            q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < ch and 0 <= nx < cw and not bg[ny, nx]:
                if is_pad_white(out[ny, nx, :3], out[ny, nx, 3]):
                    bg[ny, nx] = True
                    q.append((ny, nx))
    out[bg, 3] = 0
    out[bg, :3] = 0

    # Eat sticker halo: flood from transparent through pale whites; stop at black outline
    eat = np.zeros((ch, cw), dtype=bool)
    q = deque()
    ys, xs = np.where(out[..., 3] == 0)
    for y, x in zip(ys.tolist(), xs.tolist()):
        eat[y, x] = True
        q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in (
            (y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1),
            (y - 1, x - 1), (y - 1, x + 1), (y + 1, x - 1), (y + 1, x + 1),
        ):
            if not (0 <= ny < ch and 0 <= nx < cw) or eat[ny, nx]:
                continue
            rgb = out[ny, nx, :3]
            a = int(out[ny, nx, 3])
            if a == 0 or is_sticker_white(rgb, a):
                if a > 0 and is_black_outline(rgb, a):
                    continue
                eat[ny, nx] = True
                q.append((ny, nx))
    sticker = eat & (out[..., 3] > 0)
    out[sticker, 3] = 0
    out[sticker, :3] = 0

    # Soft fringe: remaining pale pixels touching transparent
    a = out[..., 3]
    rgb = out[..., :3].astype(np.int16)
    trans = a == 0
    neigh = np.zeros_like(trans)
    neigh[:-1] |= trans[1:]
    neigh[1:] |= trans[:-1]
    neigh[:, :-1] |= trans[:, 1:]
    neigh[:, 1:] |= trans[:, :-1]
    mn = rgb.min(axis=2)
    mx = rgb.max(axis=2)
    mean = rgb.mean(axis=2)
    purple = (rgb[..., 0] > 90) & (rgb[..., 2] > 100) & (rgb[..., 1] < rgb[..., 0] - 10)
    fringe = neigh & (a > 0) & (mn >= 150) & ((mx - mn) <= 45) & (mean >= 155) & ~purple
    out[fringe, 3] = 0
    out[fringe, :3] = 0

    return soft_snap_alpha(out)


def extract_winged_spray_can(path: Path, prefix: str = 'spray_can_portal'):
    A = np.array(Image.open(path).convert('RGBA'))
    h, w = A.shape[:2]
    names = ['left', 'center', 'right']
    frames, report = {}, []
    for i, name in enumerate(names):
        x0, x1 = i * w // 3, (i + 1) * w // 3
        arr = crop_opaque(clean_winged_cell(A[:, x0:x1]))
        fname = f'{prefix}_{name}.png'
        info = save_frame(arr, fname)
        info['source'] = path.name
        frames[info['meta_key']] = info['anchors']
        report.append(info)
        print(fname, info['size'][0], 'x', info['size'][1])
    return frames, report


def main():
    winged = SRC / 'Winged_Spray_Can_portal.png'
    if not winged.exists():
        raise SystemExit(f'missing {winged}')
    f1, r1 = extract_thirds_simple(SRC / 'Portal_Drone.png', 'portal_drone', ['left', 'center', 'right'])
    f2, r2 = extract_winged_spray_can(winged)
    frames = {**f1, **f2}
    META.write_text(json.dumps(frames, indent=2) + '\n')
    REPORT.write_text(json.dumps({
        'portal_drone': r1,
        'spray_can': r2,
        'spray_can_source': winged.name,
        'frames': frames,
    }, indent=2) + '\n')
    print('wrote', META.relative_to(ROOT))


if __name__ == '__main__':
    main()
