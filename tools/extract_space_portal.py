"""Extract Space Portal assets from source_assets/space_portal/.

Outputs:
  public/assets/sprites/space/cube_f{1..4}.png
  public/assets/sprites/space/{bear,white_horned}_{glide,surge,shoot}.png (+ _left)
  public/assets/backgrounds/space_layer1.png  (stars, stage-sized)
  public/assets/backgrounds/space_layer2.png  (cosmic objects, stage-sized)
  src/spaceFrames.json
  tools/space_portal_report.json

Frame mapping (sheet columns Glide | Surge A | Surge B | Shoot):
  Glide  -> glide (idle / slow flight)
  Surge A -> surge  (CHOSEN: clearer forward lean than Surge B; used for windup + move cycle)
  Shoot  -> shoot  (firing pose)
  Surge B is NOT shipped (documented choice).

Black backgrounds are chroma-keyed to real alpha. Bear left-facing frames paste eye ovals
un-mirrored so AK/CB stay readable (same approach as the ray-gun extractor).
"""
from __future__ import annotations

import json
import os
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'source_assets' / 'space_portal'
OUT_SPR = ROOT / 'public' / 'assets' / 'sprites' / 'space'
OUT_BG = ROOT / 'public' / 'assets' / 'backgrounds'
STAGE = (1672, 941)
PAD = 2
GLOW_R = 18

OUT_SPR.mkdir(parents=True, exist_ok=True)
OUT_BG.mkdir(parents=True, exist_ok=True)

report: dict = {'surge_choice': 'Surge A (column 2)', 'surge_reason': 'Clearer intermediate forward lean than Surge B; matches Glide→Surge→Shoot mapping'}
frames: dict = {}


def save_png(arr: np.ndarray, path: Path):
    Image.fromarray(arr).save(path, optimize=True)


def crop(arr: np.ndarray):
    ys, xs = np.where(arr[..., 3] > 0)
    x0, x1 = max(0, int(xs.min()) - PAD), min(arr.shape[1], int(xs.max()) + 1 + PAD)
    y0, y1 = max(0, int(ys.min()) - PAD), min(arr.shape[0], int(ys.max()) + 1 + PAD)
    return arr[y0:y1, x0:x1].copy(), [int(x0), int(y0), int(x1), int(y1)]


def snap_alpha(arr: np.ndarray, soft=24, hard=235):
    out = arr.copy()
    a = out[..., 3].astype(int)
    a = np.where(a < soft, 0, np.where(a >= hard, 255, a))
    out[..., 3] = a
    out[a == 0, :3] = 0
    return out


def transparency_info(arr: np.ndarray):
    al = arr[..., 3]
    return {
        'has_alpha_channel': True,
        'corner_alpha': [int(al[0, 0]), int(al[0, -1]), int(al[-1, 0]), int(al[-1, -1])],
        'edge_opaque_px': int((al[0] > 200).sum() + (al[-1] > 200).sum() + (al[:, 0] > 200).sum() + (al[:, -1] > 200).sum()),
        'transparent_frac': round(float((al == 0).mean()), 3),
    }


def extract_2x2_sheet(src_name, prefix, pose_label):
    """Extract 4 largest alpha components from a 2x2 sheet (reading order TL,TR,BL,BR)."""
    im = Image.open(SRC / src_name).convert('RGBA')
    A = np.array(im)
    op = A[..., 3] > 40
    lab, n = ndimage.label(op)
    objs = ndimage.find_objects(lab)
    sizes = ndimage.sum(op, lab, range(1, n + 1))
    order = sorted(range(1, n + 1), key=lambda i: sizes[i - 1], reverse=True)[:4]
    cents = []
    for i in order:
        ys, xs = objs[i - 1]
        cents.append(((ys.start + ys.stop) / 2, (xs.start + xs.stop) / 2, i))
    cents.sort(key=lambda t: (t[0] > A.shape[0] / 2, t[1]))
    dist, idx = ndimage.distance_transform_edt(lab == 0, return_indices=True)
    near = lab[idx[0], idx[1]]
    names = []
    for fi, (_, _, cid) in enumerate(cents, 1):
        sel = ((near == cid) & (dist <= GLOW_R) & (A[..., 3] > 0)) | (lab == cid)
        out = A.copy()
        out[~sel] = 0
        out = snap_alpha(out, soft=12, hard=250)
        arr, box = crop(out)
        name = f'{prefix}_f{fi}'
        save_png(arr, OUT_SPR / f'{name}.png')
        info = {
            'source': src_name,
            'source_bounds': box,
            'size': [arr.shape[1], arr.shape[0]],
            'pose': pose_label,
            'transparency': transparency_info(arr),
        }
        report[name] = info
        frames[name] = {'w': arr.shape[1], 'h': arr.shape[0]}
        names.append(name)
        print(name, info['size'], box)
    return names


# --------------------------------------------------------------------------- cube (2x2 sheet) + DATABOT
def extract_cube():
    cube_frames = extract_2x2_sheet('green-cube-sprite-sheet.png', 'cube', 'idle_float')
    report['cube_order'] = cube_frames
    report['green_cube_3d'] = {
        'source': 'green-cube-3d.png',
        'note': 'concept reference only; shipped frames come from green-cube-sprite-sheet.png',
    }


def extract_databot():
    # DATABOT_drone.png is the real DATA DRONE sheet (pixel-identical to green-cube-sprite-sheet.png;
    # extracted under databot_f* so enemies and the portal cube stay independently named).
    names = extract_2x2_sheet('DATABOT_drone.png', 'databot', 'idle_hover')
    report['databot_order'] = names
    report['data_drones'] = {
        'art': 'assets/sprites/space/databot_f{1..4}.png from DATABOT_drone.png',
        'attack': 'code-drawn red laser beam VFX',
        'stun': 'on hit: player stunSeconds (see CONFIG.spacePortal.dataDrone)',
    }


# --------------------------------------------------------------------------- beasts (2x4 sheet)
def gold_mask(a):
    r, g, b = a[..., 0].astype(int), a[..., 1].astype(int), a[..., 2].astype(int)
    return (a[..., 3] > 180) & (r > 190) & (g > 120) & (b < 120) & (r - b > 90)


def head_center(arr):
    h, w = arr.shape[:2]
    op = arr[..., 3] > 200
    ys = np.where(op.any(axis=1))[0]
    top = int(ys.min())
    band = op[top + int(0.12 * h): top + int(0.28 * h)]
    cols = band.any(axis=0)
    xs = np.where(cols)[0]
    left = int(xs.min())
    run_end = left
    while run_end + 1 < w and cols[run_end + 1]:
        run_end += 1
    return (left + run_end) / 2.0


def feet_y(arr):
    ys = np.where((arr[..., 3] > 128).any(axis=1))[0]
    return int(ys.max())


def muzzle_of(arr):
    gm = gold_mask(arr)
    ys, xs = np.where(gm)
    if len(xs) == 0:
        return (float(arr.shape[1] - 1), float(arr.shape[0] * 0.45))
    # prefer gold near the right edge (barrel tip facing right)
    xm = int(xs.max())
    sel = xs >= xm - 8
    # among tip columns, take mid of the brightest/highest cluster around gun height
    return (float(xm), float(ys[sel].mean()))


def eye_boxes(arr):
    h, w = arr.shape[:2]
    r, g, b = arr[..., 0].astype(int), arr[..., 1].astype(int), arr[..., 2].astype(int)
    cream = (arr[..., 3] > 200) & (r > 205) & (g > 150) & (b > 110) & (r - b > 45) & (r - b < 120)
    ys = np.where((arr[..., 3] > 200).any(axis=1))[0]
    top = int(ys.min())
    band = np.zeros_like(cream)
    band[top + int(0.08 * h): top + int(0.42 * h)] = True
    c = ndimage.binary_closing(cream & band, iterations=2)
    l2, n2 = ndimage.label(c)
    if n2 < 2:
        return None
    sz = ndimage.sum(c, l2, range(1, n2 + 1))
    order = np.argsort(sz)[::-1][:2]
    objs2 = ndimage.find_objects(l2)
    boxes = [(objs2[o][1].start - 5, objs2[o][0].start - 5, objs2[o][1].stop + 5, objs2[o][0].stop + 5) for o in order]
    return sorted(boxes)


def ellipse_mask(w, h):
    yy, xx = np.mgrid[0:h, 0:w]
    return (((xx - (w - 1) / 2) / (w / 2)) ** 2 + ((yy - (h - 1) / 2) / (h / 2)) ** 2) <= 1.0


def extract_beasts():
    # Prefer the updated sheet; fall back to the original ref if missing.
    sheet = SRC / 'Beast_Sprayer_Space_Assets.png'
    if not sheet.exists():
        sheet = SRC / 'beast-spaceportal-ref.png'
    report['beast_sheet'] = sheet.name
    im = Image.open(sheet).convert('RGBA')
    A = np.array(im)
    r, g, b = A[..., 0].astype(int), A[..., 1].astype(int), A[..., 2].astype(int)
    black = (r < 16) & (g < 16) & (b < 16)
    fg = ~black
    # reconnect thin gaps (black clothing vs black bg) without swallowing the whole sheet
    closed = ndimage.binary_closing(fg, structure=np.ones((3, 3)), iterations=2)
    lab, n = ndimage.label(closed)
    sizes = ndimage.sum(closed, lab, range(1, n + 1))
    # keep large cores only
    cores = {i + 1 for i, s in enumerate(sizes) if s >= 12000}
    core_img = np.where(np.isin(lab, list(cores)), lab, 0)
    dist_c, idx_c = ndimage.distance_transform_edt(core_img == 0, return_indices=True)
    # assign small blobs (flame particles) to nearest core
    sprite_of = {}
    for i in range(1, n + 1):
        if i in cores:
            sprite_of[i] = i
            continue
        ys, xs = np.where(lab == i)
        y, x = int(ys.mean()), int(xs.mean())
        nearest = int(core_img[idx_c[0][y, x], idx_c[1][y, x]])
        if nearest:
            sprite_of[i] = nearest

    # map cores to (char, pose) by centroid
    pose_names = ['glide', 'surge', 'shoot']  # Surge A only; Surge B dropped
    # column centers for Glide / SurgeA / SurgeB / Shoot
    col_x = [150, 510, 860, 1160]
    row_y = [230, 700]  # bear, white_horned
    chars = ['bear', 'white_horned']

    def classify(cx, cy):
        row = 0 if cy < 470 else 1
        col = int(np.argmin([abs(cx - x) for x in col_x]))
        return chars[row], col

    core_meta = {}
    for cid in cores:
        ys, xs = np.where(lab == cid)
        cy, cx = float(ys.mean()), float(xs.mean())
        ch, col = classify(cx, cy)
        core_meta[cid] = {'char': ch, 'col': col, 'cx': cx, 'cy': cy, 'size': int(sizes[cid - 1])}

    # for each (char, pose-col) keep the largest core; skip Surge B (col 2)
    wanted_cols = {0: 'glide', 1: 'surge', 3: 'shoot'}
    chosen = {}
    for cid, meta in core_meta.items():
        key = (meta['char'], meta['col'])
        if meta['col'] not in wanted_cols:
            report.setdefault('skipped_surge_b', []).append(meta)
            continue
        prev = chosen.get(key)
        if prev is None or meta['size'] > prev[1]['size']:
            chosen[key] = (cid, meta)

    # soft edge assignment
    dist, idx = ndimage.distance_transform_edt(lab == 0, return_indices=True)
    near = lab[idx[0], idx[1]]

    for (ch, col), (cid, meta) in sorted(chosen.items(), key=lambda kv: (kv[0][0], kv[0][1])):
        pose = wanted_cols[col]
        # collect this core + its small blobs + soft fringe
        member = {i for i, root in sprite_of.items() if root == cid}
        sel = np.zeros(lab.shape, bool)
        for mid in member:
            sel |= (near == mid) & (dist <= GLOW_R)
        sel |= (lab == cid)
        sel &= fg | (A[..., 3] > 0)
        # keep original RGB; set alpha from selection (soft fringe from source if any)
        out = np.zeros_like(A)
        out[sel, :3] = A[sel, :3]
        # alpha: full for solid fg, soft for near-black fringe already excluded
        a = np.zeros(lab.shape, np.uint8)
        a[sel & fg] = 255
        # soft anti-alias: pixels that were near-black but selected get low alpha skipped;
        # recover soft edges from original non-black with partial luminance
        fringe = sel & (~fg) & ((r + g + b) > 8)
        a[fringe] = np.clip((r + g + b)[fringe] // 2, 0, 180).astype(np.uint8)
        # also keep partially-bright pixels in selection
        soft = sel & fg & ((r < 40) | (g < 40) | (b < 40))
        # already 255
        out[..., 3] = a
        out = snap_alpha(out, soft=20, hard=240)
        arr, box = crop(out)
        name = f'{ch}_{pose}'
        save_png(arr, OUT_SPR / f'{name}.png')
        ax = head_center(arr)
        fy = feet_y(arr)
        mx, my = muzzle_of(arr)
        frames[name] = {
            'w': arr.shape[1], 'h': arr.shape[0],
            'ax': round(ax, 1), 'fy': fy,
            'mx': round(mx, 1), 'my': round(my, 1),
        }
        report[name] = {
            'source_bounds': box,
            'size': [arr.shape[1], arr.shape[0]],
            'pose': pose,
            'sheet_column': {0: 'Glide', 1: 'Surge A', 3: 'Shoot'}[col],
            **frames[name],
            'transparency': transparency_info(arr),
        }
        print(name, report[name]['size'], report[name]['sheet_column'])

    # left-facing
    for ch in chars:
        for pose in ('glide', 'surge', 'shoot'):
            nm = f'{ch}_{pose}'
            path = OUT_SPR / f'{nm}.png'
            arr = np.array(Image.open(path).convert('RGBA'))
            flipped = arr[:, ::-1].copy()
            h, w = arr.shape[:2]
            if ch == 'bear':
                eb = eye_boxes(arr)
                report[nm]['eye_boxes'] = eb
                if eb:
                    (a0, ay0, a1, ay1), (b0, by0, b1, by1) = eb
                    for (sx0, sy0, sx1, sy1), (tx0, ty0, tx1, ty1) in (
                        ((a0, ay0, a1, ay1), (w - b1, by0, w - b0, by1)),
                        ((b0, by0, b1, by1), (w - a1, ay0, w - a0, ay1)),
                    ):
                        sx0c, sy0c = max(0, sx0), max(0, sy0)
                        sx1c, sy1c = min(w, sx1), min(h, sy1)
                        patch = arr[sy0c:sy1c, sx0c:sx1c]
                        ph, pw = patch.shape[:2]
                        cx, cy = (tx0 + tx1) // 2, (ty0 + ty1) // 2
                        dx0, dy0 = cx - pw // 2, cy - ph // 2
                        if dy0 < 0 or dx0 < 0 or dy0 + ph > h or dx0 + pw > w:
                            continue
                        m = ellipse_mask(pw, ph) & (patch[..., 3] > 0)
                        dst = flipped[dy0:dy0 + ph, dx0:dx0 + pw]
                        dst[m] = patch[m]
            save_png(flipped, OUT_SPR / f'{nm}_left.png')
            frames[nm]['ax_left'] = round(w - frames[nm]['ax'], 1)
            frames[nm]['mx_left'] = round(w - frames[nm]['mx'], 1)
            report[nm]['ax_left'] = frames[nm]['ax_left']
            report[nm]['mx_left'] = frames[nm]['mx_left']


# --------------------------------------------------------------------------- backgrounds
def _strip_edge_black_cols(arr: np.ndarray, thr: int = 8, min_frac: float = 0.85) -> np.ndarray:
    """Drop leading/trailing near-black columns (source pad) so wrap tiles don't flash a seam."""
    h, w, _ = arr.shape
    def is_black(x: int) -> bool:
        c = arr[:, x, :3]
        return float(((c[:, 0] < thr) & (c[:, 1] < thr) & (c[:, 2] < thr)).mean()) >= min_frac
    x0, x1 = 0, w
    while x0 < x1 and is_black(x0):
        x0 += 1
    while x1 > x0 and is_black(x1 - 1):
        x1 -= 1
    return arr if (x0 == 0 and x1 == w) else arr[:, x0:x1].copy()


def _make_seamless_x(arr: np.ndarray, blend: int = 72) -> np.ndarray:
    """Crossfade the right edge into the left edge so horizontal wrap is seamless."""
    h, w, _ = arr.shape
    out = arr.astype(np.float32).copy()
    b = max(8, min(blend, w // 4))
    for i in range(b):
        t = (i + 1) / (b + 1)  # toward 1 at the rightmost pixel
        # right strip fades toward matching left strip (tile neighbour)
        out[:, w - b + i] = (1.0 - t) * out[:, w - b + i] + t * out[:, i]
    out = np.clip(out, 0, 255).astype(np.uint8)
    out[..., 3] = 255
    return out


def extract_backgrounds():
    for src_name, out_name, note in (
        ('layer1-deep-space-stars.png', 'space_layer1.png', 'parallax Layer 1 (stars, slow)'),
        ('layer2-cosmic-objects.png', 'space_layer2.png', 'parallax Layer 2 (cosmic objects, faster)'),
    ):
        im = Image.open(SRC / src_name).convert('RGBA')
        # cover stage while preserving aspect (center-crop)
        tw, th = STAGE
        sw, sh = im.size
        scale = max(tw / sw, th / sh)
        nw, nh = int(round(sw * scale)), int(round(sh * scale))
        resized = im.resize((nw, nh), Image.Resampling.NEAREST)
        left = (nw - tw) // 2
        top = (nh - th) // 2
        cropped = resized.crop((left, top, left + tw, top + th))
        arr = np.array(cropped)
        # Layer 2 source has a black right pad that becomes a vertical seam when tiled.
        # Strip edge pads, re-letterbox to stage size, then wrap-blend for seamless scroll.
        stripped = _strip_edge_black_cols(arr)
        if stripped.shape[1] != tw:
            # scale width back to stage (height already th)
            tmp = Image.fromarray(stripped).resize((tw, th), Image.Resampling.NEAREST)
            arr = np.array(tmp)
        else:
            arr = stripped
        arr = _make_seamless_x(arr, blend=72 if 'layer2' in out_name else 48)
        Image.fromarray(arr).save(OUT_BG / out_name, optimize=True)
        report[out_name] = {
            'source': src_name,
            'source_size': [sw, sh],
            'size': [tw, th],
            'note': note,
            'method': 'nearest-neighbor scale + center crop to 1672x941; strip black edge pads; horizontal wrap-blend for seamless parallax tile',
        }
        print(out_name, [tw, th], note)


def main():
    extract_cube()
    extract_databot()
    extract_beasts()
    extract_backgrounds()
    report['neon_hud_ref'] = {
        'source': 'neon-pixel-space-shooter-hud.png',
        'note': 'visual reference for space HUD / backdrop identity; live HUD remains DOM panels',
    }
    json.dump(frames, open(ROOT / 'src' / 'spaceFrames.json', 'w'), indent=1)
    json.dump(report, open(ROOT / 'tools' / 'space_portal_report.json', 'w'), indent=1)
    print('wrote', len(frames), 'frame entries')


if __name__ == '__main__':
    main()
