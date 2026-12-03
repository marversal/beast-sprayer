"""Capture subway + space-drone screenshots into Project media/beast-sprayer/."""
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(os.environ.get(
    'SHOT_OUT',
    '/cursor/stores/bc-41ff4de9-f9a2-4c94-8011-b6a126b28e5f/media/beast-sprayer',
))
OUT.mkdir(parents=True, exist_ok=True)
BASE = 'http://127.0.0.1:8080/'


def boot(page, query=''):
    logs = []
    page.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    page.on('pageerror', lambda e: logs.append(f'PAGEERROR {e}'))
    page.goto(BASE + query)
    page.wait_for_function('() => window.__beast && document.getElementById("loading").classList.contains("hidden")')
    page.wait_for_timeout(500)
    return logs


def start_bear(page):
    page.keyboard.press('Enter')
    page.wait_for_timeout(900)


def shot(page, name):
    path = OUT / name
    page.screenshot(path=str(path), type='png')
    print('wrote', path)
    return path


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/local/bin/google-chrome', args=['--no-sandbox'])
    logs = []

    # ---- SPACE drones ----
    page = browser.new_page(viewport={'width': 1672, 'height': 941}, device_scale_factor=1)
    logs += boot(page, '?startWave=21')
    start_bear(page)
    page.wait_for_timeout(1000)
    page.evaluate("""() => {
      const g = window.__beast;
      g.spaceBanner = 0; g.banner = 0; g.enemies = []; g.toSpawn = 0; g.enemyLasers = [];
      g.player.x = 700; g.player.y = 480; g.player.face = 1; g.player.stun = 0; g.player.invuln = 1;
      for (let i = 0; i < 8; i++) {
        const e = g.spawnEnemy('drones', (i % 2 ? -80 : 1750), { dataDrone: false });
        e.y = 220 + (i * 55) % 420; e.baseY = e.y;
      }
      for (let i = 0; i < 4; i++) {
        const e = g.spawnDataDrone(i % 2 ? -60 : 1700);
        e.y = 280 + i * 80; e.baseY = e.y; e.laserCd = 2;
      }
    }""")
    page.wait_for_timeout(400)
    shot(page, '20-space-drones-01-swarm.png')

    page.evaluate("""() => {
      const g = window.__beast;
      g.enemies = []; g.enemyLasers = [];
      const e = g.spawnDataDrone(520);
      e.y = 500; e.baseY = 500; e.face = 1; e.laserCd = 0; e.laserCharge = 0.08;
      g.player.x = 900; g.player.y = 500; g.player.face = -1;
    }""")
    page.wait_for_timeout(850)
    shot(page, '20-space-drones-02-scout-stun.png')

    page.evaluate("""() => {
      const g = window.__beast;
      g.player.stun = 0; g.enemyLasers = []; g.enemies = [];
      const h = g.spawnEnemy('drones', 1100, { dataDrone: false });
      h.y = 400; h.baseY = 400; h.face = -1;
      const s = g.spawnDataDrone(400);
      s.y = 360; s.baseY = 360; s.face = 1; s.laserCd = 9;
      g.player.x = 750; g.player.y = 450; g.player.face = 1;
      g.player.shootPose = 0.2;
    }""")
    page.keyboard.down('Digit1')
    page.wait_for_timeout(220)
    shot(page, '20-space-drones-03-heavy-and-scout.png')
    page.keyboard.up('Digit1')

    # cube at wave 20
    page2 = browser.new_page(viewport={'width': 1672, 'height': 941}, device_scale_factor=1)
    logs += boot(page2, '?startWave=20')
    start_bear(page2)
    page2.wait_for_timeout(1200)
    page2.evaluate('() => { const g=window.__beast; g.enemies=[]; g.toSpawn=0; g.banner=0; g.spawnPortalCube(); }')
    page2.wait_for_timeout(500)
    shot(page2, '20-space-drones-04-cube-wave20.png')

    # ---- SUBWAY ----
    page3 = browser.new_page(viewport={'width': 1672, 'height': 941}, device_scale_factor=1)
    logs += boot(page3, '?startWave=25')
    start_bear(page3)
    page3.wait_for_timeout(1200)
    page3.evaluate("""() => {
      const g = window.__beast;
      g.subwayBanner = 0; g.banner = 0; g.enemies = []; g.toSpawn = 0;
      g.player.x = 820; g.player.face = 1; g.player.invuln = 1;
      // door enemies + platform gold + overhead drones
      for (let i = 0; i < 5; i++) {
        const e = g.spawnEnemy('heros');
        e.doorDrop = false; e.y = g.groundY();
      }
      g.spawnEnemy('bots');
      g.spawnEnemy('cops');
      for (let i = 0; i < 4; i++) {
        const d = g.spawnEnemy('drones', 200 + i * 350);
        d.y = 280 + (i % 2) * 40; d.baseY = d.y;
      }
      g.spawnPickup('gold_can', 600);
      g.spawnPickup('gold_mask', 1100);
    }""")
    page3.wait_for_timeout(500)
    shot(page3, '20-subway-01-platform.png')

    page3.keyboard.down('Digit1')
    page3.wait_for_timeout(200)
    shot(page3, '20-subway-02-shooting.png')
    page3.keyboard.up('Digit1')

    page3.evaluate("""() => {
      const g = window.__beast;
      // advance parallax for a scrolled look
      g.parallax.s = [40, 100, 180, 260, 400];
      g.parallax.train = 1.2;
    }""")
    page3.wait_for_timeout(200)
    shot(page3, '20-subway-03-parallax.png')

    # entry transition
    page4 = browser.new_page(viewport={'width': 1672, 'height': 941}, device_scale_factor=1)
    logs += boot(page4, '?startWave=24')
    start_bear(page4)
    page4.wait_for_timeout(800)
    page4.evaluate("""() => {
      const g = window.__beast;
      g.spaceBanner = 0; g.banner = 0; g.enemies = []; g.toSpawn = 0;
      g.wave = 24; g.beginSubwayZap();
    }""")
    page4.wait_for_timeout(350)
    shot(page4, '20-subway-04-entry-zap.png')
    page4.wait_for_timeout(1200)
    page4.evaluate('() => { const g=window.__beast; g.subwayBanner=0; g.banner=0; g.enemies=[]; g.toSpawn=0; }')
    page4.wait_for_timeout(200)
    shot(page4, '20-subway-05-after-entry.png')

    print('---LOGS---')
    print('\n'.join(logs[-50:]))
    browser.close()
