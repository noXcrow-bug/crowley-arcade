/* Counterweight: how each engine and each kind of ammo looks, and how the engines move. */
import { ENGINES, TREB } from './sim.js?v=3';
import { T, add, box, ball, cyl, cone, mat, paint, col, oak, dark, iron, rope, rock, bronze, clamp, lerp, rad } from './field.js?v=3';

const D = d => ({ x: Math.cos(rad(d)), y: Math.sin(rad(d)) });
const beam = (g, x0, y0, x1, y1, z, th, m = oak) => { const o = add(box, m, (x0 + x1) / 2, (y0 + y1) / 2, z, Math.hypot(x1 - x0, y1 - y0), th, th, g); o.rotation.z = Math.atan2(y1 - y0, x1 - x0); return o; };
const span = (o, x0, y0, x1, y1) => { o.position.x = (x0 + x1) / 2; o.position.y = (y0 + y1) / 2; o.scale.x = Math.hypot(x1 - x0, y1 - y0) || .01; o.rotation.z = Math.atan2(y1 - y0, x1 - x0); };

/* ---- ammo */
const M = { cheese: mat('#f0b93a'), rind: mat('#d98a1f'), pumpkin: mat('#e2761b'), stalk: mat('#4f7434'), clay: mat('#a4512c'), tar: mat('#1c1916', { roughness: .3 }), hive: mat('#d9a441'), sack: mat('#b79a68'), crate: mat('#a9713b'), chick: mat('#f6d743'), beak: mat('#e2761b'), ember: new T.MeshBasicMaterial({ color: col('#ffb03a') }) };
export function ammoMesh(kind, r) {
  const g = new T.Group(); r = r || .5;
  if (kind === 'bolt') { add(box, oak, 0, 0, 0, 2, .12, .12, g); const h = add(cone, iron, 1.15, 0, 0, .15, .5, .15, g); h.rotation.z = -Math.PI / 2; for (const a of [0, 1.57]) { const f = add(box, M.clay, -.8, 0, 0, .45, .42, .03, g); f.rotation.x = a; } }
  else if (kind === 'fire') { add(ball, M.clay, 0, 0, 0, r, r, r, g); add(cyl, M.clay, 0, r * .9, 0, r * .4, r * .5, r * .4, g); add(ball, M.ember, 0, r * 1.3, 0, r * .35, r * .5, r * .35, g, false); }
  else if (kind === 'tar') { add(cyl, dark, 0, 0, 0, r, r * 1.9, r, g); for (const y of [-.5, .5]) add(cyl, iron, 0, y * r, 0, r * 1.05, .1, r * 1.05, g); add(cyl, M.tar, 0, r * .96, 0, r * .85, .06, r * .85, g); }
  else if (kind === 'bees') for (let i = 0; i < 5; i++) add(ball, M.hive, 0, (i - 2) * r * .36, 0, r * [.55, .85, 1, .85, .5][i], r * .26, r * [.55, .85, 1, .85, .5][i], g);
  else if (kind === 'cheese') { const c = add(cyl, M.cheese, 0, 0, 0, r, 1, r, g), d = add(cyl, M.rind, 0, 0, 0, r * 1.02, .7, r * 1.02, g); c.rotation.x = d.rotation.x = Math.PI / 2; for (const [x, y] of [[.3, .2], [-.35, .1], [0, -.4], [.4, -.3]]) add(ball, M.rind, x * r, y * r, .5, .1, .1, .04, g, false); }
  else if (kind === 'pumpkin') { for (let i = 0; i < 6; i++) add(ball, M.pumpkin, Math.cos(i * 1.05) * r * .4, 0, Math.sin(i * 1.05) * r * .4, r * .62, r * .82, r * .62, g); add(cyl, M.stalk, 0, r * .95, 0, .08, .3, .08, g); }
  else if (kind === 'crate') { add(box, M.crate, 0, 0, 0, r * 1.8, r * 1.8, r * 1.8, g); for (const x of [-1, 1]) add(box, dark, x * r * .8, 0, 0, r * .3, r * 1.9, r * 1.9, g); }
  else if (kind === 'anvil') { add(box, iron, 0, r * .4, 0, r * 2.2, r * .6, r, g); add(box, iron, 0, -.1, 0, r * .8, r * .8, r * .8, g); add(box, iron, 0, -r * .6, 0, r * 1.6, r * .4, r * 1.1, g); }
  else if (kind === 'chicken') { add(ball, M.chick, 0, 0, 0, r, r * .8, r * .7, g); add(ball, M.chick, r * .8, r * .8, 0, r * .45, r * .45, r * .45, g); const b = add(cone, M.beak, r * 1.35, r * .8, 0, .1, .28, .1, g); b.rotation.z = -Math.PI / 2; add(cone, M.clay, r * .8, r * 1.4, 0, .1, .25, .1, g); }
  else if (kind === 'gravel' && r > .35) { add(ball, M.sack, 0, 0, 0, r, r * .9, r, g); add(cyl, rope, 0, r * .85, 0, r * .3, .16, r * .3, g); }
  else add(ball, rock, 0, 0, 0, r, r, r, g);
  return g;
}

/* ---- engines. Each gives back a group and pose(state): state.k runs 0 loaded … 1 let go; state.free is seconds since. */
/* small pictures of each kind of ammo, for the buttons */
export function ammoIcons(kinds) {
  const out = {}; try {
    const c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(), k = new T.OrthographicCamera(-1, 1, 1, -1, .1, 20); r.setSize(72, 72, false); r.outputEncoding = T.sRGBEncoding; k.position.set(-1.5, 2, 5); s.add(new T.HemisphereLight(0xffffff, 0x8a7a60, 1)); const l = new T.DirectionalLight(0xffffff, 1.1); l.position.set(-3, 5, 4); s.add(l);
    for (const a of kinds) { const g = ammoMesh(a, .5); if (a === 'chain') { g.children[0].position.set(-.55, .35, 0); add(ball, rock, .55, -.35, 0, .42, .42, .42, g); const q = add(box, iron, 0, 0, 0, 1.1, .1, .1, g); q.rotation.z = -.57; } if (a === 'bolt') g.rotation.z = .7; s.add(g); const b = new T.Box3().setFromObject(g), m = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()), h = Math.max(z.x, z.y) * .62; k.left = k.bottom = -h; k.right = k.top = h; k.position.set(m.x - 1.5, m.y + 2, m.z + 5); k.lookAt(m); k.updateProjectionMatrix(); r.render(s, k); out[a] = c.toDataURL(); s.remove(g); }
    r.dispose(); r.forceContextLoss();
  } catch (e) { /* buttons still have their names */ } return out;
}
export const PAINTS = { oak: ['Plain oak', '#8a5a30', 0], red: ['Tournament red', '#a8211f', 60], blue: ['River blue', '#2f6f8f', 60], black: ['Black iron', '#2b2b30', 120], white: ['Birch white', '#dccfb4', 120], gold: ['Royal gold', '#e0a526', 300] };
/* the rope crew: one little person per puller, drawn as shared parts so twenty cost no more than one */
function pullers(g, k) {
  const N = 20, body = mat('#a8211f'), P = [[cyl, body, 0, .78, 0, .36, .8, .32], [ball, mat('#e8b48c'), 0, 1.5, 0, .34, .34, .34], [ball, mat('#b9c0c4', { metalness: .5, roughness: .4 }), .03, 1.64, 0, .37, .27, .37], [box, mat('#1d1713'), 0, .2, 0, .34, .4, .44], [box, body, -.42, 0, 0, .75, .17, .6], [box, rope, 0, 0, 0, 1, .09, .09]].map(q => { const m = new T.InstancedMesh(q[0], q[1], N); m.castShadow = q[0] !== box; m.frustumCulled = false; g.add(m); return { m, q }; });
  const M = new T.Matrix4(), L = new T.Matrix4(), Q = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), v = new T.Vector3(), s = new T.Vector3(), put = (m, i, x, y, z, a, sx, sy, sz) => { m.setMatrixAt(i, M.compose(v.set(x / k, y / k, z / k), Q.setFromAxisAngle(Z, a), s.set(sx / k, sy / k, sz / k))); };
  return { body, pose(n, pull, now, ex, ey) { ex *= k; ey *= k;
    for (let i = 0; i < n; i++) { const lane = i % 4, x = 3.5 + (i >> 2) * 1.25 + lane * .31 + pull * .35, z = [1.7, -1.9, .5, -.7][lane], lean = -.12 - pull * .5 + Math.sin(now * 2 + i * 1.7) * .03, c = Math.cos(lean), n0 = Math.sin(lean), hy = lerp(2, .95, pull), at = (px, py) => [x + px * c - py * n0, px * n0 + py * c];
      for (const { m, q } of P.slice(0, 4)) { const [a, b] = at(q[2], q[3]); put(m, i, a, b, z, lean, q[5], q[6], q[7]); }
      const [sx, sy] = at(0, 1.1), hx = x - .62 + pull * .3, L1 = Math.hypot(hx - sx, hy - sy); put(P[4].m, i, (sx + hx) / 2, (sy + hy) / 2, z, Math.atan2(hy - sy, hx - sx), L1, .16, .55);
      put(P[5].m, i, (hx + ex) / 2, (hy + ey) / 2, z * .55, Math.atan2(ey - hy, ex - hx), Math.hypot(ex - hx, ey - hy), .06, .06); }
    for (const { m } of P) { m.count = n; m.instanceMatrix.needsUpdate = true; } } };
}
export function buildEngine(type, paintId, tunic) {
  const E = ENGINES[type], g = new T.Group(), wood = mat((PAINTS[paintId] || PAINTS.oak)[1], paintId === 'gold' ? { metalness: .45, roughness: .4 } : {}), held = new T.Group(); g.add(held); let heldKind = '';
  const hold = kind => { if (kind === heldKind) return; heldKind = kind; while (held.children.length) held.remove(held.children[0]); held.add(ammoMesh(kind, ['fire', 'tar', 'bees', 'pumpkin', 'crate', 'gravel'].includes(kind) ? .5 : kind === 'cheese' ? .8 : E.r)); };
  let pose;
  if (E.size) {
    const z0 = 1.5; for (const z of [-z0, z0]) { beam(g, -3.2, .3, 3.6, .3, z, .5, wood); beam(g, -2.7, .4, 0, 5.2, z, .42, wood); beam(g, 2.7, .4, 0, 5.2, z, .42, wood); beam(g, -1.4, 2.6, 1.4, 2.6, z, .3, dark); }
    for (const x of [-3, 0, 3.4]) add(box, dark, x, .3, 0, .4, .4, 3.4, g); const ax = add(cyl, iron, 0, TREB.axle, 0, .2, 3.7, .2, g); ax.rotation.x = Math.PI / 2;
    if (type === 'wolf') for (const x of [-3.2, 3.2]) for (const z of [-2.1, 2.1]) { const w = add(cyl, dark, x, .8, z, .85, .35, .85, g); w.rotation.x = Math.PI / 2; const c = add(cyl, iron, x, .8, z * 1.09, .3, .1, .3, g); c.rotation.x = Math.PI / 2; }
    const arm = new T.Group(); arm.position.y = TREB.axle; g.add(arm); add(box, wood, TREB.long / 2, 0, 0, TREB.long, .38, .42, arm); add(box, wood, -TREB.short / 2, 0, 0, TREB.short + .5, .6, .62, arm); for (const x of [-1.6, -.7, .7, 2.2, 4]) add(box, rope, x, 0, 0, .22, x < 1 ? .68 : .46, x < 1 ? .7 : .5, arm);
    if (type === 'wolf') { add(ball, iron, TREB.long * .97, .3, 0, .45, .38, .3, arm); for (const z of [-.15, .15]) add(cone, iron, TREB.long * .9, .7, z, .1, .35, .1, arm); }
    const loads = type === 'rope' ? [] : (type === 'couillard' ? [-1, 1] : [0]).map(z => { const l = new T.Group(); g.add(l); add(box, iron, 0, -.35, 0, .16, .8, .16, l); return { l, z, c: add(box, dark, 0, -1.4, 0, 1, 1, 1, l), a: add(box, iron, 0, 0, 0, 1, 1, 1, l), b: add(box, iron, 0, 0, 0, 1, 1, 1, l) }; });
    const team = type === 'rope' ? pullers(g, E.size) : null; if (team) { team.body.color.copy(col(tunic || '#a8211f')); add(box, dark, -TREB.short - .2, 0, 0, .25, .25, 2.6, arm); }
    const sling = [0, 1].map(() => add(box, rope, 0, 0, 0, 1, .07, .07, g)); g.scale.setScalar(E.size);
    pose = s => {
      let phi = TREB.rest, beta = 268, on = true; /* loaded: the shot sits clear of the frame, under the end of the arm */
      if (s.k !== null) { phi = lerp(TREB.rest, TREB.let, s.k ** 2.3); beta = lerp(268, s.a + 90, s.k ** 3); }
      if (s.free !== null) { const e = Math.exp(-s.free * 1.1); phi = 90 + (10 * Math.cos(3.4 * s.free) - 48 * Math.sin(3.4 * s.free)) * e; on = false; }
      if (s.back !== null) { const k = s.back * s.back * (3 - 2 * s.back); phi = lerp(90, TREB.rest, k); on = s.back > .96; }
      arm.rotation.z = rad(phi); const d = D(phi), tip = { x: d.x * TREB.long, y: TREB.axle + d.y * TREB.long }, end = { x: -d.x * TREB.short, y: TREB.axle - d.y * TREB.short };
      const f = (s.p - E.p[0]) / (E.p[1] - E.p[0]), k = type === 'couillard' ? .5 + f * .4 : .6 + f * .65;
      for (const o of loads) { o.l.position.set(end.x, end.y, o.z * .75); const h = 1.15 * k; o.c.scale.set(1.5 * k, h, (o.z ? 1.1 : 1.9) * k); o.c.position.y = -.6 - h / 2; for (const [q, y] of [[o.a, .2], [o.b, .8]]) { q.position.y = -.6 - h * y; q.scale.set(1.5 * k + .1, .13, (o.z ? 1.1 : 1.9) * k + .1); } }
      if (team) team.pose(Math.round(s.p), s.k !== null ? s.k ** 1.5 : s.free !== null ? 1 : s.back !== null ? 1 - s.back : 0, s.now, end.x, end.y);
      const b = D(beta), p = { x: tip.x + b.x * TREB.sling, y: Math.max(E.r / E.size, tip.y + b.y * TREB.sling) }; held.visible = on; held.position.set(p.x, p.y, 0); held.scale.setScalar(1 / E.size);
      sling.forEach((r, i) => { const q = on ? { x: p.x, y: p.y + (i - .5) * .5 } : { x: tip.x + Math.sin(s.now * 3 + i) * .3 + (i - .5) * .5, y: Math.max(.1, tip.y - TREB.sling * .8) }; span(r, tip.x, tip.y, q.x, q.y); r.position.z = (i - .5) * .3; });
    };
  } else if (type === 'mangonel') {
    for (const z of [-1.2, 1.2]) { beam(g, -3.4, .8, 2.6, .8, z, .55, wood); beam(g, 1.1, .9, .6, 4.6, z, .4, wood); beam(g, 2.4, .9, .7, 4.2, z, .3, dark); } add(box, dark, .6, 4.5, 0, .5, .5, 2.9, g); add(box, rope, .35, 4.5, 0, .3, .7, 1, g);
    for (const x of [-2.6, 1.9]) for (const z of [-1.7, 1.7]) { const w = add(cyl, dark, x, .65, z, .65, .25, .65, g); w.rotation.x = Math.PI / 2; } const twist = add(cyl, rope, 0, 1.4, 0, .42, 2.3, .42, g);
    const arm = new T.Group(); arm.position.set(0, 1.4, 0); g.add(arm); add(box, wood, 2.1, 0, 0, 4.2, .34, .4, arm); add(cyl, iron, 4.5, -.05, 0, .62, .25, .62, arm).rotation.z = Math.PI / 2; add(box, rope, 1, 0, 0, .25, .44, .5, arm);
    pose = s => { let a = 176, on = true; if (s.k !== null) a = lerp(176, s.a + 90, s.k ** 2.6); if (s.free !== null) { a = s.a + 90 + Math.sin(s.free * 14) * 8 * Math.exp(-s.free * 4); on = false; } if (s.back !== null) { a = lerp(s.a + 90, 176, s.back * s.back * (3 - 2 * s.back)); on = s.back > .96; } arm.rotation.z = rad(a); twist.rotation.x = Math.PI / 2; twist.rotation.y = 0; const d = D(a); held.position.set(d.x * 4.7, 1.4 + d.y * 4.7 + (on && s.k === null ? .35 : 0), 0); held.visible = on; };
  } else if (type === 'ballista') {
    for (const z of [-.8, .8]) { beam(g, -2, .25, 1.8, .25, z, .35, wood); beam(g, -1.3, .3, 0, 2.4, z * .5, .28, wood); beam(g, 1.3, .3, 0, 2.4, z * .5, .28, wood); }
    const top_ = new T.Group(); top_.position.set(0, 2.5, 0); g.add(top_); add(box, wood, -.4, -.15, 0, 4.4, .26, .4, top_); add(box, dark, 1.2, 0, 0, .4, 1, 1.5, top_); for (const z of [-.6, .6]) add(cyl, rope, 1.2, 0, z, .22, 1.1, .22, top_); add(cyl, iron, -2.4, -.1, 0, .28, .9, .28, top_).rotation.x = Math.PI / 2;
    /* the bow opens toward us, so it reads from the side */
    const limbs = [-1, 1].map(s => add(box, wood, 0, 0, .45, 1, .16, .18, top_)), string = [0, 1].map(() => add(box, rope, 0, 0, .45, 1, .05, .05, top_)); top_.add(held);
    pose = s => { top_.rotation.z = rad(s.a); const f = (s.p - E.p[0]) / (E.p[1] - E.p[0]), full = .5 + f * .5; let pull = full, on = true; if (s.k !== null) pull = full; if (s.free !== null) { pull = .08 * Math.cos(s.free * 50) * Math.exp(-s.free * 7); on = false; } if (s.back !== null) { pull = full * s.back; on = s.back > .96; }
      const nx = 1.1 - pull * 2.4; [-1, 1].forEach((q, i) => { const ex = 1.1 - pull * .7, ey = q * (1.75 - pull * .35); span(limbs[i], 1.2, q * .35, ex, ey); span(string[i], ex, ey, nx, 0); }); held.visible = on; held.position.set(nx + 1, .08, 0); };
  } else {
    add(box, wood, -.4, .7, 0, 4.2, .7, 1.7, g); for (const x of [-1.8, 1]) for (const z of [-1.1, 1.1]) { const w = add(cyl, dark, x, .75, z, .75, .28, .75, g); w.rotation.x = Math.PI / 2; const c = add(cyl, iron, x, .75, z * 1.15, .25, .1, .25, g); c.rotation.x = Math.PI / 2; }
    const tube = new T.Group(); tube.position.set(0, 1.7, 0); g.add(tube); const part = (x, r0, r1, l, m = bronze) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r0, l, 20), m); o.rotation.z = -Math.PI / 2; o.position.x = x; o.castShadow = o.receiveShadow = true; tube.add(o); }; part(-.9, .62, .62, 1.6); part(1.3, .8, .74, 3); for (const x of [-1.7, -.15, 1.2, 2.75]) part(x, .88, .88, .22, iron); const mouth = new T.Mesh(new T.CircleGeometry(.5, 20), new T.MeshBasicMaterial({ color: 0 })); mouth.rotation.y = Math.PI / 2; mouth.position.x = 2.87; tube.add(mouth);
    const fuse = add(ball, M.ember, -1.4, .75, 0, .14, .14, .14, tube, false), bags = [...Array(8)].map((_, i) => { const x = 3.6 + (i % 4) * .85 + (i > 3 ? .4 : 0), y = i > 3 ? .95 : .38, b = new T.Group(); add(ball, M.sack, x, y, 2.6, .42, .36, .4, b); add(cyl, rope, x, y + .34, 2.6, .12, .14, .12, b); g.add(b); return b; });
    pose = s => { bags.forEach((b, i) => b.visible = i < Math.ceil(s.p) && s.free === null); tube.rotation.z = rad(s.a); const f = s.free !== null ? Math.exp(-s.free * 3) * Math.min(1, s.free * 20) : 0; g.position.x = -f * 1.3; fuse.visible = s.k !== null; fuse.scale.setScalar(.12 + Math.random() * .12); held.visible = false; };
  }
  return { g, pose, hold, type, paint: paintId, tunic, time: E.gun ? .7 : E.bolts ? .35 : type === 'mangonel' ? .55 : type === 'wolf' ? 1.4 : type === 'rope' ? .85 : 1.05 };
}
