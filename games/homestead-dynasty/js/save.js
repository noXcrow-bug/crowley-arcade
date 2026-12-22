// Homestead Dynasty · save.js
// Saving and loading, in save profiles: every farm you start is its own profile (one save each),
// listed on the title screen to continue, export or delete. Every save carries a version number;
// migrate() upgrades older saves step by step, so new features never break an existing game.
'use strict';

// ---- profiles ----
// hd-profiles holds the list (name, players, year, generation, money, when saved); each profile's
// game lives under hd-save:<id>. The single save from before profiles becomes the first profile.
const PROFILES_KEY = 'hd-profiles';
const profKey = id => 'hd-save:' + id;
function profiles() {
  try {
    const a = JSON.parse(localStorage.getItem(PROFILES_KEY) || '[]');
    return Array.isArray(a) ? a.sort((p, q) => (q.at || 0) - (p.at || 0)) : [];
  } catch (e) {
    return [];
  }
}
function writeProfiles(list) {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(list));
  } catch (e) {}
}
function newProfileId() {
  return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}
function profileMeta(o, id) {
  const yr = Math.floor((o.day || 0) / YEAR_DAYS) + 1;
  return {
    id,
    name: o.family || 'Farm',
    players: o.players || 1,
    year: yr,
    gen: o.generation || 1,
    money: Math.round(o.money || 0),
    homes: (o.hs || []).filter(h => h.owned).length,
    at: Date.now(),
  };
}
// the one save from before profiles: move it into a profile of its own (once)
function migrateLegacySave() {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (!s) return;
    const o = JSON.parse(s),
      id = newProfileId();
    o.profile = id;
    localStorage.setItem(profKey(id), JSON.stringify(o));
    const list = profiles();
    list.push({ ...profileMeta(o, id), at: Date.now() - 1000 });
    writeProfiles(list);
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {
    /* leave the old save where it is if anything goes wrong */
  }
}
function deleteProfile(id) {
  try {
    localStorage.removeItem(profKey(id));
  } catch (e) {}
  writeProfiles(profiles().filter(p => p.id !== id));
}
// the save as text: pages here can't download files, so Export shows it to copy (and tries the clipboard)
function profileText(id) {
  try {
    return localStorage.getItem(profKey(id)) || '';
  } catch (e) {
    return '';
  }
}
// a save file from Export becomes a new profile
function importProfile(text) {
  const o = JSON.parse(text);
  if (!o || !o.hs || !o.tiles || !o.people) throw new Error('not a Homestead Dynasty save');
  const id = newProfileId();
  o.profile = id;
  localStorage.setItem(profKey(id), JSON.stringify(o));
  const list = profiles();
  list.push(profileMeta(o, id));
  writeProfiles(list);
  return id;
}

// ---- compact arrays: run-length text, about a tenth of the plain JSON ----
function packArr(a, scale = 1) {
  let out = '',
    prev = null,
    n = 0;
  const flush = () => {
    if (n) out += (n > 1 ? n + '*' : '') + prev + ',';
  };
  for (let i = 0; i < a.length; i++) {
    const v = scale === 1 ? a[i] : Math.round(a[i] * scale);
    if (v === prev) n++;
    else {
      flush();
      prev = v;
      n = 1;
    }
  }
  flush();
  return { rle: out, scale };
}
function unpackArr(o) {
  if (Array.isArray(o)) return o;
  if (!o || typeof o.rle !== 'string') return o;
  const out = [],
    sc = o.scale || 1;
  for (const part of o.rle.split(',')) {
    if (!part) continue;
    const k = part.indexOf('*'),
      n = k < 0 ? 1 : +part.slice(0, k),
      v = +(k < 0 ? part : part.slice(k + 1)) / sc;
    for (let j = 0; j < n; j++) out.push(v);
  }
  return out;
}

const SAVE_VERSION = 7;

// Runtime-only fields that must never be written to a save.
const RUNTIME_HS = ['assign', 'crew', '_plan', '_pl', '_br', '_fb', '_seedLeft', '_tillLeft'];
const RUNTIME_VEH = ['ai', '_mvT', '_wait', '_ghost', '_rp', '_prog', 'raised'];

function save(quiet) {
  if (!G) return false;
  if (!G.profile) G.profile = newProfileId();
  try {
    const o = {
      ...G,
      saveVersion: SAVE_VERSION,
      tiles: packArr(G.tiles),
      crop: packArr(G.crop),
      growth: packArr(G.growth, 10),
      parcel: packArr(G.parcel),
      fx: packArr(G.fx),
      hs: G.hs.map(h => {
        const c = { ...h };
        RUNTIME_HS.forEach(k => delete c[k]);
        return c;
      }),
      vehicles: G.vehicles.map(v => {
        const c = { ...v };
        RUNTIME_VEH.forEach(k => delete c[k]);
        return c;
      }),
      impls: G.impls.map(m => {
        const c = { ...m };
        delete c.reserved;
        return c;
      }),
      mech: G.mech ? { on: G.mech.on, x: G.mech.x, y: G.mech.y } : undefined,
      butler: G.butler ? { on: G.butler.on } : undefined,
      people: G.people.map(p => {
        const c = { ...p };
        delete c.riding;
        return c;
      }),
    };
    localStorage.setItem(profKey(G.profile), JSON.stringify(o));
    const list = profiles().filter(p => p.id !== G.profile);
    list.push(profileMeta(G, G.profile));
    writeProfiles(list);
    return true;
  } catch (e) {
    // storage full or blocked: the game keeps running, but say so once in a while
    if (!quiet && (!save._warned || Date.now() - save._warned > 60000)) {
      save._warned = Date.now();
      if (typeof toast === 'function') toast('Could not save: browser storage is full. Delete or export an old farm on the title screen.', '#ff8a7a');
    }
    return false;
  }
}

// Each step takes a save at version n and returns it at version n+1.
const MIGRATIONS = {
  // v1 → v2: homestead "focus" became an explicit crop "plan"; mechanic and stray tracking added.
  1(o) {
    o.hs.forEach(h => {
      if (!h.plan) h.plan = OLD_FOCUS[h.focus] || 'wheat';
      delete h.focus;
    });
    return o;
  },
  // v2 → v3: map widened to 200 for the town; buildings became placed objects; logistics added.
  2(o) {
    const OW = 160,
      widen = (a, fill) => {
        const out = new Array(N).fill(fill);
        for (let y = 0; y < MH; y++) for (let x = 0; x < OW; x++) out[x + y * MW] = a[x + y * OW];
        return out;
      };
    o.tiles = widen(o.tiles, T.GRASS);
    o.crop = widen(o.crop, 0);
    o.growth = widen(o.growth, 0);
    o.parcel = widen(o.parcel, -1);
    o.fx = new Array(N).fill(0);
    o.blds = [];
    o.routes = [];
    o.shipQ = [];
    o.used = [];
    o.market.lumber = 1;
    o._convert = true;
    return o;
  },
  // v3 → v4: sheep, goats, pigs and hens join cattle (cattle stay in h.cows).
  3(o) {
    o.hs.forEach(h => {
      h.herd = h.herd || {};
      h.cows = h.cows || 0;
    });
    return o;
  },
  // v4 → v5: saves live in profiles and map arrays are packed (unpacked before migrating).
  4(o) {
    o.profile = o.profile || null;
    return o;
  },
  // v5 → v6: the Nanny became the Butler (who also chauffeurs adults, families and hired hands).
  5(o) {
    if (o.nanny && !o.butler) o.butler = o.nanny;
    delete o.nanny;
    return o;
  },
  // v6 → v7: timber harvest toggle per homestead; the neighbour's seed loan.
  6(o) {
    o.hs.forEach(h => (h.timber = !!h.timber));
    o.loan = o.loan || null;
    o.loanNo = o.loanNo || 0;
    return o;
  },
};
// one-off fix-ups that need the live game (G) after a migration
function postLoad() {
  if (G._convert) {
    for (let y = 0; y < MH; y++)
      for (const x of [159, 160]) ((G.tiles[x + y * MW] = T.ROAD), (G.parcel[x + y * MW] = -1));
    genTown();
    rebuildOcc();
    G.hs.forEach(h => {
      const b = h.b || {};
      const types = [];
      if (b.house) types.push('house');
      if (b.shed) types.push('shedS');
      if (b.shop) types.push('shopS');
      if (b.silo) types.push('binS', 'binS');
      if (b.barn) types.push('barnS');
      if (types.length) seedBuildings(h, types);
      delete h.b;
    });
    G.vehicles.forEach(v => {
      if (bAt(v.x, v.y)) {
        const h = hsAt(v.x, v.y) || G.hs[0];
        const s = parkSpot(h, v);
        v.x = s.x;
        v.y = s.y;
      }
    });
    delete G._convert;
    toast('Your farm was upgraded: buildings can now be moved and expanded in build mode.');
  }
  rebuildOcc();
  refreshUsed(true);
}

function migrate(o) {
  let v = o.saveVersion || 1;
  while (v < SAVE_VERSION) {
    o = MIGRATIONS[v](o);
    v++;
  }
  o.saveVersion = SAVE_VERSION;
  return o;
}

function load(id) {
  try {
    const s = localStorage.getItem(profKey(id));
    if (!s) return false;
    let o = JSON.parse(s);
    ['tiles', 'crop', 'growth', 'parcel', 'fx'].forEach(k => (o[k] = unpackArr(o[k])));
    o = migrate(o);
    o.profile = id;
    o.tiles = Uint8Array.from(o.tiles);
    o.crop = Uint8Array.from(o.crop);
    o.growth = Float32Array.from(o.growth);
    o.parcel = Int8Array.from(o.parcel);
    o.fx = Uint8Array.from(o.fx || new Array(N).fill(0));
    G = o;
    // Workers re-plan from scratch; anything that was mid-task is released.
    G.vehicles.forEach(v => {
      v.ai = null;
    });
    if (G.mech) Object.assign(G.mech, { vid: null, state: 'idle', path: null });
    if (G.butler) Object.assign(G.butler, { vid: null, state: 'idle', path: null, kids: [], hiredN: 0, x: null });
    G.people.forEach(p => delete p.riding);
    G.hs.forEach(h => {
      h.crew = null;
      h._yc = null;
    });
    postLoad();
    G.impls.forEach(m => {
      if (m.veh && !vehById(m.veh)) {
        m.veh = null;
        m.yard = 0;
      }
    });
    return true;
  } catch (e) {
    return false;
  }
}

function hasSave() {
  return profiles().length > 0;
}
