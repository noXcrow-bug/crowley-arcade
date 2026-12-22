/* Toy models shared by every lab. */
const T3 = window.THREE;
const lin2 = c => new T3.Color(c).convertSRGBToLinear();
const lam = (c, o = {}) => new T3.MeshLambertMaterial({ color: new T3.Color(c).convertSRGBToLinear(), ...o });
export const mesh = (g, c, x = 0, y = 0, z = 0) => { const m = new T3.Mesh(g, typeof c === 'string' ? lam(c) : c); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };
export const ball = (r, a = 20) => new T3.SphereGeometry(r, a, Math.ceil(a * .7)), bx = (a, b, c) => new T3.BoxGeometry(a, b, c), cyl = (r, h, n = 18) => new T3.CylinderGeometry(r, r, h, n).rotateZ(Math.PI / 2);
export const MAKE = {
  duck() { const g = new T3.Group(), y = '#ffdd1f'; const b = mesh(ball(1.95), y); b.scale.set(1, .85, 1.15); const t = mesh(ball(.8), y, 0, .55, -1.9); t.scale.set(1, .6, 1); const k = mesh(ball(.62), '#ff7a1a', 0, 1.95, 2.35); k.scale.set(1.1, .4, 1); g.add(b, t, mesh(ball(1.18), y, 0, 2.05, 1.2), k, mesh(ball(.2, 10), '#10314a', .62, 2.45, 2.1), mesh(ball(.2, 10), '#10314a', -.62, 2.45, 2.1)); for (const s of [-1, 1]) { const w = mesh(ball(1), '#ffc800', s * 1.75, .1, -.2); w.scale.set(.35, .6, 1); g.add(w); } return g; },
  boulder() { const q = new T3.IcosahedronGeometry(1.75, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const k = .93 + .1 * Math.sin(p.getX(i) * 7 + p.getY(i) * 5 + p.getZ(i) * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } q.computeVertexNormals(); return mesh(q, new T3.MeshLambertMaterial({ color: lin2('#8d8478') })); },
  beach() { const g = new T3.Group(), c = ['#ef4b3c', '#ffffff', '#1f9fd0', '#ffffff', '#ffc92e', '#ffffff']; c.forEach((k, i) => g.add(mesh(new T3.SphereGeometry(1.8, 6, 16, i * Math.PI / 3, Math.PI / 3), k))); return g; },
  ball() { return mesh(ball(1.15), new T3.MeshPhongMaterial({ color: lin2('#24323d'), shininess: 80, specular: '#93a6b3' })); },
  car() { const g = new T3.Group(), k = ['#ef4b3c', '#1f9fd0', '#48c26a', '#ffffff'][Math.random() * 4 | 0]; g.add(mesh(bx(2.1, .75, 4.2), k, 0, -.1), mesh(bx(1.8, .7, 2.1), '#24506e', 0, .5, -.2), mesh(bx(1.85, .14, 1.9), k, 0, .88, -.2)); for (const x of [-1, 1]) for (const z of [-1.3, 1.3]) g.add(mesh(cyl(.42, .35), '#222b33', x, -.42, z)); return g; },
  piano() { const g = new T3.Group(), k = '#3a2a2a'; g.add(mesh(bx(2.8, 1.8, 1.4), k, 0, 0, -.4), mesh(bx(2.8, .35, .9), k, 0, -.05, .65), mesh(bx(2.5, .08, .6), '#ffffff', 0, .16, .72)); for (let i = 0; i < 9; i++) g.add(mesh(bx(.12, .1, .35), '#10161b', -1.1 + i * .275, .2, .6)); return g; },
  truck() { const g = new T3.Group(), k = '#ef4b3c'; g.add(mesh(bx(2.7, .8, 5.4), k, 0, .05), mesh(bx(2.72, .22, 5.42), '#ffc92e', 0, .1), mesh(bx(2.4, 1.05, 2.2), k, 0, .95, .15), mesh(bx(2.42, .62, 1.7), '#24506e', 0, 1, .15), mesh(bx(2.1, .62, 2.24), '#24506e', 0, 1, .15), mesh(bx(2.3, .3, 3.6), '#39444d', 0, -.55), mesh(bx(2.9, .45, .4), '#c9d6de', 0, -.1, 2.85), mesh(bx(.6, .3, .1), '#fff7c9', .85, .2, 2.72), mesh(bx(.6, .3, .1), '#fff7c9', -.85, .2, 2.72));
    for (const s of [-1, 1]) { const p = mesh(new T3.CylinderGeometry(.17, .17, 1.5, 10), '#c9d6de', s * 1, 1, -1.3); g.add(p); }
    g.wheels = []; const W = cyl(1.15, 1.05, 18); for (let i = 0; i < 4; i++) { const h = new T3.Group(), r = new T3.Group(); r.add(mesh(W, '#222b33'), mesh(cyl(.6, 1.1, 8), '#ffc92e')); for (let a = 0; a < 10; a++) { const n = mesh(bx(1.08, .22, .3), '#161d23'); n.position.set(0, Math.sin(a * .628) * 1.13, Math.cos(a * .628) * 1.13); n.rotation.x = -a * .628; r.add(n); } h.add(r); h.r = r; g.add(h); g.wheels.push(h); } return g; }
};

export { lam, lin2 };
