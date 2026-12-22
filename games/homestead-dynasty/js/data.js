// Homestead Dynasty · data.js
// Static game data: tiles, crops, jobs, machines, implements, buildings, plans, parcels, names.
'use strict';
const TS = 24,
  MW = 200,
  MH = 100,
  N = MW * MH,
  DAY_SEC = 15,
  YEAR_DAYS = 48,
  SEASON_DAYS = 12;
const T = {
  GRASS: 0,
  FOREST: 1,
  STUMPS: 2,
  ROUGH: 3,
  SOIL: 4,
  TILLED: 5,
  PLANTED: 6,
  RIPE: 7,
  SWATHED: 8,
  STUBBLE: 9,
  ROAD: 10,
  YARD: 11,
  WATER: 12,
  PASTURE: 13,
  MOWN: 14,
  GRAZED: 15,
  TOWN: 16,
};
const TNAME = [
  'Wild grass',
  'Forest',
  'Stumps',
  'Rough, rocky ground',
  'Cleared soil',
  'Tilled',
  'Planted',
  'Ripe',
  'Swathed',
  'Stubble',
  'Road',
  'Yard',
  'Water',
  'Pasture',
  'Mown hay',
  'Grazed pasture',
  'Town',
];
const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
const CROPS = [
  null,
  { key: 'wheat', name: 'Wheat', grow: 8, seed: 8, value: 56, ripe: '#d8b24a', cat: 'grain' },
  { key: 'canola', name: 'Canola', grow: 10, seed: 12, value: 88, ripe: '#e6d23a', cat: 'grain', swath: true },
  { key: 'corn', name: 'Corn', grow: 12, seed: 15, value: 100, ripe: '#b59e55', cat: 'corn' },
  { key: 'grass', name: 'Pasture grass', grow: 6, seed: 5, value: 0, ripe: '#5fbf48', cat: 'livestock' },
];
const JOBS = {
  fell: { name: 'Felling timber', cat: 'forestry' },
  mulch: { name: 'Mulching', cat: 'forestry' },
  grind: { name: 'Stump grinding', cat: 'forestry' },
  rock: { name: 'Rock picking', cat: 'tillage' },
  till: { name: 'Tillage', cat: 'tillage' },
  seed: { name: 'Seeding', cat: 'planting' },
  swath: { name: 'Swathing canola', cat: 'harvest' },
  hgrain: { name: 'Harvesting grain', cat: 'harvest' },
  hcorn: { name: 'Harvesting corn', cat: 'harvest' },
  fert: { name: 'Fertilizing', cat: 'planting' },
  spray: { name: 'Spraying weeds', cat: 'planting' },
  mow: { name: 'Mowing hay', cat: 'livestock' },
  bale: { name: 'Baling hay', cat: 'livestock' },
  cart: { name: 'Running the grain cart', cat: 'harvest' },
  skid: { name: 'Skidding logs', cat: 'forestry' },
  haul: { name: 'Hauling', cat: 'harvest' },
  lowboy: { name: 'Moving a machine', cat: 'harvest' },
};
// per-tile flags in G.fx
const FX = { FERT: 1, WEEDS: 2, SPRAYED: 4, LOGS: 8 };
// Town at the east edge: buyers your trucks deliver to.
const TOWN = { x0: 162, x1: 199 };
const BUYERS = [
  {
    id: 'elev',
    name: 'Prairie Pool Elevator',
    buys: ['wheat', 'canola', 'corn'],
    x: 170,
    y: 40,
    w: 8,
    h: 6,
    dock: { x: 174, y: 46.6 },
  },
  {
    id: 'mill',
    name: 'Tall Pine Sawmill',
    buys: ['logs', 'lumber'],
    x: 184,
    y: 52,
    w: 10,
    h: 7,
    dock: { x: 189, y: 51.2 },
  },
];
const GOODS = {
  wheat: { name: 'Wheat', unit: 'loads', crop: 1 },
  canola: { name: 'Canola', unit: 'loads', crop: 2 },
  corn: { name: 'Corn', unit: 'loads', crop: 3 },
  logs: { name: 'Logs', unit: 'logs', base: 34 },
  lumber: { name: 'Lumber', unit: 'bundles', base: 82 },
  hay: { name: 'Hay', unit: 'bales', base: 22 },
};
const SKILLS = ['forestry', 'tillage', 'planting', 'harvest', 'livestock'];
// Machines and implements live in catalog.js (brands, models, prices).
const CHAINSAW = { name: 'Chainsaw', job: 'fell', w: 1, ws: 0.55 };
// Buildings live in buildings.js.
const PLANS = {
  wheat: { name: 'Wheat', crop: 1, desc: 'Till, seed, combine with a grain header' },
  canola: { name: 'Canola', crop: 2, desc: 'Pays more; must be swathed before combining' },
  corn: { name: 'Corn', crop: 3, desc: 'Pays most, grows slowest; needs a corn head' },
  pasture: { name: 'Pasture', crop: 4, desc: 'Grass for cattle, sheep and goats (needs a barn for them)' },
  forestry: { name: 'Forestry', crop: 0, desc: 'Fell timber; the bush grows back' },
  idle: { name: 'Nothing', crop: 0, desc: 'Harvest what is planted, then rest' },
};
const PLAN_KEYS = Object.keys(PLANS);
const OLD_FOCUS = { mixed: 'wheat', grain: 'wheat', corn: 'corn', forestry: 'forestry', livestock: 'pasture' };
const planOf = h => h.plan || (h.plan = OLD_FOCUS[h.focus] || 'wheat');
const SPEC_NAME = { grain: 'Grain', corn: 'Corn', forestry: 'Forestry', livestock: 'Livestock' };
const TIER_BONUS = [0, 0.1, 0.2, 0.35];
const PARCELS = [
  { name: 'Home Place', x0: 2, y0: 2, x1: 56, y1: 47, price: 0, yx: 4, yy: 40 },
  { name: 'North Bush', x0: 59, y0: 2, x1: 112, y1: 47, price: 70000, yx: 61, yy: 40 },
  { name: 'Rock Flats', x0: 2, y0: 50, x1: 56, y1: 97, price: 55000, yx: 4, yy: 50 },
  { name: 'Creek Farm', x0: 59, y0: 50, x1: 112, y1: 97, price: 120000, yx: 61, yy: 50 },
  { name: 'Big Section', x0: 115, y0: 2, x1: 157, y1: 97, price: 260000, yx: 117, yy: 40 },
];
const YW = 16,
  YH = 8;
const MALE = [
  'Eli',
  'Jack',
  'Owen',
  'Silas',
  'Wes',
  'Cody',
  'Luke',
  'Hank',
  'Gus',
  'Levi',
  'Abe',
  'Cal',
  'Ike',
  'Roy',
  'Tate',
  'Wyatt',
  'Bram',
  'Finn',
];
const FEMALE = [
  'Ada',
  'June',
  'Mae',
  'Ruth',
  'Tess',
  'Nell',
  'Cora',
  'Lena',
  'Ivy',
  'Rose',
  'Faye',
  'Hazel',
  'Lucy',
  'Wren',
  'Opal',
  'Clara',
  'Beth',
  'Mila',
];
const SAVE_KEY = 'homestead-network-save-v1'; // the single save from before profiles (moved into one on start-up)
// Lots of cash-flow numbers in one place for tuning.
const ECON = {
  wage: 120,
  foodAdult: 8,
  foodKid: 3,
  fertCost: 6,
  sprayCost: 4,
  contractGrain: 0.85,
  contractLogs: 0.55,
  roadsideLogs: 0.5,
  paveTile: 150,
  yieldFert: 1.3,
  yieldWeeds: 0.65,
};
