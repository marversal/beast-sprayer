"""Extract Subway parallax layers from Beast_Sprayer_HUD3.jpg (flat reference).

Best-effort 5-layer split (speeds 0.10 / 0.25 / 0.45 / 0.65 / 1.0 in CONFIG.subway):
  1 far ceiling / pipes
  2 back tunnel wall
  3 train car (animates independently in game)
  4 midground walls / pillars / graffiti
  5 foreground platform

Source is JPEG RGB — no real alpha. Near-black keyed to transparent where it is
void (top/bottom letterbox + ceiling gaps). HUD stays separate functional UI.
Outputs stage-sized 1672×941 PNGs under public/assets/backgrounds/subway_*.png.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'source_assets' / 'subway' / 'Beast_Sprayer_HUD3.jpg'
OUT = ROOT / 'public' / 'assets' / 'backgrounds'
REPORT = ROOT / 'tools' / 'subway_extract_report.json'
STAGE = (1672, 941)
BLACK = 18

OUT.mkdir(parents=True, exist_ok=True)


def to_rgba(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    out = np.zeros(rgb.shape[:2] + (4,), dtype=np.uint8)
    out[..., :3] = rgb
    out[..., 3] = alpha
    out[alpha == 0, :3] = 0
    return out


def soft_alpha_from_luma(rgb: np.ndarray, thresh=BLACK):
    lum = rgb.max(axis=2).astype(np.int16)
    # hard kill near-black; soft ramp so pipe silhouettes keep a crisp edge
    a = np.clip((lum.astype(np.float32) - thresh) * (255.0 / 28.0), 0, 255).astype(np.uint8)
    a[lum < thresh] = 0
    a[lum >= thresh + 28] = 255
    return a


def resize_stage(arr: np.ndarray) -> np.ndarray:
    im = Image.fromarray(arr, 'RGBA')
    # fit content into stage, letterbox with transparent
    sw, sh = STAGE
    src_h, src_w = arr.shape[:2]
    scale = min(sw / src_w, sh / src_h)
    nw, nh = max(1, int(round(src_w * scale))), max(1, int(round(src_h * scale)))
    scaled = im.resize((nw, nh), Image.Resampling.NEAREST)
    canvas = Image.new('RGBA', STAGE, (0, 0, 0, 0))
    ox = (sw - nw) // 2
    oy = (sh - nh) // 2
    canvas.paste(scaled, (ox, oy), scaled)
    return np.array(canvas), {'scale': scale, 'offset': [ox, oy], 'fitted': [nw, nh]}


def band_mask(h, y0, y1, feather=18):
    m = np.zeros(h, dtype=np.float32)
    y0 = int(max(0, y0))
    y1 = int(min(h, y1))
    m[y0:y1] = 1.0
    if feather > 0 and y0 > 0:
        for i in range(feather):
            m[max(0, y0 - feather + i)] = (i + 1) / (feather + 1)
    if feather > 0 and y1 < h:
        for i in range(feather):
            m[min(h - 1, y1 + i)] = 1.0 - (i + 1) / (feather + 1)
    return m


def main():
    rgb = np.array(Image.open(SRC).convert('RGB'))
    h, w = rgb.shape[:2]
    base_a = soft_alpha_from_luma(rgb)
    # content band (letterbox already black)
    ys, xs = np.where(base_a > 0)
    y_min, y_max = int(ys.min()), int(ys.max()) + 1
    x_min, x_max = int(xs.min()), int(xs.max()) + 1
    report = {
        'source': str(SRC.relative_to(ROOT)),
        'source_size': [w, h],
        'content_bounds': [x_min, y_min, x_max, y_max],
        'note': 'Flat JPEG reference — layers are depth-band best-effort crops; black letterbox keyed to alpha.',
        'black_alpha': 'near-black (luma < 18) → transparent; soft ramp 18–46',
        'layers': {},
        'speeds': [0.10, 0.25, 0.45, 0.65, 1.0],
    }

    # Approximate depth bands in source pixels (tuned to HUD3 composition)
    # 1 ceiling/pipes, 2 back wall, 3 train, 4 mid walls/pillars, 5 platform
    bands = {
        1: (y_min, int(y_min + (y_max - y_min) * 0.28)),
        2: (int(y_min + (y_max - y_min) * 0.18), int(y_min + (y_max - y_min) * 0.62)),
        3: (int(y_min + (y_max - y_min) * 0.30), int(y_min + (y_max - y_min) * 0.74)),
        4: (int(y_min + (y_max - y_min) * 0.12), int(y_min + (y_max - y_min) * 0.78)),
        5: (int(y_min + (y_max - y_min) * 0.62), y_max),
    }

    # horizontal masks: train is centre; midground stronger on sides; platform full width
    x = np.linspace(0, 1, w, dtype=np.float32)
    centre = np.exp(-((x - 0.5) ** 2) / (2 * 0.28 ** 2))  # wide centre for the train car
    sides = 1.0 - centre * 0.85
    full = np.ones(w, dtype=np.float32)

    x_masks = {1: full, 2: full * 0.95, 3: centre, 4: sides, 5: full}
    names = {
        1: 'subway_layer1_far',
        2: 'subway_layer2_wall',
        3: 'subway_layer3_train',
        4: 'subway_layer4_mid',
        5: 'subway_layer5_platform',
    }
    labels = {
        1: 'far ceiling / pipes (speed 0.10)',
        2: 'back tunnel wall (speed 0.25)',
        3: 'train car — independent anim (speed 0.45)',
        4: 'midground walls / pillars / graffiti (speed 0.65)',
        5: 'foreground platform (speed 1.0)',
    }

    for i in range(1, 6):
        y0, y1 = bands[i]
        ym = band_mask(h, y0, y1, feather=22)
        # layer 3 (train): tighten to mid band + centre; suppress very purple side graffiti
        a = (base_a.astype(np.float32) * ym[:, None] * x_masks[i][None, :])
        if i == 3:
            # keep train body; only soft-reject extreme purple side graffiti
            r, g, b = rgb[..., 0].astype(np.float32), rgb[..., 1].astype(np.float32), rgb[..., 2].astype(np.float32)
            purple = (b > r + 40) & (b > g + 40) & (b > 110) & ((x[None, :] < 0.22) | (x[None, :] > 0.78))
            a[purple] *= 0.25
        if i == 4:
            # midground prefers sides; still keep pillars (centre-ish vertical bright blues)
            pass
        if i == 1:
            # far layer: keep only upper content; punch out denser mid colours a bit
            a[int(y_min + (y_max - y_min) * 0.35):, :] *= 0.2
        aa = np.clip(a, 0, 255).astype(np.uint8)
        layer = to_rgba(rgb, aa)
        staged, fit = resize_stage(layer)
        # slight blur on soft edges only for far layers (keep pixel look: skip)
        path = OUT / f'{names[i]}.png'
        Image.fromarray(staged).save(path, optimize=True)
        report['layers'][names[i]] = {
            'file': f'assets/backgrounds/{names[i]}.png',
            'label': labels[i],
            'source_band_y': [y0, y1],
            'fit': fit,
            'opaque_frac': round(float((staged[..., 3] > 40).mean()), 4),
            'corner_alpha': [int(staged[0, 0, 3]), int(staged[0, -1, 3]), int(staged[-1, 0, 3]), int(staged[-1, -1, 3])],
        }
        print(names[i], 'opaque', report['layers'][names[i]]['opaque_frac'])

    # Also ship a full composite fallback (all content, black→alpha) for debugging
    full = to_rgba(rgb, base_a)
    staged_full, fit_full = resize_stage(full)
    Image.fromarray(staged_full).save(OUT / 'subway_full.png', optimize=True)
    report['layers']['subway_full'] = {
        'file': 'assets/backgrounds/subway_full.png',
        'label': 'full composite fallback (not used for parallax draw)',
        'fit': fit_full,
        'opaque_frac': round(float((staged_full[..., 3] > 40).mean()), 4),
    }

    # Door spawn X hints in stage space (two door sets on the train)
    ox, oy = fit_full['offset']
    sc = fit_full['scale']
    # approximate door centres in source (two double-door sets)
    door_src = [(w * 0.38, (y_min + y_max) * 0.55), (w * 0.62, (y_min + y_max) * 0.55)]
    report['door_spawn_hints_stage'] = [
        [round(ox + x * sc, 1), round(oy + y * sc, 1)] for x, y in door_src
    ]
    report['platform_ground_y_hint'] = round(oy + y_max * sc - 8, 1)

    REPORT.write_text(json.dumps(report, indent=2) + '\n')
    print('wrote', REPORT.relative_to(ROOT))
    print('door hints', report['door_spawn_hints_stage'])
    print('ground hint', report['platform_ground_y_hint'])


if __name__ == '__main__':
    main()
