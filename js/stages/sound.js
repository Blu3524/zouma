/* 声 / SuperCollider：四十多根弦，弦粗的地方连成一匹马。拨弦、马蹄都用 SuperCollider 写好的声音 */
ZM.reg('sound', function (ctx) {
  'use strict';
  const { vec2, vec3, float, uniform, uv, mix, smoothstep, min, max, abs, sin, exp, length, fract, Fn, texture, Loop } = TSL, F = ZM.FACE, N = 44;
  const scene = new THREE.Scene(), camera = ZM.camera(7), U = { phase: uniform(0), t: uniform(0), paper: uniform(0) };
  const data = new Float32Array(N * 4), amps = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.FloatType); amps.minFilter = amps.magFilter = THREE.NearestFilter; amps.needsUpdate = true;
  const step = F.w * .965 / N, xOf = i => F.cx + (i + .5 - N / 2) * step;
  const m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false });
  m.colorNode = Fn(() => {
    const p = uv().sub(.5).mul(vec2(F.w, F.h)).add(vec2(F.cx, F.cy)).toVar(), k = p.x.sub(F.cx).div(step).add(N / 2).toVar(), base = k.floor();
    const glow = smoothstep(1.75, .2, p.sub(vec2(F.cx, F.cy + .05)).length()), col = mix(vec3(.030, .010, .062), vec3(.180, .075, .300), glow).toVar();
    const top = float(F.cy + F.h / 2 - .20), bot = float(F.cy - F.h / 2 + .26), along = p.y.sub(bot).div(top.sub(bot)), hold = smoothstep(0, .012, along).mul(smoothstep(1, .988, along));
    for (const o of [-1, 0, 1]) {                       /* 弦会晃到隔壁，所以左右各看一根 */
      const i = base.add(o), inside = i.greaterThanEqual(0).and(i.lessThan(N)).select(1, 0), a = texture(amps, vec2(i.add(.5).div(N), .5)).toVar(), x = i.add(.5).sub(N / 2).mul(step).add(F.cx);
      const sway = sin(along.mul(3.1416)).mul(a.x).add(sin(along.mul(6.2832)).mul(a.y)).mul(.055), d = ZM.horse(vec2(x, p.y), U.phase), body = min(min(d.x, d.y.add(.004)), d.z), on = smoothstep(.012, -.012, body);
      const w = mix(float(.0030), float(step * .36), on).add(a.z.mul(on).mul(.007)), line = smoothstep(w.add(.0045), w.sub(.0035), p.x.sub(x).sub(sway).abs()).mul(hold).mul(inside);
      const warm = mix(vec3(1.0, .36, .20), vec3(1.0, .82, .50), smoothstep(.15, 1.5, p.y)), hair = smoothstep(.01, -.01, d.z).mul(.55), tone = mix(vec3(.36, .22, .58).mul(a.z.mul(2.2).add(.62)), mix(warm, vec3(1, .92, .86), hair).mul(a.z.mul(.55).add(.72)), on);
      col.assign(mix(col, tone, line));
    }
    const peg = smoothstep(.012, .006, abs(p.y.sub(top)).min(abs(p.y.sub(bot)))).mul(smoothstep(F.w * .4925, F.w * .485, p.x.sub(F.cx).abs())); col.assign(mix(col, vec3(.85, .58, .30), peg));
    /* 灯纸上的版本：只留马身上那几段弦 */
    const i = base.clamp(0, N - 1), x = i.add(.5).sub(N / 2).mul(step).add(F.cx), d = ZM.horse(vec2(x, p.y), U.phase), on = smoothstep(.012, -.012, min(min(d.x, d.y.add(.004)), d.z)).mul(smoothstep(float(step * .36).add(.004), float(step * .36).sub(.004), p.x.sub(x).abs()));
    const pr = ZM.PAPER.map(ZM.color), sheet = mix(vec3(pr[0].r, pr[0].g, pr[0].b), vec3(pr[1].r, pr[1].g, pr[1].b), smoothstep(.25, 1.75, length(p.sub(vec2(F.cx, F.cy + .05)).mul(vec2(1, .92)))));
    return mix(col, mix(sheet, mix(vec3(.075, .022, .16), vec3(.24, .07, .36), smoothstep(.2, 1.5, p.y)), on), U.paper);
  })();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(F.w, F.h), m); quad.position.set(F.cx, F.cy, 0); quad.frustumCulled = false; scene.add(quad);
  /* 每根弦：上次拨动的时刻和力度 */
  const hits = Array.from({ length: N }, () => ({ at: -9, v: 0 })), st = { pitch: 0, tempo: 100, phase: 0, last: 0, tick: -1, quiet: false };
  const SONG = [21, 26, 31, 36, 33, 28, 24, 19, 21, 24, 28, 33, 38, 33, 28, 26, 19, 24, 29, 33, 31, 28, 24, 21, 24, 28, 31, 36, 40, 36, 31, 26];
  function pluck(i, v, t, silent) { i = Math.max(0, Math.min(N - 1, Math.round(i))); hits[i] = { at: t, v }; if (!silent) ctx.on?.('pluck', { note: i / (N - 1), v, pitch: st.pitch }); }
  return {
    id: 'sound', scene, camera, strings: N, pluck, state: st,
    knobs: [{ name: '音高', min: -12, max: 12, value: 0, step: 1, text: v => v === 0 ? '原调' : (v > 0 ? '高 ' : '低 ') + Math.abs(v) }, { name: '快慢', min: 50, max: 180, value: 100, step: 5, unit: '%' }],
    set(i, v) { if (i) st.tempo = v; else st.pitch = v; },
    tap(x, y, t) { pluck((x - F.cx) / step + N / 2 - .5, 1, t); },
    stroke(x0, x1, t) { const a = (x0 - F.cx) / step + N / 2 - .5, b = (x1 - F.cx) / step + N / 2 - .5; for (let i = Math.ceil(Math.min(a, b)); i <= Math.floor(Math.max(a, b)); i++) pluck(i, .8, t); },
    update(t, dt = 1 / 60) {
      if (t < st.last) { st.last = t; hits.forEach(h => { h.at = -9; }); } st.phase += (ctx.exact ? t - st.last : dt) / ZM.STRIDE_SEC * .5 * st.tempo / 100; st.last = t; U.phase.value = st.phase;
      const k = Math.floor(st.phase * 8); if (k !== st.tick) { const q = k % 32; if (st.tick >= 0 || ctx.exact) pluck(SONG[(q + 32) % 32], q % 4 === 0 ? .9 : .5, t); st.tick = k; }
      for (let i = 0; i < N; i++) { const e = Math.max(0, t - hits[i].at), a = hits[i].v * Math.exp(-e * 2.6) * Math.min(1, e * 60); data[i * 4] = a * Math.sin(e * 47 + 1.2); data[i * 4 + 1] = a * .5 * Math.sin(e * 83); data[i * 4 + 2] = a; } amps.needsUpdate = true;
    },
    paper(on) { U.paper.value = on ? 1 : 0; },
    still(p) { U.phase.value = p; for (let i = 0; i < N; i++) data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0; amps.needsUpdate = true; }
  };
});
