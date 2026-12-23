/* 帧 / Remotion：一份代码、六组参数，批量出了六支短片，每支 15 格。这里播的就是渲染好的画格 */
ZM.reg('frames', function (ctx) {
  'use strict';
  const { vec2, vec3, float, uniform, uv, mix, smoothstep, texture, length, max, min, abs } = TSL, F = ZM.FACE, N = 15;
  const scene = new THREE.Scene(), camera = ZM.camera(7); const bg = ZM.backdrop('#f3fafb', '#a9cbd4'), P = uniform(0); scene.add(bg);
  const W = 1.185, H = W * .75, GAP = .065, cells = [], geo = new THREE.PlaneGeometry(1, 1), sheet = ZM.cards;
  for (let i = 0; i < 6; i++) {
    const u = { f: uniform(0), a: uniform(1), r: uniform(.035) }, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false });
    const q = uv(), id = u.f.add(.5).floor(), cell = vec2(id.mod(12).add(q.x.clamp(.003, .997)).div(12), id.div(12).floor().add(q.y.oneMinus().clamp(.004, .996)).div(8));
    const p = q.sub(.5).abs().mul(vec2(1, .75)), d = length(max(p.sub(vec2(.5, .375).sub(u.r)), 0)).sub(u.r); const px = texture(sheet, cell).rgb, plain = ZM.color('#f3e0bd'), keep = smoothstep(.03, .16, length(px.sub(vec3(plain.r, plain.g, plain.b)))).mul(smoothstep(.02, -.02, min(q.y.sub(.66), float(.47).sub(q.x)))).mul(smoothstep(.055, .07, q.y));
    m.colorNode = px; m.opacityNode = smoothstep(.0025, -.0025, d).mul(u.a).mul(mix(1, keep, P));   /* 灯纸上只留赤兔本身，去掉名字和底色 */
    const s = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false }), sp = uv().sub(.5).abs().mul(vec2(1.2, 1)), sd = length(max(sp.sub(vec2(.44, .33)), 0)); s.colorNode = vec3(.05, .16, .22); s.opacityNode = smoothstep(.13, 0, sd).mul(.36).mul(u.a);
    const mesh = new THREE.Mesh(geo, m), shade = new THREE.Mesh(geo, s); mesh.frustumCulled = shade.frustumCulled = false; scene.add(shade, mesh);
    const c = i % 2, r = Math.floor(i / 2); cells.push({ u, mesh, shade, x: F.cx + (c - .5) * (W + GAP), y: F.cy + (1 - r) * (H + GAP), z: 0, sel: 0, order: i });
  }
  const st = { fps: 24, hold: null, acc: 0, last: 0, pick: -1, from: -1, at: -9 }, ease = k => k < 0 ? 0 : k > 1 ? 1 : 1 - Math.pow(1 - k, 4);
  function lay(t) {
    const k = ease((t - st.at) / .5);
    cells.forEach((c, i) => {
      const on = (i === st.pick ? k : 0) + (i === st.from ? 1 - k : 0), any = (st.pick >= 0 ? k : 0) + (st.from >= 0 ? 1 - k : 0), big = Math.min(1, on), out = Math.min(1, any) * (1 - big);
      const w = W + (F.w * .955 - W) * big - out * .16, x = c.x + (F.cx - c.x) * big, y = c.y + (F.cy - c.y) * big; c.mesh.position.set(x, y, 0); c.mesh.scale.set(w, w * .75, 1); c.shade.position.set(x, y - .035 - big * .03, 0); c.shade.scale.set(w * 1.2, w, 1);
      c.u.a.value = 1 - out * .62; c.mesh.renderOrder = 2 + i * 2 + (on > 0 ? 20 : 0); c.shade.renderOrder = c.mesh.renderOrder - 1;
    });
  }
  lay(0);
  return {
    id: 'frames', scene, camera, state: st,
    knobs: [{ name: '第几格', min: 1, max: N, value: 1, step: 1, unit: ' 格', loop: true }, { name: '每秒', min: 1, max: 30, value: 24, step: 1, unit: ' 格' }],
    set(i, v) { if (i) { st.fps = v; st.hold = null; } else st.hold = v - 1; },
    live() { return st.hold === null ? Math.floor(st.acc) % N + 1 : null; },
    tap(x, y, t) { const hit = st.pick >= 0 ? -1 : cells.findIndex(c => Math.abs(x - c.x) < W / 2 && Math.abs(y - c.y) < H / 2); st.from = st.pick; st.pick = hit; st.at = t; if (st.hold !== null) { st.hold = null; } },
    update(t, dt = 1 / 60) { st.acc = ctx.exact ? t * st.fps : st.acc + dt * st.fps; cells.forEach((c, i) => { const f = st.hold === null ? Math.floor(st.acc) + i * 4 : st.hold; c.u.f.value = i * N + (f % N + N) % N; }); lay(t); },
    paper(on) { ZM.paper(bg, on); P.value = on ? 1 : 0; },
    still(p) { const i = 0, c = cells[i]; cells.forEach((o, j) => { o.mesh.visible = o.shade.visible = j === i; }); c.u.f.value = i * N + Math.floor((p - Math.floor(p)) * N); c.mesh.position.set(-.05, .845, 0); c.mesh.scale.set(F.w, F.w * .75, 1); c.u.a.value = 1; c.shade.visible = false; },
    unstill() { cells.forEach(o => { o.mesh.visible = o.shade.visible = true; }); }
  };
});
