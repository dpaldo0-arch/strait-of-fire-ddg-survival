#!/usr/bin/env python3
"""Headless Chromium WebGL visual & interactive smoke test for STRAIT OF FIRE — DDG Survival."""
import http.server
import os
import socketserver
import threading
import time
from playwright.sync_api import sync_playwright

WEB_DIR = "/home/antigravity/strait-of-fire/web"
SHOT_DIR = "/home/antigravity/strait-of-fire/tests/shots"
os.makedirs(SHOT_DIR, exist_ok=True)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)
    def log_message(self, format, *args):
        pass

server = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
port = server.server_address[1]
t = threading.Thread(target=server.serve_forever, daemon=True)
t.start()

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True,
        args=[
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
            "--ignore-gpu-blocklist",
            "--no-sandbox",
        ],
    )
    page = browser.new_page(viewport={"width": 960, "height": 440})  # Phone landscape aspect!
    page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))
    page.on("console", lambda msg: errors.append(f"CONSOLE_ERR: {msg.text}") if msg.type == "error" else None)

    page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="domcontentloaded")
    page.wait_for_timeout(1400)
    page.screenshot(path=f"{SHOT_DIR}/01_menu.png")
    print("Captured 01_menu.png")

    # Verify engine booted cleanly and 15 levels x 300s
    info = page.evaluate("""() => {
      const e = window.__SOF_ENGINE;
      return {
        phase: e.phase,
        levelCount: window.SOF_DATA.CAMPAIGN_LEVELS.length,
        all300: window.SOF_DATA.CAMPAIGN_LEVELS.every(l => l.duration === 300),
        turrets: e.ship.turrets.length,
        missiles: e.missilesLeft,
      };
    }""")
    print("Engine boot check:", info)
    assert info["phase"] == "menu" and info["all300"] and info["turrets"] == 6 and info["missiles"] == 8

    # Start New Campaign Level 1
    page.click('[data-action="new-campaign"]')
    page.wait_for_timeout(900)
    # Spawn a couple visible enemies & fire a burst!
    page.evaluate("""() => {
      const e = window.__SOF_ENGINE;
      const b = e._spawnEnemy('pirate_boat');
      if (b) { b.group.position.set(-18, 0.2, -55); }
      const d = e._spawnEnemy('small_drone');
      if (d) { d.group.position.set(16, 12, -48); }
      e.setFiring(true);
    }""")
    page.wait_for_timeout(850)
    page.screenshot(path=f"{SHOT_DIR}/02_level1_combat.png")
    print("Captured 02_level1_combat.png")

    fired = page.evaluate("() => window.__SOF_ENGINE.roundsFired")
    print("Rounds fired during burst:", fired)
    assert fired > 0, "Expected roundsFired > 0"

    # Trigger manual reload to capture AI loader animation
    page.evaluate("() => { const e = window.__SOF_ENGINE; e.setFiring(false); e.triggerReload(); }")
    page.wait_for_timeout(600)
    page.screenshot(path=f"{SHOT_DIR}/03_reload_loader.png")
    print("Captured 03_reload_loader.png")

    # Test Night Watch (Level 4) w/ searchlights
    page.evaluate("""() => {
      const e = window.__SOF_ENGINE;
      e.startSortie('campaign', 4);
      const h = e._spawnEnemy('helicopter');
      if (h) h.group.position.set(-12, 16, -54);
      const u = e._spawnEnemy('ufo');
      if (u) u.group.position.set(18, 20, -64);
    }""")
    page.wait_for_timeout(800)
    page.screenshot(path=f"{SHOT_DIR}/04_night_watch.png")
    print("Captured 04_night_watch.png")

    # Test Boss Vessel Level 14 + Rough Seas + Supersonic Missile intercept!
    page.evaluate("""() => {
      const e = window.__SOF_ENGINE;
      e.startSortie('campaign', 14);
      const boss = e._spawnEnemy('boss_vessel');
      if (boss) boss.group.position.set(-22, 0.2, -78);
      const m = e._spawnEnemy('supersonic_missile');
      if (m) m.group.position.set(22, 12, -135);
      e.shipHp = 3200; // Check Major fires & alarms state
    }""")
    page.wait_for_timeout(900)
    page.screenshot(path=f"{SHOT_DIR}/05_boss_storm_vls.png")
    print("Captured 05_boss_storm_vls.png")
    msl_after = page.evaluate("() => window.__SOF_ENGINE.missilesLeft")
    print("Missiles remaining after supersonic auto-intercept:", msl_after)
    assert msl_after == 7, f"Expected VLS auto-intercept to consume 1 missile (7 left), got {msl_after}"

    # Verify Victory / Intermission / Turret Picker
    page.evaluate("""() => {
      const e = window.__SOF_ENGINE;
      e.timeLeft = 0.01;
    }""")
    page.wait_for_timeout(500)
    page.screenshot(path=f"{SHOT_DIR}/06_victory_intermission.png")
    print("Captured 06_victory_intermission.png")

    # Verify Upgrades Screen
    page.click('[data-action="result-upgrades"]')
    page.wait_for_timeout(300)
    page.screenshot(path=f"{SHOT_DIR}/07_upgrades.png")
    print("Captured 07_upgrades.png")

    browser.close()

server.shutdown()
print("Total browser/console errors:", len(errors))
for err in errors:
    print("  ERR:", err)
assert len(errors) == 0, "Encountered runtime errors!"
print("VISUAL & FUNCTIONAL SMOKE TEST PASSED!")
