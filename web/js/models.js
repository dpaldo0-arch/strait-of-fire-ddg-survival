/* STRAIT OF FIRE — DDG Survival
 * World of Warships–inspired procedural 3D naval models using weathered PBR textures:
 * Sculpted flared DDG-94 destroyer hull, stanchion railings, life rafts, Mk-41 VLS cells,
 * detailed M2HB-style first-person turret with perforated jacket, copper-tipped brass belt,
 * holographic reflex sight, proportional loader crewman, stratified desert coastlines,
 * flared escort frigates, and upgraded realistic silhouettes for all 12 enemy units.
 */
(function (root) {
  'use strict';

  function makeHullShape(THREE, halfLen, halfBeam, sternHalfBeam) {
    // Ship lies in XZ plane: shape X = beam, shape Y = -Z (so bow points -Z after rotateX(-PI/2))
    const s = new THREE.Shape();
    s.moveTo(0, halfLen); // sharp bow tip
    s.quadraticCurveTo(halfBeam * 0.58, halfLen * 0.58, halfBeam, halfLen * 0.08);
    s.lineTo(halfBeam * 0.98, -halfLen * 0.52);
    s.quadraticCurveTo(halfBeam * 0.92, -halfLen * 0.85, sternHalfBeam, -halfLen);
    s.lineTo(-sternHalfBeam, -halfLen);
    s.quadraticCurveTo(-halfBeam * 0.92, -halfLen * 0.85, -halfBeam * 0.98, -halfLen * 0.52);
    s.lineTo(-halfBeam, halfLen * 0.08);
    s.quadraticCurveTo(-halfBeam * 0.58, halfLen * 0.58, 0, halfLen);
    return s;
  }

  function makeExtrudedHull(THREE, halfLen, halfBeam, sternBeam, height, mat, bevel) {
    const geo = new THREE.ExtrudeGeometry(makeHullShape(THREE, halfLen, halfBeam, sternBeam), {
      depth: height,
      bevelEnabled: !!bevel,
      bevelThickness: bevel ? 0.16 : 0,
      bevelSize: bevel ? 0.14 : 0,
      bevelSegments: bevel ? 2 : 0,
      curveSegments: 14
    });
    geo.rotateX(-Math.PI / 2);
    // Normalize UVs cleanly so welded plate seams wrap horizontally along hull sides!
    const uv = geo.attributes.uv;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      const y = pos.getY(i);
      const x = pos.getX(i);
      uv.setXY(i, (z + halfLen) / (halfLen * 2) * 1.6 + Math.abs(x) * 0.02, y / Math.max(1, height));
    }
    uv.needsUpdate = true;
    return new THREE.Mesh(geo, mat);
  }

  function makeRealisticSailor(THREE, matUniform, matVest, matSkin, matHelmet, isDC) {
    const g = new THREE.Group();
    // Rounded tapered legs
    [-0.12, 0.12].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.085, 0.78, 8), matUniform);
      leg.position.set(lx, 0.39, 0);
      g.add(leg);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.24), new THREE.MeshStandardMaterial({ color: 0x1a1e22, roughness: 0.85 }));
      boot.position.set(lx, 0.05, -0.04);
      g.add(boot);
    });
    // Tapered athletic torso + collar floatation vest
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.64, 10), matUniform);
    torso.scale.set(1.12, 1.0, 0.74);
    torso.position.y = 1.04;
    g.add(torso);

    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.255, 0.50, 12), matVest);
    vest.scale.set(1.18, 1.0, 0.90);
    vest.position.y = 1.06;
    g.add(vest);
    // Vest shoulder straps
    [-0.15, 0.15].forEach(sx => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.54, 0.28), new THREE.MeshStandardMaterial({ color: 0x1f252b, roughness: 0.7 }));
      strap.position.set(sx, 1.08, 0);
      g.add(strap);
    });

    // Neck + sculpted head + PASGT Kevlar helmet + goggles
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 8), matSkin);
    neck.position.y = 1.40;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), matSkin);
    head.scale.set(0.95, 1.08, 1.0);
    head.position.y = 1.54;
    g.add(head);
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.178, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.62),
      matHelmet
    );
    helmet.position.set(0, 1.56, 0.015);
    helmet.rotation.x = -0.14;
    g.add(helmet);
    // Goggles band on helmet front
    const goggle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.08), new THREE.MeshStandardMaterial({ color: 0x12181f, roughness: 0.2, metalness: 0.8 }));
    goggle.position.set(0, 1.60, -0.145);
    g.add(goggle);

    // Sculpted shoulders & articulated arms with dark tactical gloves
    const arms = new THREE.Group();
    arms.position.set(0, 1.24, 0);
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.78 });
    [-0.29, 0.29].forEach(ax => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), matUniform);
      sh.position.set(ax, 0, 0);
      arms.add(sh);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.064, 0.44, 8), matUniform);
      sleeve.position.set(ax * 0.96, -0.16, -0.14);
      sleeve.rotation.x = 0.78;
      arms.add(sleeve);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), gloveMat);
      glove.position.set(ax * 0.9, -0.30, -0.32);
      arms.add(glove);
    });
    if (isDC) {
      const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.46, 10), new THREE.MeshStandardMaterial({ color: 0xd92820, roughness: 0.35, metalness: 0.3 }));
      ext.position.set(0.24, -0.22, -0.36);
      arms.add(ext);
    }
    g.add(arms);
    g.userData.arms = arms;
    return g;
  }

  function buildDestroyer(THREE, D, texLib) {
    const ship = new THREE.Group();

    // Realistic PBR naval materials (receive sky reflections from scene.environment!)
    const matHull = new THREE.MeshStandardMaterial({
      color: 0xbac7d4, map: texLib.hull.map, bumpMap: texLib.hull.bumpMap, bumpScale: 0.06,
      roughness: 0.60, metalness: 0.38
    });
    const matSuper = new THREE.MeshStandardMaterial({
      color: 0xc2cfd9, map: texLib.hull.map, bumpMap: texLib.hull.bumpMap, bumpScale: 0.04,
      roughness: 0.56, metalness: 0.32
    });
    const matHullDark = new THREE.MeshStandardMaterial({
      color: 0x45515c, map: texLib.gunmetal.map, roughness: 0.62, metalness: 0.48
    });
    const matDeck = new THREE.MeshStandardMaterial({
      color: 0xcfd6dc, map: texLib.deck.map, bumpMap: texLib.deck.bumpMap, bumpScale: 0.04,
      roughness: 0.88, metalness: 0.14
    });
    const matBoot = new THREE.MeshStandardMaterial({ color: 0x6f2620, roughness: 0.72, metalness: 0.15 });
    const matWhite = new THREE.MeshStandardMaterial({ color: 0xe3eaf0, roughness: 0.48, metalness: 0.18 });
    const matSoot = new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.92, metalness: 0.15 });
    const matGlass = new THREE.MeshStandardMaterial({
      color: 0x102a38, emissive: 0xffbf5e, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.92
    });
    const matVLS = new THREE.MeshStandardMaterial({
      map: texLib.vls, emissive: 0xff5a1f, emissiveIntensity: 0.0, roughness: 0.62, metalness: 0.48
    });
    const matHeli = new THREE.MeshStandardMaterial({ map: texLib.helipad, roughness: 0.86, metalness: 0.12 });
    const matRail = new THREE.MeshStandardMaterial({ color: 0x9aa8b5, roughness: 0.5, metalness: 0.65 });
    const matGlowRed = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const matGlowGreen = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const matNavy = new THREE.MeshStandardMaterial({ color: 0x22384f, roughness: 0.78 });
    const matVest = new THREE.MeshStandardMaterial({ color: 0xd98c1e, roughness: 0.64 });
    const matDCVest = new THREE.MeshStandardMaterial({ color: 0xc92a22, roughness: 0.58 });
    const matSkin = new THREE.MeshStandardMaterial({ color: 0xc89b7a, roughness: 0.68 });
    const matHelm = new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.55, metalness: 0.25 });

    // 1. Sculpted Flared Warship Hull + Anti-Fouling Boot-Topping
    const boot = makeExtrudedHull(THREE, 33.0, 5.1, 3.8, 1.5, matBoot, false);
    boot.position.set(0, -0.35, 0);
    ship.add(boot);

    const hull = makeExtrudedHull(THREE, 34.5, 5.35, 4.1, 3.15, matHull, true);
    hull.position.set(0, 1.0, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    ship.add(hull);

    // Raised forecastle bulwark / wave breaker ahead of bridge
    const deck = makeExtrudedHull(THREE, 34.2, 5.25, 4.05, 0.22, matDeck, false);
    deck.position.set(0, 4.15, 0);
    deck.receiveShadow = true;
    ship.add(deck);

    // Low-vis painted DDG-94 bow pennant decals flush against BOTH flared flanks!
    const decalMat = new THREE.MeshBasicMaterial({ map: texLib.hullNum, transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide });
    [-1, 1].forEach(side => {
      const dec = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.0), decalMat);
      dec.position.set(side * 2.48, 2.62, -23.6);
      dec.rotation.y = side * (Math.PI / 2 - 0.36);
      ship.add(dec);
    });

    // Anchor hawsepipes & deck bollards
    [-2.5, 2.5].forEach(ax => {
      const anc = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.35), matHullDark);
      anc.position.set(ax, 2.8, -28.0);
      ship.add(anc);
    });

    // Deck perimeter stanchion railings (kept aft of bow turret arcs for clean sightlines!)
    [-4.85, 4.85].forEach(rx => {
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 33), matRail);
      topRail.position.set(rx, 4.92, 4.5);
      ship.add(topRail);
      for (let z = -12; z <= 20; z += 4.5) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), matRail);
        post.position.set(rx, 4.54, z);
        ship.add(post);
      }
    });

    // 2. Forward Mk-41 VLS Defensive Missile Deck (32-cell hatch grid!)
    const vlsFrame = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.52, 6.2), matHullDark);
    vlsFrame.position.set(0, 4.48, -16.8);
    ship.add(vlsFrame);
    const vlsCells = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.14, 5.5), matVLS);
    vlsCells.position.set(0, 4.76, -16.8);
    ship.add(vlsCells);

    // 3. Detailed Forward 5-inch Stealth Naval Gun Turret
    const gunBase = new THREE.Group();
    gunBase.position.set(0, 4.4, -23.0);
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.85, 1.65, 6), matSuper);
    cupola.rotation.y = Math.PI / 6;
    cupola.position.y = 0.85;
    gunBase.add(cupola);
    const barrel5 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 5.4, 10), matHullDark);
    barrel5.rotation.x = Math.PI / 2 - 0.11;
    barrel5.position.set(0, 1.08, -3.5);
    gunBase.add(barrel5);
    const mBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.45, 10), matSoot);
    mBrake.rotation.x = Math.PI / 2 - 0.11;
    mBrake.position.set(0, 1.38, -6.15);
    gunBase.add(mBrake);
    ship.add(gunBase);

    // 4. Multi-Tiered Stealth Superstructure, Bridge, SPY Arrays & Life Rafts
    const deckhouse1 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.8, 16.5), matSuper);
    deckhouse1.position.set(0, 5.65, -4.5);
    ship.add(deckhouse1);

    // Sloped AEGIS-inspired radar faces around lower bridge deckhouse
    const spyMat = new THREE.MeshStandardMaterial({ color: 0x5c6873, roughness: 0.48, metalness: 0.42 });
    [[-3.9, -9.8, -0.55], [3.9, -9.8, 0.55]].forEach(([sx, sz, ry]) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 0.25), spyMat);
      panel.position.set(sx, 6.2, sz);
      panel.rotation.y = ry;
      ship.add(panel);
    });

    // Armored Bridge Deck & Wrap-around Windows
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.4, 6.8), matSuper);
    bridge.position.set(0, 8.2, -6.0);
    ship.add(bridge);
    const bridgeCap = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.42, 7.2), matHullDark);
    bridgeCap.position.set(0, 9.55, -6.0);
    ship.add(bridgeCap);

    // Recessed window panes with vertical mullions
    const winStrip = new THREE.Mesh(new THREE.BoxGeometry(9.75, 0.72, 4.9), matGlass);
    winStrip.position.set(0, 8.65, -7.05);
    ship.add(winStrip);
    [-3.2, -1.6, 0, 1.6, 3.2].forEach(mx => {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.2), matHullDark);
      mul.position.set(mx, 8.65, -9.45);
      ship.add(mul);
    });

    // Bridge Wing Platforms
    [-5.8, 5.8].forEach(wx => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.36, 3.6), matDeck);
      wing.position.set(wx, 7.4, -4.0);
      ship.add(wing);
    });

    // White cylindrical inflatable life-raft canisters along superstructure flanks
    [-4.65, 4.65].forEach(lx => {
      for (let i = 0; i < 3; i++) {
        const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 10), matWhite);
        raft.rotation.x = Math.PI / 2;
        raft.position.set(lx, 5.4, -0.5 + i * 1.45);
        ship.add(raft);
      }
    });

    // Navigation running lights
    const navPort = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), matGlowRed);
    navPort.position.set(-7.0, 8.5, -4.4);
    ship.add(navPort);
    const navStbd = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), matGlowGreen);
    navStbd.position.set(7.0, 8.5, -4.4);
    ship.add(navStbd);

    // 5. Sculpted Lattice Mast, Yardarms, Satcom Radomes & Spinning Radars
    const mastBase = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 1.48, 10.6, 6), matSuper);
    mastBase.position.set(0, 14.4, -3.4);
    ship.add(mastBase);
    // Horizontal cross yardarms & diagonal bracing
    const yard = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.24, 0.24), matHullDark);
    yard.position.set(0, 15.8, -3.4);
    ship.add(yard);
    const yardTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 0.18), matHullDark);
    yardTop.position.set(0, 18.2, -3.4);
    ship.add(yardTop);
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 4.8, 5), matHullDark);
    whip.position.set(-3.2, 18.2, -3.4);
    ship.add(whip);
    const whip2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 4.2, 5), matHullDark);
    whip2.position.set(3.2, 17.9, -3.4);
    ship.add(whip2);

    const radarSpinners = [];
    const r1 = new THREE.Group();
    r1.position.set(0, 17.2, -3.4);
    r1.add(new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.58, 0.42), matWhite));
    ship.add(r1);
    radarSpinners.push({ obj: r1, speed: 1.9 });

    const r2 = new THREE.Group();
    r2.position.set(0, 19.6, -3.4);
    r2.add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 0.30), matWhite));
    ship.add(r2);
    radarSpinners.push({ obj: r2, speed: -3.2 });

    const mastBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffeef0 }));
    mastBeacon.position.set(0, 20.1, -3.4);
    ship.add(mastBeacon);

    // Satcom radomes
    [-2.2, 2.2].forEach(sx => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.8, 8), matHullDark);
      ped.position.set(sx, 10.0, -3.8);
      ship.add(ped);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.86, 14, 10), matWhite);
      dome.position.set(sx, 10.85, -3.8);
      ship.add(dome);
    });

    // 6. Dual Canted Smokestacks with Soot Caps + Aft Twin Hangar & Flight Deck
    const funnelOffsets = [];
    [2.1, 9.2].forEach((fz, idx) => {
      const stack = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.8, 3.8), matSuper);
      stack.position.set(0, 8.3 - idx * 0.4, fz);
      stack.rotation.x = 0.16;
      ship.add(stack);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.72, 3.92), matSoot);
      cap.position.set(0, 10.15 - idx * 0.4, fz + 0.28);
      cap.rotation.x = 0.16;
      ship.add(cap);
      funnelOffsets.push(new THREE.Vector3(0, 10.6 - idx * 0.4, fz + 0.35));
    });

    const hangar = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.8, 10.2), matSuper);
    hangar.position.set(0, 6.0, 9.6);
    ship.add(hangar);
    // Twin dark recessed helo hangar bay doors
    [-2.0, 2.0].forEach(hx => {
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.9, 0.25), matSoot);
      door.position.set(hx, 5.55, 14.72);
      ship.add(door);
    });

    // Textured Flight Deck Helipad
    const heliPad = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 11.4), matHeli);
    heliPad.rotation.x = -Math.PI / 2;
    heliPad.position.set(0, 4.39, 20.8);
    ship.add(heliPad);

    // 7. Soft Volumetric Fading Night Searchlights
    const searchlights = [];
    const coneGeo = new THREE.ConeGeometry(5.2, 64, 18, 1, true);
    coneGeo.translate(0, -32, 0);
    coneGeo.rotateX(Math.PI / 2);
    const makeBeamMat = () => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 0.0 }, uColor: { value: new THREE.Color(0xccecff) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 wp=modelMatrix*vec4(position,1.0); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-wp.xyz); gl_Position=projectionMatrix*viewMatrix*wp; }',
      fragmentShader: 'uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float along = pow(clamp(vUv.y, 0.0, 1.0), 1.8); float edge = pow(abs(dot(normalize(vN), normalize(vV))), 0.9); gl_FragColor = vec4(uColor, uOpacity * along * edge); }'
    });
    [-5.7, 5.7].forEach((sx, idx) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 9.6, -5.6);
      const bMat = makeBeamMat();
      const beam = new THREE.Mesh(coneGeo, bMat);
      beam.userData.beamMat = bMat;
      pivot.add(beam);
      ship.add(pivot);
      searchlights.push({ pivot, beam, phase: idx * 2.1 });
    });

    // 8. Six Hull-Mounted .50-Caliber Turret Stations (with realistic naval gunners)
    const turrets = D.TURRET_STATIONS.map(st => {
      const mount = new THREE.Group();
      mount.position.set(st.pos[0], st.pos[1] - 0.35, st.pos[2]);

      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.1, 10), matHullDark);
      pedestal.position.y = -0.35;
      mount.add(pedestal);

      const yawGroup = new THREE.Group();
      yawGroup.rotation.y = st.baseYaw;
      mount.add(yawGroup);

      const shield = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.84, 0.12), matSuper);
      shield.position.set(0, 0.24, -0.35);
      yawGroup.add(shield);

      const pitchGroup = new THREE.Group();
      pitchGroup.position.set(0, 0.25, 0);
      yawGroup.add(pitchGroup);

      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.88), matHullDark);
      pitchGroup.add(receiver);

      const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.65, 10), new THREE.MeshStandardMaterial({ map: texLib.perf.map, bumpMap: texLib.perf.bumpMap, roughness: 0.45, metalness: 0.72 }));
      jacket.rotation.x = Math.PI / 2;
      jacket.position.set(0, 0.03, -0.78);
      pitchGroup.add(jacket);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 1.35, 8), matSoot);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.03, -1.45);
      pitchGroup.add(barrel);

      const flashMat = new THREE.SpriteMaterial({ map: texLib.puffFlash, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const flash = new THREE.Sprite(flashMat);
      flash.scale.setScalar(1.85);
      flash.position.set(0, 0.03, -2.2);
      pitchGroup.add(flash);

      const gunner = makeRealisticSailor(THREE, matNavy, matVest, matSkin, matHelm, false);
      gunner.position.set(0, -1.0, 0.72);
      yawGroup.add(gunner);

      ship.add(mount);
      return { station: st, mount, yawGroup, pitchGroup, flash, gunner, cooldown: 0, muzzleFlash: 0 };
    });

    // 9. Realistic Damage Control Sailors patrolling deck with red extinguishers
    const dcSailors = [
      { pos: [-2.8, 4.35, -12.0], path: [[-2.8, -14.0], [-2.8, -10.0]], phase: 0.0 },
      { pos: [ 3.2, 4.35,  -2.0], path: [[ 3.4, -11.0], [ 3.4,   7.5]], phase: 1.5 },
      { pos: [-3.4, 4.35,   5.0], path: [[-3.4,  -2.0], [-3.4,  13.5]], phase: 3.1 },
      { pos: [ 1.6, 4.35,  17.0], path: [[-2.2,  16.5], [ 2.2,  21.5]], phase: 4.5 }
    ].map(cfg => {
      const s = makeRealisticSailor(THREE, matNavy, matDCVest, matSkin, new THREE.MeshStandardMaterial({ color: 0xb8201b, roughness: 0.42 }), true);
      s.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      ship.add(s);
      return { obj: s, cfg };
    });

    const damageNodes = [
      new THREE.Vector3(-2.6, 4.9, -12.5),
      new THREE.Vector3( 2.8, 5.4,  -8.0),
      new THREE.Vector3(-1.4, 8.6,   1.8),
      new THREE.Vector3( 3.2, 5.3,   9.5),
      new THREE.Vector3(-2.4, 5.0,  16.0),
      new THREE.Vector3( 0.8, 4.8, -18.5)
    ];

    return {
      group: ship,
      vlsHatchMat: matVLS,
      vlsWorldOffset: new THREE.Vector3(0, 4.9, -19.4),
      funnelOffsets,
      radarSpinners,
      searchlights,
      turrets,
      dcSailors,
      damageNodes,
      bridgeWinMat: matGlass,
      navLights: [navPort, navStbd]
    };
  }

  // World of Warships–quality close-up First-Person M2HB .50-caliber naval turret rig
  function buildFirstPersonTurret(THREE, texLib) {
    const rig = new THREE.Group();

    const matGun = new THREE.MeshStandardMaterial({
      color: 0x454e57, map: texLib.gunmetal.map, bumpMap: texLib.gunmetal.bumpMap, bumpScale: 0.025,
      roughness: 0.34, metalness: 0.82
    });
    const matPerf = new THREE.MeshStandardMaterial({
      color: 0x56606b, map: texLib.perf.map, bumpMap: texLib.perf.bumpMap, bumpScale: 0.04,
      roughness: 0.32, metalness: 0.84, emissive: 0xff3200, emissiveIntensity: 0.0
    });
    const matBarrel = new THREE.MeshStandardMaterial({
      color: 0x3b424a, roughness: 0.28, metalness: 0.88, emissive: 0xff3800, emissiveIntensity: 0.0
    });
    const matShield = new THREE.MeshStandardMaterial({
      color: 0x8d9cab, map: texLib.hull.map, bumpMap: texLib.hull.bumpMap, bumpScale: 0.03,
      roughness: 0.54, metalness: 0.44
    });
    const matAmmoBox = new THREE.MeshStandardMaterial({ color: 0x4f5f3b, map: texLib.gunmetal.map, roughness: 0.68, metalness: 0.32 });
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xe6b84c, roughness: 0.20, metalness: 0.94 });
    const matCopper = new THREE.MeshStandardMaterial({ color: 0xc9763c, roughness: 0.26, metalness: 0.92 });
    const matLink = new THREE.MeshStandardMaterial({ color: 0x202328, roughness: 0.55, metalness: 0.72 });

    const gunBody = new THREE.Group();
    gunBody.position.set(0.0, -0.35, -0.60);
    rig.add(gunBody);

    // Chamfered low-profile naval gun shield wings (wide unobstructed horizon!)
    [-1, 1].forEach(side => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.035), matShield);
      wing.position.set(side * 0.31, -0.11, -0.18);
      wing.rotation.y = -side * 0.28;
      wing.rotation.z = side * 0.06;
      gunBody.add(wing);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.06), matGun);
      lip.position.set(side * 0.31, -0.04, -0.16);
      lip.rotation.y = -side * 0.28;
      gunBody.add(lip);
    });

    // Machined M2HB steel receiver, bevel rails & hinged feed cover
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.15, 0.58), matGun);
    receiver.position.set(0, -0.02, 0.06);
    gunBody.add(receiver);

    const topCover = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.042, 0.38), matGun);
    topCover.position.set(0, 0.072, 0.04);
    gunBody.add(topCover);
    // Latch hinge ridge
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.155, 8), matGun);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, 0.085, -0.14);
    gunBody.add(hinge);

    // Charging handle knob
    const chargingHandle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.036, 0.048), matGun);
    chargingHandle.position.set(0.115, 0.01, 0.08);
    gunBody.add(chargingHandle);

    // Perforated cooling jacket (authentic M2HB hole texture!)
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.48, 16), matPerf);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.012, -0.36);
    gunBody.add(shroud);
    // Jacket front collar ring
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.038, 16), matGun);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.012, -0.60);
    gunBody.add(collar);

    // Heavy fluted steel barrel + slotted flash hider
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.030, 0.68, 12), matBarrel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.94);
    gunBody.add(barrel);

    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.030, 0.11, 12), matGun);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.012, -1.30);
    gunBody.add(muzzle);

    // Rear spade grips & butterfly trigger bar
    [-0.10, 0.10].forEach(gx => {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.14, 10), matLink);
      grip.position.set(gx, -0.02, 0.37);
      gunBody.add(grip);
    });
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.035), matGun);
    backPlate.position.set(0, -0.02, 0.35);
    gunBody.add(backPlate);

    // Holographic Reflex Glass Optic Sight (sleek green-amber floating reticle!)
    const opticMount = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.035, 0.11), matGun);
    opticMount.position.set(0, 0.105, 0.02);
    gunBody.add(opticMount);
    const opticFrame = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 8, 22), matGun);
    opticFrame.position.set(0, 0.175, 0.02);
    gunBody.add(opticFrame);
    const opticGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.064, 22),
      new THREE.MeshBasicMaterial({ map: texLib.reflex, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    opticGlass.position.set(0, 0.175, 0.019);
    gunBody.add(opticGlass);

    // Riveted side Ammo Can (swaps during reload!)
    const ammoCan = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.29), matAmmoBox);
    ammoCan.position.set(-0.24, -0.10, 0.05);
    gunBody.add(ammoCan);

    // Animated linked brass cartridges WITH pointed copper-jacketed tips!
    const beltGroup = new THREE.Group();
    const beltLinks = [];
    for (let i = 0; i < 9; i++) {
      const link = new THREE.Group();
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0105, 0.072, 8), matBrass);
      shell.rotation.x = Math.PI / 2;
      link.add(shell);
      const bulletTip = new THREE.Mesh(new THREE.ConeGeometry(0.0092, 0.032, 8), matCopper);
      bulletTip.rotation.x = -Math.PI / 2;
      bulletTip.position.z = -0.050;
      link.add(bulletTip);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.020, 0.028), matLink);
      clip.position.z = 0.01;
      link.add(clip);
      beltGroup.add(link);
      beltLinks.push(link);
    }
    gunBody.add(beltGroup);

    // Volumetric soft muzzle flash sprite
    const flashGroup = new THREE.Group();
    flashGroup.position.set(0, 0.012, -1.36);
    const fSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texLib.puffFlash, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    fSprite.scale.set(0.85, 0.85, 1);
    flashGroup.add(fSprite);
    flashGroup.visible = false;
    gunBody.add(flashGroup);

    // Proportional realistic AI Ammunition Loader stationed slightly back on lower-left rail
    const loader = makeRealisticSailor(
      THREE,
      new THREE.MeshStandardMaterial({ color: 0x243d57, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0xd98f22, roughness: 0.58 }),
      new THREE.MeshStandardMaterial({ color: 0xc99c7b, roughness: 0.68 }),
      new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.52, metalness: 0.25 }),
      false
    );
    loader.scale.setScalar(0.40);
    loader.position.set(-0.82, -0.96, -1.34);
    loader.rotation.y = 0.88;
    const spareCan = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.42), matAmmoBox);
    spareCan.position.set(0.0, 0.98, -0.36);
    spareCan.visible = false;
    loader.add(spareCan);
    rig.add(loader);

    return {
      rig, gunBody, barrelMat: matBarrel, perfMat: matPerf, chargingHandle, ammoCan, beltLinks, flashGroup, loader, spareCan
    };
  }

  function buildEscorts(THREE, texLib) {
    const escorts = [];
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xaab8c5, map: texLib.hull.map, bumpMap: texLib.hull.bumpMap, bumpScale: 0.05,
      roughness: 0.60, metalness: 0.35
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3e4954, roughness: 0.65, metalness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x102836, emissive: 0xffbf5e, emissiveIntensity: 0.42, roughness: 0.15, metalness: 0.9 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xc8cfd6, map: texLib.deck.map, roughness: 0.86 });

    [
      { pos: [-58, 0, -34], name: 'ESCORT ALPHA' },
      { pos: [ 64, 0,  18], name: 'ESCORT BRAVO' }
    ].forEach(cfg => {
      const g = new THREE.Group();
      const hull = makeExtrudedHull(THREE, 23, 3.8, 2.7, 2.8, hullMat, true);
      hull.position.y = 0.4;
      g.add(hull);
      const dk = makeExtrudedHull(THREE, 22.8, 3.7, 2.6, 0.18, deckMat, false);
      dk.position.y = 3.2;
      g.add(dk);
      const sup = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.2, 11.5), hullMat);
      sup.position.set(0, 4.7, -3.0);
      g.add(sup);
      const win = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.65, 3.4), glassMat);
      win.position.set(0, 5.7, -7.2);
      g.add(win);
      const stack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 3.0), darkMat);
      stack.position.set(0, 6.8, 1.5);
      stack.rotation.x = 0.14;
      g.add(stack);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.82, 7.2, 6), hullMat);
      mast.position.set(0, 9.6, -2.5);
      g.add(mast);
      const rad = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.34, 0.28), new THREE.MeshStandardMaterial({ color: 0xe3ebf2 }));
      rad.position.set(0, 12.6, -2.5);
      g.add(rad);

      const wake = new THREE.Mesh(new THREE.PlaneGeometry(10, 46), new THREE.MeshBasicMaterial({ map: texLib.puffSplash, transparent: true, opacity: 0.34, depthWrite: false }));
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(0, 0.18, 36);
      g.add(wake);

      g.position.set(cfg.pos[0], 0, cfg.pos[2]);
      escorts.push({ name: cfg.name, group: g, basePos: cfg.pos.slice(), radar: rad, hp: 100, maxHp: 100, smokeTimer: 0 });
    });
    return escorts;
  }

  // Displaced continuous stratified Strait of Hormuz mountain ridges (NO bare cone pyramids!)
  function buildCoastlines(THREE, texLib) {
    const coastGroup = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xa68d73, map: texLib.rock.map, bumpMap: texLib.rock.bumpMap, bumpScale: 1.4,
      roughness: 0.94, metalness: 0.04
    });

    function buildRidgeStrip(seed, side) {
      const geo = new THREE.PlaneGeometry(240, 480, 26, 46);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i); // -120..120
        const lz = pos.getZ(i); // -240..240
        // Distance inland from shoreline
        const inland = side < 0 ? (120 - lx) / 240 : (lx + 120) / 240;
        const shoreFade = Math.pow(Math.max(0, Math.min(1, inland)), 0.72);
        const endFade = Math.sin(Math.max(0, Math.min(1, (lz + 240) / 480)) * Math.PI);
        const ridge =
          Math.abs(Math.sin(lz * 0.017 + seed)) * 34 +
          Math.abs(Math.cos(lz * 0.041 - lx * 0.025 + seed * 2)) * 22 +
          Math.sin(lz * 0.085 + lx * 0.05) * 9;
        // Terrace strata flattening for authentic Iranian/Omani coastal cliffs
        const h = Math.max(-2, ridge * shoreFade * (0.42 + 0.58 * endFade) - (1 - shoreFade) * 6);
        pos.setY(i, h);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, rockMat);
      mesh.position.set(side * 255, 0, -140);
      return mesh;
    }

    const ridges = [];
    for (let side = -1; side <= 1; side += 2) {
      for (let k = 0; k < 2; k++) {
        const strip = buildRidgeStrip(side * 3.1 + k * 7.7, side);
        strip.position.z = -380 + k * 460;
        coastGroup.add(strip);
        ridges.push(strip);
      }
    }
    return { group: coastGroup, ridges };
  }

  // Upgrade all 12 fictional enemy unit 3D meshes with camo textures & authentic naval silhouettes
  function buildEnemyMesh(THREE, typeId, D, texLib) {
    const def = D.ENEMY_TYPES[typeId];
    const g = new THREE.Group();
    const baseColor = new THREE.Color(def.color);
    const matCamo = new THREE.MeshStandardMaterial({ color: baseColor.clone().multiplyScalar(1.35), map: texLib.camo, roughness: 0.62, metalness: 0.38 });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.65, metalness: 0.48 });
    const matBeacon = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const matFlame = new THREE.SpriteMaterial({ map: texLib.puffFire, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const spinParts = [];

    if (typeId === 'pirate_boat') {
      const hull = makeExtrudedHull(THREE, 4.1, 1.15, 0.72, 0.85, matCamo, false);
      hull.position.y = 0.1;
      g.add(hull);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.8), matDark);
      canopy.position.set(0, 1.25, 0.4);
      g.add(canopy);
      const motor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.7, 0.6), matDark);
      motor.position.set(0, 0.7, 4.0);
      g.add(motor);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.85), matBeacon);
      flag.position.set(0.45, 1.75, 2.2);
      g.add(flag);
    } else if (typeId === 'fast_attack') {
      const hull = makeExtrudedHull(THREE, 5.8, 1.65, 1.05, 1.25, matCamo, true);
      hull.position.y = 0.1;
      g.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, 3.4), matDark);
      cabin.position.set(0, 1.75, 0.2);
      g.add(cabin);
      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), matBeacon);
      strobe.position.set(0, 2.6, 0.2);
      g.add(strobe);
    } else if (typeId === 'armored_gunboat') {
      const hull = makeExtrudedHull(THREE, 9.2, 2.6, 1.85, 2.0, matCamo, true);
      hull.position.y = 0.15;
      g.add(hull);
      const house = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.1, 5.8), matCamo);
      house.position.set(0, 2.9, 0.6);
      g.add(house);
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.5, 1.6), new THREE.MeshBasicMaterial({ color: 0xff6230 }));
      win.position.set(0, 3.45, -2.0);
      g.add(win);
      const tur = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 1.0, 6), matDark);
      tur.position.set(0, 2.5, -4.5);
      g.add(tur);
      const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.4, 8), matDark);
      gun.rotation.x = Math.PI / 2;
      gun.position.set(0, 2.6, -6.2);
      g.add(gun);
      const rad = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.25, 0.22), matBeacon);
      rad.position.set(0, 4.9, 0.6);
      g.add(rad);
      spinParts.push({ obj: rad, axis: 'y', speed: 4.5 });
    } else if (typeId === 'usv') {
      const hull = makeExtrudedHull(THREE, 4.8, 1.1, 0.72, 0.72, matDark, true);
      hull.position.y = 0.08;
      g.add(hull);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.30, 10, 8), matBeacon);
      eye.position.set(0, 0.95, -1.5);
      g.add(eye);
    } else if (typeId === 'small_drone') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 1.35), matDark);
      g.add(body);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), matBeacon);
      led.position.y = -0.25;
      g.add(led);
      [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]].forEach(([rx, rz]) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 1.6), matCamo);
        arm.position.set(rx * 0.5, 0.05, rz * 0.5);
        arm.rotation.y = Math.atan2(rx, rz);
        g.add(arm);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.75, 14), new THREE.MeshBasicMaterial({ color: 0x222830, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(rx, 0.22, rz);
        g.add(disc);
        const prop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.14), matDark);
        prop.position.set(rx, 0.23, rz);
        g.add(prop);
        spinParts.push({ obj: prop, axis: 'y', speed: 24 });
      });
    } else if (typeId === 'large_drone') {
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 5.8, 12), matCamo);
      fuse.rotation.x = Math.PI / 2;
      g.add(fuse);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 1.55), matCamo);
      wing.position.z = 0.25;
      g.add(wing);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.9), matDark);
      tail.position.set(0, 0.4, 2.5);
      g.add(tail);
      const thr = new THREE.Sprite(matFlame);
      thr.scale.set(2.2, 2.2, 1);
      thr.position.z = 3.2;
      g.add(thr);
    } else if (typeId === 'kamikaze_drone') {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.8, 3), matCamo);
      wing.rotation.x = -Math.PI / 2;
      wing.scale.y = 0.22;
      g.add(wing);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.40, 10, 8), matBeacon);
      nose.position.z = -2.2;
      g.add(nose);
      const thr = new THREE.Sprite(matFlame);
      thr.scale.set(2.0, 2.0, 1);
      thr.position.z = 2.6;
      g.add(thr);
    } else if (typeId === 'helicopter') {
      // Sculpted twin-engine naval strike helicopter!
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.92, 6.4, 12), matCamo);
      fuse.rotation.x = Math.PI / 2;
      fuse.scale.set(0.95, 1.0, 1.15);
      g.add(fuse);
      const glass = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 8), new THREE.MeshStandardMaterial({ color: 0x0c1e28, emissive: 0xff6229, emissiveIntensity: 0.42, roughness: 0.15, metalness: 0.9 }));
      glass.scale.set(0.85, 0.72, 1.25);
      glass.position.set(0, 0.25, -2.6);
      g.add(glass);
      const stub = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 1.1), matDark);
      stub.position.set(0, -0.35, -0.2);
      g.add(stub);
      const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 6.8, 8), matCamo);
      boom.rotation.x = Math.PI / 2;
      boom.position.set(0, 0.35, 5.4);
      g.add(boom);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 1.3), matCamo);
      fin.position.set(0, 1.1, 8.6);
      g.add(fin);
      // Translucent rotor blur disc + spinning main blades
      const disc = new THREE.Mesh(new THREE.CircleGeometry(5.6, 20), new THREE.MeshBasicMaterial({ color: 0x1e242a, transparent: true, opacity: 0.32, side: THREE.DoubleSide }));
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(0, 1.82, 0);
      g.add(disc);
      const rotor = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.10, 0.48), matDark);
      rotor.position.set(0, 1.84, 0);
      g.add(rotor);
      spinParts.push({ obj: rotor, axis: 'y', speed: 24 });
      const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.6, 0.24), matDark);
      tailRotor.position.set(0.42, 1.1, 8.7);
      g.add(tailRotor);
      spinParts.push({ obj: tailRotor, axis: 'x', speed: 28 });
    } else if (typeId === 'rocket') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 4.6, 10), matCamo);
      body.rotation.x = Math.PI / 2;
      g.add(body);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.2, 10), matBeacon);
      nose.rotation.x = -Math.PI / 2;
      nose.position.z = -2.9;
      g.add(nose);
      const flame = new THREE.Sprite(matFlame);
      flame.scale.set(3.2, 3.2, 1);
      flame.position.z = 2.8;
      g.add(flame);
    } else if (typeId === 'supersonic_missile') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 7.0, 12), new THREE.MeshStandardMaterial({ color: 0xdce4ec, metalness: 0.78, roughness: 0.26 }));
      body.rotation.x = Math.PI / 2;
      g.add(body);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.38, 2.3, 12), matBeacon);
      nose.rotation.x = -Math.PI / 2;
      nose.position.z = -4.6;
      g.add(nose);
      const fins = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 1.6), matDark);
      fins.position.z = 2.0;
      g.add(fins);
      const burner = new THREE.Sprite(new THREE.SpriteMaterial({ map: texLib.puffFlash, color: 0x74e5ff, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      burner.scale.set(6.5, 6.5, 1);
      burner.position.z = 4.4;
      g.add(burner);
    } else if (typeId === 'ufo') {
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 4.6, 1.3, 24), new THREE.MeshStandardMaterial({ color: 0x9aaab8, metalness: 0.95, roughness: 0.14 }));
      g.add(saucer);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.0, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshStandardMaterial({ color: 0x163c46, emissive: 0x24f5df, emissiveIntensity: 0.75, roughness: 0.1, metalness: 0.85 }));
      dome.position.y = 0.52;
      g.add(dome);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.24, 10, 28), new THREE.MeshBasicMaterial({ color: 0x27f5de }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.35;
      g.add(ring);
      spinParts.push({ obj: ring, axis: 'z', speed: 8.0 });
    } else if (typeId === 'boss_vessel') {
      // Menacing World-of-Warships–grade Command Frigate Boss!
      const boot = makeExtrudedHull(THREE, 24.5, 4.9, 3.6, 1.3, new THREE.MeshStandardMaterial({ color: 0x5c1a16, roughness: 0.75 }), false);
      boot.position.y = -0.3;
      g.add(boot);
      const hull = makeExtrudedHull(THREE, 25.5, 5.2, 3.8, 3.6, matCamo, true);
      hull.position.y = 0.8;
      g.add(hull);
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.2, 13.8), matCamo);
      s1.position.set(0, 6.2, -2.8);
      g.add(s1);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(6.6, 2.9, 6.8), matDark);
      s2.position.set(0, 9.6, -4.4);
      g.add(s2);
      const eyes = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.85, 5.0), new THREE.MeshBasicMaterial({ color: 0xff3628 }));
      eyes.position.set(0, 10.1, -5.1);
      g.add(eyes);
      const stack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.2, 4.2), matDark);
      stack.position.set(0, 9.8, 3.2);
      stack.rotation.x = 0.14;
      g.add(stack);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.1, 8.6, 6), matCamo);
      mast.position.set(0, 14.8, -3.2);
      g.add(mast);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.48, 0.48), matBeacon);
      bar.position.set(0, 18.2, -3.2);
      g.add(bar);
      spinParts.push({ obj: bar, axis: 'y', speed: 3.0 });
      [-13.5, 12.2].forEach(tz => {
        const tur = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, 1.7, 6), matDark);
        tur.position.set(0, 5.0, tz);
        g.add(tur);
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 5.2, 8), matDark);
        br.rotation.x = Math.PI / 2;
        br.position.set(0, 5.2, tz + (tz < 0 ? -3.4 : 3.4));
        g.add(br);
      });
    }

    // Soft foam wake sprite under surface vessels
    if (def.surface) {
      const wScale = typeId === 'boss_vessel' ? 2.8 : (typeId === 'armored_gunboat' ? 1.5 : 0.9);
      const wake = new THREE.Mesh(
        new THREE.PlaneGeometry(5.4 * wScale, 15 * wScale),
        new THREE.MeshBasicMaterial({ map: texLib.puffSplash, transparent: true, opacity: 0.45, depthWrite: false })
      );
      wake.rotation.x = -Math.PI / 2;
      wake.position.set(0, 0.22, 7.2 * wScale);
      g.add(wake);
    }

    g.scale.setScalar(def.scale || 1.0);
    return { group: g, spinParts, matMain: matCamo };
  }

  root.SOF_MODELS = { buildDestroyer, buildFirstPersonTurret, buildEscorts, buildCoastlines, buildEnemyMesh };
})(window);
