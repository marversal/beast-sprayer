import { CONFIG } from './config.js';
import FRAMES from './raygunFrames.json';
import SPACE_FRAMES from './spaceFrames.json';
import SPACE_DRONE_FRAMES from './spaceDroneFrames.json';
import PORTAL_FRAMES from './portalFrames.json';

const base = import.meta.env.BASE_URL || './';
export const url = (p) => base + p;

function loadImage(path) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load ' + path));
    img.src = url(path);
  });
}

function makeTint(img, color) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** y (0..1) of the thin nozzle tip at the left edge of a spray sprite */
function tipY(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, Math.min(14, img.width), img.height).data;
  let sum = 0, n = 0;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < Math.min(14, img.width); x++) {
      if (d[(y * Math.min(14, img.width) + x) * 4 + 3] > 128) { sum += y; n++; }
    }
  }
  return n ? sum / n / img.height : 0.5;
}

export async function loadAssets() {
  let manifest = null;
  try {
    const r = await fetch(url('assets/manifest.json'), { cache: 'no-store' });
    if (r.ok) manifest = await r.json();
  } catch (e) { /* fall back to CONFIG.characters */ }
  const characters = (manifest && manifest.characters) || CONFIG.characters;

  const A = { characters, img: {}, tint: {}, sprayTip: {} };
  const jobs = [];
  const reg = (key, path) => jobs.push(loadImage(path).then((im) => { A.img[key] = im; }));

  reg('bg', 'assets/backgrounds/alley_clean.png');
  reg('bg:space1', 'assets/backgrounds/space_layer1.png');
  reg('bg:space2', 'assets/backgrounds/space_layer2.png');
  for (let i = 1; i <= 5; i++) {
    const names = [
      null,
      'subway_layer1_far',
      'subway_layer2_wall',
      'subway_layer3_train',
      'subway_layer4_mid',
      'subway_layer5_platform',
    ];
    reg('bg:subway' + i, `assets/backgrounds/${names[i]}.png`);
  }
  reg('bg:subwayFull', 'assets/backgrounds/subway_full.png');
  for (const ch of characters) { reg('player:' + ch.key, ch.sprite); reg('head:' + ch.key, ch.head); }
  for (const k of Object.keys(CONFIG.enemies)) reg('enemy:' + k, `assets/sprites/enemies/${k}.png`);
  for (const [k, v] of Object.entries(CONFIG.collectibles)) if (v && v.sprite) reg('col:' + k, v.sprite);
  const mBomb = manifest && Array.isArray(manifest.collectibles) && manifest.collectibles.find((c) => c.key === 'smart_bomb');
  const bombSprite = (mBomb && mBomb.sprite) || CONFIG.smartBomb.sprite;
  if (bombSprite) reg('col:smart_bomb', bombSprite);
  for (const t of CONFIG.spray.tiers) reg('spray:' + t.id, t.sprite);
  for (const t of CONFIG.rayGun.tiers) reg('spray:' + t.id, t.sprite);
  for (const [name, f] of Object.entries(FRAMES)) {
    if (name.startsWith('laser')) continue;
    reg('rg:' + name, CONFIG.rayGun.spriteDir + name + '.png');
    if (f.ax !== undefined) reg('rg:' + name + '_left', CONFIG.rayGun.spriteDir + name + '_left.png');
  }
  for (let i = 1; i <= 4; i++) {
    reg('space:cube_f' + i, `assets/sprites/space/cube_f${i}.png`);
  }
  // Space Portal drones (Beast_Sprayer_drones.png): heavy combat + agile scout × front/tq/side
  for (const kind of ['heavy', 'scout']) {
    for (const view of ['front', 'tq', 'side']) {
      const key = `space:drone_${kind}_${view}`;
      reg(key, `assets/sprites/space/space_drone_${kind}_${view}.png`);
    }
  }
  // Beast Speeders: dedicated right / front / left views (no mirrored _left files)
  for (const ch of ['bear', 'white_horned']) {
    for (const view of ['right', 'front', 'left']) {
      reg('sp:' + ch + '_' + view, `assets/sprites/space/${ch}_${view}.png`);
    }
  }
  // Portal transition sprites (alley→space drone, space→subway spray can)
  for (const view of ['left', 'center', 'right']) {
    reg('portal:drone_' + view, `assets/sprites/portal/portal_drone_${view}.png`);
    reg('portal:can_' + view, `assets/sprites/portal/spray_can_portal_${view}.png`);
  }
  await Promise.all(jobs);

  for (const k of Object.keys(CONFIG.enemies)) {
    const im = A.img['enemy:' + k];
    A.tint['enemy:' + k + ':green'] = makeTint(im, '#8dff2e');
    A.tint['enemy:' + k + ':white'] = makeTint(im, '#ffffff');
    A.tint['enemy:' + k + ':red'] = makeTint(im, '#ff2a2a');
  }
  // Space drone tints (hit flash / scout charge telegraph)
  for (const kind of ['heavy', 'scout']) {
    for (const view of ['front', 'tq', 'side']) {
      const key = `space:drone_${kind}_${view}`;
      const im = A.img[key];
      A.tint[key + ':green'] = makeTint(im, '#8dff2e');
      A.tint[key + ':red'] = makeTint(im, '#ff2a2a');
    }
  }
  for (const t of [...CONFIG.spray.tiers, ...CONFIG.rayGun.tiers]) A.sprayTip[t.id] = tipY(A.img['spray:' + t.id]);
  A.frames = FRAMES;
  A.spaceFrames = SPACE_FRAMES;
  A.spaceDroneFrames = SPACE_DRONE_FRAMES;
  A.portalFrames = PORTAL_FRAMES;
  return A;
}
