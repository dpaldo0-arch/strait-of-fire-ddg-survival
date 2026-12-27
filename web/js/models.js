/* STRAIT OF FIRE — DDG Survival
 * Procedural 3D models: fictional guided-missile destroyer (DDG), 6 turrets, first-person .50-cal rig
 * with animated ammo belt & AI loader, DC sailors, escorts, Hormuz coastlines, and all 12 enemy types.
 */
(function (root) {
  'use strict';

  function buildDestroyer(THREE, D) {
    const ship = new THREE.Group();
    const matHull = new THREE.MeshStandardMaterial({ color: 0x8a99a8, roughness: 0.56, metalness: 0.28 });
    const matHullDark = new THREE.MeshStandardMaterial({ color: 0x52606e, roughness: 0.65, metalness: 0.28 });
    const matDeck = new THREE.MeshStandardMaterial({ color: 0x555e68, roughness: 0.82, metalness: 0.12 });
    const matBoot = new THREE.MeshStandardMaterial({ color: 0x8c342b, roughness: 0.72, metalness: 0.1 });
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xdde6f0, roughness: 0.5, metalness: 0.15 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x1e3f54, emissive: 0xffc15c, emissiveIntensity: 0.65, roughness: 0.2, metalness: 0.7 });
    const matHeliLine = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    const matGlowRed = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const matGlowGreen = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const matNavy = new THREE.MeshStandardMaterial({ color: 0x1f3652, roughness: 0.8 });
    const matVest = new THREE.MeshStandardMaterial({ color: 0xe69524, roughness: 0.65 });
    const matSkin = new THREE.MeshStandardMaterial({ color: 0xc99c7c, roughness: 0.7 });
    const matRed = new THREE.MeshStandardMaterial({ color: 0xd6362b, roughness: 0.45 });

    // Lower hull waterline boot
    const boot = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.0, 50), matBoot);
    boot.position.set(0, 0.3, 0);
    ship.add(boot);

    // Main hull body
    const hull = new THREE.Mesh(new THREE.BoxGeometry(10.2, 3.2, 46), matHull);
    hull.position.set(0, 2.3, 1.5);
    hull.castShadow = true;
    hull.receiveShadow = true;
    ship.add(hull);

    // Tapered sharp bow wedge (-Z forward)
    const bowGeo = new THREE.ConeGeometry(7.2, 16, 4);
    bowGeo.rotateY(Math.PI / 4);
    bowGeo.rotateX(-Math.PI / 2);
    bowGeo.scale(1.0, 0.52, 1.0);
    const bow = new THREE.Mesh(bowGeo, matHull);
    bow.position.set(0, 2.45, -28.0);
    ship.add(bow);

    // Weather deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.4, 48), matDeck);
    deck.position.set(0, 3.9, 1.0);
    deck.receiveShadow = true;
    ship.add(deck);

    // VLS Defensive Missile Hatch Cell Deck (forward of bridge)
    const vlsBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.55, 5.2), matHullDark);
    vlsBase.position.set(0, 4.2, -16.8);
    ship.add(vlsBase);
    const vlsHatchMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, emissive: 0xff5a1f, emissiveIntensity: 0.0, roughness: 0.6, metalness: 0.5 });
    const vlsCells = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 4.4), vlsHatchMat);
    vlsCells.position.set(0, 4.5, -16.8);
    ship.add(vlsCells);

    // Forward main naval gun silhouette (decorative turret on forecastle)
    const mainTurretBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 3.0), matHull);
    mainTurretBase.position.set(0, 4.75, -21.8);
    ship.add(mainTurretBase);
    const mainBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.8, 8), matHullDark);
    mainBarrel.rotation.x = Math.PI / 2 - 0.12;
    mainBarrel.position.set(0, 5.05, -25.1);
    ship.add(mainBarrel);

    // Forward superstructure & stealth bridge deckhouse
    const superLow = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3.4, 15.0), matHull);
    superLow.position.set(0, 5.7, -5.0);
    superLow.castShadow = true;
    ship.add(superLow);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(9.4, 2.5, 6.2), matHull);
    bridge.position.set(0, 8.6, -6.2);
    ship.add(bridge);

    // Bridge wrap-around windows
    const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.72, 4.8), matGlass);
    bridgeWin.position.set(0, 9.0, -7.1);
    ship.add(bridgeWin);

    // Bridge wing platforms
    const wingPort = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 3.4), matDeck);
    wingPort.position.set(-5.7, 7.6, -4.0);
    ship.add(wingPort);
    const wingStbd = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 3.4), matDeck);
    wingStbd.position.set(5.7, 7.6, -4.0);
    ship.add(wingStbd);

    // Navigation running lights (Port red, Starboard green)
    const navPort = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), matGlowRed);
    navPort.position.set(-6.8, 8.9, -4.4);
    ship.add(navPort);
    const navStbd = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), matGlowGreen);
    navStbd.position.set(6.8, 8.9, -4.4);
    ship.add(navStbd);

    // Main mast + animated radars & comms domes
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.35, 9.5, 6), matHull);
    mast.position.set(0, 14.2, -3.2);
    ship.add(mast);

    const radarSpinners = [];
    const r1 = new THREE.Group();
    r1.position.set(0, 17.2, -3.2);
    const r1Bar = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 0.45), matWhite);
    r1.add(r1Bar);
    ship.add(r1);
    radarSpinners.push({ obj: r1, speed: 1.9 });

    const r2 = new THREE.Group();
    r2.position.set(0, 19.1, -3.2);
    const r2Bar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 0.35), matWhite);
    r2.add(r2Bar);
    ship.add(r2);
    radarSpinners.push({ obj: r2, speed: -3.2 });

    // Masthead white beacon
    const mastBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    mastBeacon.position.set(0, 19.6, -3.2);
    ship.add(mastBeacon);

    // Satcom radomes
    [-2.1, 2.1].forEach(sx => {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), matWhite);
      dome.position.set(sx, 10.6, -3.8);
      ship.add(dome);
    });

    // Twin angled funnels & aft hangar superstructure
    const funnel1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, 4.4), matHullDark);
    funnel1.position.set(0, 8.6, 2.5);
    funnel1.rotation.x = 0.14;
    ship.add(funnel1);

    const hangar = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.5, 9.0), matHull);
    hangar.position.set(0, 5.75, 9.0);
    ship.add(hangar);

    // Aft Helipad with markings
    const heliPad = new THREE.Mesh(new THREE.RingGeometry(2.9, 3.3, 24), matHeliLine);
    heliPad.rotation.x = -Math.PI / 2;
    heliPad.position.set(0, 4.13, 18.2);
    ship.add(heliPad);

    // Night Searchlights (soft volumetric fading cones)
    const searchlights = [];
    const coneGeo = new THREE.ConeGeometry(5.2, 62, 16, 1, true);
    coneGeo.translate(0, -31, 0);
    coneGeo.rotateX(Math.PI / 2);
    const makeBeamMat = () => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 0.0 }, uColor: { value: new THREE.Color(0xcdeeff) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }',
      fragmentShader: 'uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float along = pow(clamp(vUv.y, 0.0, 1.0), 1.65); float edge = pow(abs(dot(normalize(vN), normalize(vV))), 0.85); gl_FragColor = vec4(uColor, uOpacity * along * edge); }'
    });
    [-5.5, 5.5].forEach((sx, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 9.8, -5.6);
      const bMat = makeBeamMat();
      const beam = new THREE.Mesh(coneGeo, bMat);
      beam.userData.beamMat = bMat;
      pivot.add(beam);
      ship.add(pivot);
      searchlights.push({ pivot, beam, phase: idx * 2.1 });
    });

    // Animated hull-mounted turrets (all 6!)
    const turrets = D.TURRET_STATIONS.map(st => {
      const mount = new THREE.Group();
      mount.position.set(st.pos[0], st.pos[1] - 0.35, st.pos[2]);

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.0, 8), matHullDark);
      pedestal.position.y = -0.35;
      mount.add(pedestal);

      const yawGroup = new THREE.Group();
      yawGroup.rotation.y = st.baseYaw;
      mount.add(yawGroup);

      const shield = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.14), matHull);
      shield.position.set(0, 0.25, -0.35);
      yawGroup.add(shield);

      const pitchGroup = new THREE.Group();
      pitchGroup.position.set(0, 0.25, 0);
      yawGroup.add(pitchGroup);

      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.85), matHullDark);
      pitchGroup.add(receiver);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.75, 8), matHullDark);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.03, -1.2);
      pitchGroup.add(barrel);

      const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd26a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), flashMat);
      flash.position.set(0, 0.03, -2.2);
      pitchGroup.add(flash);

      // Visible AI gunner crewman silhouette behind turret
      const gunner = makeSailor(THREE, matNavy, matVest, matSkin, false);
      gunner.position.set(0, -1.0, 0.65);
      yawGroup.add(gunner);

      ship.add(mount);
      return { station: st, mount, yawGroup, pitchGroup, flash, gunner, cooldown: 0, fireTimer: 0, muzzleFlash: 0 };
    });

    // Visible Damage Control sailors patrolling deck with red extinguishers!
    const dcSailors = [
      { pos: [-2.8, 4.1, -12.0], path: [[-2.8, -13.5], [-2.8, -10.5]], phase: 0.0 },
      { pos: [ 3.0, 4.1,  -2.0], path: [[ 3.2, -11.0], [ 3.2,   8.0]], phase: 1.5 },
      { pos: [-3.2, 4.1,   5.0], path: [[-3.2,  -2.0], [-3.2,  14.0]], phase: 3.1 },
      { pos: [ 1.8, 4.1,  15.0], path: [[-2.0,  15.0], [ 2.2,  19.0]], phase: 4.5 }
    ].map(cfg => {
      const s = makeSailor(THREE, matNavy, matRed, matSkin, true);
      s.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      ship.add(s);
      return { obj: s, cfg, repairedPulse: 0 };
    });

    // Fire / Smoke damage anchor points across deck
    const damageNodes = [
      new THREE.Vector3(-2.6, 4.6, -12.5),
      new THREE.Vector3( 2.8, 5.2,  -8.0),
      new THREE.Vector3(-1.4, 8.2,   1.8),
      new THREE.Vector3( 3.2, 5.0,   9.5),
      new THREE.Vector3(-2.4, 4.8,  15.8),
      new THREE.Vector3( 0.8, 4.6, -18.5)
    ];

    return {
      group: ship,
      vlsHatchMat,
      vlsWorldOffset: new THREE.Vector3(0, 4.7, -16.8),
      radarSpinners,
      searchlights,
      turrets,
      dcSailors,
      damageNodes,
      bridgeWinMat: matGlass,
      navLights: [navPort, navStbd]
    };
  }

  function makeSailor(THREE, matUniform, matVest, matSkin, isDC) {
    const g = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.24), matUniform);
    legs.position.y = 0.36;
    g.add(legs);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.28), matVest);
    torso.position.y = 1.0;
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 6), matSkin);
    head.position.y = 1.48;
    g.add(head);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.20, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.6), isDC ? new THREE.MeshStandardMaterial({ color: 0xcc2222 }) : matUniform);
    helmet.position.y = 1.52;
    g.add(helmet);

    const arms = new THREE.Group();
    arms.position.set(0, 1.18, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), matUniform);
    armL.position.set(-0.31, -0.15, -0.1);
    armL.rotation.x = 0.55;
    arms.add(armL);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.14), matUniform);
    armR.position.set(0.31, -0.15, -0.1);
    armR.rotation.x = 0.55;
    arms.add(armR);
    if (isDC) {
      const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 6), new THREE.MeshStandardMaterial({ color: 0xff2222 }));
      ext.position.set(0.24, -0.16, -0.26);
      arms.add(ext);
    }
    g.add(arms);
    g.userData.arms = arms;
    return g;
  }

  // First-person turret weapon rig attached directly to player camera
  function buildFirstPersonTurret(THREE) {
    const rig = new THREE.Group();

    const matGun = new THREE.MeshStandardMaterial({ color: 0x3b444d, roughness: 0.38, metalness: 0.72 });
    const matBarrel = new THREE.MeshStandardMaterial({ color: 0x465059, roughness: 0.32, metalness: 0.80, emissive: 0xff3000, emissiveIntensity: 0.0 });
    const matShield = new THREE.MeshStandardMaterial({ color: 0x6f7f8f, roughness: 0.58, metalness: 0.38 });
    const matAmmoBox = new THREE.MeshStandardMaterial({ color: 0x5c6e42, roughness: 0.65, metalness: 0.25 });
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xf2c14e, emissive: 0x593d08, emissiveIntensity: 0.35, roughness: 0.22, metalness: 0.88 });
    const matLink = new THREE.MeshStandardMaterial({ color: 0x26282c, roughness: 0.55, metalness: 0.55 });

    const gunBody = new THREE.Group();
    gunBody.position.set(0.0, -0.35, -0.62);
    rig.add(gunBody);

    // Armored gun shield rim (low-profile side wings for wide view!)
    const shieldL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.035), matShield);
    shieldL.position.set(-0.30, -0.10, -0.20);
    shieldL.rotation.y = 0.22;
    gunBody.add(shieldL);
    const shieldR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.035), matShield);
    shieldR.position.set(0.30, -0.10, -0.20);
    shieldR.rotation.y = -0.22;
    gunBody.add(shieldR);

    // Twin heavy .50-caliber receiver & charging handle
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.56), matGun);
    receiver.position.set(0, -0.02, 0.05);
    gunBody.add(receiver);

    const topCover = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.045, 0.34), matGun);
    topCover.position.set(0, 0.08, 0.06);
    gunBody.add(topCover);

    // Charging handle (animates on reload!)
    const chargingHandle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.04), matGun);
    chargingHandle.position.set(0.11, 0.01, 0.08);
    gunBody.add(chargingHandle);

    // Perforated barrel shroud + heavy glowing barrel
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.44, 10), matBarrel);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.01, -0.34);
    gunBody.add(shroud);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.78, 10), matBarrel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.01, -0.76);
    gunBody.add(barrel);

    // Flash suppressor
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.09, 8), matGun);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.01, -1.16);
    gunBody.add(muzzle);

    // Rear spade grips & iron sight ring
    [-0.10, 0.10].forEach(gx => {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.13, 6), matGun);
      grip.position.set(gx, -0.02, 0.36);
      gunBody.add(grip);
    });
    const sightRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.006, 6, 18), matGun);
    sightRing.position.set(0, 0.14, 0.02);
    gunBody.add(sightRing);

    // Side Ammo Can (swaps during reload!)
    const ammoCan = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.28), matAmmoBox);
    ammoCan.position.set(-0.22, -0.10, 0.06);
    gunBody.add(ammoCan);

    // Animated linked brass ammunition belt feeding left-to-right into receiver
    const beltGroup = new THREE.Group();
    const beltLinks = [];
    for (let i = 0; i < 8; i++) {
      const link = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.10, 6), matBrass);
      shell.rotation.x = Math.PI / 2;
      link.add(shell);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.03), matLink);
      link.add(clip);
      beltGroup.add(link);
      beltLinks.push(link);
    }
    gunBody.add(beltGroup);

    // Muzzle flash star bursts
    const flashGroup = new THREE.Group();
    flashGroup.position.set(0, 0.01, -1.24);
    const fMat = new THREE.MeshBasicMaterial({ color: 0xffe48f, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const fCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), fMat);
    const fSpike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), fMat);
    fSpike.rotation.x = -Math.PI / 2;
    fSpike.position.z = -0.18;
    flashGroup.add(fCore, fSpike);
    flashGroup.visible = false;
    gunBody.add(flashGroup);

    // Visible AI Ammunition Loader sailor stationed to the player's lower-left side!
    const loader = makeSailor(
      THREE,
      new THREE.MeshStandardMaterial({ color: 0x2a4b6e, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0xf2a32e, roughness: 0.58 }),
      new THREE.MeshStandardMaterial({ color: 0xd4a686, roughness: 0.65 }),
      false
    );
    loader.scale.setScalar(0.42);
    loader.position.set(-0.78, -0.94, -1.25);
    loader.rotation.y = 0.85;
    // Fresh ammo box carried by loader during reloads
    const spareCan = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.42), matAmmoBox);
    spareCan.position.set(0.0, 0.98, -0.36);
    spareCan.visible = false;
    loader.add(spareCan);
    rig.add(loader);

    return {
      rig, gunBody, barrelMat: matBarrel, chargingHandle, ammoCan, beltLinks, flashGroup, loader, spareCan
    };
  }

  function buildEscorts(THREE) {
    const escorts = [];
    const offsets = [
      { pos: [-56, 0, -34], name: 'ESCORT ALPHA' },
      { pos: [ 62, 0,  18], name: 'ESCORT BRAVO' }
    ];
    offsets.forEach(cfg => {
      const g = new THREE.Group();
      const hullMat = new THREE.MeshStandardMaterial({ color: 0x65727d, roughness: 0.65, metalness: 0.3 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x38424b, roughness: 0.7 });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.0, 32), hullMat);
      hull.position.y = 1.3;
      g.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(5.1, 11, 4), hullMat);
      bow.rotation.y = Math.PI / 4;
      bow.rotation.x = -Math.PI / 2;
      bow.scale.y = 0.5;
      bow.position.set(0, 1.4, -21.0);
      g.add(bow);
      const superS = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.4, 11), hullMat);
      superS.position.set(0, 4.4, -3.5);
      g.add(superS);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.85, 6.2, 5), darkMat);
      mast.position.set(0, 8.8, -2.5);
      g.add(mast);
      const rad = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 0.35), new THREE.MeshStandardMaterial({ color: 0xd8e0e8 }));
      rad.position.set(0, 11.4, -2.5);
      g.add(rad);
      const wake = new THREE.Mesh(new THREE.PlaneGeometry(11, 42), new THREE.MeshBasicMaterial({ color: 0xd8edf7, transparent: true, opacity: 0.32, depthWrite: false }));
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(0, 0.2, 34);
      g.add(wake);

      g.position.set(cfg.pos[0], 0, cfg.pos[2]);
      escorts.push({ name: cfg.name, group: g, basePos: cfg.pos.slice(), radar: rad, hp: 100, maxHp: 100, smokeTimer: 0 });
    });
    return escorts;
  }

  function buildCoastlines(THREE) {
    const coastGroup = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b5a4a, roughness: 0.96, metalness: 0.05, flatShading: true });
    const ridges = [];
    // Port & Starboard Strait of Hormuz mountain walls that loop endlessly
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 14; i++) {
        const w = 55 + Math.random() * 50;
        const h = 24 + Math.random() * 58;
        const geo = new THREE.ConeGeometry(w, h, 7);
        const mesh = new THREE.Mesh(geo, rockMat);
        const x = side * (168 + Math.random() * 75);
        const z = -340 + i * 54 + (Math.random() - 0.5) * 20;
        mesh.position.set(x, h * 0.42 - 4, z);
        mesh.scale.set(1.25, 1.0, 1.55);
        mesh.rotation.y = Math.random() * Math.PI;
        coastGroup.add(mesh);
        ridges.push(mesh);
      }
    }
    return { group: coastGroup, ridges };
  }

  // Build any of the 12 fictional enemy unit 3D meshes
  function buildEnemyMesh(THREE, typeId, D) {
    const def = D.ENEMY_TYPES[typeId];
    const g = new THREE.Group();
    const baseColor = new THREE.Color(def.color);
    const matMain = new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.62, metalness: 0.35 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.72, metalness: 0.4 });
    const matBeacon = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const matFlame = new THREE.MeshBasicMaterial({ color: 0xff8c2b, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    let spinParts = [];

    if (typeId === 'pirate_boat') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 5.4), matMain);
      hull.position.y = 0.5;
      g.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.48, 2.4, 4), matMain);
      bow.rotation.y = Math.PI / 4;
      bow.rotation.x = -Math.PI / 2;
      bow.position.set(0, 0.5, -3.9);
      g.add(bow);
      const crew = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 1.1, 6), matDark);
      crew.position.set(0, 1.3, 0.8);
      g.add(crew);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.8), matBeacon);
      flag.position.set(0.4, 1.9, 1.8);
      g.add(flag);
    } else if (typeId === 'fast_attack') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.2, 7.2), matMain);
      hull.position.y = 0.65;
      g.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.4, 4), matMain);
      bow.rotation.y = Math.PI / 4;
      bow.rotation.x = -Math.PI / 2;
      bow.scale.y = 0.55;
      bow.position.set(0, 0.7, -5.2);
      g.add(bow);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 2.6), matDark);
      cabin.position.set(0, 1.75, 0.3);
      g.add(cabin);
      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), matBeacon);
      strobe.position.set(0, 2.55, 0.3);
      g.add(strobe);
    } else if (typeId === 'armored_gunboat') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.9, 12.2), matMain);
      hull.position.y = 0.95;
      g.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(3.1, 4.4, 4), matMain);
      bow.rotation.y = Math.PI / 4;
      bow.rotation.x = -Math.PI / 2;
      bow.scale.y = 0.55;
      bow.position.set(0, 1.0, -8.2);
      g.add(bow);
      const deckhouse = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.0, 4.8), matDark);
      deckhouse.position.set(0, 2.75, 0.8);
      g.add(deckhouse);
      const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 8), matDark);
      gun.rotation.x = Math.PI / 2;
      gun.position.set(0, 2.2, -4.8);
      g.add(gun);
      const rad = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 0.25), matBeacon);
      rad.position.set(0, 4.5, 0.8);
      g.add(rad);
      spinParts.push({ obj: rad, axis: 'y', speed: 4.5 });
    } else if (typeId === 'usv') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 6.2), matDark);
      hull.position.y = 0.35;
      g.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.2, 4), matDark);
      bow.rotation.y = Math.PI / 4;
      bow.rotation.x = -Math.PI / 2;
      bow.scale.y = 0.4;
      bow.position.set(0, 0.38, -4.7);
      g.add(bow);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), matBeacon);
      eye.position.set(0, 0.9, -1.6);
      g.add(eye);
    } else if (typeId === 'small_drone') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.1), matMain);
      g.add(body);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), matBeacon);
      led.position.y = -0.25;
      g.add(led);
      [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].forEach(([rx, rz]) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 1.6), matDark);
        arm.position.set(rx * 0.5, 0.05, rz * 0.5);
        arm.rotation.y = Math.atan2(rx, rz);
        g.add(arm);
        const prop = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.05, 0.16), matDark);
        prop.position.set(rx, 0.22, rz);
        g.add(prop);
        spinParts.push({ obj: prop, axis: 'y', speed: 22 });
      });
    } else if (typeId === 'large_drone') {
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 5.2, 8), matMain);
      fuse.rotation.x = Math.PI / 2;
      g.add(fuse);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.18, 1.6), matMain);
      wing.position.z = 0.2;
      g.add(wing);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.9), matDark);
      tail.position.set(0, 0.35, 2.3);
      g.add(tail);
      const thr = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.8, 8), matFlame);
      thr.rotation.x = Math.PI / 2;
      thr.position.z = 3.2;
      g.add(thr);
    } else if (typeId === 'kamikaze_drone') {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(2.5, 4.4, 3), matMain);
      wing.rotation.x = -Math.PI / 2;
      wing.scale.y = 0.24;
      g.add(wing);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), matBeacon);
      nose.position.z = -2.0;
      g.add(nose);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.9, 6), matFlame);
      tail.rotation.x = Math.PI / 2;
      tail.position.z = 2.6;
      g.add(tail);
    } else if (typeId === 'helicopter') {
      const fuse = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 6.2), matMain);
      g.add(fuse);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 1.8), new THREE.MeshStandardMaterial({ color: 0x0b1d28, emissive: 0xff5a26, emissiveIntensity: 0.45 }));
      glass.position.set(0, 0.15, -3.2);
      g.add(glass);
      const stub = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 1.1), matDark);
      stub.position.set(0, -0.35, -0.3);
      g.add(stub);
      const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 6.2), matMain);
      tailBoom.position.set(0, 0.35, 5.4);
      g.add(tailBoom);
      const rotor = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.12, 0.55), matDark);
      rotor.position.set(0, 1.75, 0);
      g.add(rotor);
      spinParts.push({ obj: rotor, axis: 'y', speed: 24 });
      const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.25), matDark);
      tailRotor.position.set(0.55, 0.85, 8.2);
      g.add(tailRotor);
      spinParts.push({ obj: tailRotor, axis: 'x', speed: 28 });
    } else if (typeId === 'rocket') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.4, 8), matMain);
      body.rotation.x = Math.PI / 2;
      g.add(body);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.1, 8), matBeacon);
      nose.rotation.x = -Math.PI / 2;
      nose.position.z = -2.7;
      g.add(nose);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 8), matFlame);
      flame.rotation.x = Math.PI / 2;
      flame.position.z = 3.5;
      g.add(flame);
    } else if (typeId === 'supersonic_missile') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 6.6, 10), new THREE.MeshStandardMaterial({ color: 0xe6eaf0, metalness: 0.7, roughness: 0.3 }));
      body.rotation.x = Math.PI / 2;
      g.add(body);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 10), matBeacon);
      nose.rotation.x = -Math.PI / 2;
      nose.position.z = -4.2;
      g.add(nose);
      const fins = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.6), matDark);
      fins.position.z = 1.9;
      g.add(fins);
      const burner = new THREE.Mesh(new THREE.ConeGeometry(0.72, 6.5, 10), new THREE.MeshBasicMaterial({ color: 0x6ce5ff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending }));
      burner.rotation.x = Math.PI / 2;
      burner.position.z = 6.2;
      g.add(burner);
    } else if (typeId === 'ufo') {
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.4, 1.35, 16), new THREE.MeshStandardMaterial({ color: 0x8ea0ad, metalness: 0.92, roughness: 0.18 }));
      g.add(saucer);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.0, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x163840, emissive: 0x24f5df, emissiveIntensity: 0.75, roughness: 0.1 }));
      dome.position.y = 0.55;
      g.add(dome);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.28, 8, 22), new THREE.MeshBasicMaterial({ color: 0x27f5de }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.35;
      g.add(ring);
      spinParts.push({ obj: ring, axis: 'z', speed: 8.0 });
    } else if (typeId === 'boss_vessel') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.2, 34), matMain);
      hull.position.y = 2.0;
      g.add(hull);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(6.8, 12, 4), matMain);
      bow.rotation.y = Math.PI / 4;
      bow.rotation.x = -Math.PI / 2;
      bow.scale.y = 0.55;
      bow.position.set(0, 2.2, -22.5);
      g.add(bow);
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(7.8, 4.5, 13), matDark);
      s1.position.set(0, 6.2, -3.0);
      g.add(s1);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.8, 6.5), matMain);
      s2.position.set(0, 9.6, -4.5);
      g.add(s2);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.9, 5.2), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
      eyes.position.set(0, 10.1, -5.0);
      g.add(eyes);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.0, 8.0, 6), matDark);
      mast.position.set(0, 14.5, -3.2);
      g.add(mast);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.5, 0.5), matBeacon);
      bar.position.set(0, 17.8, -3.2);
      g.add(bar);
      spinParts.push({ obj: bar, axis: 'y', speed: 3.0 });
      [-11.5, 10.5].forEach(tz => {
        const tur = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 3.8), matDark);
        tur.position.set(0, 4.8, tz);
        g.add(tur);
      });
    }

    // Floating enemy wake for surface vessels
    if (def.surface) {
      const wScale = typeId === 'boss_vessel' ? 2.6 : (typeId === 'armored_gunboat' ? 1.4 : 0.85);
      const wake = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2 * wScale, 11 * wScale),
        new THREE.MeshBasicMaterial({ color: 0xd8eef7, transparent: true, opacity: 0.42, depthWrite: false })
      );
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(0, 0.25, 6.5 * wScale);
      g.add(wake);
    }

    g.scale.setScalar(def.scale || 1.0);
    return { group: g, spinParts, matMain };
  }

  root.SOF_MODELS = { buildDestroyer, buildFirstPersonTurret, buildEscorts, buildCoastlines, buildEnemyMesh };
})(window);
