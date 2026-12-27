/* STRAIT OF FIRE — DDG Survival
 * UI controller: menus, multitouch aiming/firing, gyroscope, radar rendering,
 * upgrade shop, statistics/achievements, settings, turret switcher, and keyboard/mouse fallback.
 */
(function () {
  'use strict';

  const D = window.SOF_DATA;
  const S = window.SOF_STORAGE;
  const A = window.SOF_AUDIO;

  const $ = (id) => document.getElementById(id);
  const canvas = $('game-canvas');
  const radarCanvas = $('radar-canvas');
  const radarCtx = radarCanvas.getContext('2d');

  let modalReturnTo = 'menu';
  let commsHideTimer = null;
  let toastHideTimer = null;
  let lastResultMode = 'campaign';

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
    const target = $(id);
    if (target) target.classList.add('active');
  }

  function showComms(callsign, text) {
    $('comms-call').textContent = callsign;
    $('comms-text').textContent = text;
    $('comms-strip').classList.remove('hidden');
    clearTimeout(commsHideTimer);
    commsHideTimer = setTimeout(() => $('comms-strip').classList.add('hidden'), 3600);
  }

  function showToast(text) {
    const el = $('ach-toast');
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(toastHideTimer);
    toastHideTimer = setTimeout(() => el.classList.add('hidden'), 3800);
  }

  // Instantiate game engine
  const engine = new window.SOF_ENGINE(canvas, {
    onHud: renderHud,
    onComms: showComms,
    onFinish: showResult
  });
  window.__SOF_ENGINE = engine; // exposed for inspection & automated tests

  function applyControlLayout() {
    const s = engine.save.settings;
    document.body.classList.toggle('swap-controls', !!s.swapControls);
    const btns = $('action-buttons');
    if (btns) {
      btns.style.transform = `scale(${s.buttonScale || 1.0}) translateY(${-(s.fireOffsetY || 0)}px)`;
      btns.style.opacity = String(s.buttonOpacity || 0.88);
    }
  }
  applyControlLayout();

  function refreshMenuMeta() {
    const c = engine.save.campaign;
    const label = c.active
      ? `SAVED: LVL ${c.level}/15 · HP ${Math.round(c.shipHp).toLocaleString()} · MISSILES ${c.missilesLeft}/8 · CREDITS ${engine.save.credits}`
      : `CREDITS: ${engine.save.credits} · MISSILES: ${D.CAMPAIGN_MISSILES_START}/8`;
    $('menu-meta').textContent = label;
    const contBtn = document.querySelector('[data-action="continue"]');
    if (contBtn) contBtn.textContent = c.active ? `CONTINUE (LVL ${c.level})` : 'CONTINUE CAMPAIGN';
  }
  refreshMenuMeta();

  // ---- HUD RENDERING ----
  function renderHud(h) {
    if (h.phase === 'menu') {
      refreshMenuMeta();
      return;
    }

    // Ship HP bar & exact status label
    const hpPct = Math.round(h.cond.pct);
    $('hud-hp-text').textContent = `${Math.round(h.shipHp).toLocaleString()} / ${Math.round(h.maxShipHp).toLocaleString()} (${hpPct}%)`;
    const hpBar = $('hud-hp-bar');
    hpBar.style.width = `${hpPct}%`;
    hpBar.style.backgroundColor = h.cond.color;
    $('hud-cond').textContent = h.cond.label;
    $('hud-cond').style.color = h.cond.color;
    $('hud-dc').textContent = h.mode === 'training' ? 'TRAINING · HULL SAFE' : `DC ACTIVE · +${h.dcRate} HP/s`;

    // Timer & mode
    $('hud-level').textContent = h.mode === 'endless'
      ? `ENDLESS · WAVE ${engine.endlessWave}`
      : h.mode === 'training'
        ? 'TRAINING RANGE'
        : h.mode === 'hardcore'
          ? `HARDCORE · LVL ${h.level}`
          : `LVL ${h.level}/15 · ${h.levelName.toUpperCase()}`;
    $('hud-timer').textContent = formatTime(h.timeLeft);
    $('hud-score').textContent = h.score.toLocaleString();
    $('hud-kills').textContent = h.enemiesDestroyed;

    // 8 Defensive missiles pips
    $('hud-msl-count').textContent = `${h.missilesLeft}/8`;
    const pipsEl = $('hud-msl-pips');
    if (pipsEl.children.length !== 8) {
      pipsEl.innerHTML = Array.from({ length: 8 }, () => '<div class="msl-pip"></div>').join('');
    }
    Array.from(pipsEl.children).forEach((pip, idx) => {
      pip.classList.toggle('used', idx >= h.missilesLeft);
    });

    // Fleet & turret status
    $('hud-esc-a').textContent = `${h.escorts[0]?.hp ?? 100}%`;
    $('hud-esc-b').textContent = `${h.escorts[1]?.hp ?? 100}%`;
    $('hud-turret').textContent = `${h.turretCode} ${h.turretShort}`;

    // Ammo, Heat, Reload
    $('hud-ammo').innerHTML = `${h.ammo}<span>/${h.beltCap}</span>`;
    $('hud-heat-bar').style.width = `${Math.round(h.heat * 100)}%`;
    $('hud-heat-lbl').textContent = h.overheated ? 'OVERHEAT!' : (h.heat > 0.72 ? 'HOT' : 'COOL');
    $('hud-heat-lbl').style.color = h.overheated ? '#ff3b30' : (h.heat > 0.72 ? '#f59e0b' : '#cfe1ee');

    if (h.reloading) {
      $('hud-reload-lbl').textContent = 'RELOADING...';
      $('reload-bar-wrap').classList.remove('hidden');
      $('hud-reload-bar').style.width = `${Math.round(h.reloadPct * 100)}%`;
    } else {
      $('hud-reload-lbl').textContent = h.ammo === 0 ? 'EMPTY!' : 'READY';
      $('reload-bar-wrap').classList.add('hidden');
    }

    // Zoom button state
    $('btn-zoom').classList.toggle('active', !!h.zoomed);

    // Hit marker
    const hm = $('hit-marker');
    if (h.hitMarkerTimer > 0) {
      hm.classList.remove('hidden');
      hm.classList.toggle('kill', !!h.hitMarkerKill);
    } else {
      hm.classList.add('hidden');
    }

    // Damage vignette
    $('damage-vignette').style.opacity = String(Math.min(0.85, h.damageFlash));

    // Boss bar
    if (h.boss) {
      $('hud-boss').classList.remove('hidden');
      $('hud-boss-name').textContent = `${h.boss.name.toUpperCase()} (${Math.round(h.boss.hp)})`;
      $('hud-boss-bar').style.width = `${Math.max(0, Math.min(100, (h.boss.hp / h.boss.maxHp) * 100))}%`;
    } else {
      $('hud-boss').classList.add('hidden');
    }

    // Incoming warning banner
    if (h.warning) {
      $('hud-warning').textContent = h.warning;
      $('hud-warning').classList.remove('hidden');
    } else {
      $('hud-warning').classList.add('hidden');
    }

    // Hide aim hint after a few seconds
    if (engine.elapsed > 8) $('aim-hint').style.opacity = '0';

    // Edge directional contact indicators around center reticle
    const edgeEl = $('edge-indicators');
    edgeEl.innerHTML = '';
    h.contacts.slice(0, 10).forEach(c => {
      if (Math.abs(c.relYaw) < 0.32) return;
      const b = document.createElement('div');
      b.className = 'edge-blip';
      const ang = -c.relYaw - Math.PI / 2;
      const rad = 104;
      const bx = Math.cos(ang) * rad;
      const by = Math.sin(ang) * rad;
      b.style.transform = `translate(${bx - 5}px, ${by - 5}px) rotate(${(-c.relYaw) * 57.3}deg)`;
      b.style.background = c.supersonic ? '#ff2b2b' : (c.boss ? '#ff7a18' : (c.ufo ? '#27f5de' : '#ffcf4a'));
      edgeEl.appendChild(b);
    });

    // Mini radar canvas
    drawRadar(h.contacts);
  }

  function drawRadar(contacts) {
    const w = radarCanvas.width, ht = radarCanvas.height;
    const cx = w / 2, cy = ht / 2, R = cx - 4;
    radarCtx.clearRect(0, 0, w, ht);
    radarCtx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    radarCtx.lineWidth = 1;
    [0.35, 0.68, 1.0].forEach(f => {
      radarCtx.beginPath(); radarCtx.arc(cx, cy, R * f, 0, Math.PI * 2); radarCtx.stroke();
    });
    // Forward cone
    radarCtx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    radarCtx.beginPath(); radarCtx.moveTo(cx, cy);
    radarCtx.arc(cx, cy, R, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); radarCtx.closePath(); radarCtx.fill();
    // Center ship pip
    radarCtx.fillStyle = '#34d399';
    radarCtx.fillRect(cx - 2, cy - 4, 4, 8);
    // Enemy contacts
    for (const c of contacts) {
      const r = Math.min(R - 3, (c.dist / 195) * R);
      const a = -c.relYaw - Math.PI / 2;
      radarCtx.fillStyle = c.supersonic ? '#ff2b2b' : (c.boss ? '#ff7a18' : (c.ufo ? '#27f5de' : '#ff5544'));
      const sz = (c.boss || c.supersonic) ? 3.5 : 2.3;
      radarCtx.beginPath();
      radarCtx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, sz, 0, Math.PI * 2);
      radarCtx.fill();
    }
  }

  // ---- RESULT / INTERMISSION ----
  function showResult(phase, r) {
    lastResultMode = r.mode;
    const isWin = (phase === 'victory' || phase === 'campaign_complete');
    $('result-badge').textContent = phase === 'campaign_complete'
      ? 'CAMPAIGN VICTORY!'
      : isWin ? 'MISSION COMPLETE' : 'SHIP LOST';
    $('result-title').textContent = phase === 'campaign_complete'
      ? 'ESCAPED FROM HORMUZ!'
      : isWin
        ? (r.mode === 'training' ? 'TRAINING COMPLETE' : `LEVEL ${r.level} SURVIVED`)
        : `DESTROYER LOST — LVL ${r.level}`;

    const acc = r.roundsFired > 0 ? Math.round((r.roundsHit / r.roundsFired) * 100) : 0;
    $('result-grid').innerHTML = [
      ['SCORE', r.score.toLocaleString()],
      ['CREDITS', `+${r.creditsEarned}`],
      ['DESTROYED', r.enemiesDestroyed],
      ['ACCURACY', `${acc}%`],
      ['HULL HP', `${r.shipHp.toLocaleString()}`],
      ['MISSILES', `${r.missilesLeft}/8`],
      ['DMG REPAIRED', r.damageRepaired.toLocaleString()],
      ['TIME', formatTime(r.elapsed)]
    ].map(([k, v]) => `<div class="stat-box"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');

    $('result-achievements').innerHTML = (r.achievements || [])
      .map(a => `<span class="menu-badge">★ ${a.title.toUpperCase()}</span>`).join('');

    // Turret selector between campaign levels
    const showTurrets = (r.mode === 'campaign' && phase === 'victory');
    $('turret-picker-wrap').classList.toggle('hidden', !showTurrets);
    if (showTurrets) {
      $('turret-picker').innerHTML = D.TURRET_STATIONS.map(st => {
        const op = engine.turretsOp[st.id];
        const sel = st.id === engine.activeTurretId;
        return `<button class="turret-chip ${sel ? 'selected' : ''}" data-turret="${st.id}" ${op ? '' : 'disabled'}>${st.code} · ${st.short}</button>`;
      }).join('');
      $('turret-picker').querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = parseInt(btn.getAttribute('data-turret'), 10);
          engine.switchTurret(id);
          $('turret-picker').querySelectorAll('button').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });
    }

    const nextBtn = $('btn-next-action');
    if (phase === 'victory' && r.mode === 'campaign') {
      nextBtn.textContent = `LAUNCH LEVEL ${r.level + 1}`;
      nextBtn.setAttribute('data-action', 'next-level');
    } else if (phase === 'defeat') {
      nextBtn.textContent = 'RETRY MISSION';
      nextBtn.setAttribute('data-action', 'retry-level');
    } else {
      nextBtn.textContent = 'PLAY AGAIN';
      nextBtn.setAttribute('data-action', 'new-campaign');
    }

    if (r.achievements && r.achievements.length) {
      showToast(`ACHIEVEMENT: ${r.achievements[0].title}`);
    }
    showScreen('screen-result');
  }

  // ---- UPGRADES SHOP ----
  function renderUpgrades() {
    $('upg-credits').textContent = engine.save.credits.toLocaleString();
    $('upgrades-list').innerHTML = D.UPGRADES.map(u => {
      const lv = engine.save.upgrades[u.id] || 0;
      const cost = D.getUpgradeCost(u.id, lv);
      const maxed = lv >= u.max;
      const canBuy = !maxed && engine.save.credits >= cost;
      const pips = Array.from({ length: u.max }, (_, i) => `<div class="upg-pip ${i < lv ? 'on' : ''}"></div>`).join('');
      return `
        <div class="upg-card">
          <div class="upg-top"><span>${u.name}</span><span>LVL ${lv}/${u.max}</span></div>
          <div class="upg-desc">${u.desc}</div>
          <div class="upg-pips">${pips}</div>
          <button class="btn btn-sm ${canBuy ? 'btn-primary' : ''}" data-buy="${u.id}" ${canBuy ? '' : 'disabled'}>
            ${maxed ? 'MAXED' : `UPGRADE · ${cost} CR`}
          </button>
        </div>`;
    }).join('');
    $('upgrades-list').querySelectorAll('[data-buy]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-buy');
        const lv = engine.save.upgrades[id] || 0;
        const cost = D.getUpgradeCost(id, lv);
        if (engine.save.credits >= cost && lv < 5) {
          engine.save.credits -= cost;
          engine.save.upgrades[id] = lv + 1;
          if (id === 'shipArmor' && engine.save.campaign.active) {
            engine.save.campaign.shipHp += 1000;
          }
          S.save(engine.save);
          A.playHit(true);
          renderUpgrades();
          refreshMenuMeta();
        }
      });
    });
  }

  // ---- STATS & ACHIEVEMENTS ----
  function renderStats() {
    const st = engine.save.stats;
    const acc = st.totalRoundsFired > 0 ? Math.round((st.totalRoundsHit / st.totalRoundsFired) * 100) : 0;
    const items = [
      ['TOTAL DESTROYED', st.totalEnemiesDestroyed],
      ['BOATS DESTROYED', st.boatsDestroyed],
      ['DRONES DESTROYED', st.dronesDestroyed],
      ['ROUNDS FIRED', st.totalRoundsFired.toLocaleString()],
      ['ACCURACY', `${acc}%`],
      ['MISSIONS DONE', st.missionsCompleted],
      ['LONGEST SURVIVAL', formatTime(st.longestSurvival)],
      ['DMG SUSTAINED', Math.round(st.totalDamageSustained).toLocaleString()],
      ['DMG REPAIRED', Math.round(st.totalDamageRepaired).toLocaleString()],
      ['MISSILES LEFT', `${st.defensiveMissilesRemaining}/8`],
      ['HIGHEST SCORE', st.highestScore.toLocaleString()]
    ];
    $('stats-grid').innerHTML = items.map(([k, v]) => `<div class="stat-box"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');
    $('ach-count').textContent = `${engine.save.achievements.length}/${D.ACHIEVEMENTS.length}`;
    $('ach-grid').innerHTML = D.ACHIEVEMENTS.map(a => {
      const ok = engine.save.achievements.includes(a.id);
      return `<div class="ach-card ${ok ? 'unlocked' : ''}"><div class="t">${ok ? '★ ' : '☆ '}${a.title}</div><div class="d">${a.desc}</div></div>`;
    }).join('');
  }

  // ---- SETTINGS ----
  function renderSettings() {
    const s = engine.save.settings;
    const g = $('settings-grid');
    g.innerHTML = `
      <label class="set-row"><span>Sound Effects</span><input type="checkbox" data-key="sound" ${s.sound ? 'checked' : ''}></label>
      <label class="set-row"><span>Tactical Music</span><input type="checkbox" data-key="music" ${s.music ? 'checked' : ''}></label>
      <label class="set-row"><span>Crew Radio Voices</span><input type="checkbox" data-key="voices" ${s.voices ? 'checked' : ''}></label>
      <label class="set-row"><span>Vibration / Haptics</span><input type="checkbox" data-key="vibration" ${s.vibration ? 'checked' : ''}></label>
      <label class="set-row"><span>Auto-Reload on Empty</span><input type="checkbox" data-key="autoReload" ${s.autoReload ? 'checked' : ''}></label>
      <label class="set-row"><span>Aiming Assistance</span><input type="checkbox" data-key="aimAssist" ${s.aimAssist ? 'checked' : ''}></label>
      <label class="set-row"><span>Gyroscope Aiming</span><input type="checkbox" data-key="gyroscope" ${s.gyroscope ? 'checked' : ''}></label>
      <label class="set-row"><span>Swap Left/Right Controls</span><input type="checkbox" data-key="swapControls" ${s.swapControls ? 'checked' : ''}></label>
      <label class="set-row"><span>Graphics Quality</span>
        <select data-key="graphics">
          ${['low', 'medium', 'high', 'ultra'].map(q => `<option value="${q}" ${s.graphics === q ? 'selected' : ''}>${q.toUpperCase()}</option>`).join('')}
        </select>
      </label>
      <label class="set-row"><span>Frame Rate Cap</span>
        <select data-key="fpsCap" data-num="1">
          <option value="60" ${s.fpsCap === 60 ? 'selected' : ''}>60 FPS</option>
          <option value="30" ${s.fpsCap === 30 ? 'selected' : ''}>30 FPS (Battery Saver)</option>
        </select>
      </label>
      <label class="set-row"><span>Aim Sensitivity (${Number(s.sensitivity).toFixed(1)}x)</span>
        <input type="range" min="0.4" max="2.4" step="0.1" value="${s.sensitivity}" data-key="sensitivity" data-num="1">
      </label>
      <label class="set-row"><span>Control Scale (${Math.round((s.buttonScale || 1) * 100)}%)</span>
        <input type="range" min="0.75" max="1.25" step="0.05" value="${s.buttonScale || 1}" data-key="buttonScale" data-num="1">
      </label>
    `;
    g.querySelectorAll('input, select').forEach(el => {
      el.addEventListener('change', () => {
        const k = el.getAttribute('data-key');
        if (el.type === 'checkbox') s[k] = el.checked;
        else if (el.getAttribute('data-num')) s[k] = parseFloat(el.value);
        else s[k] = el.value;
        S.save(engine.save);
        engine.applySettings();
        applyControlLayout();
        if (k === 'sensitivity' || k === 'buttonScale') renderSettings();
      });
    });
  }

  // ---- BUTTON ACTIONS ----
  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    A.unlock();
    const act = btn.getAttribute('data-action');
    if (act === 'continue') { engine.continueCampaign(); showScreen('screen-hud'); }
    else if (act === 'new-campaign') { engine.startNewCampaign(); showScreen('screen-hud'); }
    else if (act === 'endless') { engine.startSortie('endless', 1); showScreen('screen-hud'); }
    else if (act === 'training') { engine.startSortie('training', 1); showScreen('screen-hud'); }
    else if (act === 'hardcore') { engine.startSortie('hardcore', 1); showScreen('screen-hud'); }
    else if (act === 'upgrades') { modalReturnTo = 'screen-menu'; renderUpgrades(); showScreen('screen-upgrades'); }
    else if (act === 'result-upgrades') { modalReturnTo = 'screen-result'; renderUpgrades(); showScreen('screen-upgrades'); }
    else if (act === 'stats') { modalReturnTo = 'screen-menu'; renderStats(); showScreen('screen-stats'); }
    else if (act === 'settings') { modalReturnTo = 'screen-menu'; renderSettings(); showScreen('screen-settings'); }
    else if (act === 'pause-settings') { modalReturnTo = 'screen-pause'; renderSettings(); showScreen('screen-settings'); }
    else if (act === 'credits') { modalReturnTo = 'screen-menu'; showScreen('screen-credits'); }
    else if (act === 'close-modal') { showScreen(modalReturnTo); refreshMenuMeta(); }
    else if (act === 'resume') { engine.togglePause(); showScreen('screen-hud'); }
    else if (act === 'restart-level') { engine.startSortie(engine.mode, engine.level); showScreen('screen-hud'); }
    else if (act === 'next-level') { engine.continueCampaign(); showScreen('screen-hud'); }
    else if (act === 'retry-level') { engine.startSortie(lastResultMode, engine.level); showScreen('screen-hud'); }
    else if (act === 'quit-menu') { engine.returnToMenu(); showScreen('screen-menu'); refreshMenuMeta(); }
    else if (act === 'reset-data') {
      if (confirm('Reset all campaign progress, credits, upgrades, and statistics?')) {
        engine.save = S.resetAll();
        engine.applySettings();
        applyControlLayout();
        renderSettings();
        refreshMenuMeta();
      }
    }
  });

  // ---- MULTITOUCH CONTROLS ----
  let aimPointerId = null;
  let lastAimX = 0, lastAimY = 0;
  const aimZone = $('touch-aim-zone');

  aimZone.addEventListener('pointerdown', (e) => {
    A.unlock();
    if (aimPointerId !== null) return;
    aimPointerId = e.pointerId;
    lastAimX = e.clientX;
    lastAimY = e.clientY;
    aimZone.setPointerCapture(e.pointerId);
  });
  aimZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== aimPointerId) return;
    const dx = e.clientX - lastAimX;
    const dy = e.clientY - lastAimY;
    lastAimX = e.clientX;
    lastAimY = e.clientY;
    engine.addAimDelta(dx, dy);
  });
  const endAim = (e) => { if (e.pointerId === aimPointerId) aimPointerId = null; };
  aimZone.addEventListener('pointerup', endAim);
  aimZone.addEventListener('pointercancel', endAim);

  // Fire button (true simultaneous multitouch!)
  const fireBtn = $('btn-fire');
  const firePointers = new Set();
  fireBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault(); A.unlock();
    firePointers.add(e.pointerId);
    fireBtn.setPointerCapture(e.pointerId);
    fireBtn.classList.add('firing');
    engine.setFiring(true);
  });
  const endFire = (e) => {
    firePointers.delete(e.pointerId);
    if (firePointers.size === 0) {
      fireBtn.classList.remove('firing');
      engine.setFiring(false);
    }
  };
  fireBtn.addEventListener('pointerup', endFire);
  fireBtn.addEventListener('pointercancel', endFire);

  $('btn-reload').addEventListener('pointerdown', (e) => { e.preventDefault(); A.unlock(); engine.triggerReload(); });
  $('btn-zoom').addEventListener('pointerdown', (e) => { e.preventDefault(); A.unlock(); engine.toggleZoom(); });
  $('btn-pause').addEventListener('click', () => {
    const paused = engine.togglePause();
    if (paused) {
      $('pause-subtitle').textContent = `${engine.mode.toUpperCase()} — Level ${engine.level}`;
      showScreen('screen-pause');
    }
  });

  // Keyboard / Desktop test controls
  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyR') engine.triggerReload();
    if (e.code === 'KeyE') engine.toggleZoom();
    if (e.code === 'Space') engine.setFiring(true);
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (engine.phase === 'playing' || engine.phase === 'paused') {
        const paused = engine.togglePause();
        showScreen(paused ? 'screen-pause' : 'screen-hud');
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'Space') engine.setFiring(false);
  });
  setInterval(() => {
    if (engine.phase !== 'playing') return;
    if (keys['ArrowLeft'] || keys['KeyA']) engine.addAimDelta(-16, 0);
    if (keys['ArrowRight'] || keys['KeyD']) engine.addAimDelta(16, 0);
    if (keys['ArrowUp'] || keys['KeyW']) engine.addAimDelta(0, -11);
    if (keys['ArrowDown'] || keys['KeyS']) engine.addAimDelta(0, 11);
  }, 16);

  // Android native gyroscope callback & hardware back button hook
  window.onNativeGyro = function (dYaw, dPitch) {
    engine.addGyroDelta(dYaw, dPitch);
  };
  window.onNativeBack = function () {
    if (engine.phase === 'playing') {
      engine.togglePause();
      showScreen('screen-pause');
      return true;
    } else if (engine.phase === 'paused') {
      engine.togglePause();
      showScreen('screen-hud');
      return true;
    } else if (!$('screen-menu').classList.contains('active')) {
      showScreen('screen-menu');
      return true;
    }
    return false;
  };
})();
