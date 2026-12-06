import { CONFIG } from './config.js';
import { sfx } from './audio.js';

const W = CONFIG.stage.width;
const H = CONFIG.stage.height;
const GREENS = ['#e4ff7a', '#b6ff2a', '#7cff2b', '#3fd01a', '#1f8f10'];
const GOLDS = ['#fff3a0', '#ffd23a', '#f5a300', '#b86b00'];
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Game {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.A = assets;
    this.mode = 'menu'; // menu | playing | paused | gameover
    this.input = { left: false, right: false, up: false, down: false, spray: false };
    this.charKey = assets.characters[0].key;
    this.time = 0;
    this.reset();
  }

  get char() { return this.A.characters.find((c) => c.key === this.charKey) || this.A.characters[0]; }

  get inSpace() { return this.dimension === 'space'; }
  get inSubway() { return this.dimension === 'subway'; }
  /** pavement / platform feet line for the active dimension */
  groundY() {
    if (this.inSubway) return CONFIG.subway.groundY;
    return CONFIG.player.groundY;
  }

  /** Full session reset (used by start, REPLAY and game-over restart). */
  reset() {
    const P = CONFIG.player;
    const SP = CONFIG.spacePortal;
    this.score = 0;
    this.kills = Object.fromEntries(Object.keys(CONFIG.enemies).map((k) => [k, 0]));
    this.gold = { gold_can: 0, gold_mask: 0 };
    this.smartBombs = 0;
    this.bombCooldown = CONFIG.smartBomb.initialCooldownSeconds;
    this.bombHold = 0;
    this.waveClock = 0;
    this.bombThisWave = false;
    this.contactClock = 1e9;
    this.lives = P.lives;
    this.health = P.maxHealth;
    this.player = {
      x: W / 2, y: P.groundY, face: 1, vx: 0, vy: 0,
      invuln: 0, cooldown: 0, recoil: 0, walk: 0, windup: 0, shootPose: 0, stun: 0,
    };
    this.weapon = 'spray'; // 'spray' until ray gun / space blaster
    this.rayBanner = 0;
    this.rayPickupDelay = 0;
    this.enemies = [];
    this.sprays = [];
    this.enemyLasers = []; // DATA DRONE red beams (code-drawn)
    this.particles = [];
    this.texts = [];
    this.rings = [];
    this.pickups = [];
    this.wave = Math.max(0, CONFIG.waves.startWave - 1);
    this.toSpawn = 0;
    this.spawnTimer = 0;
    this.waveDelay = CONFIG.waves.firstWaveDelay;
    this.banner = 0;
    this.shake = 0;
    this.flash = { color: '#fff', a: 0 };
    this.aura = 0;
    this.pickupTimer = rand(...CONFIG.collectibles.spawnEverySeconds);
    this.summary = null;
    // world state (score / kills / gold / bomb counters stay continuous across worlds)
    this.dimension = 'alley'; // 'alley' | 'space' | 'subway'
    this.portalZap = 0;
    this.zapKind = null; // 'space' | 'subway' while portalZap > 0
    this.spaceBanner = 0;
    this.subwayBanner = 0;
    this.portalEntered = false;
    this.subwayEntered = false;
    this.portalChase = null; // flying Portal Drone / Spray Can before a dimension zap
    this.parallax = { x1: 0, x2: 0, s: [0, 0, 0, 0, 0], train: 0 };
    this.cubeSpawnedWave = 0;
    const SW = CONFIG.subway;
    const start = CONFIG.waves.startWave;
    // debug jump: ?startWave=31|40 subway; 21–30 space; 20 alley + cube
    if (SW.enabled && start >= SW.startWave) {
      this.dimension = 'subway';
      this.portalEntered = true;
      this.subwayEntered = true;
      this.weapon = 'ray';
      this.player.y = SW.groundY;
    } else if (SP.enabled && start >= SP.spaceStartWave) {
      this.dimension = 'space';
      this.portalEntered = true;
      this.weapon = 'ray';
      this.player.y = (SP.flight.minY + SP.flight.maxY) / 2;
    }
  }

  start(charKey) {
    if (charKey) this.charKey = charKey;
    this.reset();
    this.mode = 'playing';
  }

  restart() { this.start(); }

  toMenu() { this.reset(); this.mode = 'menu'; }

  setPaused(p) {
    if (this.mode === 'playing' && p) this.mode = 'paused';
    else if (this.mode === 'paused' && !p) this.mode = 'playing';
  }

  // ------------------------------------------------------------------ update
  update(dt) {
    this.time += dt;
    this.flash.a = Math.max(0, this.flash.a - dt * 1.8);
    if (this.mode !== 'playing') {
      this.updateEffects(dt);
      return;
    }
    this.shake = Math.max(0, this.shake - dt);
    if (this.portalZap > 0) {
      this.updatePortalZap(dt);
      this.updateEffects(dt);
      return;
    }
    this.updatePlayer(dt);
    this.updateWaves(dt);
    this.updateEnemies(dt);
    this.updateEnemyLasers(dt);
    this.updateSprays(dt);
    this.updatePickups(dt);
    this.updateSmartBomb(dt);
    this.updateRayGunPickup(dt);
    this.updatePortalCube(dt);
    this.updatePortalChase(dt);
    this.updateParallax(dt);
    this.updateEffects(dt);
  }

  updateParallax(dt) {
    const reduce = prefersReducedMotion();
    if (this.inSpace) {
      if (reduce) return;
      const P = CONFIG.spacePortal.parallax;
      this.parallax.x1 = (this.parallax.x1 + P.layer1Speed * dt) % W;
      this.parallax.x2 = (this.parallax.x2 + P.layer2Speed * dt) % W;
      return;
    }
    // Subway backdrop is fully static (no scroll / no train offset). Flat HUD3 layer
    // splits ghost when scrolled or stacked — keep prefers-reduced-motion consistent.
    if (this.inSubway) return;
  }

  updatePlayer(dt) {
    const P = CONFIG.player;
    const p = this.player;
    p.invuln = Math.max(0, p.invuln - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.recoil = Math.max(0, p.recoil - dt * 6);
    this.aura = Math.max(0, this.aura - dt);
    p.shootPose = Math.max(0, p.shootPose - dt);
    const stunned = p.stun > 0;
    if (this.inSpace) {
      const F = CONFIG.spacePortal.flight;
      const speed = stunned ? 0 : F.speed;
      const dirX = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      const dirY = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
      let vx = dirX * speed;
      let vy = dirY * speed;
      if (vx && vy) { vx *= 0.7071; vy *= 0.7071; }
      p.vx = vx;
      p.vy = vy;
      p.x = clamp(p.x + p.vx * dt, F.minX, F.maxX);
      p.y = clamp(p.y + p.vy * dt, F.minY, F.maxY);
      if (dirX) { p.face = dirX; p.walk += dt * 11; }
      else if (dirY) p.walk += dt * 11;
    } else {
      const dir = stunned ? 0 : (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      p.vx = dir * P.speed;
      p.vy = 0;
      p.x = clamp(p.x + p.vx * dt, P.minX, P.maxX);
      p.y = this.groundY();
      if (dir) { p.face = dir; p.walk += dt * 11; }
    }
    if (stunned) { p.windup = 0; return; }
    const windup = this.inSpace ? CONFIG.spacePortal.windup : CONFIG.rayGun.windup;
    if (this.weapon === 'ray') {
      if (p.windup > 0) {
        p.windup -= dt;
        if (p.windup <= 0) { p.windup = 0; this.fireSpray(); }
      } else if (this.input.spray && p.cooldown <= 0) {
        if (windup > 0) { p.windup = windup; sfx.surge(); } else this.fireSpray();
      }
    } else if (this.input.spray && p.cooldown <= 0) {
      this.fireSpray();
    }
  }

  /** ray-gun frame data + image for a pose (run | surge | shoot | still), in the facing direction */
  rayFrame(pose) {
    const key = { run: 'f1_run', run2: 'f2_surge', surge: 'f2_surge', shoot: 'f3_shoot', still: 'still' }[pose];
    const name = `${this.char.key}_${key}`;
    const f = this.A.frames[name];
    const left = this.player.face < 0;
    return { f, img: this.A.img['rg:' + name + (left ? '_left' : '')], ax: left ? f.ax_left : f.ax, mx: left ? f.mx_left : f.mx };
  }

  /**
   * Beast Speeder view for the space dimension.
   * Sheet has dedicated right / front / left art (no mirrored _left files).
   * Front when flight is mostly vertical; otherwise last horizontal face.
   */
  spaceView() {
    const p = this.player;
    const ax = Math.abs(p.vx), ay = Math.abs(p.vy);
    if (ay > ax * 1.15 && ay > 1) return 'front';
    return p.face < 0 ? 'left' : 'right';
  }

  spaceFrame(view = null) {
    const v = view || this.spaceView();
    const name = `${this.char.key}_${v}`;
    const f = this.A.spaceFrames[name];
    return { f, img: this.A.img['sp:' + name], ax: f.ax, mx: f.mx, view: v };
  }

  rayPose() {
    const p = this.player;
    if (p.windup > 0) return 'surge';
    if (p.shootPose > 0) return 'shoot';
    if (p.vx) return Math.floor(this.time / CONFIG.rayGun.runFrameSeconds) % 2 ? 'run2' : 'run';
    return 'still';
  }

  rayPickupActive() { return this.pickups.some((pk) => pk.kind === 'ray_gun'); }

  /** from wave `startWave` on: keep one ray gun collectable on screen until the player has the ray gun */
  updateRayGunPickup(dt) {
    const R = CONFIG.rayGun;
    // alley-only unlock (ray gun already equipped in space/subway)
    if (!R.enabled || this.weapon === 'ray' || this.inSpace || this.inSubway || this.wave < R.startWave) return;
    if (this.rayPickupActive()) { this.rayPickupDelay = R.pickup.respawnDelay; return; }
    this.rayPickupDelay -= dt;
    if (this.rayPickupDelay <= 0) this.spawnRayGunPickup();
  }

  /** public (debug / tests): drop the ray gun collectable near the player (or at x) */
  spawnRayGunPickup(x = null) {
    const R = CONFIG.rayGun.pickup;
    const P = CONFIG.player;
    const px = this.player.x;
    if (x === null) {
      const off = rand(...R.spawnOffset);
      // the side with more room, so it never lands off-screen / outside the walkable pavement
      const side = px - P.minX > P.maxX - px ? -1 : 1;
      x = clamp(px + side * off, P.minX + 40, P.maxX - 40);
    }
    this.pickups = this.pickups.filter((pk) => pk.kind !== 'ray_gun');
    const pk = { kind: 'ray_gun', x: clamp(x, 120, W - 120), t: 0, life: Infinity };
    this.pickups.push(pk);
    sfx.wave();
    return pk;
  }

  unlockRayGun() {
    const R = CONFIG.rayGun;
    this.weapon = 'ray';
    this.rayBanner = R.bannerSeconds;
    const x = this.player.x;
    const y = this.groundY() - 120;
    this.flash = { color: '#ffd23a', a: 0.7 };
    this.shake = 0.45;
    this.aura = 2.4;
    this.rings.push({ x, y, r: 10, max: 420, a: 1, color: '#fff3a0' });
    this.rings.push({ x, y, r: 0, max: 700, a: 1, color: '#ffd23a', delay: 0.1 });
    this.rings.push({ x, y, r: 0, max: 1000, a: 1, color: '#7cff2b', delay: 0.2 });
    this.burst(x, y, 80, GOLDS, 700, 1.1, 12, 0);
    this.burst(x, y, 40, GREENS, 520, 0.9, 10, -60);
    this.player.cooldown = 0;
    sfx.rayUnlock();
  }

  muzzle() {
    const p = this.player;
    const bob = this.bobOffset();
    if (this.inSpace) {
      // Speeder left/right/front art already place the muzzle; do not face-flip the offset.
      const { f } = this.spaceFrame();
      const rs = CONFIG.spacePortal.scale;
      return {
        x: p.x + (f.mx - f.ax) * rs - p.face * p.recoil * 4,
        y: p.y + (f.my - f.fy) * rs + bob * 0.35,
      };
    }
    if (this.weapon === 'ray') {
      const { f } = this.rayFrame('shoot');
      const rs = CONFIG.rayGun.scale;
      return {
        x: p.x + p.face * (f.mx - f.ax) * rs - p.face * p.recoil * 4,
        y: this.groundY() - (f.fy - f.my) * rs + bob,
      };
    }
    const img = this.A.img['player:' + this.char.key];
    const s = CONFIG.player.scale;
    const [mx, my] = this.char.muzzle;
    return {
      x: p.x + p.face * (mx - img.width / 2) * s - p.face * p.recoil * 6,
      y: this.groundY() - (img.height - my) * s + bob,
    };
  }

  playerBodyY() {
    if (this.inSpace) {
      return this.player.y;
    }
    return this.groundY() - CONFIG.player.bodyHeight * 0.6;
  }

  bobOffset() {
    const p = this.player;
    return p.vx ? -Math.abs(Math.sin(p.walk)) * 6 : Math.sin(this.time * 3) * 1.5;
  }

  /** Space drone view: front when close, side when far, 3/4 otherwise. */
  spaceDroneView(e) {
    const dx = Math.abs(this.player.x - e.x);
    if (dx < 240) return 'front';
    if (dx > 520) return 'side';
    return 'tq';
  }

  spaceDroneKey(e) {
    const kind = e.dataDrone ? 'scout' : 'heavy';
    const view = this.spaceDroneView(e);
    return { kind, view, key: `space:drone_${kind}_${view}` };
  }

  enemySprite(e) {
    if (this.inSpace && e.type === 'drones') {
      return this.A.img[this.spaceDroneKey(e).key];
    }
    return this.A.img['enemy:' + e.type];
  }

  enemyBox(e) {
    const img = this.enemySprite(e);
    const w = img.width * e.def.scale;
    const h = img.height * e.def.scale;
    return { x: e.x, w: w * 0.62, h, top: e.y - h, bottom: e.y, cy: e.y - h * 0.5 };
  }

  fireSpray() {
    const ray = this.weapon === 'ray';
    const S = ray ? CONFIG.rayGun : CONFIG.spray;
    const p = this.player;
    const m = this.muzzle();
    let target = null;
    let best = Infinity;
    for (const e of this.enemies) {
      if (e.state !== 'alive') continue;
      const dx = (e.x - m.x) * p.face;
      if (dx < 10) continue;
      if (dx < best) { best = dx; target = e; }
    }
    let tier = 0;
    let angle = 0;
    if (target) {
      const dist = best;
      tier = dist <= S.tiers[0].range * 0.85 ? 0 : dist <= S.tiers[1].range * 0.85 ? 1 : 2;
      if (S.autoAim) {
        const b = this.enemyBox(target);
        const a = Math.atan2(m.y - b.cy, dist);
        const lim = (S.maxAimAngleDeg * Math.PI) / 180;
        angle = clamp(a, -lim, lim);
      }
    }
    const T = S.tiers[tier];
    p.cooldown = T.cooldown;
    p.recoil = 1;
    this.sprays.push({
      tier, T, ox: m.x, oy: m.y, face: p.face, ang: angle, travel: 0, alpha: 1,
      state: 'fly', pierce: T.pierce, hit: new Set(), ray,
    });
    if (ray) {
      p.shootPose = this.inSpace ? CONFIG.spacePortal.shootPoseSeconds : CONFIG.rayGun.shootPoseSeconds;
      this.burst(m.x, m.y, 10, ['#e4ff7a', '#b6ff2a', '#ffffff'], 260, 0.35, 8, 0);
      sfx.laser();
    } else {
      sfx.spray();
    }
  }

  /** the eased ramp segment `wave` falls into (or null) */
  easeSegment(wave) {
    const E = CONFIG.waves.ease;
    if (!E || !E.enabled) return null;
    return E.segments.find((sg) => wave >= sg.fromWave && wave <= sg.toWave) || null;
  }

  isEased(wave) { return !!this.easeSegment(wave); }

  /** base + per-wave increments, using the eased increment for eased waves (wave 1 = base) */
  rampValue(base, key, easedKey, wave) {
    const Wv = CONFIG.waves;
    let v = base;
    for (let k = 2; k <= wave; k++) {
      const sg = this.easeSegment(k);
      v += sg ? sg[easedKey] : Wv[key];
    }
    return v;
  }

  spaceWaveIndex(wave) {
    return Math.max(0, wave - CONFIG.spacePortal.spaceStartWave);
  }

  subwayWaveIndex(wave) {
    return Math.max(0, wave - CONFIG.subway.startWave);
  }

  enemiesForWave(wave) {
    let n = Math.round(this.rampValue(CONFIG.waves.baseCount, 'countPerWave', 'countPerWave', wave));
    if (this.inSpace) {
      const S = CONFIG.spacePortal.swarm;
      const mul = S.countMul + S.countMulPerWave * this.spaceWaveIndex(wave);
      n = Math.round(n * mul);
    } else if (this.inSubway) {
      const S = CONFIG.subway.swarm;
      const mul = S.countMul + S.countMulPerWave * this.subwayWaveIndex(wave);
      n = Math.round(n * mul);
    }
    return n;
  }

  speedMulForWave(wave) {
    let m = Math.min(2.2, this.rampValue(1, 'speedRampPerWave', 'speedRampPerWave', wave));
    if (this.inSpace) {
      const S = CONFIG.spacePortal.swarm;
      m *= Math.min(S.speedMulCap, S.speedMul + S.speedMulPerWave * this.spaceWaveIndex(wave));
    } else if (this.inSubway) {
      const S = CONFIG.subway.swarm;
      m *= Math.min(S.speedMulCap, S.speedMul + S.speedMulPerWave * this.subwayWaveIndex(wave));
    }
    return m;
  }

  spawnIntervalForWave(wave) {
    const Wv = CONFIG.waves;
    let iv = Math.max(Wv.spawnIntervalMin, Wv.spawnIntervalStart - this.rampValue(0, 'spawnIntervalStep', 'spawnIntervalStep', wave));
    if (this.inSpace) {
      const S = CONFIG.spacePortal.swarm;
      const mul = Math.max(S.spawnIntervalMulMin, S.spawnIntervalMul + S.spawnIntervalMulPerWave * this.spaceWaveIndex(wave));
      iv *= mul;
    } else if (this.inSubway) {
      const S = CONFIG.subway.swarm;
      const mul = Math.max(S.spawnIntervalMulMin, S.spawnIntervalMul + S.spawnIntervalMulPerWave * this.subwayWaveIndex(wave));
      iv *= mul;
    }
    return iv;
  }

  maxAliveForWave(wave) {
    if (this.inSpace) {
      const S = CONFIG.spacePortal.swarm;
      return Math.min(S.maxAliveCap, Math.round(S.maxAlive + S.maxAlivePerWave * this.spaceWaveIndex(wave)));
    }
    if (this.inSubway) {
      const S = CONFIG.subway.swarm;
      return Math.min(S.maxAliveCap, Math.round(S.maxAlive + S.maxAlivePerWave * this.subwayWaveIndex(wave)));
    }
    const sg = this.easeSegment(wave);
    return sg ? sg.maxAlive : CONFIG.waves.maxAlive;
  }

  updateWaves(dt) {
    const Wv = CONFIG.waves;
    const SP = CONFIG.spacePortal;
    const SW = CONFIG.subway;
    if (this.toSpawn <= 0 && this.enemies.length === 0) {
      // Hold the wave clock while a portal chase is flying toward the player
      if (this.portalChase || this.portalZap > 0) {
        // still tick banners below
      } else if (
        SP.enabled && !this.portalEntered && !this.inSpace && !this.inSubway
        && this.wave === SP.cubeWave && this.cubeSpawnedWave === this.wave
      ) {
        // Alley wave 20 cleared after DRONE PORTAL prompt → Portal Drone chase
        this.spawnPortalDroneChase();
      } else if (
        SW.enabled && this.inSpace && !this.subwayEntered
        && this.wave === SP.spaceEndWave
      ) {
        // Space wave 30 cleared → Spray Can portal chase into Subway
        this.spawnSprayCanPortalChase();
      } else {
        this.waveDelay -= dt;
        if (this.waveDelay <= 0) {
          this.wave += 1;
          this.waveClock = 0;
          this.bombThisWave = false;
          this.toSpawn = this.enemiesForWave(this.wave);
          const sg = this.easeSegment(this.wave);
          if (sg) this.health = Math.min(CONFIG.player.maxHealth, this.health + sg.healOnWaveStart);
          this.spawnTimer = 0.4;
          this.waveDelay = Wv.betweenWaves;
          this.banner = 2.0;
          sfx.wave();
          // alley wave 20: green cube "DRONE PORTAL" prompt
          if (SP.enabled && !this.portalEntered && this.wave === SP.cubeWave) {
            this.spawnPortalCube();
          }
        }
      }
    }
    if (this.banner > 0) this.banner -= dt;
    if (this.rayBanner > 0) this.rayBanner -= dt;
    if (this.spaceBanner > 0) this.spaceBanner -= dt;
    if (this.subwayBanner > 0) this.subwayBanner -= dt;
    if (this.toSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.enemies.filter((e) => e.state === 'alive').length < this.maxAliveForWave(this.wave)) {
        this.spawnEnemy();
        this.toSpawn -= 1;
        this.spawnTimer = this.spawnIntervalForWave(this.wave) * rand(0.7, 1.3);
      }
    }
  }

  pickType() {
    if (this.inSpace) return 'drones';
    // Alley + Subway share the same enemy-type weights / unlock curve (minWave).
    // Subway only changes difficulty via CONFIG.subway.swarm multipliers.
    const pool = Object.entries(CONFIG.enemies).filter(([, d]) => d.minWave <= this.wave);
    let total = pool.reduce((s, [, d]) => s + d.weight, 0);
    let r = Math.random() * total;
    for (const [k, d] of pool) { r -= d.weight; if (r <= 0) return k; }
    return pool[0][0];
  }

  /** public so tests / debug can force specific enemies */
  spawnEnemy(type = this.pickType(), x = null, opts = {}) {
    const base = CONFIG.enemies[type] || CONFIG.enemies.drones;
    const DD = CONFIG.spacePortal.dataDrone;
    const HD = CONFIG.spacePortal.heavyDrone;
    const isData = !!(opts.dataDrone || (this.inSpace && type === 'drones' && opts.dataDrone !== false && Math.random() < DD.spawnChance));
    let def = base;
    if (this.inSpace && type === 'drones') {
      const S = isData ? DD : HD;
      def = {
        ...base,
        label: 'DRONES',
        points: S.points,
        hp: S.hp,
        speed: S.speed,
        damage: isData ? S.contactDamage : S.damage,
        scale: S.scale,
        flying: true,
        minAltitude: S.minAltitude,
        maxAltitude: S.maxAltitude,
      };
    }
    const M = CONFIG.waves.spawnMargin;
    // Alley + Subway: same side-margin spawn (no door spawns)
    const fromLeft = x === null ? Math.random() < 0.5 : x < W / 2;
    const px = x === null ? (fromLeft ? -M : W + M) : x;
    const speedMul = this.speedMulForWave(this.wave);
    const e = {
      type: (this.inSpace && type === 'drones') || isData ? 'drones' : type,
      def, x: px, hp: def.hp, state: 'alive', t: 0, flash: 0, seed: Math.random() * 10,
      speed: def.speed * speedMul * rand(0.9, 1.1), face: 1, vaporT: 0,
      dataDrone: isData,
      laserCd: isData ? rand(...DD.laserCooldown) : 0,
      laserCharge: 0,
    };
    if (def.flying) {
      let lo = def.minAltitude;
      let hi = def.maxAltitude;
      if (this.inSpace) {
        lo = isData ? DD.minAltitude : HD.minAltitude;
        hi = isData ? DD.maxAltitude : HD.maxAltitude;
      }
      e.baseY = rand(lo, hi);
      e.y = e.baseY;
    } else {
      e.y = this.groundY() + rand(-12, 12);
    }
    this.enemies.push(e);
    return e;
  }

  /** debug: spawn a scout stun drone (Space) — keeps DATABOT stun behaviour */
  spawnDataDrone(x = null) {
    return this.spawnEnemy('drones', x, { dataDrone: true });
  }

  updateEnemies(dt) {
    const P = CONFIG.player;
    const p = this.player;
    const bodyY = this.playerBodyY();
    const gy = this.groundY();
    for (const e of this.enemies) {
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      if (e.state === 'dying') {
        e.vaporT += dt / CONFIG.spray.vaporizeSeconds;
        e.y -= 40 * dt;
        continue;
      }
      const dx = p.x - e.x;
      const dir = Math.sign(dx) || 1;
      e.face = dir;
      if (e.def.flying) {
        if (this.inSpace) {
          const near = Math.abs(dx) < 380;
          const targetY = near ? bodyY + Math.sin(e.t * 2.2 + e.seed) * 18 : e.baseY + Math.sin(e.t * 2.6 + e.seed) * 36;
          e.x += dir * e.speed * dt * (near ? 0.85 : 1);
          e.y += (targetY - e.y) * Math.min(1, 2.4 * dt);
          if (e.dataDrone) this.tickDataDrone(e, dt);
          const hitDx = Math.abs(dx);
          const hitDy = Math.abs(e.y - bodyY);
          if (hitDx < P.contactRadius + 18 && hitDy < 78) this.enemyHitsPlayer(e);
        } else {
          // alley + subway: same dive / patrol attack as City Alley
          const near = Math.abs(dx) < 330;
          const targetY = near ? gy - P.bodyHeight * 0.6 : e.baseY + Math.sin(e.t * 3 + e.seed) * 22;
          e.x += dir * e.speed * dt * (near ? 0.8 : 1);
          const k = near ? 1.1 : 3;
          e.y += (targetY - e.y) * Math.min(1, k * dt) + (near ? Math.sign(targetY - e.y) * 40 * dt : 0);
          const hitDx = Math.abs(dx);
          const hitDy = Math.abs(e.y - (gy - P.bodyHeight * 0.6));
          if (hitDx < P.contactRadius + 14 && hitDy < 70) this.enemyHitsPlayer(e);
        }
      } else {
        // alley + subway: same ground chase / contact attack
        if (Math.abs(dx) > P.contactRadius) e.x += dir * e.speed * dt;
        else this.enemyHitsPlayer(e);
      }
    }
    this.enemies = this.enemies.filter((e) => !(e.state === 'dying' && e.vaporT >= 1) && e.state !== 'gone');
  }

  tickDataDrone(e, dt) {
    const DD = CONFIG.spacePortal.dataDrone;
    if (e.laserCharge > 0) {
      e.laserCharge -= dt;
      if (e.laserCharge <= 0) {
        e.laserCharge = 0;
        this.fireDataLaser(e);
        e.laserCd = rand(...DD.laserCooldown);
      }
      return;
    }
    e.laserCd -= dt;
    if (e.laserCd > 0) return;
    const dx = this.player.x - e.x;
    const dy = this.playerBodyY() - e.y;
    const dist = Math.hypot(dx, dy);
    if (dist < DD.laserRange && dist > 40) e.laserCharge = DD.laserCharge;
    else e.laserCd = 0.25;
  }

  fireDataLaser(e) {
    const DD = CONFIG.spacePortal.dataDrone;
    const b = this.enemyBox(e);
    const ox = e.x + e.face * (b.w * 0.35);
    const oy = b.cy;
    const tx = this.player.x;
    const ty = this.playerBodyY();
    const ang = Math.atan2(ty - oy, tx - ox);
    this.enemyLasers.push({
      ox, oy, ang, travel: 0, alpha: 1, state: 'fly',
      speed: DD.laserSpeed, range: DD.laserRange, hitRadius: DD.laserHitRadius,
      from: e,
    });
    sfx.hit();
  }

  updateEnemyLasers(dt) {
    const DD = CONFIG.spacePortal.dataDrone;
    const p = this.player;
    for (const L of this.enemyLasers) {
      if (L.state !== 'fly') {
        L.alpha -= dt * 4;
        continue;
      }
      L.travel = Math.min(L.range, L.travel + L.speed * dt);
      const hx = L.ox + Math.cos(L.ang) * L.travel;
      const hy = L.oy + Math.sin(L.ang) * L.travel;
      L.hx = hx;
      L.hy = hy;
      const bodyY = this.playerBodyY();
      if (Math.hypot(hx - p.x, hy - bodyY) < L.hitRadius + 36) {
        L.state = 'fade';
        this.stunPlayer(DD.stunSeconds, L.ox);
      }
      if (L.travel >= L.range) L.state = 'fade';
    }
    this.enemyLasers = this.enemyLasers.filter((L) => L.alpha > 0);
  }

  /** DATA DRONE red-laser hit: freeze movement + firing (no HP damage from the beam itself) */
  stunPlayer(seconds, fromX) {
    const p = this.player;
    const DD = CONFIG.spacePortal.dataDrone;
    if (p.invuln > 0 || this.mode !== 'playing') return;
    p.stun = Math.max(p.stun, seconds);
    p.windup = 0;
    p.invuln = Math.max(p.invuln, DD.stunInvuln);
    const F = this.inSpace ? CONFIG.spacePortal.flight : null;
    if (F) p.x = clamp(p.x - Math.sign(fromX - p.x) * 28, F.minX, F.maxX);
    this.shake = 0.35;
    this.flash = { color: '#ff2a4a', a: 0.4 };
    this.floatText(p.x, this.playerBodyY() - 90, 'STUNNED!', '#ff5577', 1.2);
    sfx.hurt();
  }

  enemyHitsPlayer(e) {
    e.state = 'gone';
    this.contactClock = 0;
    const b = this.enemyBox(e);
    this.burst(e.x, b.cy, 18, ['#ffffff', '#cfcfcf', '#8a8a8a'], 220, 0.45, 8, 0);
    this.hurtPlayer(e.def.damage, e.x);
  }

  hurtPlayer(dmg, fromX) {
    const p = this.player;
    if (p.invuln > 0 || this.mode !== 'playing') return;
    this.health = Math.max(0, this.health - dmg);
    p.invuln = CONFIG.player.hitInvulnSeconds;
    if (this.inSpace) {
      const F = CONFIG.spacePortal.flight;
      p.x = clamp(p.x - Math.sign(fromX - p.x) * 34, F.minX, F.maxX);
    } else {
      p.x = clamp(p.x - Math.sign(fromX - p.x) * 34, CONFIG.player.minX, CONFIG.player.maxX);
    }
    this.shake = 0.3;
    this.flash = { color: '#ff1a1a', a: 0.45 };
    sfx.hurt();
    this.floatText(p.x, this.playerBodyY() - 100, `-${dmg}`, '#ff5555');
    if (this.health <= 0) this.loseLife();
  }

  loseLife() {
    const P = CONFIG.player;
    this.lives -= 1;
    if (this.lives <= 0) {
      this.lives = 0;
      this.gameOver();
      return;
    }
    this.health = P.maxHealth;
    this.player.invuln = P.respawnInvulnSeconds;
    this.player.stun = 0;
    // mercy: vaporise everything near the player (no points)
    for (const e of this.enemies) {
      if (e.state === 'alive' && Math.abs(e.x - this.player.x) < 420) this.killEnemy(e, false);
    }
    this.enemyLasers = [];
    this.floatText(this.player.x, this.playerBodyY() - 120, 'LIFE LOST', '#ffee00');
  }

  gameOver() {
    this.mode = 'gameover';
    this.summary = { score: this.score, kills: { ...this.kills }, gold: { ...this.gold }, smartBombs: this.smartBombs, wave: this.wave };
    sfx.over();
  }

  updateSprays(dt) {
    for (const s of this.sprays) {
      const T = s.T;
      const len = this.A.img['spray:' + T.id].width;
      const vx = s.face * Math.cos(s.ang);
      const vy = -Math.sin(s.ang);
      if (s.state === 'fly') {
        s.travel = Math.min(T.range, s.travel + T.speed * dt);
        const hx = s.ox + vx * s.travel;
        const hy = s.oy + vy * s.travel;
        const tailD = Math.max(0, s.travel - len);
        const steps = Math.max(2, Math.ceil((s.travel - tailD) / 22));
        for (let i = 0; i <= steps && s.state === 'fly'; i++) {
          const d = tailD + ((s.travel - tailD) * i) / steps;
          this.sprayCollide(s, s.ox + vx * d, s.oy + vy * d);
        }
        s.hx = hx;
        s.hy = hy;
        if (s.travel >= T.range) s.state = 'fade';
        if (s.pierce <= 0) s.state = 'fade';
      } else {
        s.alpha -= dt * 5;
        s.travel = Math.min(T.range, s.travel + T.speed * dt * 0.25);
      }
    }
    this.sprays = this.sprays.filter((s) => s.alpha > 0);
  }

  sprayCollide(s, px, py) {
    for (const e of this.enemies) {
      if (e.state !== 'alive' || s.hit.has(e) || s.pierce <= 0) continue;
      const b = this.enemyBox(e);
      const r = s.T.hitRadius;
      if (Math.abs(px - e.x) < b.w / 2 + r && py > b.top - r && py < b.bottom + r) {
        s.hit.add(e);
        s.pierce -= 1;
        this.damageEnemy(e, s.T.damage, px, py);
      }
    }
  }

  damageEnemy(e, dmg, hx, hy) {
    e.hp -= dmg;
    e.flash = 0.1;
    this.burst(hx, hy, CONFIG.spray.particlesPerHit, GREENS, CONFIG.spray.particleSpeed, CONFIG.spray.particleLife, 9, CONFIG.spray.particleGravity);
    if (e.hp <= 0) {
      this.killEnemy(e, true);
    } else {
      sfx.hit();
    }
  }

  killEnemy(e, award, opts = {}) {
    e.state = 'dying';
    e.vaporT = 0;
    const b = this.enemyBox(e);
    this.burst(e.x, b.cy, CONFIG.spray.particlesOnDeath, GREENS, CONFIG.spray.particleSpeed * 1.4, CONFIG.spray.particleLife * 1.4, 12, CONFIG.spray.particleGravity);
    if (!award) return;
    this.score += e.def.points;
    this.kills[e.type] += 1;
    this.floatText(e.x, b.top, `+${e.def.points}`, '#b6ff2a');
    if (opts.silent) return;
    sfx.kill();
    if (Math.random() < CONFIG.collectibles.dropChanceOnKill) this.spawnPickup(null, e.x);
  }

  // ------------------------------------------------------------ collectibles
  spawnPickup(kind = null, x = null) {
    const C = CONFIG.collectibles;
    if (!kind) kind = Math.random() * (C.gold_can.weight + C.gold_mask.weight) < C.gold_can.weight ? 'gold_can' : 'gold_mask';
    if (x === null) {
      do { x = rand(CONFIG.player.minX + 40, CONFIG.player.maxX - 40); } while (Math.abs(x - this.player.x) < 260);
    }
    const y = this.inSpace
      ? rand(CONFIG.spacePortal.flight.minY + 40, CONFIG.spacePortal.flight.maxY - 40)
      : this.groundY();
    const pk = {
      kind, x: clamp(x, 120, W - 120), y, t: 0,
      life: kind === 'smart_bomb' ? CONFIG.smartBomb.lifetime : kind === 'portal_cube' ? Infinity : C.lifetime,
    };
    this.pickups.push(pk);
    return pk;
  }

  updatePickups(dt) {
    const C = CONFIG.collectibles;
    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0 && this.wave > 0 && !this.inSpace) {
      // alley + subway: gold on the pavement / platform
      this.spawnPickup();
      this.pickupTimer = rand(...C.spawnEverySeconds);
    } else if (this.pickupTimer <= 0 && this.wave > 0 && this.inSpace) {
      // occasional floating gold in space
      this.spawnPickup();
      this.pickupTimer = rand(...C.spawnEverySeconds) * 1.4;
    }
    const p = this.player;
    for (const pk of this.pickups) {
      pk.t += dt;
      pk.life -= dt;
      const radius = pk.kind === 'smart_bomb' ? CONFIG.smartBomb.pickupRadius
        : pk.kind === 'ray_gun' ? CONFIG.rayGun.pickup.pickupRadius
        : pk.kind === 'portal_cube' ? CONFIG.spacePortal.cube.pickupRadius
        : C.pickupRadius;
      const py = pk.y ?? this.groundY();
      const pBody = this.inSpace ? p.y : this.groundY();
      const nearX = Math.abs(pk.x - p.x) < radius;
      const nearY = this.inSpace || pk.kind === 'portal_cube' ? Math.abs(py - pBody) < radius + 40 : true;
      if (pk.life > 0 && nearX && nearY) {
        pk.life = -1;
        this.collect(pk);
      }
    }
    this.pickups = this.pickups.filter((pk) => pk.life > 0);
  }

  collect(pk) {
    if (pk.kind === 'smart_bomb') { this.detonateSmartBomb(pk); return; }
    if (pk.kind === 'ray_gun') { this.pickups = this.pickups.filter((q) => q !== pk); this.unlockRayGun(); return; }
    if (pk.kind === 'portal_cube') {
      this.pickups = this.pickups.filter((q) => q !== pk);
      // Cube is the prompt; Portal Drone delivers the actual hit → space zap
      this.enemies = [];
      this.toSpawn = 0;
      this.spawnPortalDroneChase();
      return;
    }
    const def = CONFIG.collectibles[pk.kind];
    const y = this.groundY() - 90;
    this.score += def.points;
    this.gold[pk.kind] += 1;
    this.floatText(pk.x, y - 100, `+${def.points}`, '#ffd23a', 1.3);
    this.burst(pk.x, y, 40, GOLDS, 380, 0.9, 10, 200);
    this.rings.push({ x: pk.x, y, r: 10, max: 160, a: 1, color: '#ffd23a' });
    if (pk.kind === 'gold_mask') {
      // special effect: triple golden shockwave, star burst, gold flash and a short aura
      this.rings.push({ x: pk.x, y, r: 0, max: 280, a: 1, color: '#fff3a0', delay: 0.08 });
      this.rings.push({ x: pk.x, y, r: 0, max: 420, a: 1, color: '#f5a300', delay: 0.18 });
      this.burst(pk.x, y, 70, GOLDS, 620, 1.1, 12, 0);
      this.flash = { color: '#ffd23a', a: 0.4 };
      this.aura = 1.6;
      sfx.mask();
    } else {
      sfx.can();
    }
  }

  // -------------------------------------------------------------- smart bomb
  /** "heavily surrounded": crowd nearby, close on both sides, or recent contact with a few more close */
  isSurrounded() {
    const B = CONFIG.smartBomb;
    const px = this.player.x;
    let near = 0;
    let left = 0;
    let right = 0;
    let contactNear = 0;
    for (const e of this.enemies) {
      if (e.state !== 'alive') continue;
      const dx = e.x - px;
      const ad = Math.abs(dx);
      if (ad <= B.surroundRadius) near += 1;
      if (ad <= B.contactNearRadius) contactNear += 1;
      if (ad <= B.bothSidesRadius) { if (dx < 0) left += 1; else right += 1; }
    }
    return near >= B.surroundCount
      || (left >= B.bothSidesCount && right >= B.bothSidesCount)
      || (this.contactClock <= B.contactWindowSeconds && contactNear >= B.contactNearCount);
  }

  smartBombAvailable() {
    return CONFIG.smartBomb.enabled && this.wave >= CONFIG.smartBomb.startWave;
  }

  updateSmartBomb(dt) {
    const B = CONFIG.smartBomb;
    this.bombCooldown = Math.max(0, this.bombCooldown - dt);
    this.contactClock += dt;
    this.waveClock += dt;
    if (!this.smartBombAvailable()) { this.bombHold = 0; return; }
    const onScreen = this.pickups.filter((pk) => pk.kind === 'smart_bomb').length;
    if (onScreen >= B.maxOnScreen) { this.bombHold = 0; return; }
    this.bombHold = this.isSurrounded() ? this.bombHold + dt : 0;
    if (this.bombHold >= B.holdSeconds && this.bombCooldown <= 0) {
      this.spawnSmartBomb();
      return;
    }
    if (!this.bombThisWave && this.waveClock >= B.fallbackSeconds
      && this.enemies.filter((e) => e.state === 'alive').length >= B.fallbackMinEnemies) {
      this.spawnSmartBomb();
    }
  }

  /** public so tests / debug can force one (ignores wave / cooldown / surround checks) */
  spawnSmartBomb(x = null) {
    const B = CONFIG.smartBomb;
    const P = CONFIG.player;
    const px = this.player.x;
    if (x === null) {
      let l = 0;
      let r = 0;
      for (const e of this.enemies) if (e.state === 'alive') { if (e.x < px) l += 1; else r += 1; }
      let side = l === r ? (Math.random() < 0.5 ? -1 : 1) : l < r ? -1 : 1;
      // keep it on the walkable pavement: flip sides if the chosen side has no room
      const off = rand(...B.spawnOffset);
      if (px + side * off < P.minX + 40 || px + side * off > P.maxX - 40) side = -side;
      x = clamp(px + side * off, P.minX + 40, P.maxX - 40);
    }
    const pk = this.spawnPickup('smart_bomb', x);
    if (this.inSpace) pk.y = this.player.y;
    else pk.y = this.groundY();
    this.bombCooldown = B.cooldownSeconds;
    this.bombHold = 0;
    this.bombThisWave = true;
    this.floatText(pk.x, (pk.y ?? this.groundY()) - 120, 'SMART BOMB!', '#ffe14a', 1.1);
    sfx.wave();
    return pk;
  }

  // -------------------------------------------------------------- space portal
  portalCubeActive() { return this.pickups.some((pk) => pk.kind === 'portal_cube'); }

  updatePortalCube(dt) {
    const SP = CONFIG.spacePortal;
    if (!SP.enabled || this.portalEntered || this.inSpace || this.inSubway) return;
    if (this.wave < SP.cubeWave) return;
    if (!this.portalCubeActive() && this.cubeSpawnedWave !== this.wave) this.spawnPortalCube();
  }

  /** public (debug / tests): drop the green cube portal trigger near the player */
  spawnPortalCube(x = null) {
    const SP = CONFIG.spacePortal;
    const C = SP.cube;
    const P = CONFIG.player;
    const px = this.player.x;
    if (x === null) {
      const off = rand(...C.spawnOffset);
      const side = px - P.minX > P.maxX - px ? -1 : 1;
      x = clamp(px + side * off, P.minX + 60, P.maxX - 60);
    }
    this.pickups = this.pickups.filter((pk) => pk.kind !== 'portal_cube');
    const gy = this.groundY();
    const pk = {
      kind: 'portal_cube', x: clamp(x, 140, W - 140),
      y: gy - 40, t: 0, life: Infinity,
    };
    this.pickups.push(pk);
    this.cubeSpawnedWave = this.wave;
    // Cube already draws CONFIG.spacePortal.cube.hint ("DRONE PORTAL") — no second float banner.
    sfx.wave();
    return pk;
  }

  // -------------------------------------------------------------- portal chases
  spawnPortalDroneChase() {
    if (this.portalChase || this.portalEntered || this.portalZap > 0) return this.portalChase;
    const D = CONFIG.spacePortal.portalDrone;
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side < 0 ? -D.spawnMargin : W + D.spawnMargin;
    const y = this.groundY() - 160 + rand(-40, 40);
    this.portalChase = {
      kind: 'drone', target: 'space',
      x, y, t: 0, speed: D.speed, hitRadius: D.hitRadius, scale: D.scale,
      frameSeconds: D.frameSeconds,
    };
    this.pickups = this.pickups.filter((pk) => pk.kind !== 'portal_cube');
    // Single banner: zap / arrival draw "DRONE PORTAL" — no overlapping chase float.
    sfx.wave();
    return this.portalChase;
  }

  spawnSprayCanPortalChase() {
    if (this.portalChase || this.subwayEntered || this.portalZap > 0) return this.portalChase;
    const C = CONFIG.subway.sprayCanPortal;
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side < 0 ? -C.spawnMargin : W + C.spawnMargin;
    const y = this.player.y + rand(-80, 80);
    this.portalChase = {
      kind: 'can', target: 'subway',
      x, y, t: 0, speed: C.speed, hitRadius: C.hitRadius, scale: C.scale,
      frameSeconds: C.frameSeconds,
      bobAmp: C.bobAmp || 0, bobHz: C.bobHz || 0,
    };
    this.texts = [];
    this.floatText(this.player.x, this.player.y - 120, 'SUBWAY PORTAL', '#ff2fd6', 1.1);
    sfx.wave();
    return this.portalChase;
  }

  portalChaseView(ch) {
    // Drone + winged can: tilt toward horizontal flight direction; center when mostly vertical
    const tx = this.player.x - ch.x;
    const ty = (this.inSpace ? this.player.y : this.playerBodyY()) - ch.y;
    if (Math.abs(ty) > Math.abs(tx) * 1.25) return 'center';
    return tx < 0 ? 'left' : 'right';
  }

  updatePortalChase(dt) {
    const ch = this.portalChase;
    if (!ch || this.portalZap > 0) return;
    ch.t += dt;
    const tx = this.player.x;
    const ty = this.inSpace ? this.player.y : this.playerBodyY();
    const dx = tx - ch.x;
    const dy = ty - ch.y;
    const dist = Math.hypot(dx, dy) || 1;
    ch.x += (dx / dist) * ch.speed * dt;
    ch.y += (dy / dist) * ch.speed * dt;
    if (dist < ch.hitRadius) {
      this.portalChase = null;
      if (ch.target === 'subway') this.beginSubwayZap();
      else this.beginPortalZap();
    }
  }

  drawPortalChase(g) {
    const ch = this.portalChase;
    if (!ch) return;
    const view = this.portalChaseView(ch);
    const key = ch.kind === 'can' ? 'portal:can_' + view : 'portal:drone_' + view;
    const metaKey = ch.kind === 'can' ? 'spray_can_portal_' + view : 'portal_drone_' + view;
    const img = this.A.img[key];
    const f = this.A.portalFrames[metaKey];
    const sc = ch.scale;
    const w = img.width * sc;
    const h = img.height * sc;
    const ax = (f ? f.ax : img.width / 2) * sc;
    const cy = (f ? f.cy : img.height / 2) * sc;
    const bob = (ch.kind === 'can' && ch.bobAmp)
      ? Math.sin(ch.t * Math.PI * 2 * (ch.bobHz || 3)) * ch.bobAmp
      : 0;
    const dx = ch.x;
    const dy = ch.y + bob;
    // soft portal aura
    const gr = 90 + Math.sin(ch.t * 10) * 16;
    const glow = g.createRadialGradient(dx, dy, 8, dx, dy, gr);
    glow.addColorStop(0, ch.kind === 'can' ? 'rgba(255,47,214,0.55)' : 'rgba(255,214,60,0.55)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(dx - gr - 10, dy - gr - 10, (gr + 10) * 2, (gr + 10) * 2);
    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(dx, dy);
    g.drawImage(img, -ax, -cy, w, h);
    g.restore();
  }

  beginPortalZap() {
    if (this.portalEntered || this.portalZap > 0) return;
    this.portalChase = null;
    this.texts = []; // avoid floatText overlapping the DRONE PORTAL zap title
    this.zapKind = 'space';
    this.portalZap = CONFIG.spacePortal.zapSeconds;
    this.enemies = [];
    this.sprays = [];
    this.enemyLasers = [];
    this.toSpawn = 0;
    this.pickups = this.pickups.filter((pk) => pk.kind !== 'portal_cube' && pk.kind !== 'ray_gun');
    const x = this.player.x;
    const y = this.player.y - 80;
    this.flash = { color: '#b6ff2a', a: 0.95 };
    this.shake = CONFIG.spacePortal.zapSeconds;
    this.rings.push({ x, y, r: 10, max: 500, a: 1, color: '#ffffff' });
    this.rings.push({ x, y, r: 0, max: 900, a: 1, color: '#7cff2b', delay: 0.08 });
    this.rings.push({ x, y, r: 0, max: 1400, a: 1, color: '#29d6ff', delay: 0.16 });
    this.burst(x, y, 100, ['#b6ff2a', '#7cff2b', '#29d6ff', '#ffffff'], 900, 1.1, 14, -40);
    sfx.bomb();
  }

  beginSubwayZap() {
    if (this.subwayEntered || this.portalZap > 0) return;
    this.portalChase = null;
    this.texts = []; // avoid floatText overlapping the SUBWAY PORTAL zap title
    this.zapKind = 'subway';
    this.portalZap = CONFIG.subway.zapSeconds;
    this.enemies = [];
    this.sprays = [];
    this.enemyLasers = [];
    this.toSpawn = 0;
    this.pickups = [];
    const x = this.player.x;
    const y = this.player.y;
    this.flash = { color: '#ff2fd6', a: 0.9 };
    this.shake = CONFIG.subway.zapSeconds;
    this.rings.push({ x, y, r: 10, max: 500, a: 1, color: '#ffffff' });
    this.rings.push({ x, y, r: 0, max: 900, a: 1, color: '#29d6ff', delay: 0.08 });
    this.rings.push({ x, y, r: 0, max: 1400, a: 1, color: '#ff2fd6', delay: 0.16 });
    this.burst(x, y, 100, ['#ff2fd6', '#29d6ff', '#ffe14a', '#ffffff'], 900, 1.1, 14, -40);
    sfx.bomb();
  }

  updatePortalZap(dt) {
    this.portalZap -= dt;
    this.flash.a = Math.max(this.flash.a, 0.35 + Math.sin(this.time * 40) * 0.25);
    if (this.portalZap <= 0) {
      this.portalZap = 0;
      if (this.zapKind === 'subway') this.enterSubway();
      else this.enterSpacePortal();
      this.zapKind = null;
    }
  }

  /** public (debug): skip the cube and force the space dimension */
  enterSpacePortal() {
    const SP = CONFIG.spacePortal;
    this.portalEntered = true;
    this.dimension = 'space';
    this.weapon = 'ray';
    this.portalZap = 0;
    this.enemies = [];
    this.enemyLasers = [];
    this.sprays = [];
    this.pickups = this.pickups.filter((pk) => pk.kind !== 'portal_cube');
    this.player.y = (SP.flight.minY + SP.flight.maxY) / 2;
    this.player.stun = 0;
    this.player.windup = 0;
    // jump into the first space wave if still on the alley cube wave
    if (this.wave < SP.spaceStartWave) this.wave = SP.spaceStartWave - 1;
    this.toSpawn = 0;
    this.waveDelay = 0.6;
    this.spaceBanner = SP.bannerSeconds;
    this.banner = 0;
    this.flash = { color: '#29d6ff', a: 0.55 };
    this.aura = 2.0;
    sfx.rayUnlock();
  }

  /** Subway Portal entry — HUD/score/kills stay continuous */
  enterSubway() {
    const SW = CONFIG.subway;
    this.subwayEntered = true;
    this.portalEntered = true;
    this.dimension = 'subway';
    this.weapon = 'ray';
    this.portalZap = 0;
    this.enemies = [];
    this.enemyLasers = [];
    this.sprays = [];
    this.pickups = [];
    this.player.y = SW.groundY;
    this.player.x = clamp(this.player.x, CONFIG.player.minX, CONFIG.player.maxX);
    this.player.stun = 0;
    this.player.windup = 0;
    // Natural Space→Subway already incremented to startWave before the zap; debug jumps
    // that land below startWave queue the first subway wave the usual way (wave = start-1).
    if (this.wave < SW.startWave) {
      this.wave = SW.startWave - 1;
      this.toSpawn = 0;
      this.waveDelay = 0.55;
      this.banner = 0;
    } else {
      // already on wave 31+ — start that wave now (do not advance again)
      this.toSpawn = this.enemiesForWave(this.wave);
      this.spawnTimer = 0.45;
      this.waveDelay = CONFIG.waves.betweenWaves;
      this.banner = 2.0;
      sfx.wave();
    }
    this.spaceBanner = 0;
    this.subwayBanner = SW.bannerSeconds;
    this.flash = { color: '#ff2fd6', a: 0.5 };
    this.aura = 1.6;
    this.parallax.s = [0, 0, 0, 0, 0];
    this.parallax.train = 0;
    sfx.rayUnlock();
  }

  /** aliases used by debug hooks */
  forceSpace() { this.portalChase = null; this.beginPortalZap(); }
  forceSubway() { this.portalChase = null; this.beginSubwayZap(); }

  detonateSmartBomb(pk = null) {
    const B = CONFIG.smartBomb;
    const P = CONFIG.player;
    const cx = pk ? pk.x : this.player.x;
    const cy = (pk && pk.y != null ? pk.y : this.player.y) - (this.inSpace ? 0 : 90);
    this.smartBombs += 1;
    let killed = 0;
    for (const e of this.enemies) {
      if (e.state !== 'alive') continue;
      if (B.onScreenOnly) {
        const img = this.enemySprite(e);
        const half = (img.width * e.def.scale) / 2;
        if (e.x + half < 0 || e.x - half > W) continue;
      }
      this.killEnemy(e, true, { silent: true });
      killed += 1;
    }
    this.pickups = this.pickups.filter((q) => q.kind !== 'smart_bomb');
    this.bombHold = 0;
    this.flash = { color: B.flashColor, a: B.flashAlpha };
    this.shake = B.shakeSeconds;
    this.aura = 0;
    this.rings.push({ x: cx, y: cy, r: 10, max: 700, a: 1, color: '#ffffff' });
    this.rings.push({ x: cx, y: cy, r: 0, max: 1000, a: 1, color: '#b6ff2a', delay: 0.06 });
    this.rings.push({ x: cx, y: cy, r: 0, max: 1400, a: 1, color: '#3fd01a', delay: 0.14 });
    this.burst(cx, cy, 90, GREENS, 900, 1.2, 14, -40);
    this.burst(cx, cy, 50, ['#ffffff', '#ffe14a', '#ff9a1a'], 700, 0.8, 12, 120);
    this.floatText(cx, this.groundY() - 260, 'SMART BOMB!', '#b6ff2a', 1.6);
    sfx.bomb();
    return killed;
  }

  // ----------------------------------------------------------------- effects
  burst(x, y, n, colors, speed, life, size, grav) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * rand(0.2, 1);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.2,
        life: life * rand(0.6, 1), max: life, size: Math.round(rand(size * 0.5, size) / 2) * 2 || 4,
        color: colors[(Math.random() * colors.length) | 0], grav,
      });
    }
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
  }

  floatText(x, y, text, color, scale = 1) {
    this.texts.push({ x, y, text, color, life: 1, scale });
  }

  updateEffects(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.grav * dt;
      pt.vx *= 1 - 1.5 * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const t of this.texts) { t.life -= dt * 0.9; t.y -= 55 * dt; }
    this.texts = this.texts.filter((t) => t.life > 0);
    for (const r of this.rings) {
      if (r.delay > 0) { r.delay -= dt; continue; }
      r.r += (r.max - r.r) * Math.min(1, dt * 5) + 40 * dt;
      r.a -= dt * 1.6;
    }
    this.rings = this.rings.filter((r) => r.a > 0);
  }

  // ------------------------------------------------------------------ render
  render() {
    const g = this.ctx;
    const A = this.A;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, W, H);
    g.save();
    if (this.shake > 0) g.translate(rand(-8, 8) * this.shake * 3, rand(-6, 6) * this.shake * 3);
    if (this.inSpace || (this.portalZap > 0 && this.zapKind === 'space')) this.drawSpaceBackground(g);
    else if (this.inSubway || (this.portalZap > 0 && this.zapKind === 'subway')) this.drawSubwayBackground(g);
    else g.drawImage(A.img.bg, 0, 0, W, H);

    if (this.mode !== 'menu') {
      const items = [];
      for (const e of this.enemies) items.push({ y: e.y + (e.def.flying ? 400 : 0), draw: () => this.drawEnemy(g, e) });
      for (const pk of this.pickups) {
        const py = pk.y ?? this.groundY();
        items.push({ y: py + (pk.kind === 'smart_bomb' || pk.kind === 'ray_gun' || pk.kind === 'portal_cube' ? 40 : -5), draw: () => this.drawPickup(g, pk) });
      }
      items.push({ y: this.player.y, draw: () => this.drawPlayer(g) });
      items.sort((a, b) => a.y - b.y);
      for (const it of items) it.draw();
      for (const s of this.sprays) this.drawSpray(g, s);
      for (const L of this.enemyLasers) this.drawEnemyLaser(g, L);
      this.drawPortalChase(g);
      this.drawParticles(g);
      this.drawRings(g);
      this.drawTexts(g);
    }
    g.restore();

    if (this.flash.a > 0) {
      g.globalAlpha = this.flash.a;
      g.fillStyle = this.flash.color;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
    if (this.mode === 'playing' && this.portalZap > 0) this.drawZapOverlay(g);
    if (this.mode === 'playing' && this.banner > 0) this.drawBanner(g);
    if (this.mode === 'playing' && this.rayBanner > 0) this.drawRayBanner(g);
    if (this.mode === 'playing' && this.spaceBanner > 0) this.drawSpaceBanner(g);
    if (this.mode === 'playing' && this.subwayBanner > 0) this.drawSubwayBanner(g);
    if (this.mode === 'paused') this.drawPaused(g);
  }

  drawSpaceBackground(g) {
    const A = this.A;
    // Floor scroll offsets and overlap tiles by 1px — float drawImage abutments
    // otherwise leave a 1px hairline (black canvas showing through) at the join.
    const x1 = Math.floor(-((this.parallax.x1 % W) + W) % W);
    const x2 = Math.floor(-((this.parallax.x2 % W) + W) % W);
    // Layer 1 — deep space stars (slow)
    g.drawImage(A.img['bg:space1'], x1, 0, W, H);
    g.drawImage(A.img['bg:space1'], x1 + W - 1, 0, W, H);
    // Layer 2 — cosmic objects (faster)
    g.globalAlpha = 0.92;
    g.drawImage(A.img['bg:space2'], x2, 0, W, H);
    g.drawImage(A.img['bg:space2'], x2 + W - 1, 0, W, H);
    g.globalAlpha = 1;
  }

  drawSubwayBackground(g) {
    const A = this.A;
    g.fillStyle = '#050010';
    g.fillRect(0, 0, W, H);
    // Static full composite only — no horizontal offset, no tiled duplicate, no train bob.
    // Scrolling/stacking the flat HUD3 depth-band layers caused train/wall ghosting.
    g.drawImage(A.img['bg:subwayFull'], 0, 0, W, H);
  }

  drawZapOverlay(g) {
    const subway = this.zapKind === 'subway';
    const dur = subway ? CONFIG.subway.zapSeconds : CONFIG.spacePortal.zapSeconds;
    const t = 1 - this.portalZap / dur;
    const title = subway ? 'SUBWAY PORTAL' : 'DRONE PORTAL';
    const fill = subway ? '#ff2fd6' : '#7cff2b';
    const wash = subway ? '#ff9ad8' : '#e4ff7a';
    g.save();
    g.globalAlpha = 0.35 + Math.sin(this.time * 50) * 0.15;
    g.fillStyle = fill;
    for (let i = 0; i < 18; i++) {
      const x = ((i * 97 + this.time * 800) % (W + 40)) - 20;
      g.fillRect(x, 0, 3 + (i % 3), H);
    }
    g.globalAlpha = clamp(t * 1.2, 0, 0.85);
    g.fillStyle = wash;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    g.textAlign = 'center';
    g.font = '400 96px "Permanent Marker", cursive';
    g.lineWidth = 14;
    g.strokeStyle = '#2a0050';
    g.strokeText(title, W / 2, H / 2);
    g.fillStyle = fill;
    g.fillText(title, W / 2, H / 2);
    g.restore();
  }

  drawSpaceBanner(g) {
    const SP = CONFIG.spacePortal;
    const el = SP.bannerSeconds - this.spaceBanner;
    const a = clamp(Math.min(el * 4, this.spaceBanner * 2.5), 0, 1);
    g.save();
    g.globalAlpha = a;
    g.textAlign = 'center';
    g.font = '400 88px "Permanent Marker", cursive';
    g.lineWidth = 14;
    g.lineJoin = 'round';
    g.strokeStyle = '#001030';
    g.strokeText('DRONE PORTAL', W / 2, 300);
    g.fillStyle = Math.floor(this.time * 8) % 2 ? '#7cff2b' : '#29d6ff';
    g.fillText('DRONE PORTAL', W / 2, 300);
    g.font = '700 34px "Chakra Petch", sans-serif';
    g.lineWidth = 7;
    g.strokeStyle = '#08001a';
    g.strokeText('FREE FLIGHT - GOLD BLASTER - DRONE SWARMS', W / 2, 360);
    g.fillStyle = '#ffe14a';
    g.fillText('FREE FLIGHT - GOLD BLASTER - DRONE SWARMS', W / 2, 360);
    g.restore();
  }

  drawSubwayBanner(g) {
    const SW = CONFIG.subway;
    const el = SW.bannerSeconds - this.subwayBanner;
    const a = clamp(Math.min(el * 4, this.subwayBanner * 2.5), 0, 1);
    g.save();
    g.globalAlpha = a;
    g.textAlign = 'center';
    g.font = '400 88px "Permanent Marker", cursive';
    g.lineWidth = 14;
    g.lineJoin = 'round';
    g.strokeStyle = '#1a0030';
    g.strokeText('SUBWAY PORTAL', W / 2, 300);
    g.fillStyle = Math.floor(this.time * 8) % 2 ? '#ff2fd6' : '#29d6ff';
    g.fillText('SUBWAY PORTAL', W / 2, 300);
    g.font = '700 34px "Chakra Petch", sans-serif';
    g.lineWidth = 7;
    g.strokeStyle = '#08001a';
    g.strokeText('PLATFORM RUN - ALLEY FIGHT - RAY GUN', W / 2, 360);
    g.fillStyle = '#ffe14a';
    g.fillText('PLATFORM RUN - ALLEY FIGHT - RAY GUN', W / 2, 360);
    g.restore();
  }

  drawEnemyLaser(g, L) {
    const len = Math.min(L.travel, 220);
    const tx = L.ox + Math.cos(L.ang) * Math.max(0, L.travel - len);
    const ty = L.oy + Math.sin(L.ang) * Math.max(0, L.travel - len);
    const hx = L.hx ?? (L.ox + Math.cos(L.ang) * L.travel);
    const hy = L.hy ?? (L.oy + Math.sin(L.ang) * L.travel);
    g.save();
    g.globalAlpha = clamp(L.alpha, 0, 1);
    g.strokeStyle = '#ff1a3a';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.shadowColor = '#ff5577';
    g.shadowBlur = 12;
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(hx, hy);
    g.stroke();
    g.strokeStyle = '#ffccd5';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(tx, ty);
    g.lineTo(hx, hy);
    g.stroke();
    g.restore();
  }

  shadow(g, x, y, w) {
    g.fillStyle = 'rgba(0,0,0,0.38)';
    g.beginPath();
    g.ellipse(x, y - 2, w / 2, 11, 0, 0, Math.PI * 2);
    g.fill();
  }

  drawPlayerRay(g) {
    const p = this.player;
    const gy = this.groundY();
    const rs = CONFIG.rayGun.scale;
    const pose = this.rayPose();
    const { f, img, ax } = this.rayFrame(pose);
    const w = img.width * rs;
    if ((p.invuln > 0 || p.stun > 0) && Math.floor(this.time * 18) % 2 === 0 && this.mode === 'playing') return;
    this.shadow(g, p.x, gy, w * 0.7);
    if (this.aura > 0) {
      const a = Math.min(1, this.aura);
      const grd = g.createRadialGradient(p.x, gy - 120, 20, p.x, gy - 120, 190);
      grd.addColorStop(0, `rgba(255,214,60,${0.5 * a})`);
      grd.addColorStop(1, 'rgba(255,214,60,0)');
      g.fillStyle = grd;
      g.fillRect(p.x - 200, gy - 320, 400, 400);
    }
    g.save();
    g.imageSmoothingEnabled = false;
    const bob = this.bobOffset();
    g.translate(p.x - p.face * p.recoil * 4, gy + bob);
    g.drawImage(img, -ax * rs, -f.fy * rs, w, img.height * rs);
    g.restore();
    if (p.windup > 0) this.drawSurgeGlow(g, 1 - p.windup / CONFIG.rayGun.windup, false);
  }

  drawPlayerSpace(g) {
    const p = this.player;
    const rs = CONFIG.spacePortal.scale;
    const { f, img, ax } = this.spaceFrame();
    const w = img.width * rs;
    if ((p.invuln > 0 || p.stun > 0) && Math.floor(this.time * 18) % 2 === 0 && this.mode === 'playing') return;
    if (this.aura > 0) {
      const a = Math.min(1, this.aura);
      const cy = p.y;
      const grd = g.createRadialGradient(p.x, cy, 20, p.x, cy, 190);
      grd.addColorStop(0, `rgba(255,214,60,${0.5 * a})`);
      grd.addColorStop(1, 'rgba(255,214,60,0)');
      g.fillStyle = grd;
      g.fillRect(p.x - 200, cy - 200, 400, 400);
    }
    if (p.stun > 0) {
      const cy = p.y;
      const grd = g.createRadialGradient(p.x, cy, 10, p.x, cy, 140);
      grd.addColorStop(0, 'rgba(255,40,80,0.45)');
      grd.addColorStop(1, 'rgba(255,40,80,0)');
      g.fillStyle = grd;
      g.fillRect(p.x - 150, cy - 150, 300, 300);
    }
    g.save();
    g.imageSmoothingEnabled = false;
    const bob = this.bobOffset() * 0.5;
    g.translate(p.x - p.face * p.recoil * 4, p.y + bob);
    g.drawImage(img, -ax * rs, -f.fy * rs, w, img.height * rs);
    g.restore();
    if (p.windup > 0) this.drawSurgeGlow(g, 1 - p.windup / CONFIG.spacePortal.windup, true);
  }

  /** gold glow growing at the muzzle during the surge windup */
  drawSurgeGlow(g, t, space = false) {
    const p = this.player;
    const rs = space ? CONFIG.spacePortal.scale : CONFIG.rayGun.scale;
    const { f } = space ? this.spaceFrame() : this.rayFrame('surge');
    const mx = space
      ? p.x + (f.mx - f.ax) * rs
      : p.x + p.face * (f.mx - f.ax) * rs;
    const my = space
      ? p.y + (f.my - f.fy) * rs + this.bobOffset() * 0.35
      : this.groundY() - (f.fy - f.my) * rs + this.bobOffset();
    const r = 26 + t * 54;
    const grd = g.createRadialGradient(mx, my, 2, mx, my, r);
    grd.addColorStop(0, 'rgba(255,255,220,0.95)');
    grd.addColorStop(0.4, 'rgba(255,214,60,0.7)');
    grd.addColorStop(1, 'rgba(255,214,60,0)');
    g.fillStyle = grd;
    g.fillRect(mx - r, my - r, r * 2, r * 2);
  }

  drawPlayer(g) {
    if (this.inSpace) { this.drawPlayerSpace(g); return; }
    if (this.weapon === 'ray') { this.drawPlayerRay(g); return; }
    const p = this.player;
    const P = CONFIG.player;
    const gy = this.groundY();
    const img = this.A.img['player:' + this.char.key];
    const s = P.scale;
    const w = img.width * s;
    const h = img.height * s;
    if ((p.invuln > 0 || p.stun > 0) && Math.floor(this.time * 18) % 2 === 0 && this.mode === 'playing') return;
    this.shadow(g, p.x, gy, w * 0.8);
    if (this.aura > 0) {
      const a = Math.min(1, this.aura);
      const grd = g.createRadialGradient(p.x, gy - h / 2, 20, p.x, gy - h / 2, 190);
      grd.addColorStop(0, `rgba(255,214,60,${0.5 * a})`);
      grd.addColorStop(1, 'rgba(255,214,60,0)');
      g.fillStyle = grd;
      g.fillRect(p.x - 200, gy - h / 2 - 200, 400, 400);
    }
    g.save();
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.translate(p.x, gy + this.bobOffset());
    g.scale(p.face, 1);
    g.rotate(p.vx ? Math.sin(p.walk) * 0.025 : 0);
    g.translate(-p.recoil * 4, 0);
    g.drawImage(img, -w / 2, -h, w, h);
    g.restore();
  }

  drawEnemy(g, e) {
    const A = this.A;
    const img = this.enemySprite(e);
    const w = img.width * e.def.scale;
    const h = img.height * e.def.scale;
    const spaceDrone = this.inSpace && e.type === 'drones';
    const sdk = spaceDrone ? this.spaceDroneKey(e) : null;
    if (!e.def.flying) this.shadow(g, e.x, e.y, w * 0.75);
    else if (!this.inSpace) {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath();
      g.ellipse(e.x, this.groundY() + 2, w * 0.3, 8, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.save();
    g.imageSmoothingEnabled = false;
    // alley drones + space sheet tq/side face LEFT; front is frontal
    const bob = e.state === 'alive' && !e.def.flying ? Math.abs(Math.sin(e.t * (e.speed / 14))) * -5 : 0;
    g.translate(e.x, e.y + bob);
    if (spaceDrone && sdk.view === 'front') g.scale(1, 1);
    else g.scale(e.face > 0 ? -1 : 1, 1);
    if (e.state === 'dying') {
      const t = Math.min(1, e.vaporT);
      const green = spaceDrone
        ? A.tint[sdk.key + ':green']
        : A.tint['enemy:' + e.type + ':green'];
      const band = 8;
      for (let y = 0; y < img.height; y += band) {
        const hash = Math.abs(Math.sin((y + e.seed * 97) * 12.9898) * 43758.5453) % 1;
        if (hash < t * 1.1) continue;
        g.globalAlpha = 1 - t * 0.6;
        g.drawImage(green, 0, y, img.width, band, -w / 2, -h + y * e.def.scale, w, band * e.def.scale + 1);
      }
      g.globalAlpha = 1;
    } else {
      g.drawImage(img, -w / 2, -h, w, h);
      if (spaceDrone && e.dataDrone && e.laserCharge > 0) {
        g.globalAlpha = 0.55;
        g.drawImage(A.tint[sdk.key + ':red'], -w / 2, -h, w, h);
        g.globalAlpha = 1;
      }
      if (e.flash > 0) {
        g.globalAlpha = Math.min(1, e.flash * 8) * 0.8;
        const flashImg = spaceDrone
          ? A.tint[sdk.key + ':green']
          : A.tint['enemy:' + e.type + ':green'];
        g.drawImage(flashImg, -w / 2, -h, w, h);
        g.globalAlpha = 1;
      }
    }
    g.restore();
  }

  drawSpray(g, s) {
    const A = this.A;
    const img = A.img['spray:' + s.T.id];
    const len = img.width;
    const vx = s.face * Math.cos(s.ang);
    const vy = -Math.sin(s.ang);
    const tailD = Math.max(0, s.travel - len);
    const tx = s.ox + vx * tailD;
    const ty = s.oy + vy * tailD;
    g.save();
    g.imageSmoothingEnabled = false;
    g.globalAlpha = clamp(s.alpha, 0, 1);
    g.translate(tx, ty);
    if (s.face < 0) g.scale(-1, 1);
    g.rotate(-s.ang);
    const tip = A.sprayTip[s.T.id] * img.height;
    g.drawImage(img, 0, -tip);
    g.restore();
  }

  drawPickup(g, pk) {
    const A = this.A;
    const isBomb = pk.kind === 'smart_bomb';
    const isRay = pk.kind === 'ray_gun';
    const isCube = pk.kind === 'portal_cube';
    if (isCube) { this.drawPortalCube(g, pk); return; }
    const def = isBomb ? CONFIG.smartBomb : isRay ? CONFIG.rayGun.pickup : CONFIG.collectibles[pk.kind];
    const img = A.img[isRay ? 'rg:gun_point' : 'col:' + pk.kind];
    const w = img.width * def.scale * (isRay ? 1 + Math.sin(pk.t * 6) * 0.04 : 1);
    const h = img.height * def.scale * (isRay ? 1 + Math.sin(pk.t * 6) * 0.04 : 1);
    const bob = Math.sin(pk.t * 4) * 9;
    const baseY = pk.y ?? this.groundY();
    const y = baseY - (this.inSpace ? 0 : 70) + bob;
    const warn = isBomb ? CONFIG.smartBomb.blinkSeconds : 2;
    if (pk.life < warn && Math.floor(pk.life * (isBomb ? 10 : 8)) % 2 === 0) return;
    if (!this.inSpace) this.shadow(g, pk.x, this.groundY(), w * 0.9);
    const gr = isRay ? 130 + Math.sin(pk.t * 6) * 18 : 90;
    const glow = g.createRadialGradient(pk.x, y - h / 2, 5, pk.x, y - h / 2, gr);
    glow.addColorStop(0, isBomb ? 'rgba(255,90,40,0.6)' : 'rgba(255,214,60,0.55)');
    glow.addColorStop(1, isBomb ? 'rgba(255,90,40,0)' : 'rgba(255,214,60,0)');
    g.fillStyle = glow;
    g.fillRect(pk.x - gr - 10, y - h / 2 - gr - 10, (gr + 10) * 2, (gr + 10) * 2);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, pk.x - w / 2, y - h, w, h);
    // twinkle
    const tw = (Math.sin(pk.t * 6) + 1) / 2;
    g.fillStyle = `rgba(255,255,220,${tw})`;
    g.fillRect(pk.x + w / 2 - 6, y - h + 4, 8, 8);
    if (isBomb) this.drawBombHint(g, pk, y - h, w, 'SMART BOMB!', '#ff5a28');
    if (isRay) this.drawBombHint(g, pk, y - h, w, CONFIG.rayGun.pickup.hint + '!', '#7cff2b');
  }

  drawPortalCube(g, pk) {
    const C = CONFIG.spacePortal.cube;
    const fi = 1 + (Math.floor(pk.t / C.frameSeconds) % 4);
    const img = this.A.img['space:cube_f' + fi];
    const pulse = 1 + Math.sin(pk.t * 5) * 0.05;
    const w = img.width * C.scale * pulse;
    const h = img.height * C.scale * pulse;
    const bob = Math.sin(pk.t * 3.2) * C.bobAmp;
    const y = (pk.y ?? this.groundY()) - 30 + bob;
    if (!this.inSpace) this.shadow(g, pk.x, this.groundY(), w * 0.7);
    const gr = 120 + Math.sin(pk.t * 6) * 20;
    const glow = g.createRadialGradient(pk.x, y - h / 2, 8, pk.x, y - h / 2, gr);
    glow.addColorStop(0, 'rgba(124,255,43,0.65)');
    glow.addColorStop(1, 'rgba(124,255,43,0)');
    g.fillStyle = glow;
    g.fillRect(pk.x - gr - 10, y - h / 2 - gr - 10, (gr + 10) * 2, (gr + 10) * 2);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, pk.x - w / 2, y - h, w, h);
    this.drawBombHint(g, pk, y - h, w, C.hint, '#7cff2b');
  }

  /** pulsing label + bobbing arrow so the pickup is impossible to miss */
  drawBombHint(g, pk, topY, w, label, altColor) {
    const pulse = 1 + Math.sin(pk.t * 9) * 0.12;
    const ly = topY - 46 - Math.abs(Math.sin(pk.t * 5)) * 10;
    g.save();
    g.textAlign = 'center';
    g.translate(pk.x, ly);
    g.scale(pulse, pulse);
    g.font = '700 38px "Chakra Petch", sans-serif';
    g.lineWidth = 8;
    g.lineJoin = 'round';
    g.strokeStyle = '#08001a';
    g.strokeText(label, 0, 0);
    g.fillStyle = Math.floor(pk.t * 6) % 2 ? '#ffe14a' : altColor;
    g.fillText(label, 0, 0);
    g.restore();
    const ay = topY - 22 + Math.sin(pk.t * 8) * 6;
    g.fillStyle = '#ffe14a';
    g.strokeStyle = '#08001a';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(pk.x - 16, ay - 14);
    g.lineTo(pk.x + 16, ay - 14);
    g.lineTo(pk.x, ay + 8);
    g.closePath();
    g.stroke();
    g.fill();
  }

  drawParticles(g) {
    for (const pt of this.particles) {
      g.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      g.fillStyle = pt.color;
      g.fillRect(Math.round(pt.x / 2) * 2, Math.round(pt.y / 2) * 2, pt.size, pt.size);
    }
    g.globalAlpha = 1;
  }

  drawRings(g) {
    for (const r of this.rings) {
      if (r.delay > 0) continue;
      g.globalAlpha = clamp(r.a, 0, 1);
      g.strokeStyle = r.color;
      g.lineWidth = 8;
      g.beginPath();
      g.ellipse(r.x, r.y, r.r, r.r * 0.55, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  drawTexts(g) {
    g.textAlign = 'center';
    for (const t of this.texts) {
      g.globalAlpha = clamp(t.life * 1.5, 0, 1);
      g.font = `700 ${Math.round(40 * t.scale)}px "Chakra Petch", sans-serif`;
      g.lineWidth = 7;
      g.strokeStyle = '#08001a';
      g.strokeText(t.text, t.x, t.y);
      g.fillStyle = t.color;
      g.fillText(t.text, t.x, t.y);
    }
    g.globalAlpha = 1;
  }

  drawBanner(g) {
    const a = clamp(Math.min(this.banner, 2 - this.banner + 0.2) * 3, 0, 1);
    g.save();
    g.globalAlpha = a;
    g.textAlign = 'center';
    g.font = '400 150px "Permanent Marker", cursive';
    g.lineWidth = 16;
    g.strokeStyle = '#2a0050';
    g.lineJoin = 'round';
    const y = 330 - (1 - a) * 30;
    g.strokeText(`WAVE ${this.wave}`, W / 2, y);
    g.fillStyle = '#ff2fd6';
    g.fillText(`WAVE ${this.wave}`, W / 2, y);
    g.restore();
  }

  drawRayBanner(g) {
    const R = CONFIG.rayGun;
    const el = R.bannerSeconds - this.rayBanner;
    const a = clamp(Math.min(el * 4, this.rayBanner * 2.5), 0, 1);
    const pulse = 1 + Math.sin(this.time * 14) * 0.03;
    const y = 470;
    g.save();
    g.globalAlpha = a;
    g.textAlign = 'center';
    g.translate(W / 2, y);
    g.scale(pulse, pulse);
    g.font = '400 76px "Permanent Marker", cursive';
    g.lineWidth = 14;
    g.lineJoin = 'round';
    g.strokeStyle = '#2a0050';
    g.strokeText('RAY GUN UNLOCKED!', 0, 0);
    g.fillStyle = Math.floor(this.time * 8) % 2 ? '#ffe14a' : '#ffb21a';
    g.fillText('RAY GUN UNLOCKED!', 0, 0);
    g.font = '700 34px "Chakra Petch", sans-serif';
    g.lineWidth = 7;
    g.strokeStyle = '#08001a';
    g.strokeText('HOLD [1] TO FIRE - LASERS PIERCE EVERYTHING', 0, 52);
    g.fillStyle = '#b6ff2a';
    g.fillText('HOLD [1] TO FIRE - LASERS PIERCE EVERYTHING', 0, 52);
    g.restore();
    // gold gun: Point -> Surge -> Shoot, facing in from both sides
    const key = el < 0.6 ? 'gun_point' : el < 1.2 ? 'gun_surge' : 'gun_shoot';
    const img = this.A.img['rg:' + key];
    const sc = key === 'gun_shoot' ? 0.5 : 0.7;
    g.save();
    g.globalAlpha = a;
    g.imageSmoothingEnabled = false;
    const iw = img.width * sc;
    const ih = img.height * sc;
    g.drawImage(img, W / 2 - 520 - iw / 2, y - 40 - ih / 2, iw, ih);
    g.translate(W / 2 + 520, y - 40);
    g.scale(-1, 1);
    g.drawImage(img, -iw / 2, -ih / 2, iw, ih);
    g.restore();
  }

  drawPaused(g) {
    g.fillStyle = 'rgba(5,0,20,0.55)';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffee00';
    g.textAlign = 'center';
    g.font = '700 110px "Chakra Petch", sans-serif';
    g.fillText('PAUSED', W / 2, H / 2 - 20);
    g.fillStyle = '#fff';
    g.font = '700 38px "Chakra Petch", sans-serif';
    g.fillText('PRESS P TO RESUME', W / 2, H / 2 + 50);
  }
}
