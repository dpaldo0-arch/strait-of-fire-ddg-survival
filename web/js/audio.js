/* STRAIT OF FIRE — DDG Survival
 * Procedural Web Audio synthesizer: ocean surf, ship engine, rain/thunder, tactical music,
 * .50-cal gunfire, reload foley, overheat steam, VLS missile launch & intercept, alarms, radio voices.
 * Zero external audio assets — 100% offline.
 */
(function (root) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfxGain = null;
      this.musicGain = null;
      this.noiseBuf = null;
      this.started = false;
      this.oceanGain = null;
      this.rainGain = null;
      this.engineGain = null;
      this.musicTimer = null;
      this.musicBeat = 0;
      this.inCombat = false;
      this.settings = { sound: true, music: true, voices: true };
      this.lastVoiceAt = 0;
      this.lastShotAt = 0;
    }

    applySettings(s) {
      this.settings = {
        sound: s.sound !== false,
        music: s.music !== false,
        voices: s.voices !== false
      };
      if (this.sfxGain) this.sfxGain.gain.value = this.settings.sound ? 0.78 : 0.0;
      if (this.musicGain) this.musicGain.gain.value = this.settings.music ? 0.24 : 0.0;
      if (this.oceanGain) this.oceanGain.gain.value = this.settings.sound ? 0.16 : 0.0;
      if (this.engineGain) this.engineGain.gain.value = this.settings.sound ? 0.09 : 0.0;
    }

    unlock() {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.85;
        this.master.connect(this.ctx.destination);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.settings.sound ? 0.78 : 0.0;
        this.sfxGain.connect(this.master);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.settings.music ? 0.24 : 0.0;
        this.musicGain.connect(this.master);

        // 2-second white noise buffer
        const sr = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, sr * 2, sr);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

        this._startAmbience();
        this._startMusicLoop();
        this.started = true;
      } catch (_) {}
    }

    _startAmbience() {
      const ctx = this.ctx;
      // Ocean surf
      const surf = ctx.createBufferSource();
      surf.buffer = this.noiseBuf;
      surf.loop = true;
      const surfFilter = ctx.createBiquadFilter();
      surfFilter.type = 'lowpass';
      surfFilter.frequency.value = 260;
      this.oceanGain = ctx.createGain();
      this.oceanGain.gain.value = this.settings.sound ? 0.16 : 0.0;
      surf.connect(surfFilter).connect(this.oceanGain).connect(this.master);
      surf.start();

      // Ship gas-turbine / hull rumble
      const eng = ctx.createOscillator();
      eng.type = 'sawtooth';
      eng.frequency.value = 46;
      const engF = ctx.createBiquadFilter();
      engF.type = 'lowpass';
      engF.frequency.value = 95;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = this.settings.sound ? 0.09 : 0.0;
      eng.connect(engF).connect(this.engineGain).connect(this.master);
      eng.start();

      // Rain noise bed (modulated dynamically by environment)
      const rain = ctx.createBufferSource();
      rain.buffer = this.noiseBuf;
      rain.loop = true;
      const rainF = ctx.createBiquadFilter();
      rainF.type = 'bandpass';
      rainF.frequency.value = 2200;
      rainF.Q.value = 0.7;
      this.rainGain = ctx.createGain();
      this.rainGain.gain.value = 0.0;
      rain.connect(rainF).connect(this.rainGain).connect(this.sfxGain);
      rain.start();
    }

    setRain(intensity) {
      if (!this.rainGain || !this.ctx) return;
      this.rainGain.gain.setTargetAtTime(Math.max(0, Math.min(1, intensity)) * 0.22, this.ctx.currentTime, 0.3);
    }

    setCombatMode(active) {
      this.inCombat = !!active;
    }

    _startMusicLoop() {
      // Tense cinematic synth bass pulse (no copyrighted melodies)
      const notesMenu = [55, 55, 65.4, 55, 49, 49, 55, 61.7];
      const notesCombat = [55, 55, 65.4, 73.4, 55, 55, 82.4, 73.4];
      this.musicTimer = setInterval(() => {
        if (!this.ctx || !this.settings.music || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime;
        const seq = this.inCombat ? notesCombat : notesMenu;
        const f = seq[this.musicBeat % seq.length];
        const osc = this.ctx.createOscillator();
        const flt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = this.inCombat ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(f, t);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(this.inCombat ? 340 : 180, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(this.inCombat ? 0.30 : 0.18, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + (this.inCombat ? 0.36 : 0.72));
        osc.connect(flt).connect(g).connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 0.8);

        if (this.inCombat && (this.musicBeat % 2 === 0)) {
          // Subtle war-drum tom pulse
          const drum = this.ctx.createOscillator();
          const dg = this.ctx.createGain();
          drum.type = 'sine';
          drum.frequency.setValueAtTime(98, t);
          drum.frequency.exponentialRampToValueAtTime(38, t + 0.16);
          dg.gain.setValueAtTime(0.32, t);
          dg.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
          drum.connect(dg).connect(this.musicGain);
          drum.start(t);
          drum.stop(t + 0.22);
        }
        this.musicBeat++;
      }, 420);
    }

    playGunshot(isAI) {
      if (!this.ctx || !this.settings.sound) return;
      const now = this.ctx.currentTime;
      if (isAI && now - this.lastShotAt < 0.05) return;
      if (!isAI) this.lastShotAt = now;
      const vol = isAI ? 0.11 : 0.42;

      // Crisp muzzle crack
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = isAI ? 900 : 1200 + Math.random() * 250;
      f.Q.value = 0.85;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      n.connect(f).connect(g).connect(this.sfxGain);
      n.start(now, Math.random() * 1.2, 0.12);

      // Heavy .50-cal low thump
      if (!isAI) {
        const o = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(145 + Math.random() * 18, now);
        o.frequency.exponentialRampToValueAtTime(38, now + 0.075);
        og.gain.setValueAtTime(0.45, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        o.connect(og).connect(this.sfxGain);
        o.start(now);
        o.stop(now + 0.09);
      }
    }

    playHit(kill) {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = kill ? 'triangle' : 'square';
      o.frequency.setValueAtTime(kill ? 880 : 1550, t);
      if (kill) o.frequency.exponentialRampToValueAtTime(1320, t + 0.09);
      g.gain.setValueAtTime(kill ? 0.18 : 0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (kill ? 0.13 : 0.045));
      o.connect(g).connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.15);
    }

    playReload() {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      // Metallic latch + bolt rack double-clack
      [0, 0.24, 0.56].forEach((off, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(idx === 2 ? 320 : 210 + idx * 70, t + off);
        o.frequency.exponentialRampToValueAtTime(idx === 2 ? 640 : 110, t + off + 0.07);
        g.gain.setValueAtTime(0.22, t + off);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.09);
        o.connect(g).connect(this.sfxGain);
        o.start(t + off);
        o.stop(t + off + 0.1);
      });
    }

    playOverheat() {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 2800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      n.connect(f).connect(g).connect(this.sfxGain);
      n.start(t, 0, 0.7);
    }

    playExplosion(size) {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      const s = Math.max(0.5, Math.min(2.2, size || 1.0));
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(650 * s, t);
      f.frequency.exponentialRampToValueAtTime(85, t + 0.55 * s);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.52 * Math.min(1.3, s), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6 * s);
      n.connect(f).connect(g).connect(this.sfxGain);
      n.start(t, Math.random() * 0.5, 0.65 * s);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(92, t);
      sub.frequency.exponentialRampToValueAtTime(24, t + 0.42 * s);
      sg.gain.setValueAtTime(0.55, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.48 * s);
      sub.connect(sg).connect(this.sfxGain);
      sub.start(t);
      sub.stop(t + 0.5 * s);
    }

    playSplash() {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1100;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      n.connect(f).connect(g).connect(this.sfxGain);
      n.start(t, Math.random(), 0.28);
    }

    playMissileLaunch() {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(420, t);
      f.frequency.exponentialRampToValueAtTime(1900, t + 0.55);
      f.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.01, t);
      g.gain.linearRampToValueAtTime(0.65, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      n.connect(f).connect(g).connect(this.sfxGain);
      n.start(t, 0, 1.2);
    }

    playAlarm(type) {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      if (type === 'gq') {
        // General Quarters rapid two-tone klaxon
        for (let i = 0; i < 3; i++) {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(520, t + i * 0.34);
          o.frequency.linearRampToValueAtTime(760, t + i * 0.34 + 0.16);
          g.gain.setValueAtTime(0.18, t + i * 0.34);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.34 + 0.30);
          o.connect(g).connect(this.sfxGain);
          o.start(t + i * 0.34);
          o.stop(t + i * 0.34 + 0.32);
        }
      } else {
        // Supersonic missile lock warning double-beep
        for (let i = 0; i < 4; i++) {
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(1180, t + i * 0.16);
          g.gain.setValueAtTime(0.14, t + i * 0.16);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 0.11);
          o.connect(g).connect(this.sfxGain);
          o.start(t + i * 0.16);
          o.stop(t + i * 0.16 + 0.12);
        }
      }
    }

    playThunder() {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(240, t);
      f.frequency.exponentialRampToValueAtTime(55, t + 1.8);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
      n.connect(f).connect(g).connect(this.sfxGain);
      n.start(t, 0, 2.1);
    }

    playRadioBeep() {
      if (!this.ctx || !this.settings.sound) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = 1850;
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      o.connect(g).connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.06);
    }

    speak(text) {
      if (!this.settings.voices) return;
      const now = Date.now();
      if (now - this.lastVoiceAt < 2600) return;
      this.lastVoiceAt = now;
      this.playRadioBeep();
      try {
        if (window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined') {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          u.rate = 1.12;
          u.pitch = 0.92;
          u.volume = 0.72;
          window.speechSynthesis.speak(u);
        }
      } catch (_) {}
    }

    vibrate(ms) {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
          window.AndroidBridge.vibrate(ms);
        } else if (navigator.vibrate) {
          navigator.vibrate(ms);
        }
      } catch (_) {}
    }
  }

  root.SOF_AUDIO = new SoundEngine();
})(window);
