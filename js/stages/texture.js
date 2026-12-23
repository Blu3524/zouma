/* 纹 / TSL Textures：同一匹三维马，表面全靠公式算，没有一张贴图 */
ZM.reg('texture', function () {
  'use strict';
  const { vec3, float, uniform, attribute, mix, smoothstep, positionGeometry, step } = TSL, F = ZM.FACE, C = ZM.color;
  const scene = new THREE.Scene(), camera = ZM.camera(6.6, .42); const bg = ZM.backdrop('#e9b27c', '#8d4a2c'); scene.add(bg);
  scene.add(new THREE.HemisphereLight('#fff0dc', '#5a2c17', 1.7)); const sun = new THREE.DirectionalLight('#fff2df', 3.4); sun.position.set(-2.4, 4.6, 4.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.2, bottom: -1, near: 1, far: 12 }); sun.shadow.radius = 4; sun.shadow.bias = -.0008; sun.shadow.normalBias = .02; const rim = new THREE.DirectionalLight('#ffd9a8', 2.2); rim.position.set(3, 2.2, -3.5); scene.add(sun, rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.ShadowNodeMaterial({ transparent: true, opacity: .45, color: '#3a1408' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const rest = attribute('rest', 'vec4'), P = rest.xyz, k = uniform(0), T = TEX;   /* k：-1 到 1，粗细旋钮 */
  const WOOD = () => T.wood({ position: P.mul(.55), scale: k.mul(.8).add(2.3), rings: 5, lengths: 1, fibers: .25, fibersDensity: 8, color: C('#c07a3e'), background: C('#5a2712') });
  const LIST = [
    ['檀木', WOOD, '#3a170b', .5],
    ['大理石', () => T.marble({ position: P, scale: k.mul(.7).add(1.1), thinness: 4, noise: .15, color: C('#31425c'), background: C('#f7f4ee') }), '#d9d4ca', .22],
    ['斑马', () => T.zebraLines({ position: P.add(vec3(0, T.noise(P.mul(2.6)).mul(.10), 0)), scale: k.mul(.55).add(2.75), thinness: .5, phi: .35, theta: 1.57, flat: 1, color: C('#17120f'), background: C('#fbf6ec') }), '#17120f', .5],
    ['虎皮', () => T.tigerFur({ position: P, scale: k.mul(.7).add(1.3), lengths: 3, blur: .25, strength: .35, hairs: .4, color: C('#f08a1d'), bottomColor: C('#fff1d2') }), '#22120a', .6],
    ['斑点', () => T.dalmatianSpots({ position: P, scale: k.mul(.7).add(1.9), density: .74, color: C('#fbf7f0'), background: C('#1c1613') }), '#1c1613', .4],
    ['锈铁', () => T.rust({ position: P, scale: k.mul(.7).add(1.1), iterations: 5, amount: -.2, opacity: .55, noise: .4, noiseScale: .5, color: C('#c4651f'), background: C('#1f2e36') }), '#5b2a12', .55],
    ['绸缎', () => T.satin({ position: P.mul(vec3(1, 1, 1.6)), scale: k.mul(.6).add(.55), color: C('#ff5a3c'), background: C('#5c0713') }), '#e8b04a', .34],
    ['满天星', () => { const n = T.noise(P.mul(k.mul(8).add(17))); return mix(vec3(.02, .045, .17), vec3(1, .86, .5), smoothstep(.40, .50, n)); }, '#d9a441', .3]
  ];
  const cache = {}, mats = i => cache[i] ||= (() => { const [, fn, hair, rough] = LIST[i], m = new THREE.MeshStandardNodeMaterial({ roughness: rough }); const h = uniform(C(hair)), hoof = vec3(.05, .03, .025); m.colorNode = mix(mix(fn(), hoof, smoothstep(.3, .48, rest.w).mul(smoothstep(.8, .6, rest.w))), h, smoothstep(.72, .95, rest.w)); return m; })();
  const horse = new THREE.Mesh(ZM.models[0], mats(0)); horse.castShadow = horse.receiveShadow = true; const pivot = new THREE.Group(); horse.position.x = -F.cx; pivot.position.x = F.cx; pivot.add(horse); scene.add(pivot);
  const st = { i: 0, spin: -9, from: 0 };
  return {
    id: 'texture', scene, camera, names: LIST.map(l => l[0]), prepare: (r, i) => { const keep = horse.material; horse.material = mats(i); const p = r.compileAsync(scene, camera); horse.material = keep; return p; },
    knobs: [{ name: '纹样', min: 0, max: LIST.length - 1, value: 0, step: 1, text: v => LIST[v][0] }, { name: '粗细', min: -100, max: 100, value: 0, step: 2, text: v => (v > 0 ? '细 ' : v < 0 ? '粗 ' : '') + Math.abs(v) }],
    set(i, v) { if (i) k.value = v / 100; else st.i = v; },
    tap(x, y, t) { st.i = (st.i + 1) % LIST.length; st.spin = t; return { knob: 0, value: st.i }; },
    update(t) {
      const n = ZM.models.length, p = t / ZM.STRIDE_SEC * .6; horse.geometry = ZM.models[Math.floor((p - Math.floor(p)) * n)]; horse.material = mats(st.i);
      const e = Math.min(1, Math.max(0, (t - st.spin) / .9)), o = 1 - Math.pow(1 - e, 3); pivot.rotation.y = (-.32 + Math.sin(t * .7) * .16) + (e < 1 ? (o - 1) * Math.PI * 2 : 0);
    },
    paper(on) { ZM.paper(bg, on); },
    still(p) { const n = ZM.models.length; horse.geometry = ZM.models[Math.floor((p - Math.floor(p)) * n)]; horse.material = mats(st.i); pivot.rotation.y = 0; }
  };
});
