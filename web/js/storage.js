/* STRAIT OF FIRE — DDG Survival
 * Local persistent storage with Android native SharedPreferences bridge support.
 * Auto-saves campaign state, upgrades, statistics, achievements, and settings offline.
 */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'strait_of_fire_save_v1';

  function defaultState() {
    const D = root.SOF_DATA;
    return {
      version: 1,
      credits: 200,
      upgrades: {
        reloadSpeed: 0,
        cooling: 0,
        beltCapacity: 0,
        stability: 0,
        turretSpeed: 0,
        friendlyAI: 0,
        shipArmor: 0,
        damageControl: 0,
        visibility: 0,
        aimAssist: 0
      },
      campaign: {
        active: false,
        level: 1,
        shipHp: D.BASE_SHIP_HP,
        missilesLeft: D.CAMPAIGN_MISSILES_START,
        turretId: 0,
        score: 0,
        turretsOperational: [true, true, true, true, true, true]
      },
      stats: {
        totalEnemiesDestroyed: 0,
        boatsDestroyed: 0,
        dronesDestroyed: 0,
        totalRoundsFired: 0,
        totalRoundsHit: 0,
        missionsCompleted: 0,
        longestSurvival: 0,
        totalDamageSustained: 0,
        totalDamageRepaired: 0,
        defensiveMissilesRemaining: D.CAMPAIGN_MISSILES_START,
        highestScore: 0,
        survivedCritical: false,
        campaignCleared: false
      },
      achievements: [],
      settings: {
        sound: true,
        music: true,
        voices: true,
        vibration: true,
        graphics: 'high',
        fpsCap: 60,
        sensitivity: 1.0,
        autoReload: true,
        aimAssist: true,
        gyroscope: false,
        swapControls: false,
        buttonScale: 1.0,
        buttonOpacity: 0.88,
        fireOffsetY: 0
      }
    };
  }

  function mergeDeep(target, src) {
    if (!src || typeof src !== 'object') return target;
    Object.keys(src).forEach(k => {
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && target[k] && typeof target[k] === 'object') {
        mergeDeep(target[k], src[k]);
      } else if (src[k] !== undefined) {
        target[k] = src[k];
      }
    });
    return target;
  }

  function readRaw() {
    try {
      if (root.AndroidBridge && typeof root.AndroidBridge.loadSave === 'function') {
        const nativeData = root.AndroidBridge.loadSave();
        if (nativeData && nativeData.length > 2) return nativeData;
      }
    } catch (_) {}
    try {
      if (root.localStorage) {
        return root.localStorage.getItem(STORAGE_KEY);
      }
    } catch (_) {}
    return null;
  }

  function writeRaw(str) {
    try {
      if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, str);
    } catch (_) {}
    try {
      if (root.AndroidBridge && typeof root.AndroidBridge.saveData === 'function') {
        root.AndroidBridge.saveData(str);
      }
    } catch (_) {}
  }

  function load() {
    const state = defaultState();
    const raw = readRaw();
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        mergeDeep(state, parsed);
        if (!Array.isArray(state.achievements)) state.achievements = [];
        if (!Array.isArray(state.campaign.turretsOperational) || state.campaign.turretsOperational.length !== 6) {
          state.campaign.turretsOperational = [true, true, true, true, true, true];
        }
      } catch (_) {}
    }
    return state;
  }

  function save(state) {
    try {
      state.stats.defensiveMissilesRemaining = state.campaign.missilesLeft;
      writeRaw(JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  function resetAll() {
    const state = defaultState();
    save(state);
    return state;
  }

  function checkAchievements(state) {
    const D = root.SOF_DATA;
    const newlyUnlocked = [];
    for (const ach of D.ACHIEVEMENTS) {
      if (!state.achievements.includes(ach.id) && ach.check(state.stats)) {
        state.achievements.push(ach.id);
        newlyUnlocked.push(ach);
      }
    }
    return newlyUnlocked;
  }

  const API = { STORAGE_KEY, defaultState, load, save, resetAll, checkAchievements };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  } else {
    root.SOF_STORAGE = API;
  }
})(typeof window !== 'undefined' ? window : globalThis);
