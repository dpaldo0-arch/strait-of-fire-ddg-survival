/* STRAIT OF FIRE — DDG Survival
 * Real-time 3D WebGL game engine: ship motion, FPS turret, 5 AI turrets, 12 enemy types,
 * VLS defensive missile interception, damage control, weather, particles, and all 4 modes.
 */
(function (root) {
  'use strict';

  const D = root.SOF_DATA;
  const S = root.SOF_STORAGE;
  const A = root.SOF_AUDIO;
  const SH = root.SOF_SHADERS;
  const M = root.SOF_MODELS;

  class GameEngine {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.cb = callbacks || {};
      this.save = S.load();
      this.mode = 'menu'; // menu | campaign | endless | training | hardcore
      this.phase = 'menu'; // menu | playing | paused | victory | defeat | campaign_complete
      this.level = 1;
      this.envName = 'finale';
      this.time = 0;
      this.lastFrameTs = 0;
      this.accumFrame = 0;
      this.rafId = null;

      // Active sortie state
      this.timeLeft = D.LEVEL_DURATION;
      this.elapsed = 0;
      this.shipHp = D.BASE_SHIP_HP;
      this.maxShipHp = D.BASE_SHIP_HP;
      this.missilesLeft = D.CAMPAIGN_MISSILES_START;
      this.activeTurretId = 0;
      this.turretsOp = [true, true, true, true, true, true];
      this.score = 0;
      this.runCredits = 0;
      this.enemiesDestroyed = 0;
      this.roundsFired = 0;
      this.roundsHit = 0;
      this.damageTaken = 0;
      this.damageRepaired = 0;
      this.activeBoss = null;
      this.bossSpawnedIdx = new Set();

      // Turret weapon state
      this.yaw = 0;
      this.pitch = 0.05;
      this.baseYaw = 0;
      this.zoomed = false;
      this.firing = false;
      this.ammo = 100;
      this.beltCap = 100;
      this.fireCooldown = 0;
      this.reloading = false;
      this.reloadTimer = 0;
      this.reloadDuration = 2.35;
      this.heat = 0;
      this.overheated = false;
      this.recoil = 0;
      this.shake = 0;
      this.hitMarkerTimer = 0;
      this.hitMarkerKill = false;
      this.beltPhase = 0;
      this.flashTimer = 0;
      this.lightningFlash = 0;
      this.nextLightning = 7.0;
      this.warningBanner = null;
      this.warningTimer = 0;
      this.damageFlash = 0;

      // Spawner timers
      this.spawnTimer = 1.6;
      this.missileTimer = 45;
      this.endlessWave = 1;
      this.voiceTimer = 8;
      this.smokeTick = 0;
      this.uiTick = 0;
      this.vlsGlow = 0;

      // Entities
      this.enemies = [];
      this.tracers = [];
      this.enemyShots = [];
      this.interceptors = [];
      this.particles = [];
      this.shockwaves = [];

      // Gyro delta buffer
      this.gyroYaw = 0;
      this.gyroPitch = 0;

      // Cached temp vectors
      this._tmpV = null;
      this._tmpV2 = null;
      this._tmpDir = null;

      this._initThree();
      this._applyEnvironment('sunset');
      this.applySettings();
      this._bindResize();
      this._startLoop();
    }

    _initThree() {
      const THREE = root.THREE;
      this.texLib = root.SOF_TEX.getLibrary(THREE);
      this.envMapCache = {};
      this.funnelTick = 0;
      this._tmpV = new THREE.Vector3();
      this._tmpV2 = new THREE.Vector3();
      this._tmpDir = new THREE.Vector3();

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.18;

      this.scene = new THREE.Scene();
      this.fog = new THREE.FogExp2(0xbd6d52, 0.0026);
      this.scene.fog = this.fog;

      this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / Math.max(1, window.innerHeight), 0.15, 950);
      this.scene.add(this.camera);

      // Lights
      this.hemi = new THREE.HemisphereLight(0xc2d7f0, 0x3b4d5c, 1.45);
      this.scene.add(this.hemi);
      this.sun = new THREE.DirectionalLight(0xfff5e0, 2.3);
      this.sun.position.set(45, 72, -52);
      this.scene.add(this.sun);
      // Local gun-mount rim light keeps .50-cal receiver, brass belt & loader visible at night!
      this.gunFill = new THREE.PointLight(0xffdfb0, 0.85, 6.0);
      this.gunFill.position.set(0.35, 0.38, -0.32);
      this.camera.add(this.gunFill);

      // Sky dome
      this.skyMat = SH.createSkyMaterial(THREE);
      this.sky = new THREE.Mesh(new THREE.SphereGeometry(680, 24, 14), this.skyMat);
      this.scene.add(this.sky);

      // Ocean
      this.oceanMat = SH.createOceanMaterial(THREE);
      this.oceanGeo = new THREE.PlaneGeometry(820, 820, 96, 96);
      this.oceanGeo.rotateX(-Math.PI / 2);
      this.ocean = new THREE.Mesh(this.oceanGeo, this.oceanMat);
      this.scene.add(this.ocean);

      // Ship + Escorts + Displaced Stratified Coastlines
      this.ship = M.buildDestroyer(THREE, D, this.texLib);
      this.scene.add(this.ship.group);

      this.escorts = M.buildEscorts(THREE, this.texLib);
      this.escorts.forEach(e => this.scene.add(e.group));

      this.coast = M.buildCoastlines(THREE, this.texLib);
      this.scene.add(this.coast.group);

      // First-person weapon rig mounted inside camera
      this.fp = M.buildFirstPersonTurret(THREE, this.texLib);
      this.fp.rig.visible = false;
      this.camera.add(this.fp.rig);

      // Rain particle lines
      this._buildRain(750);

      // Shared particle geometries
      this._geoBox = new THREE.BoxGeometry(1, 1, 1);
      this._geoSphere = new THREE.SphereGeometry(0.6, 6, 5);
      this._geoTracer = new THREE.BoxGeometry(0.11, 0.11, 3.8);
      this._geoEnemyShot = new THREE.SphereGeometry(0.38, 6, 5);
      this._geoRing = new THREE.RingGeometry(0.6, 1.0, 24);
      this._matTracerP = new THREE.MeshBasicMaterial({ color: 0xffe066 });
      this._matTracerAI = new THREE.MeshBasicMaterial({ color: 0xffab40 });
      this._matEnemyShot = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      this._matInterceptor = new THREE.MeshBasicMaterial({ color: 0xffffff });
    }

    _buildRain(count) {
      const THREE = root.THREE;
      if (this.rainLines) {
        this.scene.remove(this.rainLines);
        this.rainLines.geometry.dispose();
      }
      const pos = new Float32Array(count * 6);
      for (let i = 0; i < count; i++) {
        const x = (Math.random() - 0.5) * 90;
        const y = Math.random() * 50;
        const z = (Math.random() - 0.5) * 90;
        pos[i * 6 + 0] = x;     pos[i * 6 + 1] = y;     pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = x - 0.4; pos[i * 6 + 4] = y - 2.6; pos[i * 6 + 5] = z + 1.1;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xbdd6eb, transparent: true, opacity: 0.48 });
      this.rainLines = new THREE.LineSegments(geo, mat);
      this.rainLines.visible = false;
      this.scene.add(this.rainLines);
    }

    _bindResize() {
      const onResize = () => {
        const w = window.innerWidth || 1280;
        const h = window.innerHeight || 720;
        this.camera.aspect = w / Math.max(1, h);
        this.camera.updateProjectionMatrix();
        const preset = D.GRAPHICS_PRESETS[this.save.settings.graphics] || D.GRAPHICS_PRESETS.high;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
        this.renderer.setSize(w, h, false);
      };
      window.addEventListener('resize', onResize);
      onResize();
      this._onResize = onResize;
    }

    applySettings() {
      const s = this.save.settings;
      const preset = D.GRAPHICS_PRESETS[s.graphics] || D.GRAPHICS_PRESETS.high;
      A.applySettings(s);
      if (this.renderer) {
        const w = window.innerWidth || 1280;
        const h = window.innerHeight || 720;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
        this.renderer.setSize(w, h, false);
        this.renderer.shadowMap.enabled = preset.shadows;
      }
      this._buildRain(preset.rainCount);
      this._applyEnvironment(this.envName);
    }

    _applyEnvironment(name) {
      this.envName = name;
      const env = D.ENVIRONMENTS[name] || D.ENVIRONMENTS.day;
      const visBonus = D.getUpgradeStats(this.save.upgrades).visibilityBonus;
      const preset = D.GRAPHICS_PRESETS[this.save.settings.graphics] || D.GRAPHICS_PRESETS.high;

      this.fog.color.set(env.fogColor);
      this.fog.density = env.fogDensity * preset.fogDensityMult * (1 - visBonus * 0.25);

      this.sun.color.set(env.sunColor);
      this.sun.intensity = env.sunInt + visBonus * 0.35;
      this.sun.position.set(env.sunDir[0] * 120, env.sunDir[1] * 120, env.sunDir[2] * 120);
      this.hemi.color.set(env.hemiSky);
      this.hemi.groundColor.set(env.hemiGround);
      this.hemi.intensity = env.hemiInt + visBonus * 0.28;

      this.skyMat.uniforms.uTop.value.set(env.skyTop);
      this.skyMat.uniforms.uMid.value.set(env.skyMid);
      this.skyMat.uniforms.uHorizon.value.set(env.skyHorizon);
      this.skyMat.uniforms.uSunColor.value.set(env.sunColor);
      this.skyMat.uniforms.uSunDir.value.set(env.sunDir[0], env.sunDir[1], env.sunDir[2]).normalize();
      this.skyMat.uniforms.uStars.value = name === 'night' ? 1.0 : (name === 'finale' ? 0.35 : 0.0);
      this.skyMat.uniforms.uCloud.value = name === 'storm' ? 0.95 : (name === 'fog' ? 0.85 : (name === 'day' ? 0.32 : 0.55));

      this.oceanMat.uniforms.uDeepColor.value.set(env.oceanDeep);
      this.oceanMat.uniforms.uShallowColor.value.set(env.oceanShallow);
      this.oceanMat.uniforms.uSunColor.value.set(env.sunColor);
      this.oceanMat.uniforms.uSunDir.value.set(env.sunDir[0], env.sunDir[1], env.sunDir[2]).normalize();
      this.oceanMat.uniforms.uFogColor.value.set(env.fogColor);
      this.oceanMat.uniforms.uFogDensity.value = this.fog.density;
      this.oceanMat.uniforms.uWaveAmp.value = env.waveAmp;

      // Real maritime sky reflection envMap for steel, brass, and glass PBR materials!
      if (!this.envMapCache[name] && root.SOF_TEX) {
        this.envMapCache[name] = root.SOF_TEX.buildEnvMap(root.THREE, this.renderer, env.skyTop, env.skyMid, env.skyHorizon, env.oceanShallow);
      }
      if (this.envMapCache[name]) this.scene.environment = this.envMapCache[name];

      // Night searchlights & bridge glow
      this.ship.bridgeWinMat.emissiveIntensity = 0.45 + env.nightLights * 0.95;
      const beamAlpha = env.searchlights ? (0.18 + visBonus * 0.08) : 0.0;
      this.ship.searchlights.forEach(sl => {
        if (sl.beam.userData.beamMat) {
          sl.beam.userData.beamMat.uniforms.uOpacity.value = beamAlpha;
        }
        sl.beam.visible = beamAlpha > 0.01;
      });

      if (this.rainLines) this.rainLines.visible = env.rain > 0.05;
      A.setRain(env.rain);
    }

    // ---- PUBLIC CONTROL API ----

    returnToMenu() {
      this._clearDynamicEntities();
      this.mode = 'menu';
      this.phase = 'menu';
      this.firing = false;
      this.fp.rig.visible = false;
      this.ship.turrets.forEach(t => t.mount.visible = true);
      this._applyEnvironment('sunset');
      A.setCombatMode(false);
      this.camera.fov = 56;
      this.camera.updateProjectionMatrix();
      this._emitHud();
    }

    startNewCampaign() {
      A.unlock();
      const upg = D.getUpgradeStats(this.save.upgrades);
      this.save.campaign = {
        active: true,
        level: 1,
        shipHp: upg.maxShipHp,
        missilesLeft: D.CAMPAIGN_MISSILES_START,
        turretId: 0,
        score: 0,
        turretsOperational: [true, true, true, true, true, true]
      };
      S.save(this.save);
      this.startSortie('campaign', 1);
    }

    continueCampaign() {
      A.unlock();
      if (!this.save.campaign.active) return this.startNewCampaign();
      this.startSortie('campaign', this.save.campaign.level);
    }

    startSortie(mode, levelNum) {
      A.unlock();
      this._clearDynamicEntities();
      this.mode = mode;
      this.phase = 'playing';
      this.level = Math.max(1, Math.min(D.CAMPAIGN_LEVEL_COUNT, levelNum || 1));

      const upg = D.getUpgradeStats(this.save.upgrades);
      this.maxShipHp = upg.maxShipHp;
      this.beltCap = upg.beltCapacity;
      this.reloadDuration = upg.reloadTime;

      if (mode === 'campaign') {
        this.shipHp = Math.max(1, Math.min(this.maxShipHp, this.save.campaign.shipHp || this.maxShipHp));
        this.missilesLeft = Math.max(0, Math.min(D.CAMPAIGN_MISSILES_START, this.save.campaign.missilesLeft));
        this.activeTurretId = this.save.campaign.turretId || 0;
        this.turretsOp = this.save.campaign.turretsOperational.slice();
        this.score = this.save.campaign.score || 0;
        this.timeLeft = D.LEVEL_DURATION; // strictly 300s!
      } else if (mode === 'hardcore') {
        this.shipHp = this.maxShipHp;
        this.missilesLeft = D.CAMPAIGN_MISSILES_START;
        this.activeTurretId = 0;
        this.turretsOp = [true, true, true, true, true, true];
        this.score = 0;
        this.timeLeft = D.LEVEL_DURATION;
      } else if (mode === 'endless') {
        this.shipHp = this.maxShipHp;
        this.missilesLeft = D.CAMPAIGN_MISSILES_START;
        this.activeTurretId = 0;
        this.turretsOp = [true, true, true, true, true, true];
        this.score = 0;
        this.timeLeft = 0;
        this.endlessWave = 1;
      } else { // training
        this.shipHp = this.maxShipHp;
        this.missilesLeft = D.CAMPAIGN_MISSILES_START;
        this.activeTurretId = 0;
        this.turretsOp = [true, true, true, true, true, true];
        this.score = 0;
        this.timeLeft = D.LEVEL_DURATION;
      }

      // Ensure active turret is operational
      if (!this.turretsOp[this.activeTurretId]) {
        const first = this.turretsOp.indexOf(true);
        this.activeTurretId = first >= 0 ? first : 0;
      }

      this.elapsed = 0;
      this.runCredits = 0;
      this.enemiesDestroyed = 0;
      this.roundsFired = 0;
      this.roundsHit = 0;
      this.damageTaken = 0;
      this.damageRepaired = 0;
      this.bossSpawnedIdx.clear();
      this.activeBoss = null;

      // Reset weapon state
      this.ammo = this.beltCap;
      this.reloading = false;
      this.reloadTimer = 0;
      this.heat = 0;
      this.overheated = false;
      this.recoil = 0;
      this.firing = false;
      this.zoomed = false;
      this.gyroYaw = 0;
      this.gyroPitch = 0;
      this.damageFlash = 0;
      this.warningTimer = 0;

      // Reset escort ships
      this.escorts.forEach(e => { e.hp = 100; e.smokeTimer = 0; });

      // Position camera at chosen turret station
      const st = D.TURRET_STATIONS[this.activeTurretId];
      this.baseYaw = st.baseYaw;
      this.yaw = st.baseYaw;
      this.pitch = 0.04;
      this.fp.rig.visible = true;
      this.ship.turrets.forEach((t, idx) => {
        t.mount.visible = (idx !== this.activeTurretId);
      });

      // Apply level environment
      const lvlDef = D.CAMPAIGN_LEVELS[this.level - 1];
      this._applyEnvironment(mode === 'training' ? 'day' : (mode === 'endless' ? 'sunset' : lvlDef.env));

      // Reset spawn timers
      this.spawnTimer = 1.4;
      this.missileTimer = (lvlDef.missileEvery || 0) > 0 ? Math.min(48, lvlDef.missileEvery * 0.55) : 999;
      this.voiceTimer = 11;

      A.setCombatMode(true);
      A.playAlarm('gq');
      this._say('generalQuarters');
      setTimeout(() => { if (this.phase === 'playing') this._say('fiveMinutes'); }, 3200);
      this._emitHud();
    }

    switchTurret(id) {
      if (id < 0 || id >= 6 || !this.turretsOp[id]) return false;
      this.activeTurretId = id;
      this.save.campaign.turretId = id;
      S.save(this.save);
      const st = D.TURRET_STATIONS[id];
      this.baseYaw = st.baseYaw;
      this.yaw = st.baseYaw;
      this.pitch = 0.04;
      if (this.phase === 'playing') {
        this.ship.turrets.forEach((t, idx) => {
          t.mount.visible = (idx !== id);
        });
      }
      return true;
    }

    setFiring(active) {
      if (active) A.unlock();
      this.firing = !!active;
    }

    toggleZoom() {
      this.zoomed = !this.zoomed;
      return this.zoomed;
    }

    triggerReload() {
      if (this.phase !== 'playing' || this.reloading || this.ammo >= this.beltCap) return;
      this.reloading = true;
      this.reloadTimer = this.reloadDuration;
      this.firing = false;
      A.playReload();
      this._say('reloading');
    }

    togglePause() {
      if (this.phase === 'playing') {
        this.phase = 'paused';
        this.firing = false;
        A.setCombatMode(false);
        this._emitHud();
        return true;
      } else if (this.phase === 'paused') {
        this.phase = 'playing';
        A.setCombatMode(true);
        this.lastFrameTs = performance.now();
        this._emitHud();
        return false;
      }
      return false;
    }

    addAimDelta(dx, dy) {
      if (this.phase !== 'playing') return;
      const sens = (this.save.settings.sensitivity || 1.0) * (this.zoomed ? 0.45 : 1.0);
      const st = D.TURRET_STATIONS[this.activeTurretId];
      const upg = D.getUpgradeStats(this.save.upgrades);
      const step = 0.0038 * sens * (0.85 + upg.turretSpeedMult * 0.25);

      this.yaw -= dx * step;
      this.pitch -= dy * step;

      // Clamp within turret's yaw/pitch arc around its base direction
      let rel = this._wrapAngle(this.yaw - this.baseYaw);
      rel = Math.max(st.yawMin, Math.min(st.yawMax, rel));
      this.yaw = this.baseYaw + rel;
      this.pitch = Math.max(st.pitchMin, Math.min(st.pitchMax, this.pitch));
    }

    addGyroDelta(dYaw, dPitch) {
      if (!this.save.settings.gyroscope || this.phase !== 'playing') return;
      this.gyroYaw += dYaw;
      this.gyroPitch += dPitch;
    }

    _wrapAngle(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    }

    _say(key, forceBanner) {
      const vl = D.VOICE_LINES[key];
      if (!vl) return;
      const role = D.CREW_ROLES.find(r => r.id === vl.role) || { callsign: 'CONN' };
      if (this.cb.onComms) this.cb.onComms(role.callsign, vl.text);
      if (this.save.settings.voices && (forceBanner || Math.random() < 0.85)) {
        A.speak(vl.text);
      }
    }

    _showWarning(text, dur) {
      this.warningBanner = text;
      this.warningTimer = dur || 3.2;
    }

    _clearDynamicEntities() {
      const rm = (list) => {
        for (const item of list) {
          if (item.group) this.scene.remove(item.group);
          else if (item.mesh) this.scene.remove(item.mesh);
        }
        list.length = 0;
      };
      rm(this.enemies);
      rm(this.tracers);
      rm(this.enemyShots);
      rm(this.interceptors);
      rm(this.particles);
      rm(this.shockwaves);
      this.activeBoss = null;
    }

    // ---- SPAWNING ----

    _pickEnemyType(pool) {
      let total = 0;
      for (const [, w] of pool) total += w;
      let r = Math.random() * total;
      for (const [id, w] of pool) {
        r -= w;
        if (r <= 0) return id;
      }
      return pool[0][0];
    }

    _spawnEnemy(typeId) {
      const def = D.ENEMY_TYPES[typeId];
      if (!def) return null;
      const built = M.buildEnemyMesh(root.THREE, typeId, D, this.texLib);
      // Spawn around the ship, preferring arcs visible from player's current turret (+ flanks)
      const angleBase = this.yaw + (Math.random() - 0.5) * 2.15;
      const ang = (Math.random() < 0.72) ? angleBase : (Math.random() * Math.PI * 2);
      const dist = def.supersonic ? 215 : (def.boss ? 138 : (def.surface ? 115 + Math.random() * 55 : 108 + Math.random() * 48));
      const x = Math.sin(ang) * dist;
      const z = Math.cos(ang) * dist;
      const y = def.surface ? 0.2 : (def.minAlt + Math.random() * (def.maxAlt - def.minAlt));

      built.group.position.set(x, y, z);
      built.group.lookAt(0, y, 0);
      this.scene.add(built.group);

      const hcMult = (this.mode === 'hardcore') ? 1.32 : 1.0;
      const waveMult = (this.mode === 'endless') ? (1 + (this.endlessWave - 1) * 0.14) : 1.0;
      const e = {
        id: Math.random().toString(36).slice(2),
        typeId, def,
        group: built.group,
        spinParts: built.spinParts,
        hp: def.hp * hcMult * waveMult,
        maxHp: def.hp * hcMult * waveMult,
        speed: def.speed * (this.mode === 'endless' ? (1 + (this.endlessWave - 1) * 0.04) : 1),
        damage: def.damage * (this.mode === 'hardcore' ? 1.25 : 1),
        fireTimer: 1.4 + Math.random() * def.fireInterval,
        phase: Math.random() * Math.PI * 2,
        orbitDir: Math.random() < 0.5 ? 1 : -1,
        orbitDist: def.boss ? 84 : (def.pattern === 'broadside' ? 58 : (def.pattern === 'hover' ? 68 : 44)),
        interceptedBy: null,
        alt: y,
        alive: true,
        age: 0,
        hitFlash: 0
      };
      this.enemies.push(e);

      if (def.supersonic) {
        A.playAlarm('missile');
        this._showWarning('SUPERSONIC MISSILE INBOUND!', 4.2);
        this._say('incoming', true);
      } else if (def.boss) {
        this.activeBoss = e;
        A.playAlarm('gq');
        this._showWarning('HOSTILE COMMAND FRIGATE DETECTED!', 4.5);
        this._say('brace', true);
      }
      return e;
    }

    // ---- FIRING & COMBAT ----

    _firePlayerRound() {
      const THREE = root.THREE;
      const upg = D.getUpgradeStats(this.save.upgrades);
      this.ammo = Math.max(0, this.ammo - 1);
      this.roundsFired++;
      this.fireCooldown = 0.095;
      this.heat = Math.min(1.0, this.heat + upg.heatPerShot);
      this.recoil = 1.0;
      this.shake = Math.min(1.0, this.shake + 0.36 * upg.recoilKick);
      this.flashTimer = 0.045;
      this.beltPhase += 1;

      A.playGunshot(false);
      if (this.save.settings.vibration) A.vibrate(14);

      if (this.heat >= 1.0) {
        this.overheated = true;
        this.firing = false;
        A.playOverheat();
        this._showWarning('BARREL OVERHEATED — COOLING', 2.0);
      }

      // Compute ray from camera with optional soft Aim Assist
      const camPos = new THREE.Vector3();
      const camDir = new THREE.Vector3();
      this.camera.getWorldPosition(camPos);
      this.camera.getWorldDirection(camDir);

      if (this.save.settings.aimAssist) {
        const assistCone = this.mode === 'hardcore' ? 0.06 : 0.14;
        const pull = this.mode === 'hardcore' ? 0.25 : upg.aimAssistStrength;
        let best = null, bestDot = Math.cos(assistCone);
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const to = this._tmpV.copy(e.group.position).sub(camPos).normalize();
          const dot = to.dot(camDir);
          if (dot > bestDot) { bestDot = dot; best = to.clone(); }
        }
        if (best) camDir.lerp(best, Math.min(0.65, pull * 0.65)).normalize();
      }

      // Spread jitter
      camDir.x += (Math.random() - 0.5) * upg.spread;
      camDir.y += (Math.random() - 0.5) * upg.spread;
      camDir.z += (Math.random() - 0.5) * upg.spread;
      camDir.normalize();

      // Ray-sphere intersection against all enemies
      let hitEnemy = null;
      let hitDist = 260;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const toE = this._tmpV.copy(e.group.position).sub(camPos);
        const proj = toE.dot(camDir);
        if (proj < 3 || proj > hitDist) continue;
        const closestSq = toE.lengthSq() - proj * proj;
        const r = e.def.hitRadius * 1.15;
        if (closestSq <= r * r) {
          hitDist = proj;
          hitEnemy = e;
        }
      }

      // Spawn bright glowing tracer from barrel muzzle to target/water
      const muzzlePos = new THREE.Vector3(0.0, -0.26, -1.5).applyMatrix4(this.camera.matrixWorld);
      const endPos = camPos.clone().addScaledVector(camDir, hitEnemy ? hitDist : 185);
      this._spawnTracer(muzzlePos, endPos, this._matTracerP, 195);

      if (hitEnemy) {
        this.roundsHit++;
        const dmg = 26 + (Math.random() * 6);
        this._damageEnemy(hitEnemy, dmg, true);
        this._spawnBurst(endPos, 0xffd27a, 4, 8, 0.22);
      } else {
        // Check ocean splash
        if (camDir.y < -0.02) {
          const tWater = -camPos.y / camDir.y;
          if (tWater > 5 && tWater < 240) {
            const wp = camPos.clone().addScaledVector(camDir, tWater);
            this._spawnBurst(wp, 0xd8eef7, 5, 7, 0.45, true);
            if (Math.random() < 0.35) A.playSplash();
          }
        }
      }

      if (this.ammo <= 0) {
        if (this.save.settings.autoReload) this.triggerReload();
      }
    }

    _damageEnemy(e, dmg, byPlayer) {
      if (!e.alive) return;
      e.hp -= dmg;
      e.hitFlash = 0.08;
      if (e.hp <= 0) {
        this._destroyEnemy(e, byPlayer);
      } else if (byPlayer) {
        this.hitMarkerTimer = 0.14;
        this.hitMarkerKill = false;
        A.playHit(false);
      }
    }

    _destroyEnemy(e, byPlayer) {
      if (!e.alive) return;
      e.alive = false;
      this.scene.remove(e.group);

      const scale = e.def.boss ? 2.4 : (e.def.supersonic ? 1.8 : 1.0);
      this._spawnBurst(e.group.position, 0xff8b2b, Math.round(14 * scale), 18 * scale, 0.72 * scale);
      this._spawnBurst(e.group.position, 0x383a3e, Math.round(9 * scale), 10 * scale, 1.1 * scale);
      this._spawnShockwave(e.group.position, scale * 10);
      A.playExplosion(scale);

      if (byPlayer && this.save.settings.vibration) A.vibrate(e.def.boss ? 160 : 42);

      const scoreMult = this.mode === 'hardcore' ? 1.5 : 1.0;
      this.score += Math.round(e.def.score * scoreMult);
      this.runCredits += e.def.credits;
      this.enemiesDestroyed++;

      if (this.mode !== 'training') {
        this.save.stats.totalEnemiesDestroyed++;
        if (e.def.category === 'boat' || e.def.category === 'boss') this.save.stats.boatsDestroyed++;
        if (e.def.category === 'drone') this.save.stats.dronesDestroyed++;
      }

      if (byPlayer) {
        this.hitMarkerTimer = 0.28;
        this.hitMarkerKill = true;
        A.playHit(true);
        if (Math.random() < 0.26) this._say('goodShooting');
      }
      if (this.activeBoss === e) {
        this.activeBoss = null;
        this._showWarning('BOSS VESSEL DESTROYED!', 3.2);
      }
      if (e.def.surface) {
        this._spawnBurst(new root.THREE.Vector3(e.group.position.x, 0.4, e.group.position.z), 0xe6f4fa, 10, 12, 0.85, true);
      }
    }

    _damageShip(rawAmount, impactPos) {
      if (this.mode === 'training') return; // Invincible ship in training mode
      const upg = D.getUpgradeStats(this.save.upgrades);
      const dmg = Math.max(15, rawAmount * upg.damageTakenMult);
      this.shipHp = Math.max(0, this.shipHp - dmg);
      this.damageTaken += dmg;
      this.save.stats.totalDamageSustained += Math.round(dmg);
      this.shake = Math.min(1.4, this.shake + 0.55);
      this.damageFlash = 0.65;

      if (impactPos) this._spawnBurst(impactPos, 0xff5a26, 8, 12, 0.45);
      A.playExplosion(0.75);
      if (this.save.settings.vibration) A.vibrate(75);

      if (Math.random() < 0.38) this._say('takingDamage');
      if (this.shipHp <= 0) {
        this._finishSortie(false);
      }
    }

    _launchVLSInterceptor(targetEnemy) {
      if (this.missilesLeft <= 0 || !targetEnemy || !targetEnemy.alive) return false;
      this.missilesLeft--;
      this.save.campaign.missilesLeft = (this.mode === 'campaign') ? this.missilesLeft : this.save.campaign.missilesLeft;
      this.vlsGlow = 1.0;

      const startPos = this.ship.vlsWorldOffset.clone();
      const mesh = new root.THREE.Mesh(
        new root.THREE.CylinderGeometry(0.18, 0.24, 3.2, 6),
        this._matInterceptor
      );
      mesh.position.copy(startPos);
      this.scene.add(mesh);

      const inter = {
        mesh,
        target: targetEnemy,
        pos: startPos.clone(),
        vel: new root.THREE.Vector3(0, 48, 0),
        age: 0,
        trailTick: 0
      };
      targetEnemy.interceptedBy = inter;
      this.interceptors.push(inter);

      A.playMissileLaunch();
      this._showWarning(`DEFENSIVE MISSILE LAUNCHED (${this.missilesLeft} LEFT)`, 3.2);
      this._say('brace');
      this._spawnBurst(startPos, 0xffc066, 8, 7, 0.55);
      if (this.save.settings.vibration) A.vibrate(95);
      return true;
    }

    // ---- FX HELPERS ----

    _spawnTracer(from, to, mat, speed) {
      const dir = to.clone().sub(from);
      const len = dir.length();
      if (len < 1) return;
      dir.divideScalar(len);
      const mesh = new root.THREE.Mesh(this._geoTracer, mat);
      mesh.position.copy(from);
      mesh.lookAt(to);
      this.scene.add(mesh);
      this.tracers.push({ mesh, dir, speed, distLeft: len });
    }

    _spawnEnemyShot(from, to, speed) {
      const mesh = new root.THREE.Mesh(this._geoEnemyShot, this._matEnemyShot);
      mesh.position.copy(from);
      this.scene.add(mesh);
      const dir = to.clone().sub(from).normalize();
      this.enemyShots.push({ mesh, dir, speed, age: 0 });
    }

    _spawnBurst(pos, colorHex, count, speed, life, isSplash) {
      const THREE = root.THREE;
      const preset = D.GRAPHICS_PRESETS[this.save.settings.graphics] || D.GRAPHICS_PRESETS.high;
      const n = Math.max(2, Math.round(count * preset.particles));
      const isDark = (colorHex === 0x26282c || colorHex === 0x2a2c30 || colorHex === 0x383a3e);
      const isFire = !isSplash && !isDark;
      const tex = isSplash ? this.texLib.puffSplash : (isDark ? this.texLib.puffSmoke : this.texLib.puffFire);

      for (let i = 0; i < n; i++) {
        const mat = new THREE.SpriteMaterial({
          map: tex,
          color: isFire ? colorHex : 0xffffff,
          transparent: true,
          opacity: isDark ? 0.62 : 0.90,
          blending: isFire ? THREE.AdditiveBlending : THREE.NormalBlending,
          depthWrite: false,
          fog: false
        });
        const sp = new THREE.Sprite(mat);
        const sz = (isSplash ? 2.1 : (isDark ? 3.5 : 2.6)) * (0.7 + Math.random() * 0.95);
        sp.scale.set(sz, sz, 1);
        sp.position.copy(pos);
        const vel = new THREE.Vector3(
          (Math.random() - 0.5) * speed * 1.15,
          (Math.random() * (isSplash ? 1.55 : (isDark ? 0.85 : 1.05)) + 0.25) * speed,
          (Math.random() - 0.5) * speed * 1.15
        );
        this.scene.add(sp);
        this.particles.push({
          mesh: sp, mat, vel, age: 0,
          life: life * (0.72 + Math.random() * 0.52),
          grav: isSplash ? 20 : (isDark ? -2.2 : 4.5),
          baseSz: sz, grow: isDark ? 2.2 : (isSplash ? 1.25 : 1.7)
        });
      }
    }

    _spawnShockwave(pos, maxRadius) {
      const mat = new root.THREE.MeshBasicMaterial({ color: 0xffd082, transparent: true, opacity: 0.85, side: root.THREE.DoubleSide, blending: root.THREE.AdditiveBlending, depthWrite: false });
      const mesh = new root.THREE.Mesh(this._geoRing, mat);
      mesh.position.copy(pos);
      mesh.lookAt(this.camera.position);
      this.scene.add(mesh);
      this.shockwaves.push({ mesh, mat, age: 0, life: 0.52, maxRadius });
    }

    // ---- FINISH SORTIE & SAVE ----

    _finishSortie(victory) {
      if (this.phase !== 'playing') return;
      this.firing = false;
      A.setCombatMode(false);

      const st = this.save.stats;
      if (this.mode !== 'training') {
        st.totalRoundsFired += this.roundsFired;
        st.totalRoundsHit += this.roundsHit;
        if (this.elapsed > st.longestSurvival) st.longestSurvival = Math.round(this.elapsed);
        if (this.score > st.highestScore) st.highestScore = this.score;
      }

      if (victory) {
        A.playRadioBeep();
        this._say('madeIt', true);
        const lvlDef = D.CAMPAIGN_LEVELS[this.level - 1];
        const bonus = (this.mode === 'training') ? 50 : (lvlDef.creditBonus + Math.round(this.shipHp * 0.03));
        this.runCredits += bonus;
        this.save.credits += this.runCredits;

        if (this.mode === 'campaign') {
          st.missionsCompleted++;
          if ((this.shipHp / this.maxShipHp) < 0.25) st.survivedCritical = true;
          this.save.campaign.shipHp = Math.round(this.shipHp);
          this.save.campaign.missilesLeft = this.missilesLeft;
          this.save.campaign.score = this.score;
          this.save.campaign.turretsOperational = this.turretsOp.slice();

          if (this.level >= D.CAMPAIGN_LEVEL_COUNT) {
            st.campaignCleared = true;
            this.save.campaign.active = false;
            this.phase = 'campaign_complete';
          } else {
            this.save.campaign.level = this.level + 1;
            this.save.campaign.active = true;
            this.phase = 'victory';
          }
        } else {
          this.phase = 'victory';
        }
      } else {
        this.save.credits += Math.round(this.runCredits * 0.6);
        this.phase = 'defeat';
      }

      const newly = S.checkAchievements(this.save);
      S.save(this.save);
      if (this.cb.onFinish) this.cb.onFinish(this.phase, {
        mode: this.mode,
        level: this.level,
        score: this.score,
        creditsEarned: this.runCredits,
        enemiesDestroyed: this.enemiesDestroyed,
        roundsFired: this.roundsFired,
        roundsHit: this.roundsHit,
        damageTaken: Math.round(this.damageTaken),
        damageRepaired: Math.round(this.damageRepaired),
        shipHp: Math.round(this.shipHp),
        maxShipHp: this.maxShipHp,
        missilesLeft: this.missilesLeft,
        elapsed: Math.round(this.elapsed),
        achievements: newly
      });
    }

    // ---- MAIN LOOP ----

    _startLoop() {
      const tick = (now) => {
        this.rafId = requestAnimationFrame(tick);
        if (!this.lastFrameTs) this.lastFrameTs = now;
        const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTs) / 1000));
        this.lastFrameTs = now;

        // Optional 30 FPS performance cap
        const cap = this.save.settings.fpsCap || 60;
        if (cap === 30) {
          this.accumFrame += rawDt;
          if (this.accumFrame < 0.032) return;
          const dt = Math.min(0.05, this.accumFrame);
          this.accumFrame = 0;
          this._update(dt);
          this.renderer.render(this.scene, this.camera);
        } else {
          this._update(rawDt);
          this.renderer.render(this.scene, this.camera);
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _update(dt) {
      this.time += dt;
      const env = D.ENVIRONMENTS[this.envName] || D.ENVIRONMENTS.day;

      // Always animate sky, ocean, radars, coastlines, escorts & DC sailors even on menu!
      this.oceanMat.uniforms.uTime.value = this.time;
      this.skyMat.uniforms.uTime.value = this.time;

      // Lightning in stormy levels
      if (env.lightning && this.phase !== 'paused') {
        this.nextLightning -= dt;
        if (this.nextLightning <= 0) {
          this.lightningFlash = 1.0;
          this.nextLightning = 6 + Math.random() * 11;
          A.playThunder();
        }
      }
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);
      this.oceanMat.uniforms.uFlash.value = this.lightningFlash;
      this.skyMat.uniforms.uFlash.value = this.lightningFlash;

      // Ship pitch/roll/heave
      const rollAmp = env.shipRoll;
      this.ship.group.rotation.z = Math.sin(this.time * 0.85) * rollAmp;
      this.ship.group.rotation.x = Math.cos(this.time * 0.62) * (rollAmp * 0.55);
      this.ship.group.position.y = Math.sin(this.time * 1.1) * (env.waveAmp * 0.25);

      // Radars
      for (const r of this.ship.radarSpinners) r.obj.rotation.y += r.speed * dt;
      // Searchlights sweeping across waves
      for (const sl of this.ship.searchlights) {
        sl.pivot.rotation.y = Math.sin(this.time * 0.48 + sl.phase) * 0.72 + (sl.phase > 1 ? -0.4 : 0.4);
        sl.pivot.rotation.x = 0.24 + Math.sin(this.time * 0.75 + sl.phase) * 0.08;
      }
      // VLS hatch glow decay
      this.vlsGlow = Math.max(0, this.vlsGlow - dt * 1.4);
      this.ship.vlsHatchMat.emissiveIntensity = this.vlsGlow * 2.4;

      // Animated Damage Control sailors patrolling deck
      this.ship.dcSailors.forEach(dc => {
        const t = 0.5 + 0.5 * Math.sin(this.time * 0.55 + dc.cfg.phase);
        const p0 = dc.cfg.path[0], p1 = dc.cfg.path[1];
        const x = p0[0] + (p1[0] - p0[0]) * t;
        const z = p0[1] + (p1[1] - p0[1]) * t;
        dc.obj.position.set(x, 4.1, z);
        dc.obj.rotation.y = Math.cos(this.time * 0.55 + dc.cfg.phase) > 0 ? Math.PI : 0;
        dc.obj.userData.arms.rotation.x = Math.sin(this.time * 4.5 + dc.cfg.phase) * 0.14;
      });

      // Escort ships bobbing & radars
      this.escorts.forEach((e, idx) => {
        e.group.position.y = Math.sin(this.time * 0.95 + idx * 2.0) * (env.waveAmp * 0.3);
        e.group.rotation.z = Math.sin(this.time * 0.72 + idx) * rollAmp * 1.1;
        e.radar.rotation.y += 2.6 * dt;
        if (e.hp < 75 && this.phase === 'playing') {
          e.smokeTimer -= dt;
          if (e.smokeTimer <= 0) {
            e.smokeTimer = 0.28;
            this._spawnBurst(new root.THREE.Vector3(e.group.position.x, 5.2, e.group.position.z), 0x2a2c30, 2, 4, 1.4);
          }
        }
      });

      // Ambient faint gas-turbine exhaust drifting aft from both smokestacks!
      this.funnelTick -= dt;
      if (this.funnelTick <= 0 && this.ship.funnelOffsets) {
        this.funnelTick = 0.26;
        const fPos = this.ship.funnelOffsets[Math.floor(Math.random() * this.ship.funnelOffsets.length)]
          .clone().applyMatrix4(this.ship.group.matrixWorld);
        this._spawnBurst(fPos, 0x2a2c30, 1, 2.6, 2.1);
      }

      // Scroll continuous Strait of Hormuz mountain ridges endlessly past ship
      for (const r of this.coast.ridges) {
        r.position.z += 12.0 * dt;
        if (r.position.z > 460) r.position.z -= 920;
      }

      // Rain animation around camera
      if (this.rainLines && this.rainLines.visible && this.phase !== 'paused') {
        const attr = this.rainLines.geometry.attributes.position;
        const arr = attr.array;
        for (let i = 0; i < arr.length; i += 6) {
          arr[i + 1] -= 52 * dt;
          arr[i + 4] -= 52 * dt;
          arr[i + 2] += 14 * dt;
          arr[i + 5] += 14 * dt;
          if (arr[i + 1] < -2) {
            arr[i + 1] = 44 + Math.random() * 6;
            arr[i + 4] = arr[i + 1] - 2.6;
            arr[i + 2] = (Math.random() - 0.5) * 90;
            arr[i + 5] = arr[i + 2] + 1.1;
          }
        }
        attr.needsUpdate = true;
      }

      // Cinematic menu orbit camera (World of Warships bow-quarter hero angle!)
      if (this.phase === 'menu') {
        const ang = Math.PI - 0.88 + Math.sin(this.time * 0.14) * 0.25;
        this.camera.position.set(Math.sin(ang) * 58, 12.2 + Math.sin(this.time * 0.35) * 1.6, Math.cos(ang) * 58);
        this.camera.lookAt(8, 5.4, -5);
        return;
      }

      if (this.phase !== 'playing') return;

      // Apply gyro delta
      if (this.gyroYaw !== 0 || this.gyroPitch !== 0) {
        this.addAimDelta(this.gyroYaw * 24, this.gyroPitch * 24);
        this.gyroYaw = 0;
        this.gyroPitch = 0;
      }

      // Active gameplay timer (strictly 300s per campaign level!)
      this.elapsed += dt;
      if (this.mode === 'endless') {
        this.timeLeft = this.elapsed;
        this.endlessWave = 1 + Math.floor(this.elapsed / 55);
      } else {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        if (this.timeLeft <= 0) {
          this._finishSortie(true);
          return;
        }
      }

      // Mount camera cleanly onto active turret station on moving DDG
      const st = D.TURRET_STATIONS[this.activeTurretId];
      const localPos = this._tmpV.set(st.pos[0], st.pos[1] + 0.65, st.pos[2]);
      localPos.applyMatrix4(this.ship.group.matrixWorld);
      this.shake = Math.max(0, this.shake - dt * 3.6);
      const sx = (Math.random() - 0.5) * this.shake * 0.14;
      const sy = (Math.random() - 0.5) * this.shake * 0.14;
      this.camera.position.set(localPos.x + sx, localPos.y + sy, localPos.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw + sx * 0.15;
      this.camera.rotation.x = this.pitch + this.recoil * 0.022 + sy * 0.15;
      this.camera.rotation.z = this.ship.group.rotation.z * 0.35;

      // Smooth optics zoom FOV
      const targetFov = this.zoomed ? 34 : 62;
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);
        this.camera.updateProjectionMatrix();
      }

      // Player turret firing / reloading / cooling
      const upg = D.getUpgradeStats(this.save.upgrades);
      this.fireCooldown = Math.max(0, this.fireCooldown - dt);
      this.recoil = Math.max(0, this.recoil - dt * 8.5);
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
      this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
      if (this.warningTimer > 0) this.warningTimer = Math.max(0, this.warningTimer - dt);

      if (this.reloading) {
        this.reloadTimer -= dt;
        if (this.reloadTimer <= 0) {
          this.reloading = false;
          this.ammo = this.beltCap;
        }
      } else if (this.firing && this.ammo > 0 && !this.overheated && this.fireCooldown <= 0) {
        this._firePlayerRound();
      }

      // Barrel cooling
      const coolMult = this.overheated ? 1.5 : (this.firing ? 0.25 : 1.0);
      this.heat = Math.max(0, this.heat - upg.coolRate * coolMult * dt);
      if (this.overheated && this.heat < 0.32) this.overheated = false;

      // Update first-person weapon & animated loader rig
      this._updateFirstPersonRig(dt);

      // Update 5 Friendly AI turrets
      this._updateAITurrets(dt, upg);

      // Continuous Damage Control repair + deck smoke/fire plumes
      this._updateDamageControl(dt, upg);

      // Spawner logic
      this._updateSpawner(dt);

      // Update enemies, projectiles, interceptors, tracers, particles
      this._updateEnemies(dt);
      this._updateTracers(dt);
      this._updateEnemyShots(dt);
      this._updateInterceptors(dt);
      this._updateParticles(dt);

      // Occasional ambient crew voice chatter
      this.voiceTimer -= dt;
      if (this.voiceTimer <= 0) {
        this.voiceTimer = 15 + Math.random() * 14;
        const pool = ['keepFiring', 'propulsionOk', 'dcResponding', 'incoming'];
        if (this.enemies.some(e => e.def.category === 'drone')) pool.push('multipleDrones');
        this._say(pool[Math.floor(Math.random() * pool.length)]);
      }

      // Throttled UI state push (~15 Hz keeps DOM zero-overhead on phones!)
      this.uiTick -= dt;
      if (this.uiTick <= 0) {
        this.uiTick = 0.065;
        this._emitHud();
      }
    }

    _updateFirstPersonRig(dt) {
      const fp = this.fp;
      const reloadProg = this.reloading ? (1 - this.reloadTimer / Math.max(0.1, this.reloadDuration)) : 0;

      // Recoil kick + reload dip
      const dip = this.reloading ? Math.sin(reloadProg * Math.PI) * 0.14 : 0;
      fp.gunBody.position.z = -0.60 + this.recoil * 0.08;
      fp.gunBody.position.y = -0.35 - dip;
      fp.gunBody.rotation.x = this.recoil * 0.045 - dip * 0.45;

      // Red-hot barrel & perforated cooling jacket glow
      const heatGlow = Math.pow(this.heat, 1.8) * 2.4;
      fp.barrelMat.emissiveIntensity = heatGlow;
      if (fp.perfMat) fp.perfMat.emissiveIntensity = heatGlow * 0.72;

      // Muzzle flash sprite
      fp.flashGroup.visible = this.flashTimer > 0;
      if (fp.flashGroup.visible) {
        fp.flashGroup.scale.setScalar(0.85 + Math.random() * 0.75);
      }

      // Animated linked copper-tipped brass belt feeding left-to-right into receiver
      const showBelt = !this.reloading && this.ammo > 0;
      const shift = (this.beltPhase % 10) * 0.011;
      fp.beltLinks.forEach((link, idx) => {
        link.visible = showBelt && idx < Math.min(9, this.ammo);
        const t = idx / 8;
        const x = -0.23 + t * 0.18 + shift * 0.32;
        const y = 0.015 + Math.sin(t * Math.PI) * 0.058;
        const z = 0.04;
        link.position.set(x, y, z);
        link.rotation.z = (1 - t) * 0.58;
      });

      // Charging handle slides back at end of reload
      fp.chargingHandle.position.z = (this.reloading && reloadProg > 0.72)
        ? 0.08 + Math.sin((reloadProg - 0.72) / 0.28 * Math.PI) * 0.12
        : 0.08;

      // Side ammo can swap animation
      fp.ammoCan.position.y = (this.reloading && reloadProg > 0.2 && reloadProg < 0.7)
        ? -0.28
        : -0.10;

      // Proportional AI ammunition loader leans in & passes fresh ammo box during reload!
      if (this.reloading) {
        const lean = Math.sin(reloadProg * Math.PI);
        fp.loader.position.x = -0.82 + lean * 0.26;
        fp.loader.position.y = -0.96 + lean * 0.13;
        fp.spareCan.visible = reloadProg > 0.15 && reloadProg < 0.75;
        fp.loader.userData.arms.rotation.x = -0.5 * lean;
      } else {
        fp.loader.position.x = -0.82;
        fp.loader.position.y = -0.96 + Math.sin(this.time * 2.1) * 0.015;
        fp.spareCan.visible = false;
        fp.loader.userData.arms.rotation.x = Math.sin(this.time * 3.0) * 0.05;
      }
    }

    _updateAITurrets(dt, upg) {
      const THREE = root.THREE;
      this.ship.turrets.forEach((t, idx) => {
        if (idx === this.activeTurretId || !this.turretsOp[idx]) return;
        t.muzzleFlash = Math.max(0, t.muzzleFlash - dt * 10);
        t.flash.material.opacity = t.muzzleFlash;
        t.cooldown -= dt;

        // Find nearest live hostile (AI prioritizes boats & drones, avoids wasting shots on distant boss)
        let target = null, bestD = 155;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const d = e.group.position.distanceTo(t.mount.position);
          if (d < bestD) { bestD = d; target = e; }
        }
        if (!target) return;

        // Aim turret visually toward target
        const rel = this._tmpV.copy(target.group.position).sub(t.mount.position);
        const targetYaw = Math.atan2(-rel.x, -rel.z);
        const horiz = Math.sqrt(rel.x * rel.x + rel.z * rel.z);
        const targetPitch = Math.atan2(rel.y, Math.max(1, horiz));
        t.yawGroup.rotation.y = targetYaw;
        t.pitchGroup.rotation.x = Math.max(-0.3, Math.min(1.0, targetPitch));

        if (t.cooldown <= 0) {
          t.cooldown = (0.78 + Math.random() * 0.55) / upg.aiFireMult;
          t.muzzleFlash = 0.9;
          const from = new THREE.Vector3();
          t.flash.getWorldPosition(from);
          this._spawnTracer(from, target.group.position.clone(), this._matTracerAI, 165);
          if (Math.random() < 0.28) A.playGunshot(true);
          this._damageEnemy(target, 9.5 * upg.aiDamageMult, false);
        }
      });
    }

    _updateDamageControl(dt, upg) {
      if (this.shipHp < this.maxShipHp && this.phase === 'playing') {
        const hcFactor = this.mode === 'hardcore' ? 0.55 : 1.0;
        const heal = upg.dcRepairPerSec * hcFactor * dt;
        const actual = Math.min(this.maxShipHp - this.shipHp, heal);
        this.shipHp += actual;
        this.damageRepaired += actual;
        this.save.stats.totalDamageRepaired += actual;
      }

      // Visible deck smoke/fire plumes based on HP tier
      const cond = D.getHealthCondition(this.shipHp, this.maxShipHp);
      if (cond.tier >= 1) {
        this.smokeTick -= dt;
        if (this.smokeTick <= 0) {
          this.smokeTick = Math.max(0.14, 0.55 - cond.tier * 0.11);
          const count = Math.min(this.ship.damageNodes.length, cond.tier + 1);
          for (let i = 0; i < count; i++) {
            const p = this.ship.damageNodes[i].clone().applyMatrix4(this.ship.group.matrixWorld);
            this._spawnBurst(p, 0x26282c, 1, 3.8, 1.35);
            if (cond.tier >= 3 && Math.random() < 0.72) {
              this._spawnBurst(p, 0xff621f, 2, 4.5, 0.55);
            }
          }
        }
      }
    }

    _updateSpawner(dt) {
      const lvlDef = D.CAMPAIGN_LEVELS[this.level - 1];
      this.spawnTimer -= dt;

      if (this.mode === 'training') {
        if (this.spawnTimer <= 0 && this.enemies.length < 5) {
          this.spawnTimer = 2.6;
          this._spawnEnemy(Math.random() < 0.55 ? 'pirate_boat' : 'small_drone');
        }
        return;
      }

      // Boss spawns on Campaign Levels 14 & 15
      if (this.mode === 'campaign' && lvlDef.bossAt && lvlDef.bossAt.length) {
        lvlDef.bossAt.forEach((sec, idx) => {
          if (this.elapsed >= sec && !this.bossSpawnedIdx.has(idx)) {
            this.bossSpawnedIdx.add(idx);
            this._spawnEnemy('boss_vessel');
          }
        });
      }

      // Supersonic missile threats (Levels 5+ or Endless)
      const missileFreq = this.mode === 'endless' ? Math.max(38, 82 - this.endlessWave * 6) : (lvlDef.missileEvery || 0);
      if (missileFreq > 0) {
        this.missileTimer -= dt;
        if (this.missileTimer <= 0) {
          this.missileTimer = missileFreq * (0.85 + Math.random() * 0.3);
          this._spawnEnemy('supersonic_missile');
        }
      }

      // Escort damage events (Levels 11–15)
      if (lvlDef.escortDamageEvent && Math.random() < dt * 0.14) {
        const esc = this.escorts[Math.floor(Math.random() * this.escorts.length)];
        esc.hp = Math.max(25, esc.hp - (4 + Math.random() * 6));
      }

      // Regular enemy waves
      const maxC = this.mode === 'endless' ? Math.min(18, 7 + this.endlessWave * 2) : lvlDef.maxConcurrent;
      const interval = this.mode === 'endless' ? Math.max(1.05, 2.5 - this.endlessWave * 0.22) : lvlDef.spawnInterval;
      if (this.spawnTimer <= 0 && this.enemies.length < maxC) {
        this.spawnTimer = interval * (0.78 + Math.random() * 0.44);
        const pool = this.mode === 'endless'
          ? [['pirate_boat', 15], ['fast_attack', 18], ['armored_gunboat', 12], ['usv', 14], ['small_drone', 15], ['large_drone', 12], ['kamikaze_drone', 12], ['helicopter', 10], ['rocket', 12], ['ufo', 6]]
          : lvlDef.pool;
        this._spawnEnemy(this._pickEnemyType(pool));
      }
    }

    _updateEnemies(dt) {
      const THREE = root.THREE;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.alive) { this.enemies.splice(i, 1); continue; }
        e.age += dt;
        e.spinParts.forEach(sp => sp.obj.rotation[sp.axis] += sp.speed * dt);

        const pos = e.group.position;
        const toShip = this._tmpV.set(-pos.x, (e.def.surface ? 0 : 6.0) - pos.y, -pos.z);
        const dist = toShip.length();
        const pat = e.def.pattern;

        // Automated VLS interception check for supersonic missiles!
        if (e.def.supersonic && !e.interceptedBy && dist < 170 && this.missilesLeft > 0) {
          this._launchVLSInterceptor(e);
        }

        if (pat === 'ram' || pat === 'dive' || pat === 'arc' || pat === 'mach') {
          const dir = toShip.clone().normalize();
          pos.addScaledVector(dir, e.speed * dt);
          if (pat === 'arc') {
            pos.y = Math.max(3.5, e.alt * Math.sin(Math.min(1, dist / 140) * Math.PI * 0.5) + 4);
          } else if (pat === 'dive' && dist < 50) {
            pos.y -= 10 * dt;
          }
          e.group.lookAt(0, pos.y, 0);
          if (dist < 14) {
            this._damageShip(e.damage, pos.clone());
            this._destroyEnemy(e, false);
            this.enemies.splice(i, 1);
            continue;
          }
        } else if (pat === 'weave' || pat === 'flank') {
          const dir = toShip.clone().normalize();
          const side = new THREE.Vector3(-dir.z, 0, dir.x);
          const sway = Math.sin(e.age * 2.2 + e.phase) * (pat === 'weave' ? 14 : 9);
          if (dist > e.orbitDist) pos.addScaledVector(dir, e.speed * dt);
          pos.addScaledVector(side, sway * dt + e.orbitDir * 4.5 * dt);
          pos.y = 0.2 + Math.sin(this.time * 2.4 + e.phase) * 0.35;
          e.group.lookAt(0, 0.2, 0);
        } else if (pat === 'broadside' || pat === 'boss') {
          const dir = toShip.clone().normalize();
          const tangent = new THREE.Vector3(-dir.z * e.orbitDir, 0, dir.x * e.orbitDir);
          if (dist > e.orbitDist) pos.addScaledVector(dir, e.speed * dt);
          pos.addScaledVector(tangent, e.speed * 0.72 * dt);
          pos.y = 0.25 + Math.sin(this.time * 1.4 + e.phase) * 0.28;
          e.group.lookAt(pos.x + tangent.x * 10, 0.25, pos.z + tangent.z * 10);
        } else if (pat === 'orbit' || pat === 'strafe' || pat === 'hover' || pat === 'erratic') {
          const dir = toShip.clone().normalize();
          const tangent = new THREE.Vector3(-dir.z * e.orbitDir, 0, dir.x * e.orbitDir);
          if (dist > e.orbitDist) pos.addScaledVector(dir, e.speed * 0.85 * dt);
          pos.addScaledVector(tangent, e.speed * (pat === 'erratic' ? 1.15 : 0.78) * dt);
          pos.y = e.alt + Math.sin(e.age * (pat === 'erratic' ? 4.2 : 1.7) + e.phase) * (pat === 'erratic' ? 5.2 : 2.2);
          e.group.lookAt(0, pos.y, 0);
        }

        // Hostile weapon firing
        if (!e.def.rammer) {
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && dist < 130) {
            e.fireTimer = e.def.fireInterval * (0.85 + Math.random() * 0.35);
            const targetPt = new THREE.Vector3((Math.random() - 0.5) * 6, 4.8 + Math.random() * 3.5, (Math.random() - 0.5) * 28);
            this._spawnEnemyShot(pos.clone(), targetPt, 54);
          }
        }
      }
    }

    _updateTracers(dt) {
      for (let i = this.tracers.length - 1; i >= 0; i--) {
        const tr = this.tracers[i];
        const step = tr.speed * dt;
        tr.mesh.position.addScaledVector(tr.dir, step);
        tr.distLeft -= step;
        if (tr.distLeft <= 0) {
          this.scene.remove(tr.mesh);
          this.tracers.splice(i, 1);
        }
      }
    }

    _updateEnemyShots(dt) {
      for (let i = this.enemyShots.length - 1; i >= 0; i--) {
        const s = this.enemyShots[i];
        s.age += dt;
        s.mesh.position.addScaledVector(s.dir, s.speed * dt);
        if (Math.abs(s.mesh.position.x) < 6.0 && Math.abs(s.mesh.position.z) < 25.0 && s.mesh.position.y < 10.5 && s.mesh.position.y > 0.2) {
          this._damageShip(95 + (this.mode === 'hardcore' ? 35 : 0), s.mesh.position.clone());
          this.scene.remove(s.mesh);
          this.enemyShots.splice(i, 1);
          continue;
        }
        if (s.age > 3.8 || s.mesh.position.y < 0) {
          if (s.mesh.position.y < 0) this._spawnBurst(s.mesh.position, 0xd8eef7, 3, 5, 0.35, true);
          this.scene.remove(s.mesh);
          this.enemyShots.splice(i, 1);
        }
      }
    }

    _updateInterceptors(dt) {
      for (let i = this.interceptors.length - 1; i >= 0; i--) {
        const inter = this.interceptors[i];
        inter.age += dt;
        if (!inter.target || !inter.target.alive) {
          this.scene.remove(inter.mesh);
          this.interceptors.splice(i, 1);
          continue;
        }
        const toT = inter.target.group.position.clone().sub(inter.pos);
        const dist = toT.length();
        const desired = toT.normalize().multiplyScalar(118);
        inter.vel.lerp(desired, Math.min(1, dt * (inter.age < 0.35 ? 2.2 : 9.0)));
        inter.pos.addScaledVector(inter.vel, dt);
        inter.mesh.position.copy(inter.pos);
        inter.mesh.lookAt(inter.pos.clone().add(inter.vel));
        inter.mesh.rotateX(Math.PI / 2);

        inter.trailTick -= dt;
        if (inter.trailTick <= 0) {
          inter.trailTick = 0.03;
          this._spawnBurst(inter.pos, 0xffe0a6, 1, 1.5, 0.45);
        }

        if (dist < 7.5 || inter.age > 4.5) {
          this._destroyEnemy(inter.target, false);
          this._showWarning('THREAT INTERCEPTED!', 2.4);
          this._say('goodShooting');
          this.scene.remove(inter.mesh);
          this.interceptors.splice(i, 1);
        }
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          this.scene.remove(p.mesh);
          this.particles.splice(i, 1);
          continue;
        }
        p.vel.y -= p.grav * dt;
        if (p.grav < 0) p.vel.z += 14 * dt; // funnel smoke drifts realistically aft!
        p.mesh.position.addScaledVector(p.vel, dt);
        const t = p.age / p.life;
        const sz = (p.baseSz || 1.5) * (1 + t * (p.grow || 1.2));
        p.mesh.scale.set(sz, sz, 1);
        p.mat.opacity = Math.max(0, (1 - t) * (p.grav < 0 ? 0.34 : 0.88));
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const w = this.shockwaves[i];
        w.age += dt;
        if (w.age >= w.life) {
          this.scene.remove(w.mesh);
          this.shockwaves.splice(i, 1);
          continue;
        }
        const t = w.age / w.life;
        w.mesh.scale.setScalar(1 + t * w.maxRadius);
        w.mat.opacity = (1 - t) * 0.85;
        w.mesh.lookAt(this.camera.position);
      }
    }

    // ---- HUD SNAPSHOT ----

    _emitHud() {
      if (!this.cb.onHud) return;
      // Project enemy blips for directional radar & edge pointers
      const contacts = [];
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const relX = e.group.position.x;
        const relZ = e.group.position.z;
        const angleToE = Math.atan2(-relX, -relZ);
        const relYaw = this._wrapAngle(angleToE - this.yaw);
        const dist = Math.min(200, Math.hypot(relX, relZ));
        contacts.push({
          relYaw,
          dist,
          supersonic: !!e.def.supersonic,
          boss: !!e.def.boss,
          ufo: e.typeId === 'ufo',
          surface: !!e.def.surface
        });
      }

      const upg = D.getUpgradeStats(this.save.upgrades);
      const hcFactor = this.mode === 'hardcore' ? 0.55 : 1.0;

      this.cb.onHud({
        phase: this.phase,
        mode: this.mode,
        level: this.level,
        levelName: D.CAMPAIGN_LEVELS[this.level - 1].name,
        timeLeft: this.timeLeft,
        shipHp: this.shipHp,
        maxShipHp: this.maxShipHp,
        cond: D.getHealthCondition(this.shipHp, this.maxShipHp),
        dcRate: Math.round(upg.dcRepairPerSec * hcFactor),
        ammo: this.ammo,
        beltCap: this.beltCap,
        reloading: this.reloading,
        reloadPct: this.reloading ? (1 - this.reloadTimer / Math.max(0.1, this.reloadDuration)) : 1,
        heat: this.heat,
        overheated: this.overheated,
        missilesLeft: this.missilesLeft,
        turretId: this.activeTurretId,
        turretCode: D.TURRET_STATIONS[this.activeTurretId].code,
        turretShort: D.TURRET_STATIONS[this.activeTurretId].short,
        score: this.score,
        credits: this.save.credits,
        enemiesDestroyed: this.enemiesDestroyed,
        activeEnemyCount: this.enemies.length,
        hitMarkerTimer: this.hitMarkerTimer,
        hitMarkerKill: this.hitMarkerKill,
        damageFlash: this.damageFlash,
        warning: this.warningTimer > 0 ? this.warningBanner : null,
        escorts: this.escorts.map(e => ({ name: e.name, hp: Math.round(e.hp) })),
        boss: this.activeBoss ? { name: this.activeBoss.def.name, hp: Math.max(0, this.activeBoss.hp), maxHp: this.activeBoss.maxHp } : null,
        zoomed: this.zoomed,
        contacts
      });
    }
  }

  root.SOF_ENGINE = GameEngine;
})(window);
