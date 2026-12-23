/* 剪 / FFmpeg：把别的工具画的马剪成条，拼成一匹。方块和糊边都是 FFmpeg 真压出来的 */
ZM.reg('cut', function (ctx) {
  'use strict';
  const { vec2, vec3, float, uniform, uv, mix, smoothstep, texture, length, max, abs, fract, fwidth, min } = TSL, F = ZM.FACE, MAX = 9, FW = 2.24, FH = FW * 254 / 320;
  const line = (v, every, w) => { const d = fract(v.div(every).add(.5)).sub(.5).abs().mul(every); return smoothstep(w, w * .35, d); };
  const scene = new THREE.Scene(), camera = ZM.camera(7), grid = uniform(1), cols = uniform(10); let onPaper = false; const bg = ZM.backdrop('#3f9b78', '#0f5440', (c, p) => {
    const g = max(line(p.x, float(.1), .004).max(line(p.y, float(.1), .004)).mul(.16), line(p.x, float(.5), .007).max(line(p.y, float(.5), .007)).mul(.5)), diag = line(p.x.add(p.y), float(2), .007).max(line(p.x.sub(p.y), float(2), .007)).mul(.28);
    return mix(c, vec3(.80, .93, .72), max(g, diag).mul(.75).mul(grid));
  }); scene.add(bg);
  const P0 = ZM.color(ZM.PAPER[0]), P1 = ZM.color(ZM.PAPER[1]), pa = vec3(P0.r, P0.g, P0.b), pd = vec3(P1.r - P0.r, P1.g - P0.g, P1.b - P0.b), onlyHorse = c => { const q = c.sub(pa); return smoothstep(.035, .15, length(q.sub(pd.mul(q.dot(pd).div(pd.dot(pd)).clamp(0, 1.2))))); };
  const geo = new THREE.PlaneGeometry(1, 1), strips = [], tex0 = ZM.clips[0]; let nodes = [];
  for (let i = 0; i < MAX; i++) {
    const u = { x0: uniform(0), x1: uniform(1), src: uniform(0), f: uniform(0), lift: uniform(0) }, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false });
    const q = uv(), sx = mix(u.x0, u.x1, q.x).clamp(.002, .998), t = texture(tex0, vec2(u.f.add(sx).div(cols), u.src.add(q.y.oneMinus().clamp(.003, .997)).div(6))); nodes.push(t);
    const wid = u.x1.sub(u.x0).mul(FW), px = q.x.mul(wid), edge = min(px, wid.sub(px)), top = min(q.y, q.y.oneMinus()).mul(FH); m.colorNode = mix(vec3(.93, .92, .86), t.rgb, smoothstep(.007, .011, min(edge, top))).mul(u.lift.mul(.12).add(1)); m.opacityNode = mix(1, onlyHorse(t.rgb).mul(smoothstep(.007, .011, min(edge, top))), grid.oneMinus());   /* 灯纸上只留马，裁片的底和边都去掉 */
    const s = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false }), sw = wid.add(.24), sp = uv().sub(.5).abs().mul(vec2(sw, FH + .24)), sd = length(max(sp.sub(vec2(wid.mul(.5).sub(.02), FH / 2 - .02)), 0)); s.colorNode = vec3(.0, .10, .07); s.opacityNode = smoothstep(.13, 0, sd).mul(.55).mul(grid);
    const mesh = new THREE.Mesh(geo, m), shade = new THREE.Mesh(geo, s); mesh.frustumCulled = shade.frustumCulled = false; mesh.renderOrder = 2 + i * 2; shade.renderOrder = 1 + i * 2; scene.add(shade, mesh); strips.push({ u, mesh, shade });
  }
  const sheetPlan = [3, 4, 2, 5, 4].map((src, i) => ({ x0: i / 5, x1: (i + 1) / 5, src, y: 0, rot: 0, dx: 0 }));
  const st = { cuts: 5, level: 0, seed: 3, at: -9, a: null, b: null, phase: 0, last: 0 };
  const plan = (cuts, seed) => { const r = ZM.rng(seed * 97 + cuts), n = cuts + 1, w = Array.from({ length: n }, () => .72 + r() * .56), sum = w.reduce((a, b) => a + b), out = []; let x = 0, last = -1; for (let i = 0; i < n; i++) { const x1 = i === n - 1 ? 1 : x + w[i] / sum; let src = Math.floor(r() * 6); if (src === last) src = (src + 1 + Math.floor(r() * 4)) % 6; last = src; out.push({ x0: x, x1, src, y: n === 1 ? 0 : (r() - .5) * .34, rot: n === 1 ? 0 : (r() - .5) * .075, dx: n === 1 ? 0 : (i - (n - 1) / 2) * .026 }); x = x1; } return out; };
  st.b = plan(st.cuts, st.seed); st.a = st.b;
  const go = t => { st.a = st.b; st.b = plan(st.cuts, st.seed); st.at = t; };
  function lay(t, flat) {
    const n = st.b.length; strips.forEach((s, i) => {
      const on = i < n; s.mesh.visible = s.shade.visible = on; if (!on) return; const b = st.b[i], a = st.a.length === n ? st.a[i] : { ...b, y: b.y * -1.4, rot: 0, dx: 0 }, k0 = Math.max(0, Math.min(1, (t - st.at - i * .045) / .46)), k = 1 - Math.pow(1 - k0, 4) * Math.cos(k0 * 5), lift = Math.sin(Math.min(1, k0) * Math.PI) * (t - st.at < 2 ? 1 : 0), g = flat ? 0 : 1;
      s.u.x0.value = b.x0; s.u.x1.value = b.x1; s.u.src.value = k0 > .35 || st.a.length !== n ? b.src : a.src; s.u.lift.value = lift * g;
      const w = (b.x1 - b.x0) * FW, x = F.cx + ((b.x0 + b.x1) / 2 - .5) * FW + (a.dx + (b.dx - a.dx) * k) * g, y = .86 + (a.y + (b.y - a.y) * k + lift * .10) * g, z = (a.rot + (b.rot - a.rot) * k) * g, big = 1 + lift * .05 * g;
      s.mesh.position.set(x, y, 0); s.mesh.rotation.z = s.shade.rotation.z = z; s.mesh.scale.set(w * big, FH * big, 1); s.shade.position.set(x + .012 + lift * .03, y - .03 - lift * .08, 0); s.shade.scale.set((w + .24) * big, (FH + .24) * big, 1);
    });
  }
  const NAMES = ['原片', '压小', '再压', '压到底'], kb = i => { const v = ZM_CUT.bytes[i] / 1024; return v >= 1 ? v.toFixed(1) : v.toFixed(2); };
  return {
    id: 'cut', scene, camera, state: st,
    knobs: [{ name: '几刀', min: 0, max: MAX - 1, value: 5, step: 1, unit: ' 刀' }, { name: '压缩', min: 0, max: 3, value: 0, step: 1, text: v => `${NAMES[v]} ${kb(v)} KB` }],
    set(i, v, t = st.last) { if (i) { st.level = v; const x = ZM.clips[v]; if (x && !onPaper) nodes.forEach(n => { n.value = x; }); } else { st.cuts = v; go(t); } },
    tap(x, y, t) { st.seed = (st.seed * 7 + 5) % 991; go(t); },
    update(t) { st.last = t; st.phase = t / ZM.STRIDE_SEC * .62; const f = Math.floor(st.phase * 10) % 10; strips.forEach(s => { s.u.f.value = (f + 10) % 10; }); lay(t); },
    paper(on) { onPaper = on; ZM.paper(bg, on); grid.value = on ? 0 : 1; cols.value = on ? 8 : 10; const x = on ? ZM.clipsPaper : ZM.clips[st.level] || tex0; nodes.forEach(n => { n.value = x; }); },
    still(p) { const f = Math.floor((p - Math.floor(p)) * (onPaper ? 8 : 10) + .01); strips.forEach(s => { s.u.f.value = f; }); const { a, b } = st; if (onPaper) st.a = st.b = sheetPlan; lay(1e6, true); st.a = a; st.b = b; }
  };
});
