// =====================================================================
//  BEAST SPRAYER - tweakable game configuration
//  Everything gameplay-related lives in this one object.
//  Character IDs (#5761 / #541) live in public/assets/manifest.json
//  (editable after build, no rebuild needed); CONFIG.characters below is
//  only the fallback used if the manifest cannot be fetched.
// =====================================================================
// Debug / test overrides via URL query string, e.g.  index.html?startWave=13
//   ?startWave=N            first wave of a session is wave N (jump ahead, e.g. to test the smart bomb / portal)
//   ?smartBombStartWave=N   override CONFIG.smartBomb.startWave
//   ?rayGunStartWave=N      override CONFIG.rayGun.startWave
//   ?portalCubeWave=N       override CONFIG.spacePortal.cubeWave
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
    groundY: 742,         // y of the player's feet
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
  // Picking it up equips the ray gun until REPLAY / restart: Run -> Surge (windup) -> Shoot poses, green laser beams.
  // The beams are bolts like the spray (they fly along the facing direction up to `range`) but they pierce
  // EVERY enemy along the way (pierce: 99) and hit harder.
  rayGun: {
    enabled: true,
    startWave: queryInt('rayGunStartWave') ?? 18,   // debug: ?rayGunStartWave=N  (or ?startWave=18)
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
    startWave: queryInt('startWave') ?? 1, // debug: ?startWave=13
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
    // Gentler ramp for the listed wave ranges (inclusive) so a normal player can reach wave 13 (smart bomb)
    // and wave 18 (ray gun). Waves outside the segments use the steeper values above, so every range
    // resumes the original rate afterwards. `enabled: false` restores the original curve.
    ease: {
      enabled: true,
      segments: [
        { fromWave: 8,  toWave: 12, countPerWave: 2, spawnIntervalStep: 0.06, speedRampPerWave: 0.04, maxAlive: 14, healOnWaveStart: 40 },
        { fromWave: 13, toWave: 17, countPerWave: 1, spawnIntervalStep: 0.04, speedRampPerWave: 0.025, maxAlive: 12, healOnWaveStart: 70 },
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
  // Walking over it detonates it and vaporises every enemy currently on screen
  // (normal points + HUD SPRAYED counters still apply).
  smartBomb: {
    enabled: true,
    // available from wave 13 on (wave 13 and up)
    startWave: queryInt('smartBombStartWave') ?? 13,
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
    fallbackSeconds: 8,      // guarantee: if no pickup appeared this long after a wave 13+ wave started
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

  // SPACE PORTAL (waves 40–50). Wave 40 (alley) spawns a green-cube trigger; touching it zaps the Beast
  // into the space dimension for waves 41–50 (free flight, Beast Speeders + gold blaster, drone swarms + data drones).
  // Vite + HTML5 canvas only — "Phaser" in the brief is a design note, not an engine switch.
  spacePortal: {
    enabled: true,
    cubeWave: queryInt('portalCubeWave') ?? 40, // debug: ?portalCubeWave=N  or ?startWave=40
    spaceStartWave: 41,
    spaceEndWave: 50,
    // green cube portal trigger (idle/float animation from green-cube-sprite-sheet frames)
    cube: {
      scale: 0.34,              // sheet frames ~560 px -> drawn ~190 px
      frameSeconds: 0.12,
      spawnOffset: [160, 260],
      pickupRadius: 110,
      hint: 'ENTER SPACE PORTAL',
      bobAmp: 14,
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
    // space waves: drones only (massive swarms) + DATA DRONES (real DATABOT_drone.png frames + code-drawn red laser).
    swarm: {
      countMul: 1.55,
      maxAlive: 26,
      spawnIntervalMul: 0.72,
      speedMul: 1.12,
    },
    dataDrone: {
      // real art: public/assets/sprites/space/databot_f{1..4}.png from source_assets/space_portal/DATABOT_drone.png
      spritePrefix: 'space:databot_f',
      frameSeconds: 0.12,       // idle/hover cycle
      spawnChance: 0.32,        // share of space drone spawns that are DATA DRONES
      points: 10,               // same as DRONES (counts on HUD SPRAYED: DRONES)
      hp: 3,
      speed: 150,
      damage: 0,                // laser stuns; body contact still hurts via contactDamage
      contactDamage: 10,
      scale: 0.26,              // sheet frames ~560 px -> drawn ~145 px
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

  audio: { enabled: true, volume: 0.12 },
};
