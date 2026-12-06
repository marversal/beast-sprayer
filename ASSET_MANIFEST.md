# BEAST SPRAYER - ASSET MANIFEST

All game art comes from the 8 supplied PNGs (copies live in `source_assets/`, renamed for readability; original UUID names are listed below).
Extraction is scripted and repeatable: `python3 tools/extract_assets.py` (needs `pillow numpy scipy opencv-python-headless`). Raw bounds: `tools/extraction_report.json`.

## 1. Source files

| Original file | Copy in `source_assets/` | Size | Contents / use |
|---|---|---|---|
| `8a792674-1eaa-483c-b540-ce523602ff9a.png` | same name | 435x941 | two player characters (top: brown bear-head, bottom: white head with black horns) -> sliced to sprites |
| `c2b4d0e3-ad07-4198-840c-3886e6b197b5.png` | same name | 784x498 | six-enemy sheet, 3x2 grid -> sliced to 6 sprites |
| `ba7b1740-f0a6-4489-991f-46388c1a69d8.png` | same name | 488x424 | two gold collectibles -> sliced |
| `93961aa5-b2eb-44da-bf2c-470ad17a8b1e.png` | same name | 387x393 | three green spray lengths -> sliced |
| (supplied later, v1.1) | `smart_bomb_source.png` | 368x422 | Yellow pixel-art smart bomb with lit red fuse (RGBA, white background already removed; the extractor also flood-removes an opaque white background if present) -> `tools/extract_smart_bomb.py` |
| `BEAST_Ray_Gun_Sprite_Sheet.png` | `raygun_sprite_sheet_clean.png` | 1536x1024 | Clean ray-gun sprite sheet (2 characters x run / surge / shoot, 2 still poses, ray gun point / surge / shoot, 3 laser beams) -> section 6, wave 18+ weapon |
| (supplied later) | `raygun_concept_sheet_annotated.png` | 2048x1323 | Annotated concept sheet (labels, HUD samples). Reference only, not shipped |
| `1026cc59-e132-45d9-93d0-07d85f941e9d.png` | `hud_5761_example.png` | 1672x941 | HUD example, BEAST #5761. **Source of the gameplay backdrop** (HUD removed, see section 4); HUD layout/colours reference |
| `cb88d8d1-eae3-41b6-92b4-6feee18a51e7.png` | `hud_541_example.png` | 1672x941 | HUD example, BEAST #541 (layout reference only; identical backdrop) |
| `934bf5d2-da67-4d8b-8990-e53077f548b6.png` | `splash_example.png` | 1672x941 | Splash example: layout/colour/typography reference for the rebuilt splash screen (it is a flattened screenshot and is **not** used as UI) |
| `1f40bb36-8a89-47dc-b328-f5ffe1e3cf29.png` | `reference_composite_sheet.png` | 3456x2234 | Composite reference with captions (point values, enemy order, "BEAST #5167 / #541" caption (#5167 dismissed)). Reference only, not shipped in the game |

## 2. Extracted sprites (`public/assets/sprites/**`)

Method: alpha-channel connected components (the supplied sheets already carry transparency, solid alpha 250-255 with soft edges). Each component is cropped with a 2 px pad, pixels belonging to neighbouring artwork are cleared, alpha >= 200 is snapped to 255 and alpha < 40 to 0 (keeps the black pixel outlines crisp, removes haze). No resampling, no recolouring. A 2-pixel stray fleck in the spray sheet is discarded. Sprites are drawn with `imageSmoothingEnabled = false` (CSS `image-rendering: pixelated`) except the two illustrated player characters, which are down-scaled to 62 % with smoothing.

| Extracted file | Sprite | Source file | Source bounds (px, incl. 2 px pad) | Size | Notes |
|---|---|---|---|---|---|
| `assets/sprites/players/bear.png` | Player: brown bear-head | `8a792674-1eaa-483c-b540-ce523602ff9a.png` | x 56-374, y 36-438 | 318x402 | character key `bear`, ID **#5761** |
| `assets/sprites/players/white_horned.png` | Player: white head, black horns | `8a792674-1eaa-483c-b540-ce523602ff9a.png` | x 46-370, y 499-894 | 324x395 | character key `white_horned`, ID **#541** |
| `assets/sprites/enemies/heros.png` | Enemy: HEROS (hooded, red cape) | `c2b4d0e3-ad07-4198-840c-3886e6b197b5.png` | x 21-217, y 38-240 | 196x202 | 5 pts |
| `assets/sprites/enemies/fents.png` | Enemy: FENTS (brown-haired, tan clothes) | `c2b4d0e3-ad07-4198-840c-3886e6b197b5.png` | x 285-474, y 41-240 | 189x199 | 10 pts |
| `assets/sprites/enemies/bots.png` | Enemy: BOTS (blue armoured robot) | `c2b4d0e3-ad07-4198-840c-3886e6b197b5.png` | x 547-731, y 41-239 | 184x198 | 20 pts |
| `assets/sprites/enemies/cops.png` | Enemy: COPS (blue police officer) | `c2b4d0e3-ad07-4198-840c-3886e6b197b5.png` | x 26-204, y 297-459 | 178x162 | 50 pts |
| `assets/sprites/enemies/dogs.png` | Enemy: DOGS (dark robo-dog) | `c2b4d0e3-ad07-4198-840c-3886e6b197b5.png` | x 285-477, y 310-459 | 192x149 | 10 pts |
| `assets/sprites/enemies/drones.png` | Enemy: DRONES (flying drone) | `c2b4d0e3-ad07-4198-840c-3886e6b197b5.png` | x 538-751, y 310-415 | 213x105 | 10 pts |
| `assets/sprites/collectibles/gold_can.png` | Gold spray can | `ba7b1740-f0a6-4489-991f-46388c1a69d8.png` | x 83-177, y 55-202 | 94x147 | 100 pts |
| `assets/sprites/collectibles/gold_mask.png` | Gold balaclava mask | `ba7b1740-f0a6-4489-991f-46388c1a69d8.png` | x 329-452, y 52-202 | 123x150 | 50 pts (special pickup effect) |
| `assets/sprites/collectibles/smart_bomb.png` | Smart bomb pickup (wave 13+) | `smart_bomb_source.png` | x 65-314, y 82-403 | 249x321 | no points; detonates on pickup (clears all on-screen enemies), listed under `collectibles` in `manifest.json`; drawn at 0.38 scale, pixelated |
| `assets/sprites/spray/spray_short.png` | Spray - short | `93961aa5-b2eb-44da-bf2c-470ad17a8b1e.png` | x 133-288, y 74-144 | 155x70 | tier `short` |
| `assets/sprites/spray/spray_medium.png` | Spray - medium | `93961aa5-b2eb-44da-bf2c-470ad17a8b1e.png` | x 85-335, y 173-255 | 250x82 | tier `medium` |
| `assets/sprites/spray/spray_long.png` | Spray - long | `93961aa5-b2eb-44da-bf2c-470ad17a8b1e.png` | x 29-383, y 281-377 | 354x96 | tier `long` |

Enemy-to-type mapping (confirmed correct by the user): the enemy sheet carries no captions, so the reading order (top row left-to-right, then bottom row) is mapped to the reference list order **HEROS, FENTS, BOTS / COPS, DOGS, DRONES**. This matches the artwork (cop uniform, robot, robo-dog, drone). Swap file names in `public/assets/sprites/enemies/` if any sprite should map differently.

Derived UI crops (cropped from the supplied player art, not redrawn): `public/assets/ui/head_bear.png` (sprite rows 0-152, cols 36-214) and `public/assets/ui/head_white_horned.png` (rows 0-156, cols 0-250), used as HUD life icons. Splash character frames use the full player sprites via CSS (cropped by the frame).

## 3. Configurable character IDs

`public/assets/manifest.json` (copied to `dist/assets/manifest.json`, **editable after build, no rebuild needed**; fallback copy in `src/config.js` -> `CONFIG.characters`):

```json
{ "key": "bear",         "id": "5761", ... }
{ "key": "white_horned", "id": "541",  ... }
```

Fields: `key` (internal), `id` (display label shown as `BEAST #<id>` on splash + HUD), `sprite`, `head` (life icon), `muzzle` (spray can nozzle in sprite pixels, facing right).

### ID discrepancy - RESOLVED (confirmed by the user)
Final IDs: bear **#5761**, white-horned **#541** (matches the splash and HUD example art). The earlier-spec value #0960 was superseded, and the "#5167" bear caption on the reference sheet was dismissed as a typo/outdated. IDs stay editable in `manifest.json` without a rebuild. The enemy order (HEROS, FENTS, BOTS, COPS, DOGS, DRONES) was also confirmed correct.

## 4. Backgrounds (`public/assets/backgrounds/alley_clean.png`, 1672x941)

Source: `hud_5761_example.png` (the HUD examples are the only full-frame alley art supplied). The baked-in HUD was removed so the HUD can be rebuilt live from DOM/canvas:
- **Bottom 748-941 px (all bottom HUD panels, instruction bar, credit stripe)**: *developer-repainted* - the wet-pavement rows 640-748 are mirror-extended downward (reflect tiling), slightly darkened toward the bottom edge. This reads as a puddle reflection (e.g. the hydrant reflection at lower right).
- **Top HUD panels** (rects [[14, 10, 386, 156], [1300, 10, 1664, 90], [1378, 90, 1644, 162]]): OpenCV Telea inpaint. The result is smeared, so the DOM HUD panels are positioned/sized to completely cover these rects during gameplay; on the splash screen the same corners are covered by developer-made green splash decals.
- Everything else (buildings, AKCB/MARVERSAL graffiti, dumpster, fence, hydrant, lamp, skyline) is untouched supplied art.

**Splash backdrop**: the splash example's centre is covered by UI and its alley is a different render than the HUD examples (a homography match failed), so the splash reuses the same cleaned alley backdrop, with the title, tagline, SELECT BEAST heading, frames and PRESS START rebuilt as live DOM (fonts: Permanent Marker, Chakra Petch, Bangers - open-licence, bundled via @fontsource, no network needed).

## 5. Developer-made art (not supplied)

| File | What | Why |
|---|---|---|
| `public/assets/ui/splash_green_{1,2,3}.png` | Pixel-style green paint-splash decals (generated by `tools/make_splashes.py`) | The splash example has green splashes but no separable splash sprite was supplied |
| In-code smart-bomb effects | Green vaporisation particles, white/green triple shockwave rings, green screen flash, shake, WebAudio explosion | Spec asks for them; no supplied art |
| `public/favicon.png` | Copy of `head_bear.png` | favicon |
| In-code effects | Green square-pixel particles (spray hit / vaporise dissolve), gold sparkle/ring effects, shadows, aura | Spec asks for these effects; no supplied art |
| HUD frames, fonts | CSS chamfered neon panels recreated from the HUD examples | HUD must be functional |

<!-- RAYGUN-BEGIN (generated by tools/make_raygun_manifest_md.py) -->
## 6. Ray gun pickup and sprites (wave 18+) - `public/assets/sprites/raygun/`

Source: `source_assets/raygun_sprite_sheet_clean.png` (1536x1024 RGBA; pixel-identical copy of store `BEAST_Ray_Gun_Sprite_Sheet.png` — alley / wave-18 Beasts). The annotated concept sheet `source_assets/raygun_concept_sheet_annotated.png` is reference only (labels, HUD samples). Extraction: `python3 tools/extract_raygun.py` (pillow numpy scipy), contact sheet: `python3 tools/make_raygun_contact_sheet.py OUT.png`. Frame metadata used by the game: `src/raygunFrames.json`; full report: `tools/raygun_report.json`. Shipped poses: Run / Surge / Shoot / idle + gun point/surge/shoot + laser short/medium/long; left flips with bear AK/CB eye fix.

**Method.** The sheet already carries real transparency. Opaque pixels (alpha > 40) are labelled into 8-connected components; every sprite is a large component plus the small green particle specks that sit next to it, and the soft glow (alpha 1-40) is attached to the nearest component only (max 22 px away), so no neighbour artwork can leak in. Character frames: particle specks are dropped, faint noise (alpha < 24) cleared, alpha >= 235 snapped to 255 (crisp black outline, no white/off-white halo was present in the source), beam body of the three *shoot* frames removed with a soft 22 px fade (the muzzle flash bulb is kept) because the game draws the separate laser sprites from the muzzle. Beams and guns keep their full soft glow (no hard threshold; only alpha < 3 cleared) and their particles. No resampling, no recolouring, nothing is cropped (2 px transparent pad).

**Animation mapping** (sheet reading order): Run = column 1 (run pose 1), Surge = column 2 (run pose 2 with the charged gun, used for the windup pose), Shoot = column 3 (standing, firing), Still = bottom row (idle, gun held upright). The run cycle alternates Run and Surge while moving. Ray gun: Point / Surge / Shoot (used on the RAY GUN UNLOCKED banner). Laser: Short / Medium / Long = the three beam tiers (range, damage, cooldown in `CONFIG.rayGun.tiers`).

| File | Sprite | Source bounds on sheet (px) | Final frame (w x h) | Anchors (px in the frame) | Transparency check |
|---|---|---|---|---|---|
| `bear_f1_run.png` | BEAST #5761 (bear) Run (run pose 1, muzzle orb glow) | x 28-325, y 26-317 | 297x291 | head x 139.5, feet y 287, muzzle (292.0, 125.5); left: head x 157.5, muzzle x 5.0 | corners [0, 0, 0, 0], border opaque px 0, 54 % transparent |
| `bear_f2_surge.png` | BEAST #5761 (bear) Surge (run pose 2, charged gun) - also 2nd run-cycle frame | x 361-651, y 30-317 | 290x287 | head x 127.5, feet y 283, muzzle (284.0, 125.0); left: head x 162.5, muzzle x 6.0 | corners [0, 0, 0, 0], border opaque px 0, 51 % transparent |
| `bear_f3_shoot.png` | BEAST #5761 (bear) Shoot (standing, firing; beam body removed, muzzle flash kept) | x 679-957, y 26-309 | 278x283 | head x 98.5, feet y 279, muzzle (244.0, 129.0); left: head x 179.5, muzzle x 34.0 | corners [0, 0, 0, 0], border opaque px 0, 48 % transparent |
| `bear_still.png` | BEAST #5761 (bear) Still / idle (gun held upright) | x 328-550, y 681-985 | 222x304 | head x 91.0, feet y 300, muzzle (208.0, 78.4); left: head x 131.0, muzzle x 14.0 | corners [0, 0, 0, 0], border opaque px 0, 39 % transparent |
| `white_horned_f1_run.png` | BEAST #541 (white-horned) Run (run pose 1, muzzle orb glow) | x 29-330, y 343-644 | 301x301 | head x 141.0, feet y 297, muzzle (295.0, 130.2); left: head x 160.0, muzzle x 6.0 | corners [0, 0, 0, 0], border opaque px 0, 50 % transparent |
| `white_horned_f2_surge.png` | BEAST #541 (white-horned) Surge (run pose 2, charged gun) - also 2nd run-cycle frame | x 361-667, y 351-645 | 306x294 | head x 136.5, feet y 290, muzzle (301.0, 129.4); left: head x 169.5, muzzle x 5.0 | corners [0, 0, 0, 0], border opaque px 0, 51 % transparent |
| `white_horned_f3_shoot.png` | BEAST #541 (white-horned) Shoot (standing, firing; beam body removed, muzzle flash kept) | x 688-978, y 349-640 | 290x291 | head x 108.5, feet y 287, muzzle (256.0, 123.0); left: head x 181.5, muzzle x 34.0 | corners [0, 0, 0, 0], border opaque px 0, 49 % transparent |
| `white_horned_still.png` | BEAST #541 (white-horned) Still / idle (gun held upright) | x 607-818, y 682-988 | 211x306 | head x 89.0, feet y 303, muzzle (200.0, 78.0); left: head x 122.0, muzzle x 11.0 | corners [0, 0, 0, 0], border opaque px 0, 39 % transparent |
| `gun_point.png` |  Ray gun: Point | x 1166-1345, y 12-168 | 179x156 | muzzle (169.0, 49.5) | corners [0, 0, 0, 0], border opaque px 0, 40 % transparent |
| `gun_surge.png` |  Ray gun: Surge (charge glow) | x 1168-1392, y 156-316 | 224x160 | muzzle (218.0, 65.0) | corners [0, 0, 0, 0], border opaque px 0, 43 % transparent |
| `gun_shoot.png` |  Ray gun: Shoot (flash + beam + particles) | x 1168-1520, y 301-465 | 352x164 | muzzle (330.0, 69.0) | corners [0, 0, 0, 0], border opaque px 0, 44 % transparent |
| `laser_short.png` |  Laser beam: short | x 1153-1342, y 481-538 | 189x57 | origin (0, 26.9) = left cap centre | corners [0, 0, 0, 0], border opaque px 0, 43 % transparent |
| `laser_medium.png` |  Laser beam: medium | x 1155-1394, y 533-590 | 239x57 | origin (0, 29.1) = left cap centre | corners [0, 0, 0, 0], border opaque px 0, 39 % transparent |
| `laser_long.png` |  Laser beam: long (with particles) | x 1156-1514, y 573-656 | 358x83 | origin (0, 42.3) = left cap centre | corners [0, 0, 0, 0], border opaque px 0, 39 % transparent |

**Anchors / pivots.** Feet: `fy` is the bottom of the shoes in every frame, and the game draws each frame so `fy` sits on the ground line, so the feet never jump between frames. Horizontal pivot: `ax` is the centre of the head (measured per frame, verified in the contact sheet with blue lines), so the head stays over the player position across run / surge / shoot / still. Muzzle: `(mx, my)` is the barrel tip (red circle in the contact sheet); for the Shoot frame it is the start of the beam, which is where the laser sprite's left cap (origin) is placed. Beam origin: left end cap centre, `oy` px from the top.

**Left-facing handling.** The whole sheet faces right. Characters: left-facing PNGs (`*_left.png`) are generated by mirroring (anchor `ax_left = w - ax`, muzzle `mx_left = w - mx`, so the beam origin stays exactly on the barrel when flipped; verified by screenshots facing both ways). **Bear (BEAST #5761):** a plain mirror would print the eye letters backwards ("KA / BC"), so in the `_left` frames the two eye ovals are pasted back un-mirrored (AK stays left, CB stays right, letters read correctly); the head otherwise mirrors fine. **White-horned (#541):** mirrored as is (the chest logo / half-lidded eyes mirror without any readable text; accepted). Guns, beams and the banner guns have no text and are mirrored at draw time (`scale(-1, 1)`), no extra files. Flagged: the bear's face is now a front-facing face in both directions (it does not turn), which is the same as the supplied art (the face is frontal).

**Decisions and HUD.** (1) The sheet's caption says BEAST #5167; that was a typo. The in-game IDs stay **#5761** (bear) and **#541** (white-horned), configurable in `manifest.json`. (2) The sheet's "RAY GUN Collectable" is implemented as a pickup: at wave 18 the gold gun *Point* sprite spawns near the player (pulse / glow, hint `GRAB THE RAY GUN!`), stays until collected, and picking it up equips the ray gun until REPLAY (config: `CONFIG.rayGun.pickup`). (3) The annotated HUD samples show `WAVE 00`, `SPRAYED: BOTS/DRONES/COPS/DOGS/FENTS/HEROS`, `GOLD:` counters and `PRESS [1] TO SPRAY.`; the live HUD matches (WAVE 00 label, the 6 counters, 2 gold counters, REPLAY, HEALTH). Differences: the live HUD also has the `BOMB:` counter (smart bomb) and, after the ray gun is picked up, the instruction line reads `PRESS [1] TO FIRE RAY GUN.`
<!-- RAYGUN-END -->

## 7. Space Portal (waves 21–30) - `public/assets/sprites/space/` + space backgrounds

Source copies live in `source_assets/space_portal/` (from the Project store `internal/space-portal-source/`). Speeder extraction: `python3 tools/extract_speeders.py` → `src/spaceFrames.json` (cube/databot via `tools/extract_space_portal.py`). Engine stays **Vite + HTML5 canvas** (the brief's "Phaser" note is design-only).

### Source files

| File | Size | Use |
|---|---|---|
| `Beast_Sprayer_Speeders.png` | (sheet) | **Current** space player art — 2 rows × 3 views (3/4-right, front, 3/4-left) per Beast; real alpha |
| `Beast_Sprayer_Space_Assets.png` | 1355x941 | Superseded jetpack sheet (kept for reference; not shipped) |
| `beast-spaceportal-ref.png` | 1355x941 | Earlier jetpack sheet (reference only) |
| `Beast_Sprayer_SPLASH2.png` | 1672x941 | Full-bleed splash / SELECT BEAST menu art → `public/assets/ui/splash2.png` |
| `green-cube-sprite-sheet.png` | 1536x1024 | 2×2 animated green cube / portal trigger (real alpha) |
| `DATABOT_drone.png` | 1536x1024 | 2×2 DATA DRONE idle/hover (real alpha); pixel-identical to green-cube sheet, extracted as `databot_f*` |
| `green-cube-3d.png` | 1254x1254 | Concept reference only (not shipped) |
| `layer1-deep-space-stars.png` | 2574x1437 | Parallax Layer 1 (stars, slow) → `backgrounds/space_layer1.png` 1672x941 (wrap-blend; draw tiles overlap 1px) |
| `layer2-cosmic-objects.png` | 2579x1597 | Parallax Layer 2 (cosmic objects, faster) → `backgrounds/space_layer2.png` 1672x941; source had a black right pad that tiled as a vertical seam — strip pad + wrap-blend; canvas tiles floor-scroll + 1px overlap |
| `neon-pixel-space-shooter-hud.png` | 1672x941 | Space HUD / backdrop visual reference (DOM HUD stays separate from canvas parallax) |
| `fix-hud.png` | 2072x196 | Annotated crop of SPRAYED bar clipping at 3-digit counters |

### Frame mapping (Beast Speeders)

Sheet layout: **2 rows × 3 columns**. Row 0 = BEAST #5761 (bear), row 1 = BEAST #541 (white-horned). Columns: **3/4-right | front | 3/4-left**.

Extraction uses the sheet's **real alpha** (no black-key — dark body paint would fragment). Six large opaque components → one PNG each. Pivot `(ax, fy)` = sprite centre (player.x/y is mid-body in free flight). Muzzle `(mx, my)` = gold blaster tip (rightmost gold on right view, leftmost on left, centre-forward on front). No mirrored `_left` files — left is a dedicated view. No beam art on the speeder sheet; green laser tiers reuse `raygun/laser_{short,medium,long}.png`. Facing map in `game.js` `spaceView()`: mostly-vertical thrust → `front`, else last horizontal `face` → `left` / `right`. Gameplay (move / fire / stun / portal flow) unchanged.

| File | View | Size (w×h) | Notes |
|---|---|---|---|
| `bear_right.png` | 3/4 right | 514×417 | BEAST #5761 |
| `bear_front.png` | Front | 424×427 | vertical flight |
| `bear_left.png` | 3/4 left | 515×417 | dedicated left (not a flip) |
| `white_horned_right.png` | 3/4 right | 516×414 | BEAST #541 |
| `white_horned_front.png` | Front | 425×415 | |
| `white_horned_left.png` | 3/4 left | 514×414 | |
| `cube_f1.png` … `cube_f4.png` | Idle float | 576×436, 592×426, 549×436, 546×407 | 2×2 sheet reading order |

Anchors / muzzle per frame: `src/spaceFrames.json`.

### Space drones (replaced) — see §9

Space waves still spawn **drones only**. Both prior space drone visuals (alley `enemies/drones.png` swarm + green DATABOT frames) are **replaced** for Space Portal by `Beast_Sprayer_drones.png` extractionsions (§9). Scout drones keep the **DATABOT stun-laser behaviour** (code-drawn red beam, `stunSeconds` 1.4). Legacy `databot_f*` PNGs may remain on disk from older builds but are no longer loaded by `assets.js`.

### HUD note (Part A)

The SPRAYED bar panel was widened to **1172px** (from 1130) with `.sprayed-bar` padding + tighter separators so strings like `SPRAYED: BOTS 252 | DRONES 264 | COPS 145 | DOGS 232 | FENTS: 320 | HEROS 39` fit without clipping. Sprite / world / player scales were not changed.

## 8. Splash 2 menu art

`public/assets/ui/splash2.png` is the full-bleed menu backdrop from `source_assets/space_portal/Beast_Sprayer_SPLASH2.png` (1672×941). Title, tagline, SELECT BEAST, both Beast portraits (**#5761** / **#541**), and PRESS START are painted in the art. Live DOM hit-targets (`#frames` buttons + `#btn-start`) sit over those regions so keyboard/click selection and start still work without redrawing the portraits. **PRESS START** uses a transparent hit-target (no yellow rectangular outline / box-shadow / pulse filter). Soft glow is a letter-shaped overlay (`assets/ui/splash_press_start_glow.png`) animated with `drop-shadow` only — not a geometric selection rect. Space player sprites are Beast Speeders from `Beast_Sprayer_Speeders.png` (see §7).

## 9. Space drones (Space Portal 21–24) — `Beast_Sprayer_drones.png`

Source: `source_assets/subway/Beast_Sprayer_drones.png` (1024×682 RGBA). Layout: **2 rows × 3 views** (front | 3/4 | side). Black / near-black keyed to real alpha (`tools/extract_space_drones.py`). Metadata: `src/spaceDroneFrames.json`.

| Row | Kind | Files | Role |
|---|---|---|---|
| 0 | Heavy combat | `space_drone_heavy_{front,tq,side}.png` | Swarm fighter (`CONFIG.spacePortal.heavyDrone`) |
| 1 | Agile scout | `space_drone_scout_{front,tq,side}.png` | Keeps former DATABOT stun-laser (`dataDrone`) |

View pick in `game.js` `spaceDroneView()`: front when close, side when far, `tq` otherwise. `tq`/`side` art faces left (flip when `face > 0`). Alley waves still use `enemies/drones.png`.

## 10. Subway Portal (waves 31–40) — `Beast_Sprayer_HUD3.jpg`

Source: `source_assets/subway/Beast_Sprayer_HUD3.jpg` (1024×576 RGB flat reference). Extraction: `python3 tools/extract_subway.py` → stage-sized 1672×941 layers under `public/assets/backgrounds/`:

| File | Depth | Parallax speed |
|---|---|---|
| `subway_layer1_far.png` | ceiling / pipes | 0.10 |
| `subway_layer2_wall.png` | back tunnel wall | 0.25 |
| `subway_layer3_train.png` | train car (independent bob + drift) | 0.45 |
| `subway_layer4_mid.png` | pillars / graffiti walls | 0.65 |
| `subway_layer5_platform.png` | foreground platform | 1.0 |
| `subway_full.png` | full composite underlay | (static base) |

JPEG has no alpha; near-black letterbox (luma < 18) keyed transparent. Layers are **best-effort depth-band** splits of a flat plate. **Gameplay draw uses `subway_full.png` only (static)** — scrolling/stacking the depth-band layers ghosted the train over graffiti walls, so parallax scroll, horizontal offsets, tiled duplicates, and train bob are disabled (including under `prefers-reduced-motion`). HUD remains separate functional DOM UI. Gameplay: alley-identical spawn/attack + subway swarm difficulty; continuous HUD/score.

## 11. Portal transition sprites — `public/assets/sprites/portal/`

Sources: `source_assets/portal/Portal_Drone.png`, `Winged_Spray_Can_portal.png` (1×3 left-tilt|center|right-tilt). Extraction: `python3 tools/extract_portal_sprites.py` (drone: real alpha + soft snap; winged can: flood-key white pad + sticker-outline halo so it reads clean on dark Space). Metadata: `src/portalFrames.json`. Legacy plain `Spray_Can_portal.png` kept in `source_assets/portal/` for reference only.

| File | Use |
|---|---|
| `portal_drone_{left,center,right}.png` | Alley wave-20 end chase → hits player → Space zap |
| `spray_can_portal_{left,center,right}.png` | Winged can — Space wave-30 end chase → hits player → Subway zap |

Reference still: `source_assets/portal/alley-wave20-reference.jpg` (cube + DRONE PORTAL banner in-game).
