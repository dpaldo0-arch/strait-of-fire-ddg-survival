#!/usr/bin/env node
/* Automated headless verification suite for STRAIT OF FIRE — DDG Survival */
const assert = require('assert');
const D = require('../web/js/data.js');
global.SOF_DATA = D;
const S = require('../web/js/storage.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('  [PASS]', name);
}

console.log('Running STRAIT OF FIRE automated verification suite...');

check('15 campaign levels exist and every single one lasts EXACTLY 300 seconds', () => {
  assert.strictEqual(D.CAMPAIGN_LEVELS.length, 15);
  assert.strictEqual(D.LEVEL_DURATION, 300);
  let total = 0;
  for (let i = 0; i < 15; i++) {
    const lvl = D.CAMPAIGN_LEVELS[i];
    assert.strictEqual(lvl.level, i + 1);
    assert.strictEqual(lvl.duration, 300, `Level ${i + 1} duration != 300`);
    assert.ok(D.ENVIRONMENTS[lvl.env], `Level ${i + 1} env invalid: ${lvl.env}`);
    assert.ok(lvl.pool.length > 0);
    for (const [eid, w] of lvl.pool) {
      assert.ok(D.ENEMY_TYPES[eid], `Unknown enemy ${eid} in level ${i + 1}`);
      assert.ok(w > 0);
    }
    total += lvl.duration;
  }
  assert.strictEqual(total, 4500, 'Total campaign duration must be 4500s (75 min)');
});

check('All 12 fictional enemy types defined with valid combat stats', () => {
  const expected = [
    'pirate_boat', 'fast_attack', 'armored_gunboat', 'usv',
    'small_drone', 'large_drone', 'kamikaze_drone', 'helicopter',
    'rocket', 'supersonic_missile', 'ufo', 'boss_vessel'
  ];
  for (const id of expected) {
    const e = D.ENEMY_TYPES[id];
    assert.ok(e, `Missing enemy ${id}`);
    assert.ok(e.hp > 0 && e.speed > 0 && e.damage > 0 && e.hitRadius > 0);
  }
  assert.strictEqual(Object.keys(D.ENEMY_TYPES).length, 12);
});

check('Six .50-caliber turret stations with valid firing arcs', () => {
  assert.strictEqual(D.TURRET_STATIONS.length, 6);
  D.TURRET_STATIONS.forEach((st, idx) => {
    assert.strictEqual(st.id, idx);
    assert.ok(st.yawMax > st.yawMin && st.pitchMax > st.pitchMin);
  });
});

check('Ship health condition bands match exact specification', () => {
  assert.strictEqual(D.getHealthCondition(10000, 10000).label, 'Fully operational');
  assert.strictEqual(D.getHealthCondition(8000, 10000).label, 'Fully operational');
  assert.strictEqual(D.getHealthCondition(7900, 10000).label, 'Minor damage');
  assert.strictEqual(D.getHealthCondition(6000, 10000).label, 'Minor damage');
  assert.strictEqual(D.getHealthCondition(5900, 10000).label, 'Smoke and equipment damage');
  assert.strictEqual(D.getHealthCondition(4000, 10000).label, 'Smoke and equipment damage');
  assert.strictEqual(D.getHealthCondition(3900, 10000).label, 'Major fires and emergency alarms');
  assert.strictEqual(D.getHealthCondition(2000, 10000).label, 'Major fires and emergency alarms');
  assert.strictEqual(D.getHealthCondition(1900, 10000).label, 'Critical condition');
  assert.strictEqual(D.getHealthCondition(100, 10000).label, 'Critical condition');
  assert.strictEqual(D.getHealthCondition(0, 10000).label, 'Ship lost');
});

check('Defensive missile starting inventory is strictly 8', () => {
  assert.strictEqual(D.CAMPAIGN_MISSILES_START, 8);
  const st = S.defaultState();
  assert.strictEqual(st.campaign.missilesLeft, 8);
  assert.strictEqual(st.stats.defensiveMissilesRemaining, 8);
});

check('All 10 upgrades scale properly and cap at max level 5', () => {
  assert.strictEqual(D.UPGRADES.length, 10);
  const base = D.getUpgradeStats({});
  const maxL = {};
  D.UPGRADES.forEach(u => {
    maxL[u.id] = 5;
    assert.ok(D.getUpgradeCost(u.id, 0) > 0);
    assert.strictEqual(D.getUpgradeCost(u.id, 5), Infinity);
  });
  const maxed = D.getUpgradeStats(maxL);
  assert.ok(maxed.reloadTime < base.reloadTime);
  assert.ok(maxed.heatPerShot < base.heatPerShot);
  assert.ok(maxed.beltCapacity > base.beltCapacity);
  assert.ok(maxed.maxShipHp === 15000);
  assert.ok(maxed.dcRepairPerSec > base.dcRepairPerSec);
  assert.ok(maxed.aiFireMult > base.aiFireMult);
});

check('All 7 naval achievements unlock cleanly via criteria', () => {
  assert.strictEqual(D.ACHIEVEMENTS.length, 7);
  const state = S.defaultState();
  state.stats.missionsCompleted = 3;
  state.stats.dronesDestroyed = 25;
  state.stats.boatsDestroyed = 50;
  state.stats.longestSurvival = 300;
  state.stats.totalDamageRepaired = 5000;
  state.stats.survivedCritical = true;
  state.stats.campaignCleared = true;
  const unlocked = S.checkAchievements(state);
  assert.strictEqual(unlocked.length, 7);
  assert.strictEqual(S.checkAchievements(state).length, 0); // idempotent
});

check('All 9 crew roles and all 12 requested voice lines present', () => {
  assert.strictEqual(D.CREW_ROLES.length, 9);
  const texts = Object.values(D.VOICE_LINES).map(v => v.text);
  const req = [
    'General quarters! General quarters!',
    'Incoming hostile contacts!',
    'Reloading! Cover me!',
    'Damage control teams responding!',
    'Multiple drones inbound!',
    "We're taking damage!",
    'Keep those guns firing!',
    'Engineering reports propulsion is still available!',
    'Five minutes! Hold the line!',
    'All hands, brace for impact!',
    'Good shooting, Gunner!',
    'We made it through!'
  ];
  for (const line of req) {
    assert.ok(texts.includes(line), `Missing voice line: ${line}`);
  }
});

check('Save/load round-trip preserves campaign HP, missiles, upgrades, and stats', () => {
  const mem = {};
  global.localStorage = {
    getItem: k => mem[k] || null,
    setItem: (k, v) => { mem[k] = String(v); }
  };
  const st = S.defaultState();
  st.campaign.active = true;
  st.campaign.level = 7;
  st.campaign.shipHp = 6420;
  st.campaign.missilesLeft = 5;
  st.campaign.turretId = 3;
  st.credits = 890;
  st.upgrades.reloadSpeed = 3;
  st.stats.highestScore = 12345;
  assert.strictEqual(S.save(st), true);

  const loaded = S.load();
  assert.strictEqual(loaded.campaign.level, 7);
  assert.strictEqual(loaded.campaign.shipHp, 6420);
  assert.strictEqual(loaded.campaign.missilesLeft, 5);
  assert.strictEqual(loaded.campaign.turretId, 3);
  assert.strictEqual(loaded.credits, 890);
  assert.strictEqual(loaded.upgrades.reloadSpeed, 3);
  assert.strictEqual(loaded.stats.highestScore, 12345);
});

console.log(`\nALL ${passed} AUTOMATED TEST GROUPS PASSED!`);
