/* 立 / Three.js：一万多个光点贴在骨头上，跟着马跑；转视角能看出前后 */
ZM.reg('three', function () {
  'use strict';
  const { vec2, vec3, vec4, float, uniform, attribute, mix, smoothstep, sin, cos, fract, normalize, length, positionGeometry, modelViewMatrix, cameraProjectionMatrix, varying, uv } = TSL;
  const scene = new THREE.Scene(), camera = ZM.camera(6.2, 0.25), pivot = new THREE.Group(), F = ZM.FACE;
  const bg = ZM.backdrop('#1f68ae', '#062a58'); scene.add(bg); pivot.position.x = F.cx; scene.add(pivot);
  const U = { phase: uniform(0), t: uniform(0), spread: uniform(0), burst: uniform(0), hit: uniform(new THREE.Vector3(0, 0.9, 0)), px: uniform(1) };

  /* 按骨头表面积分配光点 */
  const R = ZM.rng(7), N = ZM.lite ? 9000 : 17000, B = ZM.boneList, area = B.map(b => (Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) + (b.ra + b.rb) * .6) * (b.ra + b.rb) * (b.group === 2 ? 1.5 : 1)), sum = area.reduce((a, b) => a + b);
  const A = new Float32Array(N * 4), S = new Float32Array(N * 4); let k = 0;
  B.forEach((b, j) => { const m = j === B.length - 1 ? N - k : Math.round(N * area[j] / sum); for (let i = 0; i < m && k < N; i++, k++) { A.set([j, R(), R() * Math.PI * 2, Math.pow(R(), .28)], k * 4); S.set([R(), R(), R(), R()], k * 4); } });
  const geo = new THREE.InstancedBufferGeometry(); geo.index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3]), 1);
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2));
  geo.setAttribute('aBone', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(S, 4)); geo.instanceCount = N;

  const a = attribute('aBone', 'vec4'), s = attribute('aSeed', 'vec4'), [p, q] = ZM.bone(a.x, U.phase);
  const dir = q.xy.sub(p.xy).toVar(), len = length(dir).add(1e-4), n = vec2(dir.y.negate(), dir.x).div(len), r = mix(p.w, q.w, a.y).mul(a.w), trunk = smoothstep(.05, .02, p.z.abs());
  const base = vec3(p.xy.add(dir.mul(a.y)).add(n.mul(cos(a.z).mul(r))), p.z.add(sin(a.z).mul(r).mul(mix(.86, .66, trunk))));
  /* 一小部分光点从身上掉下来，往后飘，像扬尘 */
  const loose = smoothstep(.84, .86, s.w), age = fract(U.t.mul(.55).add(s.x)), drift = vec3(age.mul(-1.25).sub(age.mul(age).mul(.6)), sin(age.mul(5).add(s.y.mul(20))).mul(.09).add(age.mul(s.y.sub(.35)).mul(.5)), s.z.sub(.5).mul(age).mul(1.1)).mul(loose);
  const rnd = s.xyz.sub(.5).mul(2), wob = sin(vec3(s.y, s.z, s.x).mul(40).add(U.t.mul(1.4))), cloud = rnd.mul(vec3(1.1, .95, 1.6)).add(wob.mul(.12)).mul(U.spread);
  const away = base.sub(U.hit), push = normalize(away.add(rnd.mul(.35))).mul(U.burst).mul(float(1.15).div(length(away).mul(2.2).add(.6))).mul(s.z.add(.5));
  const pos = base.add(drift).add(cloud).add(push);
  const view = modelViewMatrix.mul(vec4(pos.sub(vec3(F.cx, 0, 0)), 1)), size = mix(.0052, .0128, s.y.mul(s.y).mul(s.y)).mul(mix(1, 1.5, U.spread)).mul(mix(1, float(1).sub(age).mul(1.3), loose));
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  mat.vertexNode = cameraProjectionMatrix.mul(view.add(vec4(positionGeometry.xy.mul(size), 0, 0)));
  const near = varying(smoothstep(-7.0, -5.6, view.z)), hair = varying(smoothstep(1.5, 1.9, q.z)), lit = varying(mix(.5, 1, s.x));
  const d = length(uv().sub(.5)).mul(2), dot = smoothstep(1, .55, d);
  mat.colorNode = mix(mix(vec3(.03, .30, .70), vec3(.95, .86, .66), near), vec3(1, .44, .06), hair.mul(.9)).mul(lit).mul(mix(.24, .70, near)); mat.opacityNode = dot;
  const cloudMesh = new THREE.Mesh(geo, mat); cloudMesh.frustumCulled = false; pivot.add(cloudMesh);

  const inkMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false }); inkMat.vertexNode = mat.vertexNode; inkMat.colorNode = mix(mix(vec3(.10, .26, .52), vec3(.012, .045, .15), near), vec3(.62, .16, .03), hair.mul(.9)); inkMat.opacityNode = dot;

  /* 地面：一片往后退的点阵，交代前后距离 */
  const gx = 46, gz = 21, G = new Float32Array(gx * gz * 2); for (let i = 0; i < gx * gz; i++) G.set([i % gx, Math.floor(i / gx) - (gz - 1) / 2], i * 2);
  const g2 = new THREE.InstancedBufferGeometry(); g2.index = geo.index; g2.setAttribute('position', geo.getAttribute('position')); g2.setAttribute('uv', geo.getAttribute('uv')); g2.setAttribute('aG', new THREE.InstancedBufferAttribute(G, 2)); g2.instanceCount = gx * gz;
  const g = attribute('aG', 'vec2'), sx = fract(g.x.div(gx).sub(U.t.mul(.42).mul(8 / gx))).sub(.5).mul(gx * .115), sz = g.y.mul(.16), m2 = mat.clone(), gp = vec3(sx, 0, sz), gv = modelViewMatrix.mul(vec4(gp, 1));
  m2.vertexNode = cameraProjectionMatrix.mul(gv.add(vec4(positionGeometry.xy.mul(.0095), 0, 0))); const fade = varying(smoothstep(2.5, .7, length(gp.xz.mul(vec2(.95, 1.25))))); m2.colorNode = vec3(.45, .75, 1).mul(fade).mul(.75); m2.opacityNode = dot;
  const ground = new THREE.Mesh(g2, m2); ground.frustumCulled = false; pivot.add(ground);

  const st = { angle: -24, spread: 0, burstAt: -9 };
  return {
    id: 'three', scene, camera,
    knobs: [{ name: '视角', min: -75, max: 75, value: -24, step: 1, unit: '°' }, { name: '散开', min: 0, max: 100, value: 0, step: 1, unit: '%' }],
    set(i, v) { if (i) st.spread = v / 100; else st.angle = v; },
    tap(x, y, t) { st.burstAt = t; U.hit.value.set(x, y, 0); },
    update(t) {
      U.t.value = t; U.phase.value = t / ZM.STRIDE_SEC * .62; U.spread.value = st.spread * st.spread * .9; const e = Math.max(0, t - st.burstAt); U.burst.value = e < 3 ? Math.exp(-e * 2.1) * Math.min(1, e * 14) * 1.5 : 0;
      pivot.rotation.y = (st.angle + Math.sin(t * .8) * 5) * Math.PI / 180;
    },
    paper(on) { ZM.paper(bg, on); cloudMesh.material = on ? inkMat : mat; ground.visible = !on; },
    still(p) { U.phase.value = p; U.t.value = 3 + p * .3; U.spread.value = 0; U.burst.value = 0; pivot.rotation.y = 0; }
  };
});
