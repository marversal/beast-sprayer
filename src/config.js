// =====================================================================
//  BEAST SPRAYER - tweakable game configuration
//  Everything gameplay-related lives in this one object.
//  Character IDs (#5761 / #541) live in public/assets/manifest.json
//  (editable after build, no rebuild needed); CONFIG.characters below is
//  only the fallback used if the manifest cannot be fetched.
// =====================================================================
// Debug / test overrides via URL query string, e.g.  index.html?startWave=13
//   ?startWave=N            first wave of a session is wave N (jump ahead)
//   ?smartBombStartWave=N   override CONFIG.smartBomb.startWave
//   ?rayGunStartWave=N      override CONFIG.rayGun.startWave
//   ?portalCubeWave=N       override CONFIG.spacePortal.cubeWave
// Wave map (locked): City Alley 1–20 | Space Portal 21–30 | Subway 31–40
//   Space 21–30; Subway 31–40 (10 waves). No dedicated victory screen after 40 — waves continue.
const query = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const queryInt = (name) => {
  const v = parseInt(query.get(name), 10);
  return Number.isFinite(v) && v >= 1 ? v : null;
};

export const CONFIG = {
  stage: { width: 1672, height: 941 },

  // Fallback character table. KEEP IDs CONFIGURABLE - see README "ID discrepancy".
  characters: [
    { key: 'bear', id: '5761', sprite: 'assets/sprites/players/bear.png', head: 'assets/ui/head_bear.png', muzzle: [306, 128] },
    { key: 'white_horned', id: '541', sprite: 'assets/sprites/players/white_horned.png', head: 'assets/ui/head_white_horned.png', muzzle: [308, 150] },
  ],

  player: {
    scale: 0.62,          // supplied art is ~318x402; drawn at 62%
    speed: 470,           // px / s
    minX: 110,
    maxX: 1562,
    groundY: 742,         // y of the player's feet (alley); subway overrides via CONFIG.subway.groundY
    maxHealth: 100,       // 10 HUD segments x 10
    lives: 3,
    hitInvulnSeconds: 0.9,
    respawnInvulnSeconds: 2.0,
    contactRadius: 52,    // horizontal distance at which ground enemies hit
    bodyHeight: 150,      // used for drone / pickup collision
  },

  // Spray tiers. The tier is picked automatically from the distance to the
  // nearest enemy in front of the player (short / medium / long art).
  spray: {
    key: 'Digit1',        // [1]  (also Numpad1)
    tiers: [
      // range = max travel (px), damage per hit, cooldown (s), pierce = enemies one blast can hit
      { id: 'short',  sprite: 'assets/sprites/spray/spray_short.png',  range: 340, damage: 1, cooldown: 0.20, speed: 1500, pierce: 1, hitRadius: 30 },
      { id: 'medium', sprite: 'assets/sprites/spray/spray_medium.png', range: 600, damage: 2, cooldown: 0.30, speed: 1650, pierce: 2, hitRadius: 34 },
      { id: 'long',   sprite: 'assets/sprites/spray/spray_long.png',   range: 920, damage: 3, cooldown: 0.42, speed: 1800, pierce: 3, hitRadius: 38 },
    ],
    autoAim: true,
    maxAimAngleDeg: 40,   // how far up the can may tilt toward drones
    particlesPerHit: 16,  // green vaporisation particles per hit
    particlesOnDeath: 34,
    particleSpeed: 260,
    particleGravity: -120, // negative = floats up
    particleLife: 0.7,
    vaporizeSeconds: 0.45,
  },

  // RAY GUN upgrade. Waves 1..startWave-1 use the spray can. When wave `startWave` starts, a gold ray gun
  // COLLECTABLE appears close to the player and stays until it is picked up (no timeout; it respawns if lost).
  // CHOICE: startWave 15 (inside City Alley 1–20) so players still see the can → ray-gun upgrade before the portal.
  rayGun: {
    enabled: true,
    startWave: queryInt('rayGunStartWave') ?? 15,   // debug: ?rayGunStartWave=N
    spriteDir: 'assets/sprites/raygun/',
    scale: 0.86,             // frames are ~290 px tall -> drawn ~250 px (same height as the spray-can player)
    windup: 0.10,            // seconds in the SURGE pose (gun glow) between pressing [1] and the beam firing
    shootPoseSeconds: 0.22,  // seconds the SHOOT pose is held after firing
    runFrameSeconds: 0.14,   // run cycle alternates the two run poses every N seconds while moving
    tiers: [
      // range = max travel (px), damage per hit, cooldown (s, after the shot), pierce = enemies one beam can hit
      { id: 'ray_short',  sprite: 'assets/sprites/raygun/laser_short.png',  range: 420,  damage: 3, cooldown: 0.30, speed: 2600, pierce: 99, hitRadius: 36 },
      { id: 'ray_medium', sprite: 'assets/sprites/raygun/laser_medium.png', range: 720,  damage: 4, cooldown: 0.34, speed: 2800, pierce: 99, hitRadius: 40 },
      { id: 'ray_long',   sprite: 'assets/sprites/raygun/laser_long.png',   range: 1150, damage: 5, cooldown: 0.40, speed: 3000, pierce: 99, hitRadius: 44 },
    ],
    autoAim: true,
    maxAimAngleDeg: 40,
    bannerSeconds: 3.2,      // "RAY GUN UNLOCKED!" banner when the ray gun is picked up
    pickup: {
      scale: 0.95,           // gun_point sprite is 179x156 -> drawn ~170x148 (large)
      spawnOffset: [150, 240], // px from the player (side with more room), always inside the walkable pavement
      pickupRadius: 110,
      hint: 'GRAB THE RAY GUN',
      respawnDelay: 0.5,     // seconds before a lost pickup is respawned
    },
    instruction: 'PRESS [1] TO FIRE RAY GUN.',
  },

  // Points are exactly as specified: HEROS 5, FENTS 10, BOTS 20, COPS 50, DOGS 10, DRONES 10.
  enemies: {
    heros:  { label: 'HEROS',  points: 5,  hp: 1, speed: 120, damage: 8,  scale: 0.85, flying: false, minWave: 1, weight: 5 },
    fents:  { label: 'FENTS',  points: 10, hp: 2, speed: 100, damage: 10, scale: 0.85, flying: false, minWave: 1, weight: 4 },
    dogs:   { label: 'DOGS',   points: 10, hp: 2, speed: 215, damage: 12, scale: 0.85, flying: false, minWave: 2, weight: 3 },
    bots:   { label: 'BOTS',   points: 20, hp: 5, speed: 80,  damage: 15, scale: 0.9,  flying: false, minWave: 3, weight: 3 },
    drones: { label: 'DRONES', points: 10, hp: 2, speed: 165, damage: 10, scale: 0.75, flying: true,  minWave: 3, weight: 3, minAltitude: 330, maxAltitude: 540 },
    cops:   { label: 'COPS',   points: 50, hp: 7, speed: 90,  damage: 20, scale: 0.9,  flying: false, minWave: 4, weight: 2 },
  },
  // HUD "SPRAYED:" order
  hudKillOrder: ['bots', 'drones', 'cops', 'dogs', 'fents', 'heros'],

  waves: {
    startWave: queryInt('startWave') ?? 1, // debug: ?startWave=20 / 21 / 30 / 31 / 40
    firstWaveDelay: 1.2,
    betweenWaves: 2.6,
    baseCount: 8,          // enemies in wave 1
    countPerWave: 4,
    spawnIntervalStart: 1.1,
    spawnIntervalMin: 0.3,
    spawnIntervalStep: 0.09, // shorter each wave
    speedRampPerWave: 0.09,  // +9% enemy speed per wave
    spawnMargin: 120,
    maxAlive: 18,
    // Gentler ramp so a normal player can reach smart bomb (10) and ray gun (15) inside Alley 1–20.
    ease: {
      enabled: true,
      segments: [
        { fromWave: 6,  toWave: 9,  countPerWave: 2, spawnIntervalStep: 0.06, speedRampPerWave: 0.04, maxAlive: 14, healOnWaveStart: 40 },
        { fromWave: 10, toWave: 14, countPerWave: 1, spawnIntervalStep: 0.04, speedRampPerWave: 0.025, maxAlive: 12, healOnWaveStart: 70 },
      ],
    },
  },

  collectibles: {
    gold_can:  { label: 'CAN',  points: 100, sprite: 'assets/sprites/collectibles/gold_can.png',  scale: 0.6, weight: 1 },
    gold_mask: { label: 'MASK', points: 50,  sprite: 'assets/sprites/collectibles/gold_mask.png', scale: 0.6, weight: 1.4 },
    spawnEverySeconds: [7, 12],
    dropChanceOnKill: 0.07,
    lifetime: 9,
    pickupRadius: 70,
  },

  // Smart bomb: a special pickup that appears when the player is heavily surrounded.
  // CHOICE: startWave 10 (moved earlier from 13) so players still see it in the compressed Alley 1–20
  // before ray gun (15) and the portal cube (20).
  smartBomb: {
    enabled: true,
    startWave: queryInt('smartBombStartWave') ?? 10,
    sprite: 'assets/sprites/collectibles/smart_bomb.png',
    scale: 0.45,             // sprite is 249x321 -> drawn ~112x144
    surroundCount: 3,        // trigger A: this many alive enemies within surroundRadius (px, horizontal)...
    surroundRadius: 500,
    bothSidesCount: 2,       // trigger B: at least this many alive enemies on EACH side within bothSidesRadius
    bothSidesRadius: 380,
    contactWindowSeconds: 3, // trigger C: an enemy touched / hurt the player within this window...
    contactNearCount: 2,     //   ...and at least this many alive enemies are within contactNearRadius
    contactNearRadius: 450,
    holdSeconds: 0.15,       // the surrounded condition must hold this long before a pickup spawns
    cooldownSeconds: 15,     // minimum time between pickup spawns
    initialCooldownSeconds: 2, // after a session starts / replay
    fallbackSeconds: 8,      // guarantee: if no pickup appeared this long after a wave 10+ wave started
    fallbackMinEnemies: 3,   //   and this many enemies are alive, spawn one anyway (ignores the cooldown)
    maxOnScreen: 1,
    lifetime: 9,             // seconds before an uncollected pickup expires
    blinkSeconds: 3,         // blinking warning during the last N seconds
    spawnOffset: [120, 210], // px from the player (on the side with fewer enemies)
    pickupRadius: 90,
    onScreenOnly: true,      // only enemies currently visible are destroyed
    shakeSeconds: 0.7,
    flashColor: '#d8ff5a',
    flashAlpha: 0.85,
  },

  // SPACE / DRONE PORTAL (waves 21–30). Wave 20 (alley) shows the green-cube "DRONE PORTAL" prompt;
  // after wave 20 / cube pickup, a Portal Drone flies in, hits the player, then zaps into Space.
  // Space drones: heavy combat + agile scout from Beast_Sprayer_drones.png (scout keeps stun laser).
  spacePortal: {
    enabled: true,
    cubeWave: queryInt('portalCubeWave') ?? 20, // debug: ?portalCubeWave=N  or ?startWave=20
    spaceStartWave: 21,
    spaceEndWave: 30,
    // green cube portal trigger (idle/float animation from green-cube-sprite-sheet frames)
    cube: {
      scale: 0.34,              // sheet frames ~560 px -> drawn ~190 px
      frameSeconds: 0.12,
      spawnOffset: [160, 260],
      pickupRadius: 110,
      hint: 'DRONE PORTAL',
      bobAmp: 14,
    },
    // Portal Drone chase (Portal_Drone.png left/center/right) — hits player → space zap
    portalDrone: {
      scale: 0.55,
      speed: 520,
      hitRadius: 70,
      spawnMargin: 180,
      frameSeconds: 0.08,
    },
    zapSeconds: 1.35,           // full-screen zap transition duration
    // free-flight bounds (player anchor ≈ feet / draw pivot)
    flight: {
      speed: 440,
      minX: 90,
      maxX: 1582,
      minY: 210,
      maxY: 820,
    },
    scale: 0.48,                // speeder frames ~500 px wide -> drawn ~240 px
    windup: 0.10,
    shootPoseSeconds: 0.22,
    moveFrameSeconds: 0.14,     // (legacy; speeder views are facing-based, not glide/surge)
    // Speeder views: right (3/4) | front | left (3/4). Front when mostly vertical flight.
    // reuse ray-gun green laser tiers (Short / Medium / Long) — no spray cans / no beam on speeder sheet
    useRayGunTiers: true,
    instruction: 'ARROWS MOVE - PRESS [1] TO FIRE BLASTER.',
    bannerSeconds: 2.8,
    parallax: {
      layer1Speed: 22,          // stars (slow)
      layer2Speed: 64,          // cosmic objects (faster)
    },
    // space waves: drones only. Base swarm + per-wave ramp across the longer 21–30 stretch.
    swarm: {
      countMul: 1.35,
      countMulPerWave: 0.045,   // extra count multiplier each wave after spaceStart
      maxAlive: 22,
      maxAlivePerWave: 0.6,     // +~1 every ~2 waves, capped below
      maxAliveCap: 30,
      spawnIntervalMul: 0.78,
      spawnIntervalMulPerWave: -0.02, // slightly faster spawns later
      spawnIntervalMulMin: 0.55,
      speedMul: 1.05,
      speedMulPerWave: 0.025,
      speedMulCap: 1.35,
    },
    // Heavy combat drone (row 1 of Beast_Sprayer_drones.png) — swarm fighter.
    heavyDrone: {
      spritePrefix: 'space:drone_heavy_',
      views: ['front', 'tq', 'side'],
      points: 10,
      hp: 3,
      speed: 150,
      damage: 12,
      scale: 0.42,
      minAltitude: 160,
      maxAltitude: 700,
    },
    // Agile scout (row 2) — keeps DATABOT stun-laser behaviour (code-drawn red beam).
    dataDrone: {
      spritePrefix: 'space:drone_scout_',
      views: ['front', 'tq', 'side'],
      frameSeconds: 0.14,       // view hold while banking (facing-based, not 4-frame idle)
      spawnChance: 0.32,        // share of space drone spawns that are SCOUT / stun drones
      points: 10,               // same as DRONES (counts on HUD SPRAYED: DRONES)
      hp: 3,
      speed: 175,
      damage: 0,                // laser stuns; body contact still hurts via contactDamage
      contactDamage: 10,
      scale: 0.40,
      minAltitude: 180,
      maxAltitude: 720,
      laserCooldown: [1.2, 2.2],
      laserCharge: 0.35,        // telegraph before the beam fires
      laserRange: 640,
      laserSpeed: 820,
      laserHitRadius: 22,
      stunSeconds: 1.4,         // player cannot move or fire while stunned
      stunInvuln: 0.35,         // brief invuln after stun so one beam does not re-chain instantly
    },
  },

  // SUBWAY (waves 31–40). After Space wave 30 clears, a Spray Can portal flies out, hits the
  // player, then zaps into Subway. Backdrop stays static HUD3 composite (c192ae3). Alley-style
  // spawn/attack; swarm difficulty ramps across the 10-wave stretch. Score/HUD continuous.
  // No victory/loop after wave 40 — existing behaviour keeps spawning later waves.
  subway: {
    enabled: true,
    startWave: 31,
    endWave: 40,
    groundY: 818,               // platform feet line (from extract report hint)
    zapSeconds: 1.2,
    bannerSeconds: 2.8,
    instruction: 'LEFT AND RIGHT KEYS - PRESS [1] TO FIRE.',
    // Winged Spray Can portal chase (Winged_Spray_Can_portal.png left|center|right) — hits player → subway zap
    sprayCanPortal: {
      scale: 0.76,              // ~2× prior 0.38; on-screen size comparable to Portal Drone
      speed: 460,               // slightly slower so the bigger sprite still reads before contact
      hitRadius: 110,           // body-overlap feel (not wingtip); keeps hit timing sensible
      spawnMargin: 320,         // keep wings off-screen at spawn
      frameSeconds: 0.09,      // unused for view (tilt follows flight direction)
      bobAmp: 18,               // px vertical wing flap / bob while chasing
      bobHz: 3.0,
    },
    // Kept for docs / extract tooling; gameplay draw uses subway_full.png static only.
    parallax: {
      enabled: false,
      baseScrollPxPerSec: 0,
      speeds: [0, 0, 0, 0, 0],
      trainBobAmp: 0,
      trainBobHz: 0,
      trainDriftPxPerSec: 0,
    },
    // base denser than late alley + per-wave ramp across 31–40
    swarm: {
      countMul: 1.12,
      countMulPerWave: 0.035,
      maxAlive: 15,
      maxAlivePerWave: 0.5,
      maxAliveCap: 22,
      spawnIntervalMul: 0.88,
      spawnIntervalMulPerWave: -0.018,
      spawnIntervalMulMin: 0.62,
      speedMul: 1.04,
      speedMulPerWave: 0.02,
      speedMulCap: 1.28,
    },
  },

  audio: { enabled: true, volume: 0.12 },
};
