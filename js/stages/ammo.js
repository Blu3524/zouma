/* 撞 / Ammo.js：木块搭的马。球撞上来，每一块都按重量和弹性自己落地，然后再搭回去 */
ZM.reg('ammo', function (ctx) {
  'use strict';
  const { vec2, vec3, float, mix, smoothstep, length, uv, positionLocal, normalLocal, instanceColor } = TSL, A = ctx.Ammo, F = ZM.FACE;
  const scene = new THREE.Scene(), camera = ZM.camera(7, .55); const bg = ZM.backdrop('#f6d365', '#c98e12'); scene.add(bg);
  scene.add(new THREE.HemisphereLight('#fff3cf', '#a06a10', 1.55)); const sun = new THREE.DirectionalLight('#fff1d0', 3.1); sun.position.set(-2.6, 5.2, 4.6); sun.target.position.set(0, .5, 0); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -1.6, near: 1, far: 14 }); sun.shadow.radius = 3; sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; scene.add(sun, sun.target);
  const fm = new THREE.ShadowNodeMaterial({ transparent: true, opacity: .42, color: '#6b3b00' }), floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), fm); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  /* 把马拆成方块：躯干用体素，腿和鬃尾沿骨头摆 */
  const REF = .36, L = HorseRig.bones(REF), boxes = [], frame = (b, out = {}) => { const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1]; out.len = Math.hypot(dx, dy); out.ang = Math.atan2(dy, dx); out.x = b.a[0]; out.y = b.a[1]; return out; };
  const put = (j, x, y, z, hx, hy, hz, ang, tint) => { const f = frame(L[j]), dx = x - f.x, dy = y - f.y, c = Math.cos(f.ang), s = Math.sin(f.ang); boxes.push({ j, u: dx * c + dy * s, v: -dx * s + dy * c, z, da: ang - f.ang, h: [hx, hy, hz], tint }); };
  const C = .112, trunk = L.map((b, j) => j).filter(j => j < 9);   /* 0–5 躯干，6–8 脖子，9–12 头，13–14 耳朵 */
  for (let y = .30; y < 1.8; y += C) for (let x = -.62; x < 1.1; x += C) {
    let best = -1, bd = 9, near = []; for (const j of trunk) { const b = L[j], f = frame(b), px = x - f.x, py = y - f.y, t = Math.max(0, Math.min(1, (px * Math.cos(f.ang) + py * Math.sin(f.ang)) / f.len)), d = Math.hypot(px - Math.cos(f.ang) * f.len * t, py - Math.sin(f.ang) * f.len * t) - (b.ra + (b.rb - b.ra) * t); near.push([d, j]); if (d < bd) { bd = d; best = j; } }
    near.sort((a, b) => a[0] - b[0]);
    if (bd < -.012) {
      const deep = bd < -.055, w = Math.exp(-(near[1][0] - near[0][0]) / .03) * .5;
      for (const z of deep ? [-C * .5, C * .5] : [0]) {
        put(best, x, y, z, C * .478, C * .478, C * (deep ? .478 : .62), 0, 0);
        if (w > .03) { put(near[1][1], x, y, z, 0, 0, 0, 0, 0); const m = boxes.pop(); boxes[boxes.length - 1].mix = { j: m.j, u: m.u, v: m.v, da: m.da, w }; }   /* 靠近关节的方块同时听两根骨头的 */
      }
    }
  }
  L.forEach((b, j) => {
    if (j < 9 || j === 9) return; const f = frame(b), r = (b.ra + b.rb) / 2;
    if (b.hoof) { if (L[j - 1]?.hoof && L[j - 2]?.hoof) put(j, (b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2 + .012, b.z, .040, .026, .038, f.ang, 2); return; }
    if (j === 12 || (f.len < .05 && j !== 10)) return; const n = Math.max(1, Math.round(f.len / (r > .06 ? .13 : .105)));
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, w = Math.max(.021, (b.ra + (b.rb - b.ra) * t) * (j === 10 ? 1.0 : j === 11 ? 1.18 : b.group === 2 ? 1.05 : r > .06 ? .72 : .92)); put(j, b.a[0] + (b.b[0] - b.a[0]) * t, b.a[1] + (b.b[1] - b.a[1]) * t, b.z * (b.group === 2 ? 1 : 1.05), Math.max(.02, f.len / n * .478), w, Math.max(.022, w * (b.group === 2 ? .7 : .9)), f.ang, b.group === 2 ? 1 : 0); }
  });
  const N = boxes.length, geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardNodeMaterial({ roughness: .42 });
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; const tones = [['#0d5a5e', '#12757a', '#0a4448', '#1b8a86'], ['#f4ead2', '#ffffff', '#e8d5a8'], ['#1b1a17']], rr = ZM.rng(5), kol = new THREE.Color();
  boxes.forEach((b, i) => { const t = tones[b.tint]; mesh.setColorAt(i, kol.set(t[Math.floor(rr() * t.length)])); }); scene.add(mesh);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.17, 40, 28), new THREE.MeshStandardNodeMaterial({ color: '#d5301a', roughness: .28 })); ball.castShadow = true; scene.add(ball);

  /* 物理世界 */
  const cfg = new A.btDefaultCollisionConfiguration(), world = new A.btDiscreteDynamicsWorld(new A.btCollisionDispatcher(cfg), new A.btDbvtBroadphase(), new A.btSequentialImpulseConstraintSolver(), cfg);
  const tr = new A.btTransform(), v3 = new A.btVector3(0, 0, 0), q4 = new A.btQuaternion(0, 0, 0, 1), vec = (x, y, z) => { v3.setValue(x, y, z); return v3; };
  function body(shape, mass, x, y, z) { tr.setIdentity(); tr.setOrigin(vec(x, y, z)); const I = new A.btVector3(0, 0, 0); if (mass) shape.calculateLocalInertia(mass, I); const b = new A.btRigidBody(new A.btRigidBodyConstructionInfo(mass, new A.btDefaultMotionState(tr), shape, I)); b.setActivationState(4); world.addRigidBody(b); return b; }
  const wall = (x, y, z, hx, hy, hz) => body(new A.btBoxShape(new A.btVector3(hx, hy, hz)), 0, x, y, z), solid = [wall(0, -.5, 0, 9, .5, 4), wall(0, 2, -1.5, 9, 6, .3), wall(0, 2, 1.9, 9, 6, .3)]; solid.forEach(b => b.setFriction(.75));
  const parts = boxes.map(b => { const o = body(new A.btBoxShape(new A.btVector3(...b.h)), Math.max(.02, b.h[0] * b.h[1] * b.h[2] * 900), 0, 1, 0); o.setFriction(.6); return o; }), shot = body(new A.btSphereShape(.17), 5.5, -9, 1, 0); shot.setFriction(.4);
  const st = { g: 9.8, bounce: .35, mode: 'run', at: 0, step: -1, aim: null, ballOn: false, hitAt: 0, auto: 0 }, H = 1 / 120, now = boxes.map(() => ({ x: 0, y: 0, z: 0, a: 0 })), free = new Uint8Array(N), from = [];
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1);
  const at = (B, k, f) => { frame(B[k.j], f); const c = Math.cos(f.ang), s = Math.sin(f.ang); return [f.x + c * k.u - s * k.v, f.y + s * k.u + c * k.v, f.ang + k.da]; };
  const pose = phase => { const B = HorseRig.bones(phase), f = {}; boxes.forEach((b, i) => { const p = at(B, b, f), o = now[i]; if (b.mix) { const q = at(B, b.mix, f), w = b.mix.w; let da = q[2] - p[2]; da -= Math.round(da / Math.PI / 2) * Math.PI * 2; p[0] += (q[0] - p[0]) * w; p[1] += (q[1] - p[1]) * w; p[2] += da * w; } o.x = p[0]; o.y = p[1]; o.z = b.z; o.a = p[2]; }); };
  const place = (b, x, y, z, q) => { tr.setIdentity(); tr.setOrigin(vec(x, y, z)); q4.setValue(q.x, q.y, q.z, q.w); tr.setRotation(q4); b.setWorldTransform(tr); b.getMotionState().setWorldTransform(tr); };
  const zero = b => { b.setLinearVelocity(vec(0, 0, 0)); b.setAngularVelocity(vec(0, 0, 0)); };
  function shoot(x, y) { st.ballOn = true; const sx = -2.3, sy = y + .25; Q.identity(); place(shot, sx, sy, .9, Q); ctx.on?.('throw'); zero(shot); const T = .34; shot.setLinearVelocity(vec((x - sx) / T, (y - sy) / T + st.g * T / 2, -.95 / T)); }
  function tick() {
    const time = st.step * H; st.step++;
    if (st.aim && st.mode !== 'back') { if (st.mode === 'run') { st.mode = 'wait'; st.hitAt = time; } shoot(...st.aim); st.aim = null; }
    if (st.mode === 'run' || st.mode === 'wait') {
      pose(st.pose = (st.pose || 0) + H * .8); const o = shot.getWorldTransform().getOrigin(), bx = o.x(), by = o.y(), bz = o.z(); let hit = false;
      now.forEach((p, i) => { Q.setFromAxisAngle(Z, p.a); place(parts[i], p.x, p.y, p.z, Q); zero(parts[i]); if (st.mode === 'wait' && Math.hypot(p.x - bx, p.y - by, p.z - bz) < .28) hit = true; });
      if (hit) { st.mode = 'fall'; st.at = time; ctx.on?.('crash'); now.forEach((p, i) => { parts[i].setLinearVelocity(vec(.55, .1, 0)); }); } else if (st.mode === 'wait' && time - st.hitAt > 1.2) st.mode = 'run';
    }
    world.setGravity(vec(0, -st.g, 0)); parts.forEach(b => b.setRestitution(st.bounce)); solid[0].setRestitution(.9); shot.setRestitution(.6);
    world.stepSimulation(H, 0, H);
    if (st.mode === 'fall' && time - st.at > 3.1) { st.mode = 'back'; st.at = time; parts.forEach((b, i) => { const w = b.getWorldTransform(), o = w.getOrigin(), r = w.getRotation(); from[i] = { p: [o.x(), o.y(), o.z()], q: new THREE.Quaternion(r.x(), r.y(), r.z(), r.w()) }; }); }
    if (st.mode === 'back') {
      pose(st.pose += H * .5); let done = true; const e0 = time - st.at;
      now.forEach((p, i) => { let k = (e0 - (p.x + .9) * .22 - p.y * .18) / .62; k = Math.max(0, Math.min(1, k)); if (k < 1) done = false; k = k < .5 ? 4 * k ** 3 : 1 - Math.pow(-2 * k + 2, 3) / 2; const f = from[i]; Q.setFromAxisAngle(Z, p.a); S.set(0, 0, 0); const arc = Math.sin(k * Math.PI) * .25; const qq = f.q.clone().slerp(Q, k); place(parts[i], f.p[0] + (p.x - f.p[0]) * k, f.p[1] + (p.y - f.p[1]) * k + arc, f.p[2] + (p.z - f.p[2]) * k, qq); zero(parts[i]); });
      if (done) st.mode = 'run'; st.ballOn = false;
    }
  }
  return {
    id: 'ammo', scene, camera, count: N, state: st,
    knobs: [{ name: '重力', min: 1, max: 20, value: 9.8, step: .2, text: v => v < 2 ? '月球' : v.toFixed(1) }, { name: '弹性', min: 0, max: 100, value: 35, step: 1, unit: '%' }],
    set(i, v) { if (i) st.bounce = v / 100; else st.g = v; },
    tap(x, y) { st.aim = [Math.max(-.6, Math.min(.9, x)), Math.max(.25, Math.min(1.5, y))]; },
    update(t) {
      const want = Math.floor(t / H); if (want < st.step || want - st.step > 40000) { st.step = Math.max(0, want - 1); } let guard = ctx.exact ? 1e9 : 5; while (st.step < want && guard-- > 0) tick(); if (st.step < want) st.step = want;
      parts.forEach((b, i) => { const w = b.getWorldTransform(), o = w.getOrigin(), r = w.getRotation(), h = boxes[i].h; P.set(o.x(), o.y(), o.z()); Q.set(r.x(), r.y(), r.z(), r.w()); S.set(h[0] * 2, h[1] * 2, h[2] * 2); mesh.setMatrixAt(i, M.compose(P, Q, S)); }); mesh.instanceMatrix.needsUpdate = true;
      const o = shot.getWorldTransform().getOrigin(); ball.position.set(o.x(), o.y(), o.z()); ball.visible = st.mode === 'wait' || st.mode === 'fall';
    },
    paper(on) { ZM.paper(bg, on); },
    still(p) { pose(p); now.forEach((o, i) => { const h = boxes[i].h; P.set(o.x, o.y, o.z); Q.setFromAxisAngle(Z, o.a); S.set(h[0] * 2, h[1] * 2, h[2] * 2); mesh.setMatrixAt(i, M.compose(P, Q, S)); }); mesh.instanceMatrix.needsUpdate = true; ball.visible = false; }
  };
});
