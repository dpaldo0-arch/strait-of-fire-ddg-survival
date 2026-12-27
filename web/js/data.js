/* STRAIT OF FIRE — DDG Survival
 * Core game data, constants, campaign levels (15 x 300s), enemies, upgrades, achievements, crew & voice lines.
 * Pure JS, works in both browser and Node.js test runner.
 */
(function (root) {
  'use strict';

  const LEVEL_DURATION = 300; // Exactly 5 minutes (300s) of active gameplay per campaign level
  const CAMPAIGN_LEVEL_COUNT = 15;
  const CAMPAIGN_MISSILES_START = 8; // 8 defensive missiles across ENTIRE campaign
  const BASE_SHIP_HP = 10000;

  const GRAPHICS_PRESETS = {
    low:    { pixelRatio: 0.75, oceanSegs: 40, particles: 0.45, rainCount: 220, shadows: false, wakeDetail: 0.5, fogDensityMult: 1.15, coastlineDetail: 1 },
    medium: { pixelRatio: 1.0,  oceanSegs: 64, particles: 0.75, rainCount: 450, shadows: false, wakeDetail: 0.8, fogDensityMult: 1.0,  coastlineDetail: 1 },
    high:   { pixelRatio: 1.35, oceanSegs: 88, particles: 1.0,  rainCount: 750, shadows: true,  wakeDetail: 1.0, fogDensityMult: 0.95, coastlineDetail: 2 },
    ultra:  { pixelRatio: 1.75, oceanSegs: 112, particles: 1.35, rainCount: 1100, shadows: true, wakeDetail: 1.25, fogDensityMult: 0.9, coastlineDetail: 2 }
  };

  // Six .50-caliber gun turret stations mounted across our fictional DDG
  // Ship coordinate system: +Z is stern (aft), -Z is bow (forward), -X is port, +X is starboard, +Y is up.
  const TURRET_STATIONS = [
    { id: 0, code: 'M-1', name: 'Bow Port .50',        short: 'BOW PORT',   pos: [-2.6, 4.9, -15.5], baseYaw:  0.65, yawMin: -2.2, yawMax: 2.2, pitchMin: -0.32, pitchMax: 1.05, deckY: 3.8 },
    { id: 1, code: 'M-2', name: 'Bow Starboard .50',   short: 'BOW STBD',   pos: [ 2.6, 4.9, -15.5], baseYaw: -0.65, yawMin: -2.2, yawMax: 2.2, pitchMin: -0.32, pitchMax: 1.05, deckY: 3.8 },
    { id: 2, code: 'M-3', name: 'Bridge Wing Port',    short: 'PORT WING',  pos: [-5.8, 8.6,  -3.8], baseYaw:  1.45, yawMin: -2.5, yawMax: 2.5, pitchMin: -0.45, pitchMax: 1.15, deckY: 7.5 },
    { id: 3, code: 'M-4', name: 'Bridge Wing Stbd',    short: 'STBD WING',  pos: [ 5.8, 8.6,  -3.8], baseYaw: -1.45, yawMin: -2.5, yawMax: 2.5, pitchMin: -0.45, pitchMax: 1.15, deckY: 7.5 },
    { id: 4, code: 'M-5', name: 'Midship Port .50',    short: 'MID PORT',   pos: [-5.2, 5.2,   7.5], baseYaw:  1.75, yawMin: -2.6, yawMax: 2.6, pitchMin: -0.35, pitchMax: 1.15, deckY: 4.1 },
    { id: 5, code: 'M-6', name: 'Aft Fantail .50',     short: 'AFT GUN',    pos: [ 0.0, 5.2,  21.5], baseYaw:  Math.PI, yawMin: -2.9, yawMax: 2.9, pitchMin: -0.30, pitchMax: 1.18, deckY: 4.1 }
  ];

  // 12 Fictional Enemy Types
  const ENEMY_TYPES = {
    pirate_boat: {
      id: 'pirate_boat', name: 'Pirate Skiff', category: 'boat',
      hp: 42, speed: 15, damage: 110, fireInterval: 3.2, score: 100, credits: 14,
      hitRadius: 3.6, minAlt: 0, maxAlt: 0, pattern: 'weave', color: '#8a5d3b', scale: 1.0,
      threatLevel: 1, surface: true
    },
    fast_attack: {
      id: 'fast_attack', name: 'Fast Attack Boat', category: 'boat',
      hp: 85, speed: 24, damage: 185, fireInterval: 2.4, score: 180, credits: 24,
      hitRadius: 4.2, minAlt: 0, maxAlt: 0, pattern: 'flank', color: '#51615c', scale: 1.15,
      threatLevel: 2, surface: true
    },
    armored_gunboat: {
      id: 'armored_gunboat', name: 'Armored Gunboat', category: 'boat',
      hp: 250, speed: 10, damage: 290, fireInterval: 2.0, score: 320, credits: 42,
      hitRadius: 5.5, minAlt: 0, maxAlt: 0, pattern: 'broadside', color: '#42494d', scale: 1.35,
      threatLevel: 3, surface: true
    },
    usv: {
      id: 'usv', name: 'Ghost USV', category: 'boat',
      hp: 65, speed: 28, damage: 460, fireInterval: 99, score: 240, credits: 32,
      hitRadius: 3.5, minAlt: 0, maxAlt: 0, pattern: 'ram', color: '#24292e', scale: 1.0,
      threatLevel: 3, surface: true, rammer: true
    },
    small_drone: {
      id: 'small_drone', name: 'Scout Drone', category: 'drone',
      hp: 26, speed: 21, damage: 75, fireInterval: 3.6, score: 120, credits: 16,
      hitRadius: 2.8, minAlt: 9, maxAlt: 22, pattern: 'orbit', color: '#39434d', scale: 1.0,
      threatLevel: 1, surface: false
    },
    large_drone: {
      id: 'large_drone', name: 'Combat UCAV', category: 'drone',
      hp: 110, speed: 27, damage: 210, fireInterval: 2.7, score: 260, credits: 34,
      hitRadius: 4.5, minAlt: 18, maxAlt: 34, pattern: 'strafe', color: '#4e554d', scale: 1.25,
      threatLevel: 2, surface: false
    },
    kamikaze_drone: {
      id: 'kamikaze_drone', name: 'Kamikaze Drone', category: 'drone',
      hp: 34, speed: 34, damage: 420, fireInterval: 99, score: 210, credits: 28,
      hitRadius: 3.1, minAlt: 8, maxAlt: 24, pattern: 'dive', color: '#d85b28', scale: 1.0,
      threatLevel: 3, surface: false, rammer: true
    },
    helicopter: {
      id: 'helicopter', name: 'Strike Helicopter', category: 'aircraft',
      hp: 280, speed: 16, damage: 300, fireInterval: 2.2, score: 420, credits: 56,
      hitRadius: 5.8, minAlt: 15, maxAlt: 28, pattern: 'hover', color: '#4a4e3f', scale: 1.25,
      threatLevel: 3, surface: false
    },
    rocket: {
      id: 'rocket', name: 'Incoming Rocket', category: 'missile',
      hp: 18, speed: 40, damage: 350, fireInterval: 99, score: 170, credits: 22,
      hitRadius: 3.2, minAlt: 6, maxAlt: 38, pattern: 'arc', color: '#c44028', scale: 1.1,
      threatLevel: 3, surface: false, rammer: true
    },
    supersonic_missile: {
      id: 'supersonic_missile', name: 'Supersonic Threat', category: 'missile',
      hp: 60, speed: 62, damage: 1150, fireInterval: 99, score: 600, credits: 75,
      hitRadius: 4.0, minAlt: 5, maxAlt: 18, pattern: 'mach', color: '#ff4228', scale: 1.35,
      threatLevel: 5, surface: false, rammer: true, supersonic: true
    },
    ufo: {
      id: 'ufo', name: 'Unknown Craft', category: 'aircraft',
      hp: 220, speed: 32, damage: 340, fireInterval: 2.5, score: 650, credits: 90,
      hitRadius: 4.8, minAlt: 20, maxAlt: 42, pattern: 'erratic', color: '#27d6c4', scale: 1.2,
      threatLevel: 4, surface: false
    },
    boss_vessel: {
      id: 'boss_vessel', name: 'Command Frigate Boss', category: 'boss',
      hp: 1650, speed: 6.5, damage: 430, fireInterval: 1.85, score: 2500, credits: 320,
      hitRadius: 11.5, minAlt: 0, maxAlt: 0, pattern: 'boss', color: '#2f353b', scale: 1.0,
      threatLevel: 5, surface: true, boss: true
    }
  };

  // Weather & Lighting moods
  const ENVIRONMENTS = {
    dawn: {
      skyTop: '#24476e', skyMid: '#6b7fa3', skyHorizon: '#e89d6c',
      fogColor: '#c98e6d', fogDensity: 0.0024,
      sunColor: '#ffd9ad', sunInt: 2.2, hemiSky: '#bfd2ec', hemiGround: '#4a5a68', hemiInt: 1.55,
      sunDir: [-0.45, 0.28, -0.85],
      oceanDeep: '#0d314f', oceanShallow: '#216e8c', waveAmp: 1.05, shipRoll: 0.022,
      rain: 0, lightning: false, nightLights: 0.35, searchlights: false
    },
    day: {
      skyTop: '#1f64a8', skyMid: '#5ca4db', skyHorizon: '#b9ddf0',
      fogColor: '#a6cfe6', fogDensity: 0.0020,
      sunColor: '#fff5e0', sunInt: 2.4, hemiSky: '#cfe8fa', hemiGround: '#3f5f78', hemiInt: 1.45,
      sunDir: [0.45, 0.72, -0.52],
      oceanDeep: '#083c60', oceanShallow: '#1b89ab', waveAmp: 0.9, shipRoll: 0.018,
      rain: 0, lightning: false, nightLights: 0.0, searchlights: false
    },
    sunset: {
      skyTop: '#243166', skyMid: '#94486b', skyHorizon: '#f58b4e',
      fogColor: '#bd6d52', fogDensity: 0.0026,
      sunColor: '#ffad68', sunInt: 2.3, hemiSky: '#c78ea8', hemiGround: '#423640', hemiInt: 1.4,
      sunDir: [0.62, 0.22, -0.75],
      oceanDeep: '#12294a', oceanShallow: '#48587a', waveAmp: 1.15, shipRoll: 0.025,
      rain: 0, lightning: false, nightLights: 0.55, searchlights: false
    },
    night: {
      skyTop: '#081429', skyMid: '#132847', skyHorizon: '#284569',
      fogColor: '#172c45', fogDensity: 0.0032,
      sunColor: '#b7d0f5', sunInt: 1.25, hemiSky: '#5878a3', hemiGround: '#243448', hemiInt: 1.25,
      sunDir: [-0.35, 0.52, -0.78],
      oceanDeep: '#071a2d', oceanShallow: '#15405e', waveAmp: 1.25, shipRoll: 0.028,
      rain: 0, lightning: false, nightLights: 1.0, searchlights: true
    },
    storm: {
      skyTop: '#1b2836', skyMid: '#314454', skyHorizon: '#536878',
      fogColor: '#3f515e', fogDensity: 0.0036,
      sunColor: '#c4d6e3', sunInt: 1.45, hemiSky: '#7d97ab', hemiGround: '#2e3c47', hemiInt: 1.45,
      sunDir: [0.32, 0.52, -0.79],
      oceanDeep: '#0c2738', oceanShallow: '#1f4b5e', waveAmp: 2.45, shipRoll: 0.065,
      rain: 1.0, lightning: true, nightLights: 0.85, searchlights: true
    },
    fog: {
      skyTop: '#3a4b59', skyMid: '#687b8a', skyHorizon: '#98a9b3',
      fogColor: '#8496a1', fogDensity: 0.0052,
      sunColor: '#e4ecf0', sunInt: 1.4, hemiSky: '#a8bdc7', hemiGround: '#3d4c54', hemiInt: 1.35,
      sunDir: [-0.2, 0.42, -0.88],
      oceanDeep: '#122c3b', oceanShallow: '#315466', waveAmp: 1.35, shipRoll: 0.032,
      rain: 0.25, lightning: false, nightLights: 0.6, searchlights: true
    },
    burning: {
      skyTop: '#2a2233', skyMid: '#61382e', skyHorizon: '#d16836',
      fogColor: '#7a402c', fogDensity: 0.0031,
      sunColor: '#ff9654', sunInt: 1.9, hemiSky: '#a86e5b', hemiGround: '#382522', hemiInt: 1.25,
      sunDir: [0.3, 0.30, -0.9],
      oceanDeep: '#142333', oceanShallow: '#483b3c', waveAmp: 1.55, shipRoll: 0.038,
      rain: 0.1, lightning: false, nightLights: 0.75, searchlights: true
    },
    finale: {
      skyTop: '#162140', skyMid: '#66304c', skyHorizon: '#ed743e',
      fogColor: '#703d3c', fogDensity: 0.0024,
      sunColor: '#ffb570', sunInt: 2.2, hemiSky: '#b5747d', hemiGround: '#302633', hemiInt: 1.35,
      sunDir: [0.32, 0.22, -0.92],
      oceanDeep: '#0f203b', oceanShallow: '#453b59', waveAmp: 1.85, shipRoll: 0.044,
      rain: 0.2, lightning: true, nightLights: 0.9, searchlights: true
    }
  };

  // All 15 Campaign Levels — EVERY level lasts EXACTLY 300 seconds (5 minutes)
  const CAMPAIGN_LEVELS = [
    {
      level: 1, name: 'First Contact', duration: LEVEL_DURATION, env: 'dawn',
      brief: 'Small pirate skiffs approaching through dawn haze. Learn turret fire, reload, and heat control.',
      spawnInterval: 2.9, maxConcurrent: 6, missileEvery: 0, bossAt: [],
      escortDamageEvent: false, creditBonus: 200,
      pool: [['pirate_boat', 75], ['fast_attack', 20], ['small_drone', 5]]
    },
    {
      level: 2, name: 'Drone Swarm', duration: LEVEL_DURATION, env: 'day',
      brief: 'Increasing numbers of agile aerial drones closing from multiple altitudes.',
      spawnInterval: 2.55, maxConcurrent: 8, missileEvery: 0, bossAt: [],
      escortDamageEvent: false, creditBonus: 240,
      pool: [['small_drone', 50], ['large_drone', 20], ['kamikaze_drone', 15], ['pirate_boat', 15]]
    },
    {
      level: 3, name: 'Pirate Ambush', duration: LEVEL_DURATION, env: 'day',
      brief: 'Coordinated waves of pirate skiffs and fast attack boats flanking port and starboard.',
      spawnInterval: 2.35, maxConcurrent: 9, missileEvery: 0, bossAt: [],
      escortDamageEvent: false, creditBonus: 280,
      pool: [['pirate_boat', 45], ['fast_attack', 35], ['armored_gunboat', 12], ['small_drone', 8]]
    },
    {
      level: 4, name: 'Night Watch', duration: LEVEL_DURATION, env: 'night',
      brief: 'Nighttime engagement under searchlights and bright tracer arcs.',
      spawnInterval: 2.25, maxConcurrent: 9, missileEvery: 0, bossAt: [],
      escortDamageEvent: false, creditBonus: 320,
      pool: [['pirate_boat', 25], ['fast_attack', 25], ['small_drone', 25], ['kamikaze_drone', 15], ['helicopter', 10]]
    },
    {
      level: 5, name: 'Incoming', duration: LEVEL_DURATION, env: 'sunset',
      brief: 'WARNING: Hostile rockets and supersonic threats detected! VLS interceptors standing by.',
      spawnInterval: 2.15, maxConcurrent: 10, missileEvery: 92, bossAt: [],
      escortDamageEvent: false, creditBonus: 380,
      pool: [['fast_attack', 24], ['armored_gunboat', 14], ['large_drone', 18], ['rocket', 24], ['small_drone', 20]]
    },
    {
      level: 6, name: 'Rough Seas', duration: LEVEL_DURATION, env: 'storm',
      brief: 'Severe storm in the Strait. Heavy pitch, rolling waves, lightning, and reduced visibility.',
      spawnInterval: 2.1, maxConcurrent: 10, missileEvery: 110, bossAt: [],
      escortDamageEvent: false, creditBonus: 420,
      pool: [['fast_attack', 25], ['armored_gunboat', 18], ['kamikaze_drone', 20], ['helicopter', 15], ['rocket', 12], ['usv', 10]]
    },
    {
      level: 7, name: 'Ghost Fleet', duration: LEVEL_DURATION, env: 'fog',
      brief: 'Sleek unmanned surface vessels emerging from dense coastal fog.',
      spawnInterval: 2.0, maxConcurrent: 10, missileEvery: 130, bossAt: [],
      escortDamageEvent: false, creditBonus: 460,
      pool: [['usv', 40], ['fast_attack', 20], ['small_drone', 15], ['kamikaze_drone', 15], ['armored_gunboat', 10]]
    },
    {
      level: 8, name: 'Swarm Attack', duration: LEVEL_DURATION, env: 'sunset',
      brief: 'Mass saturation attack: boats, USVs, and heavy drone formations from all quarters.',
      spawnInterval: 1.75, maxConcurrent: 12, missileEvery: 120, bossAt: [],
      escortDamageEvent: false, creditBonus: 500,
      pool: [['pirate_boat', 20], ['fast_attack', 20], ['usv', 14], ['small_drone', 18], ['large_drone', 14], ['kamikaze_drone', 14]]
    },
    {
      level: 9, name: 'Burning Steel', duration: LEVEL_DURATION, env: 'burning',
      brief: 'Sustained bombardment pushes Damage Control to its limit. Hold the ship together!',
      spawnInterval: 1.75, maxConcurrent: 12, missileEvery: 98, bossAt: [],
      escortDamageEvent: false, creditBonus: 550,
      pool: [['armored_gunboat', 24], ['helicopter', 16], ['rocket', 20], ['large_drone', 16], ['usv', 14], ['kamikaze_drone', 10]]
    },
    {
      level: 10, name: 'Midnight Fury', duration: LEVEL_DURATION, env: 'night',
      brief: 'Intense midnight assault with helicopters, missiles, and unidentified aerial contacts.',
      spawnInterval: 1.65, maxConcurrent: 13, missileEvery: 88, bossAt: [],
      escortDamageEvent: false, creditBonus: 620,
      pool: [['fast_attack', 18], ['usv', 16], ['kamikaze_drone', 16], ['helicopter', 16], ['rocket', 16], ['ufo', 8], ['armored_gunboat', 10]]
    },
    {
      level: 11, name: 'Broken Escort', duration: LEVEL_DURATION, env: 'fog',
      brief: 'Friendly escort ships are taking heavy fire! Intercept threats across the entire fleet.',
      spawnInterval: 1.6, maxConcurrent: 13, missileEvery: 95, bossAt: [],
      escortDamageEvent: true, creditBonus: 680,
      pool: [['armored_gunboat', 20], ['fast_attack', 18], ['usv', 16], ['large_drone', 16], ['rocket', 16], ['helicopter', 14]]
    },
    {
      level: 12, name: 'Iron Rain', duration: LEVEL_DURATION, env: 'storm',
      brief: 'Continuous sky assault: drones, rockets, helicopters, and unidentified craft.',
      spawnInterval: 1.5, maxConcurrent: 14, missileEvery: 85, bossAt: [],
      escortDamageEvent: true, creditBonus: 740,
      pool: [['small_drone', 18], ['large_drone', 20], ['kamikaze_drone', 20], ['helicopter', 14], ['rocket', 20], ['ufo', 8]]
    },
    {
      level: 13, name: 'Last Line of Defense', duration: LEVEL_DURATION, env: 'burning',
      brief: 'Full-spectrum hostile task force bearing down on the Strait channel.',
      spawnInterval: 1.45, maxConcurrent: 14, missileEvery: 80, bossAt: [],
      escortDamageEvent: true, creditBonus: 820,
      pool: [['fast_attack', 15], ['armored_gunboat', 18], ['usv', 15], ['kamikaze_drone', 15], ['helicopter', 12], ['rocket', 15], ['ufo', 10]]
    },
    {
      level: 14, name: 'No Turning Back', duration: LEVEL_DURATION, env: 'storm',
      brief: 'Two massive hostile Command Frigates block the channel. Destroy them and survive!',
      spawnInterval: 1.65, maxConcurrent: 13, missileEvery: 86, bossAt: [40, 175],
      escortDamageEvent: true, creditBonus: 1000,
      pool: [['fast_attack', 18], ['armored_gunboat', 16], ['usv', 16], ['kamikaze_drone', 16], ['rocket', 16], ['helicopter', 10], ['ufo', 8]]
    },
    {
      level: 15, name: 'Escape from Hormuz', duration: LEVEL_DURATION, env: 'finale',
      brief: 'Final five minutes before open ocean. Hold every gun, protect the fleet, and break out!',
      spawnInterval: 1.38, maxConcurrent: 15, missileEvery: 72, bossAt: [55, 195],
      escortDamageEvent: true, creditBonus: 1500,
      pool: [['pirate_boat', 8], ['fast_attack', 14], ['armored_gunboat', 16], ['usv', 14], ['small_drone', 10], ['large_drone', 10], ['kamikaze_drone', 12], ['helicopter', 10], ['rocket', 10], ['ufo', 6]]
    }
  ];

  // 10 Arcade Upgrades (credits only, zero real money)
  const UPGRADES = [
    { id: 'reloadSpeed',   name: 'Faster Reloading',       desc: 'Reduces mandatory ammo belt reload time.',          max: 5, baseCost: 140, costStep: 120, unit: '% faster', perLvl: 12 },
    { id: 'cooling',       name: 'Improved Gun Cooling',   desc: 'Slower barrel heat build-up & faster cooldown.',    max: 5, baseCost: 150, costStep: 125, unit: '% cooler', perLvl: 14 },
    { id: 'beltCapacity',  name: 'Ammo Belt Capacity',     desc: 'Larger .50-cal belt before needing reload.',        max: 5, baseCost: 160, costStep: 135, unit: ' rounds',  perLvl: 20 },
    { id: 'stability',     name: 'Gun Stability',          desc: 'Tighter tracer grouping & reduced recoil kick.',    max: 5, baseCost: 130, costStep: 110, unit: '% steadier', perLvl: 14 },
    { id: 'turretSpeed',   name: 'Turret Rotation',        desc: 'Snappier slewing speed for tracking fast threats.', max: 5, baseCost: 120, costStep: 100, unit: '% faster', perLvl: 14 },
    { id: 'friendlyAI',    name: 'Friendly AI Crew',       desc: 'Other five DDG turrets fire faster & hit harder.',  max: 5, baseCost: 180, costStep: 150, unit: '% eff.',   perLvl: 18 },
    { id: 'shipArmor',     name: 'Stronger Ship Armor',    desc: 'Adds +1,000 max HP & reduces incoming hull damage.',max: 5, baseCost: 200, costStep: 170, unit: ' armor',   perLvl: 10 },
    { id: 'damageControl', name: 'Damage Control Teams',   desc: 'DC sailors extinguish fires & repair HP faster.',   max: 5, baseCost: 190, costStep: 160, unit: '% faster', perLvl: 22 },
    { id: 'visibility',    name: 'Enhanced Visibility',    desc: 'Brighter night searchlights, optics & contrast.',   max: 5, baseCost: 130, costStep: 110, unit: '% clearer', perLvl: 15 },
    { id: 'aimAssist',     name: 'Aiming Assistance',      desc: 'Stronger optional reticle lock magnetism.',          max: 5, baseCost: 140, costStep: 120, unit: '% assist', perLvl: 16 }
  ];

  // 7 Naval Achievements
  const ACHIEVEMENTS = [
    { id: 'first_contact',       title: 'First Contact',         desc: 'Complete Level 1 — First Contact.',                   check: s => s.missionsCompleted >= 1 },
    { id: 'drone_slayer',        title: 'Drone Slayer',          desc: 'Destroy 25 aerial drones across all sorties.',        check: s => s.dronesDestroyed >= 25 },
    { id: 'guardian_fleet',      title: 'Guardian of the Fleet', desc: 'Destroy 50 hostile boats or surface vessels.',        check: s => s.boatsDestroyed >= 50 },
    { id: 'hold_the_line',       title: 'Hold the Line',         desc: 'Survive at least 15 minutes total in combat.',        check: s => s.longestSurvival >= 300 && s.missionsCompleted >= 3 },
    { id: 'unsinkable',          title: 'Unsinkable',            desc: 'Repair 5,000 cumulative ship HP via Damage Control.', check: s => s.totalDamageRepaired >= 5000 },
    { id: 'last_gun_standing',   title: 'Last Gun Standing',     desc: 'Complete a mission with ship HP under 25%.',          check: s => s.survivedCritical === true },
    { id: 'king_of_the_strait',  title: 'King of the Strait',    desc: 'Complete all 15 Campaign levels.',                    check: s => s.campaignCleared === true }
  ];

  // 9 Friendly AI Crew Roles
  const CREW_ROLES = [
    { id: 'CO',   title: 'Commanding Officer',        callsign: 'ACTUAL' },
    { id: 'OOD',  title: 'Officer of the Deck',       callsign: 'CONN' },
    { id: 'GM',   title: "Gunner's Mate",             callsign: 'MOUNT' },
    { id: 'LOAD', title: 'Ammunition Loader',         callsign: 'LOADER' },
    { id: 'DC',   title: 'Damage Controlman',         callsign: 'DC CENTRAL' },
    { id: 'ENG',  title: 'Engineman',                 callsign: 'MAIN ENG' },
    { id: 'CS',   title: 'Combat Systems',            callsign: 'CIC' },
    { id: 'LO',   title: 'Lookout',                   callsign: 'PORT LOOKOUT' },
    { id: 'HM',   title: 'Medical Personnel',         callsign: 'CORPSMAN' }
  ];

  // All 12 exact voice lines requested
  const VOICE_LINES = {
    generalQuarters: { role: 'CO',   text: 'General quarters! General quarters!' },
    incoming:        { role: 'CS',   text: 'Incoming hostile contacts!' },
    reloading:       { role: 'LOAD', text: 'Reloading! Cover me!' },
    dcResponding:    { role: 'DC',   text: 'Damage control teams responding!' },
    multipleDrones:  { role: 'LO',   text: 'Multiple drones inbound!' },
    takingDamage:    { role: 'OOD',  text: "We're taking damage!" },
    keepFiring:      { role: 'CO',   text: 'Keep those guns firing!' },
    propulsionOk:    { role: 'ENG',  text: 'Engineering reports propulsion is still available!' },
    fiveMinutes:     { role: 'OOD',  text: 'Five minutes! Hold the line!' },
    brace:           { role: 'CO',   text: 'All hands, brace for impact!' },
    goodShooting:    { role: 'GM',   text: 'Good shooting, Gunner!' },
    madeIt:          { role: 'CO',   text: 'We made it through!' }
  };

  function getUpgradeCost(id, currentLevel) {
    const u = UPGRADES.find(x => x.id === id);
    if (!u || currentLevel >= u.max) return Infinity;
    return u.baseCost + currentLevel * u.costStep;
  }

  function getUpgradeStats(levels) {
    const lv = (k) => Math.max(0, Math.min(5, (levels && levels[k]) || 0));
    return {
      reloadTime:      Math.max(0.85, 2.35 * (1 - lv('reloadSpeed') * 0.12)),
      heatPerShot:     0.0175 * (1 - lv('cooling') * 0.095),
      coolRate:        0.24 * (1 + lv('cooling') * 0.16),
      beltCapacity:    100 + lv('beltCapacity') * 20,
      spread:          0.014 * (1 - lv('stability') * 0.14),
      recoilKick:      1.0 * (1 - lv('stability') * 0.13),
      turretSpeedMult: 1 + lv('turretSpeed') * 0.14,
      aiFireMult:      1 + lv('friendlyAI') * 0.18,
      aiDamageMult:    1 + lv('friendlyAI') * 0.16,
      maxShipHp:       BASE_SHIP_HP + lv('shipArmor') * 1000,
      damageTakenMult: 1 - lv('shipArmor') * 0.065,
      dcRepairPerSec:  19 * (1 + lv('damageControl') * 0.24),
      visibilityBonus: lv('visibility') * 0.15,
      aimAssistStrength: 0.45 + lv('aimAssist') * 0.14
    };
  }

  function getHealthCondition(hp, maxHp) {
    const pct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;
    if (pct <= 0)   return { pct: 0,   tier: 5, label: 'Ship lost',                        color: '#ff2b2b' };
    if (pct < 20)   return { pct,      tier: 4, label: 'Critical condition',               color: '#ff3b30' };
    if (pct < 40)   return { pct,      tier: 3, label: 'Major fires and emergency alarms', color: '#ff7a18' };
    if (pct < 60)   return { pct,      tier: 2, label: 'Smoke and equipment damage',       color: '#f5b82e' };
    if (pct < 80)   return { pct,      tier: 1, label: 'Minor damage',                     color: '#b4e04d' };
    return                 { pct,      tier: 0, label: 'Fully operational',                color: '#34d399' };
  }

  const API = {
    LEVEL_DURATION,
    CAMPAIGN_LEVEL_COUNT,
    CAMPAIGN_MISSILES_START,
    BASE_SHIP_HP,
    GRAPHICS_PRESETS,
    TURRET_STATIONS,
    ENEMY_TYPES,
    ENVIRONMENTS,
    CAMPAIGN_LEVELS,
    UPGRADES,
    ACHIEVEMENTS,
    CREW_ROLES,
    VOICE_LINES,
    getUpgradeCost,
    getUpgradeStats,
    getHealthCondition
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  } else {
    root.SOF_DATA = API;
  }
})(typeof window !== 'undefined' ? window : globalThis);
