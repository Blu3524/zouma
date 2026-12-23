/* 编 / Anime.js：几百片小叶子，按次序一片片翻；朝向顺着马的轮廓走 */
ZM.reg('anime', function () {
  'use strict';
  const { vec3, float, mix, smoothstep, normalView, frontFacing, select, instanceColor } = TSL, F = ZM.FACE;
  const scene = new THREE.Scene(), camera = ZM.camera(7); const bg = ZM.backdrop('#ee4a2a', '#b5240f'); scene.add(bg); const front = TSL.uniform(new THREE.Vector3(1, .83, .58)), back = TSL.uniform(new THREE.Vector3(.50, .035, .012));
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), facing = normalView.z.abs();
  mat.colorNode = select(frontFacing, front, back).mul(mix(.42, 1.08, smoothstep(.0, .95, facing)));
  const st = { cols: 24, lag: 46, tl: null, mesh: null, cells: null, items: null, wave: null }, POSES = 8, POSE_MS = 312.5;

  function leaf(len, wid) { const s = new THREE.Shape(), r = wid / 2, h = len / 2 - r; s.absarc(h, 0, r, -Math.PI / 2, Math.PI / 2); s.absarc(-h, 0, r, Math.PI / 2, Math.PI * 1.5); return new THREE.ShapeGeometry(s, 5); }
  function build() {
    if (st.mesh) { st.tl.revert?.(); scene.remove(st.mesh); st.mesh.geometry.dispose(); st.mesh.dispose(); }
    const C = st.cols, step = F.w / C, Rr = Math.round(F.h / step), mesh = st.mesh = new THREE.InstancedMesh(leaf(step * .92, step * .30), mat, C * Rr), m = new THREE.Matrix4();
    mesh.frustumCulled = false; const cells = st.cells = [];
    for (let j = 0; j < Rr; j++) for (let i = 0; i < C; i++) { const x = F.cx + (i + .5) * step - F.w / 2, y = F.cy + F.h / 2 - (j + .5) * step; cells.push({ x, y }); mesh.setMatrixAt(cells.length - 1, m.makeTranslation(x, y, 0)); }
    scene.add(mesh);
    const sweep = st.lag * 24 / C * .28, lead = Math.ceil((sweep * C + 300) / POSE_MS), K = POSES + lead;   /* 多编几拍，循环接头处才不会断 */
    /* 每个瞬间，每片叶子该朝哪、翻哪面 */
    /* 离最近一根骨头的方向：远处的叶子也绕着马转 */
    const toward = (x, y, L) => { let bd = 9, bx = 0, by = 1; for (const b of L) { const dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1], t = Math.max(0, Math.min(1, ((x - b.a[0]) * dx + (y - b.a[1]) * dy) / (dx * dx + dy * dy + 1e-6))), qx = x - b.a[0] - dx * t, qy = y - b.a[1] - dy * t, d = Math.hypot(qx, qy) - b.ra - (b.rb - b.ra) * t; if (d < bd) { bd = d; bx = qx; by = qy; } } return [bx, by]; };
    const sd = (x, y, p) => { const d = ZM.sd(x, y, p); return Math.min(d[0], d[1] + .004, d[2]); };
    const pose = Array.from({ length: POSES }, (_, k) => { const L = HorseRig.bones(k / POSES); return cells.map(c => { const p = k / POSES, e = .03, d = sd(c.x, c.y, p); if (d > .07) { const [vx, vy] = toward(c.x, c.y, L); return { on: false, a: Math.atan2(vx, -vy) * 180 / Math.PI }; } const gx = sd(c.x + e, c.y, p) - sd(c.x - e, c.y, p), gy = sd(c.x, c.y + e, p) - sd(c.x, c.y - e, p); return { on: d < step * .2, a: Math.atan2(gx, -gy) * 180 / Math.PI }; }); });
    cells.forEach((c, i) => { let prev = null, flip = 0; c.z = []; c.f = []; for (let k = 0; k <= K; k++) { const o = pose[k % POSES][i], want = o.on ? 0 : 1; if (k === 0) flip = want ? 180 : 0; else if ((flip / 180 & 1) !== want) flip += 180; let a = want ? -o.a : o.a; if (prev !== null) { a += Math.round((prev - a) / 180) * 180; } prev = a; c.z.push(a); c.f.push(flip); } });
    st.items = anime.getInstances(mesh); const grid = [C, Rr];
    st.items.forEach((it, i) => { it.rotateZ = cells[i].z[0]; it.rotateY = cells[i].f[0]; });
    const tl = st.tl = anime.createTimeline({ autoplay: false, defaults: { ease: 'inOutQuad', duration: 300 } });
    for (let k = 1; k <= K; k++) tl.add(st.items, { rotateZ: (_, i) => cells[i].z[k], rotateY: (_, i) => cells[i].f[k], delay: anime.stagger(sweep, { grid, from: 'first', axis: 'x' }) }, (k - 1) * POSE_MS);
    st.span = POSES * POSE_MS; st.from = lead * POSE_MS; st.grid = grid;
  }
  build(); let lazy = 0;
  return {
    id: 'anime', scene, camera,
    knobs: [{ name: '错开', min: 0, max: 120, value: 46, step: 2, unit: ' 毫秒' }, { name: '疏密', min: 14, max: 34, value: 24, step: 2, unit: ' 列' }],
    set(i, v) { if (i) st.cols = v; else st.lag = v; lazy = 1; },
    tap(x, y, t) {
      const i = st.cells.reduce((b, c, k) => { const d = (c.x - x) ** 2 + (c.y - y) ** 2; return d < b[1] ? [k, d] : b; }, [0, 9])[0];
      st.wave = { at: t, a: anime.createTimeline({ autoplay: false }).add(st.items, { z: [{ to: 1.5, duration: 170, ease: 'outQuad' }, { to: 0, duration: 620, ease: 'outBounce' }], delay: anime.stagger(46, { grid: st.grid, from: i }) }) };
    },
    update(t) {
      if (lazy) { lazy = 0; st.wave = null; build(); }
      st.tl.seek(st.from + t * 1000 % st.span); if (st.wave) { const e = (t - st.wave.at) * 1000; st.wave.a.seek(Math.min(e, st.wave.a.duration)); if (e > st.wave.a.duration) st.wave = null; }
    },
    paper(on) { ZM.paper(bg, on); on ? front.value.set(.66, .045, .012) : front.value.set(1, .83, .58); on ? back.value.set(.80, .60, .36) : back.value.set(.50, .035, .012); },
    still(p) { if (lazy) { lazy = 0; build(); } st.items.forEach((it, i) => { const c = st.cells[i], k = Math.round((p - Math.floor(p)) * POSES) % POSES; it.rotateZ = c.z[k]; it.rotateY = c.f[k]; it.z = 0; }); }
  };
});
