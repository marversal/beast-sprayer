# BEAST SPRAYER

*Spraying dem haters daily.* A 2D HTML5-canvas arcade game (plain JavaScript + Vite). No server logic: the build in `dist/` is a fully static site.

Concept: MARGOOSE - Code: MARVERSAL [AKCB 2026]

## Run it

The game is a static site, but it loads images / the character manifest with `fetch`, so open it through any static web server (browsers block this on `file://`).

```bash
# play the prebuilt game
cd dist
python3 -m http.server 8080        # or: npx serve dist
# open http://localhost:8080/
```

Develop / rebuild:

```bash
npm install
npm run dev        # Vite dev server with hot reload
npm run build      # outputs ./dist  (relative paths: can be hosted in any sub-folder)
npm run preview
```

## Deploy

The game is a fully static Vite build (`base: './'`, output in `dist/`), so it runs on any static host.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmarversal%2Fbeast-sprayer&project-name=beast-sprayer&repository-name=beast-sprayer)

Or import manually at <https://vercel.com/new/import?s=https://github.com/marversal/beast-sprayer> with these settings:

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`

(`vercel.json` already pins these.) From the CLI: `npx vercel --prod`.

## Controls

| Action | Keys |
|---|---|
| Select Beast (menu) | `LEFT` / `RIGHT`, or click / tap a frame |
| Start | `ENTER` / `SPACE`, or click **PRESS START** |
| Move | `LEFT` / `RIGHT` arrows (`A` / `D` also work); in space also `UP` / `DOWN` (`W` / `S`) |
| Spray / fire | `[1]` (hold to keep spraying / firing the ray gun from wave 18 or the gold blaster in space; `Numpad1` / `SPACE` also work) |
| Replay (restart current session) | HUD **REPLAY** button, or `R` |
| Pause | `P` / `ESC` (auto-pauses when the tab loses focus) |
| Sound on/off | `M` (tiny WebAudio beeps, on by default) |
| Touch | on-screen buttons appear on touch devices (move left / right / SPRAY) |

## How it plays

- Enemies walk in from both sides along the alley pavement; drones fly in at varied heights. Anything that reaches you hurts: health is a 10-segment bar; at 0 you lose a life (you get a short invulnerability and nearby enemies are vaporised). Lose all 3 lives -> **GAME OVER** with RESTART / CHANGE BEAST.
- **Ray gun pickup (wave 18+)**: waves 1-17 use the spray can. When wave 18 starts a large gold ray gun pickup spawns near you ("GRAB THE RAY GUN!"); it stays until collected. Picking it up plays the "RAY GUN UNLOCKED!" banner + gold flash/shockwave and switches you to the gold ray gun for the rest of the session (REPLAY / restart goes back to the spray can at wave 1; the menu keeps the can art). Pressing `[1]` plays the Surge pose (0.10 s windup with a gold muzzle glow), then the Shoot pose and a green laser beam flies along the facing direction. The beam length variant is chosen by target distance like the spray tiers: short (<= ~360 px, damage 3), medium (<= ~610 px, damage 4), long (farther, range 1150, damage 5). **Beams pierce every enemy along their path** (spray: max 1-3) and hit harder, so the ray gun is a clear upgrade. Run / Surge poses alternate while moving, the Still pose is the idle. The HUD hint changes to `PRESS [1] TO FIRE RAY GUN.`.
- **Spray tiers (automatic by distance)**: the can auto-aims at the nearest enemy in front of you (it tilts up toward drones). Close targets get the **short** spray (fast, weak), mid-range the **medium**, far targets the **long** spray (slow cooldown, strongest, pierces up to 3 enemies). All three supplied spray sprites are used.
- Hits flash green; kills trigger a pixel dissolve + green vaporisation particles.
- **Golden collectibles** appear on the pavement every ~7-12 s (and sometimes drop from kills): walk over them. Gold can = 100, gold mask = 50 (plus a gold shockwave/flash/aura special effect). They vanish on pickup and the HUD `GOLD:` counter updates.
- **Smart bomb** (wave 13 and up; "WAVE 13" in the HUD is the first wave that can have one): a smart bomb pickup (the supplied yellow bomb art, with a pulsing "SMART BOMB!" label and arrow) appears on the pavement a short walk away when you are under pressure: 3+ enemies within 500 px, or 2+ close on each side, or an enemy just hit you with 2+ more close. As a guarantee, every wave 13+ spawns one 8 s after it starts if 3+ enemies are alive. 15 s cooldown between spawns, at most one on screen. It blinks for the last 3 s and expires after 9 s. Walk over it to detonate: every enemy currently on screen (ground and drones) is vaporised with a green shockwave, flash, screen shake and sound. They award their normal points and count in the HUD `SPRAYED:` counters. The HUD `BOMB:` counter (top, next to WAVE) shows detonations this session and pulses while a pickup is waiting; REPLAY / restart clears the counter and any pending pickup. Enemies spawning afterwards are not affected.
- Waves: each wave has more enemies, faster spawns and faster walkers; new enemy types unlock (wave 2 dogs, wave 3 bots + drones, wave 4 cops).
- **Space Portal (waves 40–50)**: at **wave 40** a green-cube portal trigger floats near you (animated idle frames). Touch it for a zap transition into the **SPACE PORTAL** dimension. Waves **41–50** are free-flight space: independent parallax (Layer 1 stars slow, Layer 2 cosmic objects faster), **Beast Speeder** sprites (3/4-right, front, 3/4-left per Beast from `Beast_Sprayer_Speeders.png`; facing maps to the three views) with a gold blaster (green laser tiers reused from the ray gun — no spray cans / no beam on the speeder sheet), and **drone-only swarms**. **DATA DRONES** use the real green DATABOT sprite (`databot_f1..f4` from `DATABOT_drone.png`, idle/hover) and fire a code-drawn red laser that **stuns** you (no move/fire for ~1.4 s). Alley enemies stay out of space. DOM HUD (score, SPRAYED, health, lives, REPLAY) stays on top of the canvas backdrop. Debug: `?startWave=40`, `?startWave=41`, `__beast.spawnPortalCube()`, `__beast.enterSpacePortal()` / `__beast.forceSpace()`, `__beast.spawnDataDrone()`.

### Points

| Enemy | Pts | Gold | Pts |
|---|---|---|---|
| HEROS | 5 | Gold spray can | 100 |
| FENTS | 10 | Gold balaclava mask | 50 |
| BOTS | 20 | | |
| COPS | 50 | | |
| DOGS | 10 | | |
| DRONES | 10 | | |

## Configuration

- `src/config.js` - the `CONFIG` object at the top of the file: player speed/health/lives, **spray range / damage / cooldown / speed / pierce per tier**, particle behaviour (`particlesPerHit`, `particleSpeed`, `particleGravity`, `particleLife`, `vaporizeSeconds`), the **enemy table (points, hp, speed, damage, scale)**, wave ramp (incl. the eased waves 8-17), collectible values / spawn rates, **smart bomb rules**, audio volume. Edit and `npm run build`.
- `public/assets/manifest.json` (and `dist/assets/manifest.json`) - **character IDs and sprites**. Editable on the built game without rebuilding.

### Difficulty ramp (eased waves 8-17)

So that a normal player can reach wave 13 (smart bomb) and wave 18 (ray gun), waves 8-17 use a gentler ramp via `CONFIG.waves.ease.segments` (`src/config.js`, one entry per wave range, same style). Waves 1-7 and 18+ keep the original, steeper values (`countPerWave 4`, `spawnIntervalStep 0.09`, `speedRampPerWave 0.09`, `maxAlive 18`), so wave 18+ resumes climbing at the original rate (from a lower starting point).

| Setting | Before | Waves 8-12 | Waves 13-17 |
|---|---|---|---|
| `countPerWave` (extra enemies per wave) | +4 | +2 | +1 |
| `speedRampPerWave` (walker speed growth per wave) | +9 % | +4 % | +2.5 % |
| `spawnIntervalStep` (spawn interval shrink per wave) | 0.09 s | 0.06 s | 0.04 s |
| `maxAlive` (concurrent enemy cap) | 18 | 14 | 12 |
| `healOnWaveStart` (health restored when an eased wave starts) | none | +40 | +70 |

Resulting numbers (enemies / speed): wave 12 = 42 / 1.74x (was 52 / 1.99x); wave 13 = 43 / 1.77x (was 56 / 2.08x); wave 17 = 47 / 1.87x (was 72 / 2.20x); wave 18 = 51 / 1.96x (was 76 / 2.20x). Set `ease.enabled: false` for the original curve. Measured with an imperfect bot (reaction delay, backs off, 3 lives, chases pickups; normal start from wave 1): waves 8-12 only (previous state) reached wave 13 in 47 of 48 runs but wave 18 in only 14 of 32 (44 %, median death wave 17); with the 13-17 segment the bot reached wave 18 in 143 of 144 runs (99 %, median death wave 26, one early death at wave 12 in 144). A milder 13-17 setting (+2 / +3 % / 0.05 / 13 / +60) gave about 85 % over 120 runs.

### Smart bomb settings and debug hook

All values are in `CONFIG.smartBomb` (`src/config.js`): `startWave` (13), `surroundCount` / `surroundRadius` (3 / 500), `bothSidesCount` / `bothSidesRadius` (2 / 380), `contactWindowSeconds` / `contactNearCount` / `contactNearRadius` (3 / 2 / 450), `holdSeconds` (0.15), `cooldownSeconds` (15), `initialCooldownSeconds` (2), `fallbackSeconds` / `fallbackMinEnemies` (8 / 3), `maxOnScreen` (1), `lifetime` (9), `blinkSeconds` (3), `spawnOffset`, `pickupRadius`, `onScreenOnly`, `shakeSeconds`, `flashColor` / `flashAlpha`, `scale`, `sprite`. The sprite is also listed under `collectibles` in `public/assets/manifest.json` (a `sprite` path there overrides the default without a rebuild).

Test without playing 13 waves, via URL query parameters:

- `?startWave=13` - a session starts at wave 13 (works for any wave >= 1, also with REPLAY).
- `?smartBombStartWave=N` - override the wave from which smart bombs are available.
- Console / test hooks: `__beast.spawnSmartBomb(x)` (force a pickup), `__beast.detonateSmartBomb()`, `__beastConfig.smartBomb`.

Smart bombs are available from **wave 13 and up** (`smartBombStartWave = 13`; confirmed). Change `startWave` to move it.

### Ray gun pickup, settings and debug hook

Waves 1-17 use the spray can. When **wave 18** starts, a large gold ray gun pickup (the gold gun "Point" sprite, pulsing glow, hint `GRAB THE RAY GUN!` with an arrow) spawns on the pavement close to the player (on the side with more room, always on screen and inside the walkable area). It never times out; if it is lost it respawns after 0.5 s. Until it is picked up the player keeps the spray can. Walking onto it equips the ray gun and plays the "RAY GUN UNLOCKED!" moment (banner, flash, gold gun surge, sound). The weapon stays until REPLAY / restart, which resets to the spray can. The pickup is not counted in the score or the gold can / mask counters.

`CONFIG.rayGun` in `src/config.js`: `startWave` (18), `windup` (0.10 s), `shootPoseSeconds`, `runFrameSeconds`, `scale`, `tiers` (per beam: `range`, `damage`, `cooldown`, `speed`, `pierce` = 99 for "all enemies", `hitRadius`), `autoAim` / `maxAimAngleDeg`, `bannerSeconds`, `instruction` (HUD text), `enabled`, and `pickup` (`scale`, `spawnOffset` [min, max] px from the player, `pickupRadius`, `hint`, `respawnDelay`). The spray can stays in `CONFIG.spray`. Debug: `?startWave=18` (starts at wave 18, the pickup is there from the start), `?rayGunStartWave=N` (the pickup appears at wave N; e.g. `?rayGunStartWave=2`), both can be combined, e.g. `?startWave=17` to see the natural 17 -> 18 flow. Console / test hooks: `__beast.spawnRayGunPickup(x)` (force a pickup, `x` optional), `__beast.unlockRayGun()` (equip directly). Sprites, anchors, left-facing and flip decisions are documented in `ASSET_MANIFEST.md` section 6.

Decisions (confirmed): the bear is **#5761** and the white-horned character **#541**; the **#5167** on the reference sheet caption was a typo. The gold-gun surge/shoot mapping is unchanged.

### Space Portal settings and debug hook

`CONFIG.spacePortal` in `src/config.js`: `cubeWave` (40), `spaceStartWave` / `spaceEndWave` (41–50), cube scale/animation/hint, `zapSeconds`, free-flight bounds/speed, speeder `scale`, parallax speeds, swarm multipliers, and `dataDrone` stun rules. Speeder extraction: `python3 tools/extract_speeders.py` (cube/databot: `python3 tools/extract_space_portal.py`). Frame docs: `ASSET_MANIFEST.md` section 7. DATA DRONES use `DATABOT_drone.png` → `databot_f1..f4` + red beam VFX in code. Engine remains Vite + HTML5 canvas (no Phaser).

Debug: `?startWave=40` (alley + cube), `?startWave=41` (start already in space with blaster), `?portalCubeWave=N`. Console: `__beast.spawnPortalCube(x)`, `__beast.enterSpacePortal()`, `__beast.forceSpace()`, `__beast.spawnDataDrone(x)`.

SPRAYED HUD bar: widened panel + `.sprayed-bar` padding so 3-digit counters no longer clip (see `fix-hud.png` source annotation).

## Beast IDs (resolved)

Confirmed by the user: **bear = #5761**, **white-horned = #541** (as shown on the splash/HUD examples). The "#5167" on the reference sheet caption and the earlier "#0960" were dismissed. IDs live in `assets/manifest.json` (editable without a rebuild). The enemy order HEROS, FENTS, BOTS, COPS, DOGS, DRONES was also confirmed. See `ASSET_MANIFEST.md`.

## Other assumptions

- **Splash**: `assets/ui/splash2.png` (from `Beast_Sprayer_SPLASH2.png`) is the full menu backdrop; SELECT BEAST / PRESS START are live overlays on that art. Beast IDs stay **#5761** / **#541**.
- **Backgrounds**: the gameplay backdrop is the supplied HUD example with the baked-in HUD removed (bottom rows repainted by mirroring the wet pavement, top panels inpainted and re-covered by the live HUD). The splash screen reuses that backdrop because the splash example's own alley differs and its centre is hidden behind UI. The green splash decals are developer-made pixel art. See `ASSET_MANIFEST.md` section 4/5.
- **Enemy identities** (confirmed): the enemy sheet has no captions; sprites are mapped in reading order to HEROS, FENTS, BOTS, COPS, DOGS, DRONES.
- The reference sheet's original composite was not available; the 8 supplied files were used individually.
- The game logic runs on a fixed 1672x941 stage that is CSS-scaled to fit the window (art is pixel-snapped, `image-rendering: pixelated`).
- Debug hook: `window.__beast` exposes the live game object (`spawnEnemy(type, x)`, `spawnPickup(kind, x)`, ...), used by `tools/*.py` browser tests.

## Project layout

```
index.html, vite.config.js, package.json
src/            main.js (UI/input/HUD), game.js (engine), config.js, assets.js, audio.js, style.css
                raygunFrames.json, spaceFrames.json
public/assets/  sprites/ (raygun/, space/) backgrounds/ (alley + space layers) ui/ manifest.json
dist/           built static game
source_assets/  original sheets + smart_bomb + raygun + space_portal/ (SPLASH2, Space_Assets, DATABOT, …)
tools/          extract_assets.py, extract_smart_bomb.py, extract_raygun.py, extract_space_portal.py,
                make_splashes.py, browser test / screenshot scripts (playwright)
ASSET_MANIFEST.md
```

Regenerate art: `pip install pillow numpy scipy opencv-python-headless && python3 tools/extract_assets.py && python3 tools/make_splashes.py && python3 tools/extract_space_portal.py`.
