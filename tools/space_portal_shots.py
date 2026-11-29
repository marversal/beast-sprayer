"""Capture HUD fix + Space Portal screenshots into the Project media folder (and /tmp)."""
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


def force_kills(page, n=252):
    page.evaluate(
        f"""() => {{
      const g = window.__beast;
      const order = ['bots','drones','cops','dogs','fents','heros'];
      const vals = {{bots:252, drones:264, cops:145, dogs:232, fents:320, heros:39}};
      for (const k of order) g.kills[k] = vals[k];
    }}"""
    )


def boot(page, query=''):
    logs = []
    page.on('console', lambda m: logs.append(f'{m.type}: {m.text}'))
    page.on('pageerror', lambda e: logs.append(f'PAGEERROR {e}'))
    page.goto(BASE + query)
    page.wait_for_function('() => window.__beast && document.getElementById("loading").classList.contains("hidden")')
    page.wait_for_timeout(400)
    return logs


def start_bear(page):
    page.keyboard.press('Enter')
    page.wait_for_timeout(800)


def shot(page, name):
    path = OUT / name
    page.screenshot(path=str(path), type='png')
    print('wrote', path)
    return path


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/local/bin/google-chrome', args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1672, 'height': 941}, device_scale_factor=1)

    # ---- PART A: HUD before (narrow panel via JS) + after ----
    logs = boot(page, '')
    start_bear(page)
    force_kills(page)
    # temporarily shrink panel to recreate the clipping "before"
    page.evaluate("""() => {
      const el = document.getElementById('hud-sprayed').closest('.pw');
      el.dataset._w = el.style.width; el.dataset._l = el.style.left;
      el.style.width = '1130px'; el.style.left = '20px';
      document.getElementById('hud-sprayed').classList.remove('sprayed-bar');
    }""")
    page.wait_for_timeout(200)
    shot(page, '14-hud-fix-before.png')
    page.evaluate("""() => {
      const el = document.getElementById('hud-sprayed').closest('.pw');
      el.style.width = el.dataset._w; el.style.left = el.dataset._l;
      document.getElementById('hud-sprayed').classList.add('sprayed-bar');
    }""")
    page.wait_for_timeout(200)
    shot(page, '14-hud-fix-after.png')

    # ---- PART B: wave 40 cube ----
    page = browser.new_page(viewport={'width': 1672, 'height': 941}, device_scale_factor=1)
    logs += boot(page, '?startWave=40')
    start_bear(page)
    page.wait_for_timeout(1800)
    page.evaluate('() => { window.__beast.enemies = []; window.__beast.toSpawn = 0; window.__beast.spawnPortalCube(); }')
    page.wait_for_timeout(600)
    shot(page, '15-space-portal-01-cube-wave40.png')

    # zap
    page.evaluate('() => window.__beast.beginPortalZap()')
    page.wait_for_timeout(350)
    shot(page, '15-space-portal-02-zap-transition.png')
    page.wait_for_timeout(1400)
    shot(page, '15-space-portal-03-space-parallax.png')

    # flight + blaster bear
    page.evaluate("""() => {
      const g = window.__beast;
      g.enemies = []; g.toSpawn = 0; g.enemyLasers = [];
      g.spaceBanner = 0; g.banner = 0;
      g.player.x = 500; g.player.y = 480; g.player.face = 1;
      g.player.vx = 200; g.player.vy = -40; g.player.walk = 3;
      g.player.windup = 0; g.player.shootPose = 0; g.player.stun = 0;
    }""")
    page.wait_for_timeout(200)
    shot(page, '15-space-portal-04-jetpack-bear-glide.png')
    page.evaluate("""() => {
      const g = window.__beast;
      g.player.windup = 0.08; g.player.vx = 300;
    }""")
    page.wait_for_timeout(50)
    shot(page, '15-space-portal-05-jetpack-bear-surge.png')
    page.keyboard.down('Digit1')
    page.wait_for_timeout(180)
    shot(page, '15-space-portal-06-bear-firing-blaster.png')
    page.keyboard.up('Digit1')

    # white_horned
    page.evaluate("""() => {
      const g = window.__beast;
      g.charKey = 'white_horned';
      g.player.face = -1; g.player.x = 1100; g.player.y = 520;
      g.player.vx = -220; g.player.vy = 30; g.player.shootPose = 0; g.player.windup = 0;
      [...document.getElementById('hud-lives').children].forEach((im) => {
        im.src = (window.__beast.A || g.A).img['head:white_horned'].src;
      });
      document.getElementById('hud-id').textContent = '#541';
    }""")
    # fix head icons via assets on game
    page.evaluate("""() => {
      const g = window.__beast;
      const ch = g.char;
      document.getElementById('hud-id').textContent = '#' + ch.id;
      const lives = document.getElementById('hud-lives');
      for (const im of lives.children) im.src = g.A.img['head:' + ch.key].src;
    }""")
    page.wait_for_timeout(200)
    shot(page, '15-space-portal-07-jetpack-white-horned.png')
    page.keyboard.down('Digit1')
    page.wait_for_timeout(180)
    shot(page, '15-space-portal-08-white-horned-firing-blaster.png')
    page.keyboard.up('Digit1')

    # data drone stun
    page.evaluate("""() => {
      const g = window.__beast;
      g.charKey = 'bear';
      document.getElementById('hud-id').textContent = '#5761';
      for (const im of document.getElementById('hud-lives').children) im.src = g.A.img['head:bear'].src;
      g.enemies = []; g.enemyLasers = []; g.sprays = [];
      g.player.x = 700; g.player.y = 500; g.player.face = 1;
      g.player.vx = 0; g.player.vy = 0; g.player.stun = 0; g.player.invuln = 0;
      const e = g.spawnDataDrone(400);
      e.y = 500; e.baseY = 500; e.face = 1; e.laserCd = 0; e.laserCharge = 0.05;
    }""")
    page.wait_for_timeout(900)
    shot(page, '15-space-portal-09-data-drone-stun.png')

    # swarm + parallax
    page.evaluate("""() => {
      const g = window.__beast;
      g.player.stun = 0; g.player.invuln = 1;
      g.enemyLasers = [];
      for (let i = 0; i < 14; i++) {
        const e = g.spawnEnemy('drones', (i % 2 ? -80 : 1750), { dataDrone: i % 3 === 0 });
        e.y = 200 + (i * 37) % 500; e.baseY = e.y;
      }
      g.player.x = 836; g.player.y = 480; g.player.face = 1;
      g.player.shootPose = 0.2;
    }""")
    page.keyboard.down('Digit1')
    page.wait_for_timeout(250)
    shot(page, '15-space-portal-10-drone-swarm-blaster.png')
    page.keyboard.up('Digit1')

    # direct startWave=41
    page2 = browser.new_page(viewport={'width': 1672, 'height': 941}, device_scale_factor=1)
    logs += boot(page2, '?startWave=41')
    start_bear(page2)
    page2.wait_for_timeout(1200)
    page2.evaluate('() => { const g=window.__beast; g.spaceBanner=0; g.banner=0; g.enemies=[]; g.toSpawn=0; }')
    page2.wait_for_timeout(200)
    shot(page2, '15-space-portal-11-startWave41.png')

    print('---LOGS---')
    print('\n'.join(logs[-40:]))
    browser.close()
