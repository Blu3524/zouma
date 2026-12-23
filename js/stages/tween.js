/* 缓 / Tween.js：同一匹马留下一串影子。每个影子都是一条独立的缓动，只是出发晚一点 */
ZM.reg('tween', function () {
  'use strict';
  const { vec2, vec3, float, uniform, uv, mix, smoothstep, min, sin, cos } = TSL, F = ZM.FACE, E = TWEEN.Easing;
  const CURVES = [['匀速', E.Linear.None, E.Linear.None], ['渐停', E.Cubic.Out, E.Cubic.In], ['回弹', E.Back.Out, E.Back.In], ['弹跳', E.Bounce.Out, E.Quadratic.In], ['皮筋', E.Elastic.Out, E.Back.In]];
  const scene = new THREE.Scene(), camera = ZM.camera(7); const bg = ZM.backdrop('#fbe6ea', '#dfa9bd'); scene.add(bg);
  const MAX = 11, old = ZM.color('#e9a3b6'), young = ZM.color('#5b1f4b'), ghosts = [];
  for (let i = MAX - 1; i >= 0; i--) {
    const u = { phase: uniform(0), a: uniform(1), rot: uniform(0), sq: uniform(0), c: uniform(old.clone()) }, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false });
    const q = uv().sub(.5).mul(vec2(3.4, 3.0)), c0 = cos(u.rot), s0 = sin(u.rot), r = vec2(q.x.mul(c0).add(q.y.mul(s0)), q.y.mul(c0).sub(q.x.mul(s0))), p = vec2(r.x.div(u.sq.add(1)), r.y.mul(u.sq.add(1))).add(vec2(F.cx, .86));
    const d = ZM.horse(p, u.phase), body = min(d.x, d.z), e = .0065;
    m.colorNode = mix(mix(u.c, vec3(.78, .34, .48), .5), u.c, smoothstep(e, -e, body)); m.opacityNode = smoothstep(e, -e, min(body, d.y)).mul(u.a);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.0), m); mesh.renderOrder = MAX - i; mesh.frustumCulled = false; scene.add(mesh); ghosts[i] = { u, mesh, s: { x: 0, y: 0, rot: 0, sq: 0 } };
  }
  /* 地上的一排点：同样的时间间隔，点越密走得越慢 */
  const dots = Array.from({ length: 15 }, (_, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.021, 20), new THREE.MeshBasicNodeMaterial({ color: '#5b1f4b', transparent: true, depthTest: false })); m.renderOrder = 30; m.position.y = -.24; scene.add(m); return m; });
  const st = { curve: 2, trail: 7, group: null, hop: -9 }, IN = 1150, HOLD = 950, OUT = 620, LOOP = IN + HOLD + OUT;
  function plan() {
    const g = st.group = new TWEEN.Group(), [, ein, eout] = CURVES[st.curve], X0 = -2.75, X1 = 2.75;
    ghosts.forEach((h, i) => {
      const lag = i * 46, s = h.s; Object.assign(s, { x: X0, y: 0, rot: 0, sq: 0 });
      const come = new TWEEN.Tween(s, g).to({ x: 0 }, IN).easing(ein), stay = new TWEEN.Tween(s, g).to({ x: 0.02 }, HOLD).easing(E.Linear.None), go = new TWEEN.Tween(s, g).to({ x: X1 }, OUT).easing(eout);
      come.chain(stay); stay.chain(go); h.come = come; h.lag = lag; h.last = -1;
    });
    dots.forEach((m, i) => { m.position.x = F.cx - 1.02 + 2.04 * ein(i / (dots.length - 1)); });
  }
  plan();
  return {
    id: 'tween', scene, camera,
    knobs: [{ name: '曲线', min: 0, max: 4, value: 2, step: 1, text: v => CURVES[v][0] }, { name: '拖影', min: 0, max: 10, value: 7, step: 1, unit: ' 个' }],
    set(i, v) { if (i) st.trail = v; else { st.curve = v; plan(); } },
    tap(x, y, t) { st.hop = t; },
    update(t) {
      const ms = t * 1000 + IN * .8;
      ghosts.forEach((h, i) => {
        const own = ms - h.lag, loop = Math.floor(own / LOOP), k = own - loop * LOOP;
        if (loop !== h.last || k < h.k) { h.last = loop; h.s.x = -2.75; h.come.stop(); h.come._chainedTweens?.forEach(c => { c.stop(); c._chainedTweens?.forEach(d => d.stop()); }); h.come.start(0); }
        h.k = k; h.come.update(k); const c1 = h.come._chainedTweens[0], c2 = c1._chainedTweens[0]; if (k >= IN) { if (!c1.isPlaying() && k < IN + HOLD) c1.start(IN); c1.update(k); } if (k >= IN + HOLD) { if (!c2.isPlaying()) c2.start(IN + HOLD); c2.update(k); }
        /* 点一下，马跳起来；影子跟着一个个跳 */
        const j = (t - st.hop) * 1000 - h.lag * 1.4, up = j > 0 && j < 900 ? E.Quadratic.Out(j < 450 ? j / 450 : 2 - j / 450) : 0, tilt = j > 0 && j < 900 ? Math.cos(j / 900 * Math.PI) : 0;
        h.mesh.position.set(F.cx + h.s.x - .02, .86 + up * .52, 0); h.u.rot.value = up ? tilt * .34 : 0; h.u.sq.value = up * .05;
        h.u.phase.value = (t - h.lag / 1000 * .9) / ZM.STRIDE_SEC * .7; const f = i / Math.max(1, st.trail); h.mesh.visible = i <= st.trail; h.u.c.value.copy(young).lerp(old, Math.pow(Math.min(1, f), .62)); h.u.a.value = i ? .82 * (1 - f * .72) : 1;
      });
    },
    paper(on) { ZM.paper(bg, on); dots.forEach(m => { m.visible = !on; }); },
    still(p) { ghosts.forEach((h, i) => { h.mesh.visible = i < 5; h.mesh.position.set(F.cx, .86, 0); h.u.rot.value = h.u.sq.value = 0; h.u.phase.value = p - i * .035; h.u.a.value = i ? .5 - i * .08 : 1; h.u.c.value.copy(young).lerp(old, Math.min(1, i * .3)); }); }
  };
});
