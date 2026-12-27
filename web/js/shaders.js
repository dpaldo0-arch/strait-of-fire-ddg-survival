/* STRAIT OF FIRE — DDG Survival
 * Maritime GLSL shaders (World of Warships–inspired ocean swells, emerald subsurface scattering,
 * multi-scale capillary ripples, broken Kelvin wake foam, and layered atmospheric sky dome).
 */
(function (root) {
  'use strict';

  function createOceanMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime:         { value: 0 },
        uWaveAmp:      { value: 1.0 },
        uSpeed:        { value: 15.0 },
        uDeepColor:    { value: new THREE.Color('#092840') },
        uShallowColor: { value: new THREE.Color('#166078') },
        uSunColor:     { value: new THREE.Color('#fff2d6') },
        uSunDir:       { value: new THREE.Vector3(0.45, 0.72, -0.52).normalize() },
        uFogColor:     { value: new THREE.Color('#9ab6c9') },
        uFogDensity:   { value: 0.0024 },
        uFlash:        { value: 0.0 }
      },
      vertexShader: /* glsl */`
        uniform float uTime;
        uniform float uWaveAmp;
        uniform float uSpeed;
        varying vec3 vWorldPos;
        varying float vWaveH;
        varying float vSlope;

        float gwave(vec2 p, vec2 d, float freq, float amp, float spd) {
          float s = sin(dot(p, d) * freq + uTime * spd);
          // Slightly sharper trochoidal wave crests!
          return pow(0.5 + 0.5 * s, 1.55) * amp * 2.0 - amp;
        }

        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec2 p = wp.xz;
          vec2 sp = vec2(p.x, p.y - uTime * uSpeed);

          float h1 = gwave(sp, normalize(vec2( 0.82,  0.57)), 0.036, 0.82, 1.35);
          float h2 = gwave(sp, normalize(vec2(-0.48,  0.88)), 0.068, 0.48, 1.95);
          float h3 = gwave(sp, normalize(vec2( 0.24,  0.97)), 0.115, 0.24, 2.55);
          float h4 = gwave(sp, normalize(vec2(-0.91,  0.41)), 0.185, 0.14, 3.10);
          float h = (h1 + h2 + h3 + h4) * uWaveAmp;

          // Keep hull interior dry
          float hullMask = smoothstep(4.6, 8.8, abs(p.x)) + smoothstep(23.5, 29.5, abs(p.y));
          hullMask = clamp(hullMask, 0.20, 1.0);
          wp.y += h * hullMask;

          vWorldPos = wp.xyz;
          vWaveH = h;
          vSlope = clamp((h / max(0.6, uWaveAmp) - 0.55) * 1.15, 0.0, 1.0);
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
        varying float vSlope;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = rot * p * 2.08;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 p = vec2(vWorldPos.x, vWorldPos.z - uTime * uSpeed);
          float dist = length(cameraPosition - vWorldPos);
          float detailFade = clamp(1.0 - dist * 0.0028, 0.25, 1.0);

          // Multi-scale procedural fBM wave normal (breaks up all linear striping!)
          float eps = 0.42;
          float hC = fbm(p * 0.14 + vec2(0.0, uTime * 0.22));
          float hX = fbm((p + vec2(eps, 0.0)) * 0.14 + vec2(0.0, uTime * 0.22));
          float hZ = fbm((p + vec2(0.0, eps)) * 0.14 + vec2(0.0, uTime * 0.22));
          float cC = fbm(p * 0.48 - vec2(uTime * 0.35, -uTime * 0.28));
          float cX = fbm((p + vec2(0.2, 0.0)) * 0.48 - vec2(uTime * 0.35, -uTime * 0.28));
          float cZ = fbm((p + vec2(0.0, 0.2)) * 0.48 - vec2(uTime * 0.35, -uTime * 0.28));

          float bump = (0.7 + uWaveAmp * 0.55) * detailFade;
          vec3 N = normalize(vec3(
            ((hC - hX) * 2.2 + (cC - cX) * 0.9) * bump,
            1.0,
            ((hC - hZ) * 2.2 + (cC - cZ) * 0.9) * bump
          ));

          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);

          // Schlick Fresnel sky reflection
          float ndotv = max(dot(N, V), 0.0);
          float fresnel = 0.04 + 0.96 * pow(1.0 - ndotv, 4.2);

          // Deep slate-blue body + emerald-teal subsurface crest glow!
          float sss = pow(clamp(vWaveH * 0.38 + 0.25, 0.0, 1.0), 1.6) * (0.4 + 0.6 * max(dot(V, -L), 0.0));
          vec3 sssCol = mix(uShallowColor, vec3(0.11, 0.52, 0.56), 0.48);
          vec3 waterBody = mix(uDeepColor, sssCol, clamp(sss * 0.75 + vSlope * 0.35, 0.0, 1.0));
          vec3 skyRefl = mix(uFogColor * 0.92, uSunColor * 0.62, pow(max(dot(reflect(-V, N), L), 0.0), 5.0));
          vec3 col = mix(waterBody, skyRefl, clamp(fresnel * 0.85, 0.0, 0.88));

          // Crisp maritime sun-glitter specular path (tight + broad lobes)
          vec3 H = normalize(L + V);
          float specTight = pow(max(dot(N, H), 0.0), 260.0) * 3.4;
          float specMid   = pow(max(dot(N, H), 0.0), 42.0) * 0.52;
          float specBroad = pow(max(dot(N, H), 0.0), 10.0) * 0.14;
          col += uSunColor * (specTight + specMid + specBroad);

          // Organic wind-blown whitecaps via fBM mask
          float foamNoise = fbm(p * 0.34 + vec2(uTime * 0.12, -uTime * 0.18));
          float foam = smoothstep(0.56, 0.88, vSlope * 0.72 + foamNoise * 0.58 - 0.12);

          // Detailed broken Kelvin V-wake & foaming bow curtain around DDG hull
          float x = abs(vWorldPos.x);
          float z = vWorldPos.z;
          float nWake = fbm(vec2(x * 0.38, z * 0.22 - uTime * 3.1));

          // Bow breaking waves (z ~ -29..-18)
          float bowDist = length(vec2(x * 1.45, (z + 27.5) * 0.85));
          float bowFoam = (1.0 - smoothstep(1.4, 7.8, bowDist)) * (0.45 + 0.85 * nWake);

          // Hull rubbing whitewash along both sides
          float sideMask = smoothstep(-28.0, -23.0, z) * (1.0 - smoothstep(23.0, 29.0, z));
          float sideFoam = (1.0 - smoothstep(4.5, 8.2, x)) * smoothstep(3.4, 5.2, x) * sideMask * (0.5 + 0.7 * nWake);

          // Wide spreading turbulent stern Kelvin wake
          float sternFoam = 0.0;
          if (z > 19.0) {
            float dz = z - 19.0;
            float vw = 5.0 + dz * 0.28;
            float propWash = (1.0 - smoothstep(0.0, 5.2 + dz * 0.11, x)) * 0.85;
            float arm = (1.0 - smoothstep(0.6, 3.8 + dz * 0.07, abs(x - vw))) * 0.75;
            float fade = exp(-dz * 0.0085);
            sternFoam = (propWash + arm) * fade * smoothstep(0.28, 0.78, nWake + 0.24);
          }

          foam = clamp(max(foam * 0.65, max(bowFoam, max(sideFoam, sternFoam))), 0.0, 1.0);
          vec3 foamCol = mix(vec3(0.76, 0.84, 0.90), uSunColor * 0.96, 0.28);
          col = mix(col, foamCol, foam * 0.84);

          // Storm lightning reflection glint
          col += vec3(0.62, 0.74, 0.92) * uFlash * (0.35 + fresnel * 0.7);

          // Atmospheric horizon mist & exponential squared fog
          float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
          col = mix(col, uFogColor + vec3(0.45, 0.56, 0.72) * uFlash, clamp(fogFactor, 0.0, 1.0));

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
        uTop:      { value: new THREE.Color('#24476e') },
        uMid:      { value: new THREE.Color('#6b7fa3') },
        uHorizon:  { value: new THREE.Color('#d9a87e') },
        uSunColor: { value: new THREE.Color('#ffe5bd') },
        uSunDir:   { value: new THREE.Vector3(0.45, 0.26, -0.85).normalize() },
        uStars:    { value: 0.0 },
        uTime:     { value: 0.0 },
        uFlash:    { value: 0.0 },
        uCloud:    { value: 0.55 }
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
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0; float a = 0.5;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 4; i++) { v += a * noise(p); p = rot * p * 2.05; a *= 0.5; }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
          col = mix(col, uTop, smoothstep(0.18, 0.82, h));

          // Subtle warm atmospheric haze scattering band at horizon
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(1.0 - h, 6.0) * pow(sunDot, 2.5) * 0.42;

          // Volumetric-feeling sunlit maritime cloud deck
          if (d.y > 0.01) {
            vec2 uv = d.xz / (d.y + 0.16) * 0.85 + vec2(uTime * 0.005, uTime * 0.010);
            float n = fbm(uv);
            float nLit = fbm(uv + normalize(uSunDir).xz * 0.18);
            float cm = smoothstep(0.42 - uCloud * 0.12, 0.78, n) * smoothstep(0.01, 0.14, d.y) * uCloud;
            float shade = clamp((n - nLit) * 2.4 + 0.55, 0.0, 1.0);
            vec3 cloudDark = mix(uMid * 0.62, uHorizon * 0.65, 0.4);
            vec3 cloudLight = mix(uHorizon * 1.15, uSunColor * 1.18, 0.48 + pow(sunDot, 3.0) * 0.4);
            vec3 cloudCol = mix(cloudDark, cloudLight, shade);
            col = mix(col, cloudCol, cm * 0.82);
          }

          // Crisp solar/lunar disc & corona
          col += uSunColor * pow(sunDot, 620.0) * 2.4;
          col += uSunColor * pow(sunDot, 22.0) * 0.34;

          // Stars at night
          if (uStars > 0.05 && d.y > 0.06) {
            vec2 sp = floor(d.xz / (d.y + 0.14) * 110.0);
            float r = hash(sp);
            if (r > 0.993) {
              float tw = 0.6 + 0.4 * sin(uTime * 2.8 + r * 200.0);
              col += vec3(0.85, 0.92, 1.0) * uStars * tw * smoothstep(0.06, 0.28, d.y);
            }
          }

          col += vec3(0.55, 0.65, 0.85) * uFlash * 0.72;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  root.SOF_SHADERS = { createOceanMaterial, createSkyMaterial };
})(window);
