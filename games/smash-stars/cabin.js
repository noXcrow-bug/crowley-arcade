/* Smash Stars: the cabin. It is the menu's backdrop, the changing room and the trophy shelf. */
(function () {
'use strict';
const V = VIEW, B = SS.B, { soft, cyl, ball, ring, glue, tint } = V;
const TROPHY = [
  ['quarry', 'Quarry Champion', 'Win a match at The Quarry'], ['mill', 'Mill Champion', 'Win a match at Old Mill'], ['frost', 'Frostkeep Champion', 'Win a match at Frostkeep'], ['ten', 'Perfect Ten', 'Smash 10 knights in one match'],
  ['smith', 'Master Smith', 'Forge all three weapons'], ['double', 'Double Slam', 'Smash two knights with one Star Smash'], ['hard', 'Iron Will', 'Win a match on Hard'], ['hundred', 'One Hundred', 'Smash 100 knights in total']];
window.TROPHY = TROPHY;
window.Cabin = function () {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x140d09); const get = (x, y, z) => {
    if (x < 0 || x > 10 || y < 0 || y > 7 || z < 0 || z > 8) return 0;
    if (y === 0) return B.PLANK; if (z === 0) { if (x >= 1 && x <= 3 && y >= 3 && y <= 4 && x !== 0) return x === 1 && 0 ? 0 : 0; if (x >= 7 && x <= 9) return y === 1 && x === 8 ? 0 : B.COBBLE; return B.PLANK; }
    if (x === 0 || x === 10) return B.LOG; if (y === 7) return z < 3 ? B.LOG : 0; if (z === 1 && (x === 7 || x === 9) && y < 3) return B.COBBLE; if (z === 1 && x >= 7 && x <= 9 && y === 3) return B.BRICK; if (z === 1 && x === 1 && y === 1) return B.HAY; if (x === 9 && z === 3 && y === 1) return B.PLANK; return 0; };
  sc.add(new THREE.Mesh(V.blockGeo(get, 0, 11, 0, 9, 0, 8), V.blockMat));
  sc.add(new THREE.HemisphereLight(0xffd9b0, 0x3a2418, .5)); const key = new THREE.DirectionalLight(0xffe2c0, .62); key.position.set(3, 8, 12); sc.add(key);
  const fire = new THREE.PointLight(0xff8a35, 1.5, 11, 1.6); fire.position.set(8.4, 1.9, 2.3); sc.add(fire); const moon = new THREE.PointLight(0x7fb0ff, .6, 8, 1.6); moon.position.set(2.5, 4.2, 1.4); sc.add(moon);
  const night = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}void main(){vec3 c=mix(vec3(.30,.42,.75),vec3(.07,.11,.30),u.y);vec2 g=floor(u*vec2(40.,30.));c+=step(.965,h(g))*.7;c+=smoothstep(.13,.115,distance(u*vec2(1.33,1.),vec2(.93,.68)))*vec3(1.,.95,.75);c=mix(c,vec3(.8,.87,1.),step(u.y,.22+.05*sin(u.x*9.)));gl_FragColor=vec4(c,1.);}' })); night.position.set(2.5, 4, -.2); sc.add(night);
  sc.add(new THREE.Mesh(glue([soft(.12, 2.1, .14, .03, 2.5, 4, .9, V.WOOD), soft(3.1, .12, .14, .03, 2.5, 4, .9, V.WOOD), soft(3.3, .16, .4, .04, 2.5, 2.96, 1.05, V.WOOD), soft(3.3, .16, .3, .04, 2.5, 5.05, 1, V.WOOD), /* rug */ cyl(1.75, 1.75, .04, 5.1, 1.03, 4.4, 0xb8344a, { s: 40 }), cyl(1.5, 1.5, .05, 5.1, 1.035, 4.4, 0xf3d9a4, { s: 40 }), cyl(1.32, 1.32, .06, 5.1, 1.04, 4.4, 0x2f5f9f, { s: 40 }), /* shelves */ soft(2.7, .14, .5, .04, 5.05, 3.75, 1.2, V.WOOD), soft(2.7, .14, .5, .04, 5.05, 4.95, 1.2, V.WOOD), /* chest */ soft(1.1, .7, .8, .1, 9.2, 2.35, 3.5, 0x9a5f2c), soft(1.14, .1, .84, .03, 9.2, 2.4, 3.5, V.GOLD), soft(.2, .24, .06, .03, 8.62, 2.35, 3.5, V.GOLD, { ry: 1.57 })]), V.toy));
  const flames = [0, 1, 2].map(i => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.DOT, color: [0xff5a1a, 0xff9a2e, 0xffe08a][i], blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(8.5, 1.45 + i * .05, 1.1); sc.add(s); return s; }); sc.add(new THREE.Mesh(glue([cyl(.12, .12, 1, 8.5, 1.12, 1, V.WOOD, { rz: 1.4 }), cyl(.12, .12, 1, 8.5, 1.15, 1.2, V.WOOD, { rz: 1.8 })]), V.toy));
  const cups = TROPHY.map((t, i) => { const g = i === 5 ? V.starMesh : glue(i === 4 ? [soft(.34, .12, .2, .03, 0, .22, 0, V.GOLD), soft(.14, .16, .14, .03, 0, .1, 0, V.GOLD), soft(.28, .06, .22, .02, 0, .03, 0, V.GOLD)] : [cyl(.16, .08, .26, 0, .3, 0, V.GOLD), cyl(.03, .03, .1, 0, .13, 0, V.GOLD), cyl(.11, .13, .08, 0, .04, 0, V.WOOD), ring(.09, .02, .17, .32, 0, V.GOLD), ring(.09, .02, -.17, .32, 0, V.GOLD), ball(.06, 0, .3, .13, [0xf0a050, 0x6fb84a, 0x9fdcf5, 0xff6a5a, 0, 0, 0xb77bff, 0x45e8d8][i])]);
    const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60 })); m.position.set(4 + (i % 4) * .7, (i < 4 ? 5.02 : 3.82) + (i === 5 ? .32 : 0), 1.22); if (i === 5) m.scale.setScalar(.85); sc.add(m); return m; });
  const hung = [['cross', 6.75, 5.9], ['cannon', 8.5, 5.4], ['staff', 9.4, 5.2], ['bow', 7.6, 5.7]].map(([w, x, y]) => { const m = new THREE.Mesh(V.wGeo(w), V.toy); m.position.set(x, y, 1.12); m.rotation.set(0, w === 'staff' ? 0 : Math.PI / 2, 0); m.scale.setScalar(w === 'staff' ? 1.2 : 1); sc.add(m); return [w, m]; });
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: V.DOT, color: 0, transparent: true, opacity: .6, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(5.1, 1.09, 4.4); sc.add(sh);
  const cam = new THREE.PerspectiveCamera(46, 1, .1, 60); let K = null, sig = '', turn = 0, hop = 0;
  const k = { i: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, ground: true, walk: 0, ch: 0, wep: 'sword', draw: false, mine: 0, flash: 0, safe: 0, shotT: -9, cd: 0 };
  return {
    sc, cam, spin(d) { turn += d; },
    dress(team, hat, cape) { const s = team + hat + cape; if (s === sig) return; sig = s; if (K) sc.remove(K.root); K = V.Knight(team, hat, cape); K.root.position.set(5.1, 1.06, 4.4); K.root.scale.setScalar(1.28); sc.add(K.root); hop = 1; },
    shelf(tr, forged) { cups.forEach((m, i) => { const on = !!tr[TROPHY[i][0]]; m.visible = true; m.material.color.set(on ? 0xffffff : 0x1a120d); m.material.emissive.set(on ? 0x2a1c04 : 0); m.material.shininess = on ? 60 : 0; m.material.specular.set(on ? 0x666666 : 0); }); hung.forEach(([w, m]) => m.visible = w === 'bow' || !!forged[w]); },
    tick(dt, t, w, h, mode) {
      hop = Math.max(0, hop - dt * 2.6); if (K) { V.pose(K, k, dt, t); K.root.position.y = 1.06 + Math.sin(Math.min(1, hop) * Math.PI) * .45; K.root.rotation.y = turn + Math.sin(t * .5) * .22; }
      fire.intensity = 1.35 + Math.sin(t * 11) * .12 + Math.sin(t * 17.3) * .1; flames.forEach((s, i) => { const q = 1 - i * .27, f = 1 + Math.sin(t * (9 + i * 4)) * .1; s.scale.set(1.2 * q / f, 1.6 * q * f, 1); }); cups.forEach((m, i) => { if (i === 5) m.rotation.y = Math.sin(t) * .5; });
      const a = w / h, tall = a < 1, z = tall ? 14.6 : 10.6, y = mode === 'dress' ? 2.5 : 2.9; cam.aspect = a; cam.fov = tall ? 50 : 42; cam.position.set(5.1 + Math.sin(t * .2) * .16, y, mode === 'dress' && tall ? 11.6 : z); cam.lookAt(5.1, y - .05, 2);
      /* the menu panel covers the bottom (upright) or the right (sideways), so shift the picture out from under it */
      if (tall) cam.setViewOffset(w, h, 0, h * (mode === 'dress' ? .25 : .3), w, h); else cam.setViewOffset(w, h, w * .2, 0, w, h); cam.updateProjectionMatrix();
    }
  };
};
})();
