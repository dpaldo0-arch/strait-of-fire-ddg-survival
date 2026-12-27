/* STRAIT OF FIRE — DDG Survival
 * Custom GLSL shaders: animated Gerstner ocean, dynamic sky dome, ship wake foam.
 * Optimized for smooth 60 FPS mobile WebGL2/WebGL1 rendering.
 */
(function (root) {
  'use strict';

  function createOceanMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime:       { value: 0 },
        uWaveAmp:    { value: 1.0 },
        uSpeed:      { value: 14.0 },
        uDeepColor:  { value: new THREE.Color('#063352') },
        uShallowColor: { value: new THREE.Color('#167a99') },
        uSunColor:   { value: new THREE.Color('#fff5e0') },
        uSunDir:     { value: new THREE.Vector3(0.45, 0.72, -0.52).normalize() },
        uFogColor:   { value: new THREE.Color('#a6cfe6') },
        uFogDensity: { value: 0.0022 },
        uFlash:      { value: 0.0 },
        uShipHalfLen:{ value: 27.0 },
        uShipHalfWid:{ value: 5.5 }
      },
      vertexShader: /* glsl */`
        uniform float uTime;
        uniform float uWaveAmp;
        uniform float uSpeed;
        varying vec3 vWorldPos;
        varying float vWaveH;
        varying float vFoam;

        float wave(vec2 p, vec2 d, float freq, float amp, float spd) {
          return sin(dot(p, d) * freq + uTime * spd) * amp;
        }

        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec2 p = wp.xz;
          // Scroll waves backwards relative to ship motion (-Z is forward)
          vec2 sp = vec2(p.x, p.y - uTime * uSpeed);

          float h1 = wave(sp, normalize(vec2( 0.8,  0.6)), 0.042, 0.75, 1.45);
          float h2 = wave(sp, normalize(vec2(-0.5,  0.86)),0.075, 0.45, 2.05);
          float h3 = wave(sp, normalize(vec2( 0.25, 0.96)),0.13,  0.22, 2.75);
          float h4 = wave(sp, normalize(vec2(-0.9,  0.3)), 0.19,  0.12, 3.20);
          float h = (h1 + h2 + h3 + h4) * uWaveAmp;

          // Subtle bow displacement suppression right inside hull center
          float hullMask = smoothstep(4.5, 9.0, abs(p.x)) + smoothstep(23.0, 29.0, abs(p.y));
          hullMask = clamp(hullMask, 0.25, 1.0);
          wp.y += h * hullMask;

          vWorldPos = wp.xyz;
          vWaveH = h;
          vFoam = clamp((h / max(0.5, uWaveAmp) - 0.65) * 1.15, 0.0, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform float uSpeed;
        uniform float uWaveAmp;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uFlash;
        varying vec3 vWorldPos;
        varying float vWaveH;
        varying float vFoam;

        float ripple(vec2 p, vec2 d, float f, float s) {
          return cos(dot(p, d) * f + uTime * s);
        }

        void main() {
          vec2 p = vec2(vWorldPos.x, vWorldPos.z - uTime * uSpeed);
          // Analytic surface normal approximation for silky specular glints
          float nx = (ripple(p, vec2(0.8, 0.6), 0.18, 2.4) * 0.25
                    + ripple(p, vec2(-0.6, 0.8), 0.34, 3.2) * 0.14
                    + ripple(p, vec2(0.9, -0.3), 0.62, 4.1) * 0.08) * (0.65 + uWaveAmp * 0.35);
          float nz = (ripple(p, vec2(0.3, 0.95), 0.16, 2.2) * 0.25
                    + ripple(p, vec2(-0.7, 0.7), 0.38, 3.4) * 0.14
                    + ripple(p, vec2(0.2, 0.98), 0.58, 4.3) * 0.08) * (0.65 + uWaveAmp * 0.35);
          vec3 N = normalize(vec3(nx, 1.0, nz));
          vec3 V = normalize(cameraPosition - vWorldPos);

          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
          float crestMix = clamp(vWaveH * 0.25 + 0.45, 0.0, 1.0);
          vec3 baseCol = mix(uDeepColor, uShallowColor, crestMix);
          vec3 col = mix(baseCol, mix(uShallowColor, uFogColor, 0.65), fresnel * 0.75);

          // Sun specular glint
          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(dot(N, H), 0.0), 72.0) * 1.45;
          float broadSpec = pow(max(dot(N, H), 0.0), 12.0) * 0.22;
          col += uSunColor * (spec + broadSpec);

          // Wave crest whitecaps
          float capNoise = 0.5 + 0.5 * sin(p.x * 0.42 + p.y * 0.31) * cos(p.y * 0.27 - p.x * 0.19);
          float foam = smoothstep(0.42, 0.88, vFoam * capNoise + vFoam * 0.4);

          // Kelvin wake & bow spray around ship hull
          float x = abs(vWorldPos.x);
          float z = vWorldPos.z;
          // Bow foam (z near -27)
          float bowDist = length(vec2(x * 1.6, z + 26.5));
          float bowFoam = (1.0 - smoothstep(1.5, 6.2, bowDist)) * (0.65 + 0.35 * sin(p.y * 1.8));
          // Side hull rub foam
          float sideMask = step(-26.0, z) * step(z, 26.0);
          float sideFoam = (1.0 - smoothstep(4.6, 7.6, x)) * smoothstep(3.8, 5.2, x) * sideMask * 0.8;
          // Spreading stern V-wake behind ship (z > 24)
          if (z > 22.0) {
            float dz = z - 22.0;
            float wakeWidth = 5.2 + dz * 0.24;
            float edge = abs(x - wakeWidth);
            float centerTurb = (1.0 - smoothstep(0.0, 5.5 + dz * 0.07, x)) * 0.65;
            float vEdge = (1.0 - smoothstep(0.5, 3.2 + dz * 0.04, edge)) * 0.85;
            float fade = exp(-dz * 0.011);
            float turb = 0.65 + 0.35 * sin(dz * 0.55 - uTime * 8.0 + x * 0.8);
            foam = max(foam, (centerTurb + vEdge) * fade * turb);
          }
          foam = clamp(max(foam, max(bowFoam, sideFoam)), 0.0, 1.0);
          vec3 foamCol = mix(vec3(0.75, 0.86, 0.92), uSunColor, 0.25);
          col = mix(col, foamCol, foam * 0.72);

          // Lightning flash reflection
          col += vec3(0.55, 0.65, 0.85) * uFlash * (0.35 + fresnel * 0.65);

          // Exponential squared fog
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
          col = mix(col, uFogColor + vec3(0.45, 0.55, 0.7) * uFlash, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  function createSkyMaterial(THREE) {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop:     { value: new THREE.Color('#1f64a8') },
        uMid:     { value: new THREE.Color('#5ca4db') },
        uHorizon: { value: new THREE.Color('#b9ddf0') },
        uSunColor:{ value: new THREE.Color('#fff5e0') },
        uSunDir:  { value: new THREE.Vector3(0.45, 0.72, -0.52).normalize() },
        uStars:   { value: 0.0 },
        uTime:    { value: 0.0 },
        uFlash:   { value: 0.0 },
        uCloud:   { value: 0.35 }
      },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uStars;
        uniform float uTime;
        uniform float uFlash;
        uniform float uCloud;
        varying vec3 vDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uTop, smoothstep(0.22, 0.85, h));

          // Soft procedural clouds
          if (d.y > 0.02) {
            vec2 uv = d.xz / (d.y + 0.22) * 1.4 + vec2(uTime * 0.008, uTime * 0.015);
            float n = noise(uv) * 0.6 + noise(uv * 2.3 + 4.1) * 0.3 + noise(uv * 5.0) * 0.1;
            float cm = smoothstep(0.42, 0.78, n) * smoothstep(0.02, 0.18, d.y) * uCloud;
            vec3 cloudCol = mix(uHorizon * 1.05, uSunColor, 0.22);
            col = mix(col, cloudCol, cm * 0.65);
          }

          // Sun / Moon disc & halo
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 220.0) * 1.6;
          col += uSunColor * pow(sunDot, 16.0) * 0.32;

          // Subtle night stars
          if (uStars > 0.05 && d.y > 0.06) {
            vec2 sp = floor(d.xz / (d.y + 0.15) * 95.0);
            float r = hash(sp);
            if (r > 0.992) {
              float tw = 0.6 + 0.4 * sin(uTime * 3.0 + r * 200.0);
              col += vec3(0.85, 0.92, 1.0) * uStars * tw * smoothstep(0.06, 0.3, d.y);
            }
          }

          col += vec3(0.55, 0.65, 0.85) * uFlash * 0.75;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  root.SOF_SHADERS = { createOceanMaterial, createSkyMaterial };
})(window);
