/* STRAIT OF FIRE — DDG Survival
 * Procedural PBR Texture & Particle Sprite Factory (World of Warships–inspired naval weathering).
 * Generates riveted steel plates, rust streaks, non-skid flight deck, VLS hatch grid, gunmetal,
 * stratified desert mountain rock, hostile splinter camo, soft volumetric smoke/fire/splash sprites,
 * and a dynamic sky reflection PMREM envMap — 100% offline, zero external image downloads.
 */
(function (root) {
  'use strict';

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h || w;
    return c;
  }

  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function createTex(THREE, canvas, repeatX, repeatY, isColor) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    if (repeatX || repeatY) t.repeat.set(repeatX || 1, repeatY || 1);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  function buildHullTextures(THREE) {
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const b = makeCanvas(w, h);
    const bctx = b.getContext('2d');
    const rnd = seededRand(42);

    // Base weathered USN haze-gray gradient (darker/salted toward bottom waterline)
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#8c9ba8');
    grad.addColorStop(0.62, '#7d8d9b');
    grad.addColorStop(0.84, '#687682');
    grad.addColorStop(1.0, '#4f5a63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, w, h);

    // Steel plate seams (horizontal & staggered vertical welds)
    ctx.strokeStyle = 'rgba(42, 52, 60, 0.34)';
    ctx.lineWidth = 1.5;
    bctx.strokeStyle = '#555555';
    bctx.lineWidth = 2;
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      bctx.beginPath(); bctx.moveTo(0, y); bctx.lineTo(w, y); bctx.stroke();
      const off = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = off; x < w; x += 64) {
        // Subtle per-plate value shift
        const dv = (rnd() - 0.5) * 14;
        ctx.fillStyle = dv > 0 ? `rgba(255,255,255,${dv * 0.004})` : `rgba(0,0,0,${-dv * 0.004})`;
        ctx.fillRect(x + 1, y + 1, 62, 30);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
        bctx.beginPath(); bctx.moveTo(x, y); bctx.lineTo(x, y + 32); bctx.stroke();
      }
    }

    // Subtle rain & salt streaking
    for (let i = 0; i < 160; i++) {
      const sx = rnd() * w;
      const sy = rnd() * h * 0.7;
      const len = 24 + rnd() * 90;
      const isRust = rnd() < 0.28;
      const sg = ctx.createLinearGradient(sx, sy, sx, sy + len);
      if (isRust) {
        sg.addColorStop(0, 'rgba(115, 62, 36, 0.24)');
        sg.addColorStop(1, 'rgba(115, 62, 36, 0)');
      } else {
        sg.addColorStop(0, 'rgba(30, 40, 48, 0.16)');
        sg.addColorStop(1, 'rgba(30, 40, 48, 0)');
      }
      ctx.fillStyle = sg;
      ctx.fillRect(sx, sy, 1 + rnd() * 2.5, len);
    }

    // Salt waterline spray haze
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(205, 220, 232, ${0.03 + rnd() * 0.06})`;
      ctx.fillRect(rnd() * w, h * 0.76 + rnd() * h * 0.24, 10 + rnd() * 28, 3 + rnd() * 10);
    }

    // Small portholes & watertight vents
    for (let x = 22; x < w; x += 48) {
      if (rnd() < 0.65) {
        ctx.fillStyle = '#1e2c38';
        ctx.beginPath(); ctx.arc(x, 62, 4.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a8b7c4'; ctx.lineWidth = 1.2; ctx.stroke();
        bctx.fillStyle = '#303030';
        bctx.beginPath(); bctx.arc(x, 62, 4.6, 0, Math.PI * 2); bctx.fill();
      }
    }

    // Surface micro-grit noise
    for (let i = 0; i < 2400; i++) {
      const a = 0.02 + rnd() * 0.03;
      ctx.fillStyle = rnd() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
    }

    return {
      map: createTex(THREE, c, 2, 1, true),
      bumpMap: createTex(THREE, b, 2, 1, false)
    };
  }

  function buildHullNumberDecal(THREE, numStr) {
    const c = makeCanvas(256, 128);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);
    ctx.font = '900 94px "Arial Narrow", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Dark naval drop-shadow outline (classic low-vis DDG pennant!)
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(20, 28, 36, 0.9)';
    ctx.strokeText(numStr, 128, 66);
    ctx.fillStyle = '#e8eef5';
    ctx.fillText(numStr, 128, 66);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildDeckTextures(THREE) {
    const s = 512;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const b = makeCanvas(s, s);
    const bctx = b.getContext('2d');
    const rnd = seededRand(99);

    ctx.fillStyle = '#3d464f';
    ctx.fillRect(0, 0, s, s);
    bctx.fillStyle = '#7f7f7f';
    bctx.fillRect(0, 0, s, s);

    // Non-skid asphalt grit texture
    for (let i = 0; i < 9000; i++) {
      const x = rnd() * s, y = rnd() * s;
      const v = rnd();
      ctx.fillStyle = v > 0.5 ? `rgba(180,195,210,${0.05 + rnd() * 0.06})` : `rgba(18,22,26,${0.08 + rnd() * 0.09})`;
      ctx.fillRect(x, y, 2, 2);
      bctx.fillStyle = v > 0.5 ? '#9c9c9c' : '#646464';
      bctx.fillRect(x, y, 2, 2);
    }

    // Subtle deck plating lines
    ctx.strokeStyle = 'rgba(20, 26, 32, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i < s; i += 64) {
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
    }

    // Walkway caution edge lines
    ctx.fillStyle = 'rgba(224, 178, 52, 0.58)';
    ctx.fillRect(26, 0, 7, s);
    ctx.fillRect(s - 33, 0, 7, s);

    return {
      map: createTex(THREE, c, 1, 3, true),
      bumpMap: createTex(THREE, b, 1, 3, false)
    };
  }

  function buildHelipadTexture(THREE) {
    const s = 512;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#333b44';
    ctx.fillRect(0, 0, s, s);
    const rnd = seededRand(7);
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(rnd() * s, rnd() * s, 2, 2);
    }
    // Outer warning line-up border
    ctx.strokeStyle = '#d8e0e8';
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, s - 48, s - 48);
    // Landing circle
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(256, 256, 176, 0, Math.PI * 2); ctx.stroke();
    // Inner white ring
    ctx.strokeStyle = '#e6eef5';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(256, 256, 138, 0, Math.PI * 2); ctx.stroke();
    // Bold H marking
    ctx.fillStyle = '#e6eef5';
    ctx.fillRect(190, 170, 32, 172);
    ctx.fillRect(290, 170, 32, 172);
    ctx.fillRect(190, 240, 132, 32);
    // Subtle scuff wear over markings
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = 'rgba(28, 32, 38, 0.25)';
      ctx.fillRect(80 + rnd() * 350, 80 + rnd() * 350, 12 + rnd() * 44, 4 + rnd() * 10);
    }
    return createTex(THREE, c, 1, 1, true);
  }

  function buildVLSTexture(THREE) {
    const s = 256;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4e5863';
    ctx.fillRect(0, 0, s, s);
    // 8 x 4 Mk-41 VLS armored hatch grid!
    const cols = 4, rows = 8;
    const cw = s / cols, ch = s / rows;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = col * cw + 3, y = r * ch + 3;
        ctx.fillStyle = '#313942';
        ctx.fillRect(x, y, cw - 6, ch - 6);
        ctx.strokeStyle = '#738291';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, cw - 8, ch - 8);
        // Tiny yellow/white stencil stripe
        ctx.fillStyle = 'rgba(235, 190, 62, 0.55)';
        ctx.fillRect(x + 6, y + 5, 14, 3);
      }
    }
    return createTex(THREE, c, 1, 1, true);
  }

  function buildGunmetalTexture(THREE) {
    const s = 256;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const b = makeCanvas(s, s);
    const bctx = b.getContext('2d');
    const rnd = seededRand(314);
    ctx.fillStyle = '#353b42';
    ctx.fillRect(0, 0, s, s);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, s, s);
    // Brushed metallic grain
    for (let y = 0; y < s; y++) {
      const a = 0.04 + rnd() * 0.07;
      ctx.fillStyle = rnd() > 0.5 ? `rgba(210,220,230,${a})` : `rgba(10,12,15,${a})`;
      ctx.fillRect(0, y, s, 1);
      bctx.fillStyle = rnd() > 0.5 ? '#969696' : '#686868';
      bctx.fillRect(0, y, s, 1);
    }
    // Oil smudges & edge wear specks
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(18,16,14,0.22)';
      ctx.beginPath(); ctx.arc(rnd() * s, rnd() * s, 4 + rnd() * 14, 0, Math.PI * 2); ctx.fill();
    }
    return {
      map: createTex(THREE, c, 1, 1, true),
      bumpMap: createTex(THREE, b, 1, 1, false)
    };
  }

  function buildPerforatedJacketTexture(THREE) {
    const s = 256;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const b = makeCanvas(s, s);
    const bctx = b.getContext('2d');
    ctx.fillStyle = '#3c434b';
    ctx.fillRect(0, 0, s, s);
    bctx.fillStyle = '#b0b0b0';
    bctx.fillRect(0, 0, s, s);
    // Authentic M2HB circular/oblong cooling perforations!
    for (let y = 18; y < s; y += 28) {
      for (let x = 16; x < s; x += 32) {
        const ox = ((y / 28) | 0) % 2 === 0 ? 0 : 16;
        ctx.fillStyle = '#0e1114';
        ctx.beginPath(); ctx.arc((x + ox) % s, y, 7.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#6c7782'; ctx.lineWidth = 1.5; ctx.stroke();
        bctx.fillStyle = '#181818';
        bctx.beginPath(); bctx.arc((x + ox) % s, y, 7.5, 0, Math.PI * 2); bctx.fill();
      }
    }
    return {
      map: createTex(THREE, c, 1, 2, true),
      bumpMap: createTex(THREE, b, 1, 2, false)
    };
  }

  function buildRockTextures(THREE) {
    const s = 512;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const b = makeCanvas(s, s);
    const bctx = b.getContext('2d');
    const rnd = seededRand(515);
    const bands = ['#6e5c4a', '#5a493c', '#7d6852', '#4c3e35', '#685545', '#87705a'];
    // Stratified Hormuz coastal rock layers
    for (let y = 0; y < s; y += 8) {
      const col = bands[Math.floor(rnd() * bands.length)];
      ctx.fillStyle = col;
      ctx.fillRect(0, y, s, 9 + rnd() * 6);
      const gv = 90 + Math.floor(rnd() * 80);
      bctx.fillStyle = `rgb(${gv},${gv},${gv})`;
      bctx.fillRect(0, y, s, 9);
    }
    // Vertical fracture shadows
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = `rgba(24, 18, 14, ${0.12 + rnd() * 0.22})`;
      ctx.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 5, 18 + rnd() * 65);
    }
    // Sun-bleached grit
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(230,200,165,0.06)' : 'rgba(20,14,10,0.08)';
      ctx.fillRect(rnd() * s, rnd() * s, 3, 2);
    }
    return {
      map: createTex(THREE, c, 4, 2, true),
      bumpMap: createTex(THREE, b, 4, 2, false)
    };
  }

  function buildCamoTexture(THREE) {
    const s = 256;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const rnd = seededRand(888);
    ctx.fillStyle = '#4c5459';
    ctx.fillRect(0, 0, s, s);
    const cols = ['#2f353a', '#636c73', '#394046', '#262b30'];
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      const x = rnd() * s, y = rnd() * s;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 40 + rnd() * 70, y - 15 + rnd() * 45);
      ctx.lineTo(x + 25 + rnd() * 55, y + 35 + rnd() * 50);
      ctx.lineTo(x - 25 + rnd() * 20, y + 25 + rnd() * 40);
      ctx.closePath();
      ctx.fill();
    }
    return createTex(THREE, c, 2, 1, true);
  }

  function buildSoftPuffTexture(THREE, kind) {
    const s = 128;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s * 0.44);
    if (kind === 'fire') {
      g.addColorStop(0.0, 'rgba(255, 252, 220, 1.0)');
      g.addColorStop(0.28, 'rgba(255, 190, 72, 0.92)');
      g.addColorStop(0.62, 'rgba(235, 84, 24, 0.55)');
      g.addColorStop(1.0, 'rgba(120, 20, 0, 0.0)');
    } else if (kind === 'smoke') {
      g.addColorStop(0.0, 'rgba(92, 96, 102, 0.85)');
      g.addColorStop(0.42, 'rgba(58, 62, 68, 0.55)');
      g.addColorStop(0.75, 'rgba(38, 42, 48, 0.20)');
      g.addColorStop(1.0, 'rgba(25, 28, 32, 0.0)');
    } else if (kind === 'splash') {
      g.addColorStop(0.0, 'rgba(245, 252, 255, 0.95)');
      g.addColorStop(0.45, 'rgba(205, 232, 246, 0.62)');
      g.addColorStop(0.80, 'rgba(160, 205, 228, 0.18)');
      g.addColorStop(1.0, 'rgba(140, 190, 220, 0.0)');
    } else { // flash flare
      g.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
      g.addColorStop(0.20, 'rgba(255, 214, 110, 0.88)');
      g.addColorStop(0.50, 'rgba(255, 140, 40, 0.28)');
      g.addColorStop(1.0, 'rgba(255, 90, 0, 0.0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    // Add subtle organic billow lobes for smoke & splash
    if (kind === 'smoke' || kind === 'splash') {
      const rnd = seededRand(kind === 'smoke' ? 33 : 44);
      for (let i = 0; i < 6; i++) {
        const ax = 42 + rnd() * 44, ay = 42 + rnd() * 44, ar = 18 + rnd() * 20;
        const lg = ctx.createRadialGradient(ax, ay, 2, ax, ay, ar);
        if (kind === 'smoke') {
          lg.addColorStop(0, 'rgba(72,76,84,0.4)');
          lg.addColorStop(1, 'rgba(30,34,40,0)');
        } else {
          lg.addColorStop(0, 'rgba(255,255,255,0.45)');
          lg.addColorStop(1, 'rgba(200,230,245,0)');
        }
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, s, s);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildReflexReticleTexture(THREE) {
    const s = 128;
    const c = makeCanvas(s, s);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(80, 255, 175, 0.92)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(64, 64, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 14); ctx.lineTo(64, 34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 94); ctx.lineTo(64, 114); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 64); ctx.lineTo(34, 64); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(94, 64); ctx.lineTo(114, 64); ctx.stroke();
    ctx.fillStyle = '#ffdf66';
    ctx.beginPath(); ctx.arc(64, 64, 5, 0, Math.PI * 2); ctx.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Bake an equirectangular maritime sky-to-ocean PMREM environment map for glossy steel/glass reflections!
  function buildEnvMap(THREE, renderer, topHex, midHex, horizHex, seaHex) {
    const w = 256, h = 128;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.0, topHex || '#274f7d');
    g.addColorStop(0.32, midHex || '#7da0bd');
    g.addColorStop(0.50, horizHex || '#f0b889');
    g.addColorStop(0.54, seaHex || '#21455e');
    g.addColorStop(1.0, '#091a28');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Bright specular sun hotspot
    const sg = ctx.createRadialGradient(w * 0.65, h * 0.42, 2, w * 0.65, h * 0.42, 28);
    sg.addColorStop(0, 'rgba(255, 248, 224, 1.0)');
    sg.addColorStop(0.4, 'rgba(255, 210, 145, 0.55)');
    sg.addColorStop(1, 'rgba(255, 200, 120, 0.0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    const eq = new THREE.CanvasTexture(c);
    eq.mapping = THREE.EquirectangularReflectionMapping;
    eq.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromEquirectangular(eq);
    eq.dispose();
    pmrem.dispose();
    return rt.texture;
  }

  let cache = null;
  function getLibrary(THREE) {
    if (cache) return cache;
    cache = {
      hull: buildHullTextures(THREE),
      hullNum: buildHullNumberDecal(THREE, '94'),
      deck: buildDeckTextures(THREE),
      helipad: buildHelipadTexture(THREE),
      vls: buildVLSTexture(THREE),
      gunmetal: buildGunmetalTexture(THREE),
      perf: buildPerforatedJacketTexture(THREE),
      rock: buildRockTextures(THREE),
      camo: buildCamoTexture(THREE),
      reflex: buildReflexReticleTexture(THREE),
      puffFire: buildSoftPuffTexture(THREE, 'fire'),
      puffSmoke: buildSoftPuffTexture(THREE, 'smoke'),
      puffSplash: buildSoftPuffTexture(THREE, 'splash'),
      puffFlash: buildSoftPuffTexture(THREE, 'flash')
    };
    return cache;
  }

  root.SOF_TEX = { getLibrary, buildEnvMap };
})(window);
