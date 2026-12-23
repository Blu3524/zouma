/* 房间和走马灯。灯在正中间，八面灯片把光和马影投到墙上、桌上；
   房间的颜色就是灯笼转角的函数，所以拖着转时整页颜色也跟着变 */
(function () {
  'use strict';
  const { vec2, vec3, vec4, float, int, uniform, texture, uv, Fn, mix, smoothstep, clamp, max, min, abs, length, normalize, dot, sin, cos, tan, atan, fract, floor, mod, positionWorld, normalWorld, cameraPosition, select, pow, sqrt, exp } = TSL;
  const N = 8, STEP = Math.PI / 4, AP = Math.cos(STEP / 2), FACEW = 2 * Math.sin(STEP / 2), FACEH = FACEW * ZM.FACE.h / ZM.FACE.w, WALLZ = -1.95, FLOOR = -.66, HH = FACEH / 2;
  const C = ZM.color, wrap = (v, n) => ((v % n) + n) % n, lerp = (a, b, k) => a + (b - a) * k, sstep = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const PLAIN = { wall: C('#d8cdb8'), wall2: C('#a3937a'), lamp: C('#fffaf0'), plate: C('#8d7f66'), slot: C('#4a3f2e'), key: C('#fbf4e4'), ink: C('#3a2a18'), text: C('#fff6e2'), accent: C('#c8321c') };

  /* 走、马两个大字做成距离图，墙上的浮雕用 */
  function glyphs() {
    const S = 384, big = 768, cv = document.createElement('canvas'); cv.width = big * 2; cv.height = big; const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `900 ${big * .8}px ZoumaSong, "Noto Serif SC", "Songti SC", serif`; ['走', '马'].forEach((c, i) => { const m = g.measureText(c), h = m.actualBoundingBoxAscent - m.actualBoundingBoxDescent; g.fillText(c, big * (i + .5), big / 2 + h / 2); });
    const src = g.getImageData(0, 0, big * 2, big).data, W = big, H = big / 2, INF = 1e9;
    const edt = f => { const run = (n, get, set) => { const v = new Int32Array(n), z = new Float64Array(n + 1), d = new Float64Array(n); for (let q = 0; q < n; q++) d[q] = get(q); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (d[q] + q * q - d[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; set(q, (q - r) * (q - r) + d[r]); } }; for (let x = 0; x < W; x++) run(H, y => f[y * W + x], (y, v) => { f[y * W + x] = v; }); for (let y = 0; y < H; y++) run(W, x => f[y * W + x], (x, v) => { f[y * W + x] = v; }); return f; };
    const a = new Float64Array(W * H), b = new Float64Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const on = src[((y * 2 + 1) * big * 2 + x * 2 + 1) * 4 + 3] > 127; a[y * W + x] = on ? 0 : INF; b[y * W + x] = on ? INF : 0; }
    edt(a); edt(b); const half = THREE.DataUtils.toHalfFloat, raw = new Float32Array(W * H), out = new Uint16Array(W * H * 4); for (let i = 0; i < W * H; i++) raw[i] = Math.max(-.12, Math.min(.12, (Math.sqrt(b[i]) - Math.sqrt(a[i])) / H));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const k = 9 - i * i - j * j; s += raw[Y * W + X] * k; n += k; } out[(y * W + x) * 4] = half(s / n); }
    const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }

  ZM.World = class {
    constructor(canvas, opt = {}) { this.canvas = canvas; this.opt = opt; this.s = opt.start || 0; this.v = 0; this.flat = 0; this.wantFlat = 0; this.lock = 0; this.calm = 0; this.jump = null; this.plates = []; this.t = 0; this.lampGain = 0; this.frame = 0; this.view = { w: 1, h: 1, faceH: 300, cy: 300 }; }

    async init(step = () => {}) {
      const r = this.renderer = new THREE.WebGPURenderer({ canvas: this.canvas, antialias: true, forceWebGL: !!this.opt.webgl, powerPreference: 'high-performance' }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; await r.init();
      this.lite = ZM.lite; const px = this.opt.facePx || (this.lite ? 560 : 720);
      const rt = (w, h, o) => new THREE.RenderTarget(w, h, o); this.fw = px; this.fh = Math.round(px * ZM.FACE.h / ZM.FACE.w);
      this.scratch = rt(this.fw, this.fh, { type: THREE.HalfFloatType, samples: this.lite ? 0 : 4 });
      this.faces = ZM.ROOMS.map(() => rt(this.fw, this.fh, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })); this.faces.forEach(f => { f.texture.anisotropy = 4; });
      /* 每幅画面先画到草稿，再抄到自己的灯片上（暗部多留几档，免得有色带） */
      const cm = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); cm.fragmentNode = vec4(pow(max(texture(this.scratch.texture, uv()).rgb, 0), vec3(1 / 2.2)), 1); this.copy = new THREE.QuadMesh(cm);
      this.atlas = rt(N * 72, 84, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      this.atlasScene = new THREE.Scene(); this.atlasCam = new THREE.OrthographicCamera(0, N, 1, 0, -1, 1); this.faces.forEach((f, i) => { const m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); m.fragmentNode = vec4(texture(f.texture, vec2(uv().x, uv().y.oneMinus())).level(3.2).rgb, 1); const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.position.set(i + .5, .5, 0); this.atlasScene.add(q); });
      await step('做灯片');
      this.stages = []; const ctx = { Ammo: this.opt.Ammo, exact: this.opt.exact, on: (n, d) => this.on?.(n, d) }; for (const room of ZM.ROOMS) { this.stages.push(ZM.stages[room.id](ctx)); }
      this.U = { s: uniform(0), open: uniform(1), lamp: uniform(1), k: uniform(0), wallA: uniform(C('#fff')), wallB: uniform(C('#fff')), lampC: uniform(C('#fff')), wall: uniform(C('#fff')), wall2: uniform(C('#fff')), accent: uniform(C('#fff')), run: uniform(0), zi: uniform(new THREE.Vector3(2.15, .35, 1.7)), ziOn: uniform(1), t: uniform(0) };
      await step('铺墙面'); this.walls = []; const cur = wrap(Math.round(this.s), N); this.wallPx = this.opt.wallPx || (this.lite ? 900 : 1536); for (const i of [cur, wrap(cur + 1, N)]) this.wall(i);
      this.build(); await step('点灯'); this.palette(); for (let i = 0; i < N; i++) { this.paint(i, true); if (i % 2) await step(null); } this.drawAtlas(); this.ready = this.plate(cur).catch(() => {});
    }
    wall(i) { return this.walls[i] ||= ZM.bakeWall(this.renderer, ZM.ROOMS[i].id, this.wallPx); }

    /* 从灯芯往外看：某个方向照出去的光，经过哪一面灯片、哪一根灯柱 */
    light(d) {
      const U = this.U, hr = length(d.xz), k = atan(d.x, d.z).div(STEP).add(U.s).toVar(), id = floor(k.add(.5)), a = k.sub(id).mul(STEP), reach = float(AP).div(hr.mul(cos(a))), u = tan(a).mul(AP / FACEW).add(.5), y = d.y.mul(reach);
      const soft = clamp(hr.mul(.012), .008, .05), post = smoothstep(float(.030), float(.030).add(soft), min(u, u.oneMinus())), v = clamp(float(.5).sub(y.div(FACEH)), .02, .98);
      const pane = texture(this.atlas.texture, vec2(mod(id, N).add(clamp(u, .03, .97)).div(N), v)).rgb, col = mix(vec3(dot(pane, vec3(.33))), pane, .55).mul(1.9).add(.02);
      const ay = abs(y), inPane = smoothstep(HH - .01, HH - .01 - .03, ay), over = smoothstep(HH + .085, HH + .15, ay), hole = smoothstep(.16, .22, fract(u.mul(7)).sub(.5).abs().oneMinus().sub(.5)).mul(smoothstep(.024, .012, ay.sub(HH + .045).abs())).mul(.55);
      return mix(vec3(1), mix(col.mul(inPane).mul(post), inPane.mul(vec3(.62, .57, .48)), U.run.mul(.88)).add(over.mul(.92)).add(hole.mul(U.run.oneMinus())), U.open);
    }
    relief(t, p) { const s = texture(t, p.div(vec2(ZM.WALL.w, ZM.WALL.h)).add(.5)), q = s.rg.mul(2).sub(1), l = length(q); return vec4(q.div(max(float(1).sub(l), .06)), s.b, s.a); }

    build() {
      const U = this.U, scene = this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, .1, 40); const zi = this.ziTex = glyphs();
      const shoulder = c => float(1).sub(exp(c.mul(-1.18))).mul(1.12);
      /* 墙 */
      const wm = new THREE.MeshBasicNodeMaterial(); const c0 = wrap(Math.round(this.s), N); this.texA = texture(this.walls[c0]); this.texB = texture(this.walls[wrap(c0 + 1, N)]); this.texA.mergeable = this.texB.mergeable = false;   /* 不关掉合并，两张图碰巧相同时会被当成一张 */
      const flipV = p => vec2(p.x.div(ZM.WALL.w).add(.5), float(.5).sub(p.y.div(ZM.WALL.h)));
      const rel = (node, p) => { const s = node.sample(flipV(p)), q = s.rg.mul(2).sub(1), l = length(q); return vec4(q.div(max(float(1).sub(l), .06)), s.b, s.a); };
      const glyph = (p, i) => { const c = vec2(i ? U.zi.x : U.zi.x.negate(), U.zi.y), q = p.sub(c).div(U.zi.z).add(.5), inside = q.clamp(.01, .99), d = texture(zi, vec2(inside.x.add(i).mul(.5), inside.y.oneMinus())).r.mul(U.zi.z); return d.sub(length(q.sub(inside)).mul(4)); };
      const both = p => max(glyph(p, 0), glyph(p, 1));
      wm.colorNode = Fn(() => {
        const P = positionWorld, p = P.xy.toVar(), m = mix(rel(this.texA, p), rel(this.texB, p), U.k).toVar(); m.assign(mix(m, vec4(0, 0, .75, .22), U.run.mul(.95)));   /* 转得快时墙是素的，花纹不跟着跳 */
        const e = .012, g0 = both(p).toVar(), h = x => smoothstep(-.016, .040, x).mul(.105), gn = vec2(h(g0).sub(h(both(p.add(vec2(e, 0))))), h(g0).sub(h(both(p.add(vec2(0, e)))))).div(e), on = smoothstep(-.006, .010, g0).mul(U.ziOn);
        const n = normalize(vec3(m.xy.mul(mix(1, .10, on)).add(gn.mul(U.ziOn)), 1)), L = P.negate(), dist = length(L), l = L.div(dist);
        const side = normalize(p).mul(.075), cast = smoothstep(.030, -.004, both(p.sub(side))).oneMinus().mul(on.oneMinus()).mul(U.ziOn);
        const diff = max(dot(n, l), 0), spec = pow(max(dot(n, normalize(l.add(normalize(cameraPosition.sub(P))))), 0), 26).mul(.16), fall = float(2.7).div(dist.mul(dist).mul(.40).add(.62)), beam = this.light(P);
        const base = mix(mix(U.wall, U.wall2, clamp(m.w, 0, 1)), mix(U.wall, U.lampC, .30).mul(1.18), on), amb = float(.20).add(n.y.mul(.05)).mul(mix(.72, 1, max(m.z, on)));
        const lit = beam.mul(U.lampC).mul(diff.mul(fall).add(spec.mul(fall))).mul(cast.mul(.62).oneMinus()).mul(U.lamp);
        return shoulder(base.mul(lit.add(amb)));
      })();
      const wall = this.wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), wm); wall.position.set(0, FLOOR + 4.5, WALLZ); scene.add(wall);

      /* 桌面：漆面，映着灯笼 */
      const tm = new THREE.MeshBasicNodeMaterial();
      tm.colorNode = Fn(() => {
        const P = positionWorld.toVar(), L = P.negate(), dist = length(L), diff = max(L.y.div(dist), 0), beam = this.light(P), fall = float(2.3).div(dist.mul(dist).mul(.42).add(.5)), V = normalize(cameraPosition.sub(P)).toVar();
        const base = mix(U.wall, U.wall2, .62).mul(.62).toVar(), fres = pow(float(1).sub(max(V.y, 0)), 4).mul(.62).add(.05);
        const R = vec3(V.x.negate(), V.y, V.z.negate()), A = dot(R.xz, R.xz), B = dot(P.xz, R.xz), Q = dot(P.xz, P.xz).sub(.90), D = B.mul(B).sub(A.mul(Q)), tt = B.negate().sub(sqrt(max(D, 0))).div(A), H = P.add(R.mul(tt)), k = atan(H.x, H.z).div(STEP).add(U.s), id = floor(k.add(.5)), u = tan(k.sub(id).mul(STEP)).mul(AP / FACEW).add(.5), hy = H.y;
        const pane = texture(this.atlas.texture, vec2(mod(id, N).add(clamp(u, .04, .96)).div(N), clamp(float(.5).sub(hy.div(FACEH)), .03, .97))).rgb, hit = smoothstep(0, .06, D).mul(smoothstep(HH + .12, HH - .02, hy.abs())).mul(smoothstep(-.02, .1, tt)).mul(smoothstep(.02, .06, min(u, u.oneMinus()))).mul(U.open);
        const foot = smoothstep(.50, 1.02, length(P.xz)).mul(.72).add(.28), corner = smoothstep(WALLZ, WALLZ + .55, P.z).mul(.55).add(.45);
        return shoulder(base.mul(beam.mul(U.lampC).mul(diff.mul(fall)).mul(U.lamp).add(.18)).mul(foot).mul(corner).add(pane.mul(hit).mul(fres).mul(U.lamp).mul(.8).mul(exp(P.z.sub(.9).mul(-1.5)).clamp(0, 1))));
      })();
      const table = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), tm); table.rotation.x = -Math.PI / 2; table.position.set(0, FLOOR, WALLZ + 3.5); scene.add(table);

      /* 灯笼周围的光晕 */
      const hm = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), hd = length(uv().sub(.5)).mul(2); hm.colorNode = U.lampC.mul(mix(vec3(1), U.wall, .55)).mul(pow(max(float(1).sub(hd), 0), 2.6)).mul(.42).mul(U.lamp); const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.2), hm); halo.position.z = -1.12; scene.add(halo); this.halo = halo;

      /* 灯笼：每一面是一节，节与节像合页一样连着，摊平就是一条胶片 */
      const lamp = this.lantern = new THREE.Group(); scene.add(lamp); this.segs = [];
      const wood = new THREE.MeshBasicNodeMaterial(), nv = normalWorld, key = normalize(vec3(-.35, .75, .62)), sheen = pow(max(dot(nv, normalize(key.add(normalize(cameraPosition.sub(positionWorld))))), 0), 34);
      wood.colorNode = mix(vec3(.026, .013, .010), U.wall2.mul(.13), .45).mul(max(dot(nv, key), 0).mul(1.7).add(.5)).add(U.lampC.mul(sheen).mul(.30)).add(U.wall.mul(pow(float(1).sub(max(dot(nv, normalize(cameraPosition.sub(positionWorld))), 0)), 3)).mul(.14));
      const rimMat = up => { const m = new THREE.MeshBasicNodeMaterial(), q = uv(), hx = fract(q.x.mul(7)).sub(.5).abs(), d = max(hx.sub(.24).mul(FACEW / 7), q.y.sub(.5).abs().sub(.235).mul(.095)), hole = smoothstep(.003, -.003, d); m.colorNode = mix(wood.colorNode, U.lampC.mul(mix(vec3(1, .86, .62), U.wall, .22)).mul(1.15).mul(U.lamp.mul(.9).add(.1)), hole.mul(smoothstep(.2, .8, nv.y.abs().oneMinus()))); return m; };
      const paperN = p => TEX.noise(vec3(p.mul(vec2(9, 60)), 2)).mul(.022).add(TEX.noise(vec3(p.mul(vec2(70, 14)), 5)).mul(.018)), rims = [rimMat(1), rimMat(0)], bar = new THREE.BoxGeometry(FACEW + .012, .095, .040), post = new THREE.BoxGeometry(.040, FACEH + .16, .046), pane = new THREE.PlaneGeometry(FACEW, FACEH);
      for (let i = 0; i < N; i++) {
        const g = new THREE.Group(), m = new THREE.MeshBasicNodeMaterial(), q = uv(), c = pow(texture(this.faces[i].texture, vec2(q.x, q.y.oneMinus())).rgb, vec3(2.2)), glow = smoothstep(.95, .1, length(q.sub(vec2(.5, .52)).mul(vec2(1, 1.08)))), facing = max(dot(nv, normalize(cameraPosition.sub(positionWorld))), 0), edge = smoothstep(0, .05, min(min(q.x, q.x.oneMinus()), min(q.y, q.y.oneMinus()).mul(1.15))).mul(.30).add(.70);
        m.colorNode = c.mul(paperN(q).add(1)).mul(mix(.90, 1.16, glow)).mul(mix(.62, 1.04, smoothstep(.1, .95, facing))).mul(edge).mul(U.lamp.mul(.88).add(.12)); const f = new THREE.Mesh(pane, m); f.userData.face = i; g.add(f);
        const top = new THREE.Mesh(bar, rims[0]), bot = new THREE.Mesh(bar, rims[1]); top.position.y = HH + .045; bot.position.y = -HH - .045; g.add(top, bot); const p = new THREE.Mesh(post, wood); p.position.set(FACEW / 2, 0, 0); g.add(p); g.userData.pane = f; lamp.add(g); this.segs.push(g);
      }
      /* 灯笼顶：八片微微上翘的灯纸，中间一颗葫芦 */
      const crown = this.crown = new THREE.Group(); lamp.add(crown); const prof = [[1.085, .088], [1.10, .100], [1.045, .118], [.86, .152], [.62, .205], [.40, .272], [.23, .345], [.13, .400]].map(q => new THREE.Vector2(q[0], q[1] + HH)), roofGeo = new THREE.LatheGeometry(prof, N, STEP / 2).toNonIndexed(); roofGeo.computeVertexNormals();
      const rm = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), ru = fract(uv().x.mul(N)), rib = smoothstep(.022, .032, min(ru, ru.oneMinus()).mul(length(positionWorld.xz).add(.15))), lipY = smoothstep(.0, .05, uv().y.sub(.16)); rm.colorNode = mix(wood.colorNode, U.lampC.mul(mix(vec3(1, .90, .72), U.wall, .62)).mul(mix(.95, .34, uv().y)).mul(max(dot(nv, key), 0).mul(.42).add(.62)).mul(U.lamp.mul(.9).add(.1)), rib.mul(lipY)); crown.add(new THREE.Mesh(roofGeo, rm));
      const gourd = new THREE.Mesh(new THREE.LatheGeometry([[.135, .39], [.15, .405], [.12, .42], [.045, .432], [.036, .445], [.062, .475], [.066, .50], [.045, .53], [.022, .545], [.040, .57], [.034, .60], [.008, .625], [0, .63]].map(q => new THREE.Vector2(q[0], q[1] + HH)), 40), wood); crown.add(gourd);
      /* 八个角上的穗子，转快了会甩起来 */
      this.tassels = []; const red = new THREE.MeshBasicNodeMaterial(); red.colorNode = U.accent.mul(max(dot(nv, key), 0).mul(.75).add(.5)); const cord = new THREE.CylinderGeometry(.0045, .0045, .15, 6), knot = new THREE.SphereGeometry(.017, 14, 10), skirt = new THREE.CylinderGeometry(.011, .024, .16, 12);
      for (let i = 0; i < N; i++) { const h = new THREE.Group(), a = new THREE.Mesh(cord, red), b = new THREE.Mesh(knot, red), c = new THREE.Mesh(skirt, red); a.position.y = -.075; b.position.y = -.155; c.position.y = -.245; h.add(a, b, c); const arm = new THREE.Group(); arm.add(h); arm.rotation.y = (i + .5) * STEP; h.position.set(0, HH + .045, 1.032); lamp.add(arm); this.tassels.push({ arm, h, a: 0, v: 0, b: 0, w: 0 }); }
      /* 底座 */
      this.base = new THREE.Group(); const b1 = new THREE.Mesh(new THREE.CylinderGeometry(.62, .74, .06, 72), wood), b2 = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, .10, 48), wood); b1.position.y = FLOOR + .03; b2.position.y = FLOOR + .10; this.base.add(b1, b2); scene.add(this.base);
    }

    /* 一幅画面：先更新，再画到灯片上 */
    paint(i, still) {
      const st = this.stages[i], r = this.renderer; if (st.run) { st.still(i / N, i); } else if (still) st.update(this.t, 1 / 60); r.setRenderTarget(this.scratch); r.render(st.scene, st.camera); r.setRenderTarget(this.faces[i]); this.copy.render(r); r.setRenderTarget(null);
    }
    drawAtlas() { const r = this.renderer; r.setRenderTarget(this.atlas); r.render(this.atlasScene, this.atlasCam); r.setRenderTarget(null); }

    /* 颜色：拖着转时跟着角度走；按键跳转时只从旧颜色直接换到新颜色，不路过中间几间 */
    palette(dt = 1) {
      const U = this.U, s = this.s, J = this.jump; let a, b, k; if (J) { a = wrap(Math.round(J.from), N); b = wrap(J.to, N); k = sstep(.08, .92, (s - J.from) / (J.to - J.from)); } else { const i = Math.floor(s); k = sstep(.18, .82, s - i); a = wrap(i, N); b = wrap(i + 1, N); }
      const A = ZM.ROOMS[a], B = ZM.ROOMS[b], tmp = this._c ||= {}, pal = ZM._pal ||= {}, g = (r, key) => pal[r.id + key] ||= C(r[key]), ease = 1 - Math.exp(-dt * 16), L = this.calm;
      for (const key of ['wall', 'wall2', 'lamp', 'plate', 'slot', 'key', 'ink', 'text', 'accent']) { const t = this._t ||= new THREE.Color(); t.copy(g(A, key)).lerp(g(B, key), k); if (PLAIN[key]) t.lerp(PLAIN[key], L); const c = tmp[key]; if (!c) tmp[key] = t.clone(); else c.lerp(t, ease); }
      U.wall.value.copy(tmp.wall); U.wall2.value.copy(tmp.wall2); U.lampC.value.copy(tmp.lamp); U.accent.value.copy(tmp.accent); U.k.value = k; const wa = this.wall(a), wb = k > 0 ? this.wall(b) : wa; if (this.texA.value !== wa) this.texA.value = wa; if (this.texB.value !== wb) this.texB.value = wb; this.mix = { a, b, k };
    }
    colors() { return this._c; }
    /* 按键跳转：时间只跟格数的平方根走，远的也不拖沓 */
    leap(to) { const from = this.s; if (Math.abs(to - from) < .02) return; this.jump = { from, to, t: 0, dur: .42 + .20 * Math.sqrt(Math.abs(to - from)) }; }
    leaping(dt) { const J = this.jump; J.t = Math.min(1, J.t + dt / J.dur); const x = J.t, k = x < 1 ? 1 - Math.pow(1 - x, 3) * (1 + 2.4 * x) + Math.sin(x * Math.PI) * .035 * x : 1; this.s = lerp(J.from, J.to, k); if (x >= 1) { this.s = J.to; this.jump = null; } }

    /* 机身面板的材质：和墙是同一块料，打一束斜光，烘焙成小图给网页用 */
    async plate(i) {
      if (this.plates[i] !== undefined) return; this.plates[i] = null; const w = 768, h = 256, r = this.renderer, rt = new THREE.RenderTarget(w, h, { depthBuffer: false }), m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }), t = texture(this.wall(i)), room = ZM.ROOMS[i], c1 = C(room.plate), c2 = C(room.wall2);
      m.fragmentNode = Fn(() => { const q = uv(), s = t.sample(vec2(q.x.mul(.62).add(.19), q.y.mul(.33).add(.33))), n = s.rg.mul(2).sub(1), l = length(n), g = n.div(max(float(1).sub(l), .06)), nn = normalize(vec3(g.mul(.8), 1)), d = max(dot(nn, normalize(vec3(-.25, .75, .8))), 0), base = mix(vec3(c1.r, c1.g, c1.b), vec3(c2.r, c2.g, c2.b), s.a.mul(.55)); return vec4(pow(clamp(base.mul(d.mul(.95).add(.30)).mul(mix(.86, 1.12, q.y)), 0, 1), vec3(1 / 2.2)), 1); })();
      r.setRenderTarget(rt); new THREE.QuadMesh(m).render(r); r.setRenderTarget(null); const px = await r.readRenderTargetPixelsAsync(rt, 0, 0, w, h), out = new Uint8ClampedArray(w * h * 4), flip = !r.backend.isWebGPUBackend; for (let y = 0; y < h; y++) out.set(px.subarray((flip ? h - 1 - y : y) * w * 4, ((flip ? h - 1 - y : y) + 1) * w * 4), y * w * 4); this.plates[i] = new ImageData(out, w, h); rt.dispose(); m.dispose();
    }

    layout(w, h, dpr, view) { const r = this.renderer; Object.assign(this.view, { w, h }, view); r.setPixelRatio(dpr); r.setSize(w, h, false); this.frameCamera(); }
    frameCamera() {
      const V = this.view, D = 4.7, cam = this.camera, f = this.flat, faceH = lerp(V.faceH, V.flatH || V.faceH * .5, f), dist = D - lerp(AP, AP, f); cam.position.set(0, lerp(.40, .18, f), D); cam.lookAt(0, 0, 0); cam.fov = 2 * Math.atan(FACEH / dist * V.h / 2 / faceH) * 180 / Math.PI; cam.aspect = V.w / V.h; const cy = lerp(V.cy, V.flatCy ?? V.cy, f); cam.setViewOffset(V.w, V.h, V.cx ? V.w / 2 - V.cx : 0, V.h / 2 - cy, V.w, V.h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      this.pxUnit = V.h / 2 / Math.tan(cam.fov * Math.PI / 360) / dist; if (V.zi) { const d = D - WALLZ, Z = V.flatZi || V.zi, zx = lerp(V.zi.x, Z.x, f), zy = lerp(V.zi.y, Z.y, f), zs = lerp(V.zi.size, Z.size, f), k = V.h / 2 / Math.tan(cam.fov * Math.PI / 360) / d; this.U.zi.value.set(zx / k, (cy - zy) / k - cam.position.y * (d - D) / D, zs / k); this.U.ziOn.value = V.zi.on ?? 1; }
    }
    /* 按转角摆好八节灯片 */
    place() {
      const f = this.flat, sd = this.shown, c = Math.round(sd), frac = sd - c, turn = STEP * (1 - f), x0 = 0;
      for (let j = -3; j <= 4; j++) {
        const g = this.segs[wrap(c + j, N)]; let x = 0, z = 0, a = 0; const n = Math.abs(j), sg = Math.sign(j); for (let q = 0; q < n; q++) { const b = a + sg * turn; x += sg * FACEW / 2 * (Math.cos(a) + Math.cos(b)); z -= sg * FACEW / 2 * (Math.sin(a) + Math.sin(b)); a = b; }
        g.position.set(x, 0, z); g.rotation.set(0, a, 0);
      }
      /* 卷着时绕圆心转，摊开时整条左右移 */
      const a = -frac * STEP * (1 - f), px = -frac * FACEW * f, cs = Math.cos(a), sn = Math.sin(a); this.segs.forEach(g => { const { x, z } = g.position, X = x * cs + (z) * sn, Z = -x * sn + z * cs; g.position.set(X + sn * AP * (1 - f) + px, 0, Z + (cs - 1) * AP * (1 - f) + AP); g.rotation.y += a; });
      const k = 1 - sstep(0, .35, f); this.crown.visible = this.base.visible = k > .01; this.crown.scale.setScalar(Math.max(.01, k)); this.crown.rotation.y = -sd * STEP; this.halo.scale.set(1 + f * 1.4, 1 - f * .35, 1); this.tassels.forEach((q, i) => { q.arm.visible = k > .01; q.arm.rotation.y = (i + .5 - sd) * STEP; q.h.scale.setScalar(Math.max(.01, k)); });
    }

    update(dt, t) {
      this.t = t; this.frame++; const U = this.U, r = Math.round(this.s); const sp = this.jump ? 0 : Math.abs(this.v); this.lock = lerp(this.lock, sstep(4.6, 7.5, sp), Math.min(1, dt * 14)); if (this.lock < .001) this.lock = 0; this.calm = lerp(this.calm, sstep(1.9, 3.4, sp), Math.min(1, dt * 9)); if (this.calm < .001) this.calm = 0;
      this.shown = r + (this.s - r) * (1 - this.lock); this.flat += (this.wantFlat - this.flat) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(this.wantFlat - this.flat) < .0008) this.flat = this.wantFlat;
      U.s.value = this.shown; U.t.value = t; U.open.value = 1 - sstep(0, .5, this.flat); U.lamp.value = this.lampGain; U.run.value = this.calm; this.palette(dt); this.place(); this.frameCamera();
      /* 穗子：离心力往外，惯性往后 */
      const out = Math.min(1.15, this.v * this.v * .0085 * (1 - this.lock * .35)), lag = -Math.max(-.8, Math.min(.8, this.v * .05)); this.tassels.forEach((q, i) => { const wob = Math.sin(t * 1.3 + i * 1.7) * .012; q.v += ((out - q.a) * 60 - q.v * 7) * dt; q.a += q.v * dt; q.w += ((lag - q.b) * 60 - q.w * 6) * dt; q.b += q.w * dt; q.h.rotation.set(-q.a, 0, q.b + wob); });
      const run = this.calm > .5 && this.flat < .5; if (run !== this.running) { this.running = run; this.queue = run ? [0, 1, 2, 3, 4, 5, 6, 7].map(i => wrap(r + i, N)) : []; this.stages.forEach((s, i) => { if (!run && s.run) { s.run = false; s.paper?.(false); s.unstill?.(); } }); }
      if (run) { for (let n = 0; n < 2 && this.queue.length; n++) { const i = this.queue.shift(), s = this.stages[i]; s.run = true; s.paper?.(true); this.paint(i); } }
      else {
        const f = wrap(r, N), list = [f], q = this.frame, n1 = wrap(r + (this.s >= r ? 1 : -1), N), n2 = wrap(r - (this.s >= r ? 1 : -1), N);
        if (this.flat > .05) { const a = wrap(q, N); list.push(a, wrap(a + 4, N)); } else { if (q % 2) list.push(n1); else list.push(q % 4 ? n2 : wrap(r + 3 + Math.floor(q / 4) % 3, N)); }
        for (const i of new Set(list)) { this.stages[i].update(t, dt); this.paint(i); }
      }
      if (this.frame % 2 || run) this.drawAtlas();
      if (!this.walls[wrap(r - 1, N)] && this.frame > 20) this.wall(wrap(r - 1, N)); else if (this.frame % 9 === 0) { const all = [0, 1, 2, 3, 4, 5, 6, 7], m = all.find(i => !this.walls[i]), p = all.find(i => this.plates[i] === undefined); if (m !== undefined) this.wall(m); else if (p !== undefined) this.plate(p).catch(() => {}); }
    }
    /* 给短片用：一切只由参数决定，没有惯性，哪一格先画都一样 */
    show({ s, t, flat = 0, spin = 0, lamp = 1, sway = 0, paper = false }) {
      this.s = this.shown = s; this.jump = null; this.t = t; this.flat = this.wantFlat = flat; this.calm = this.lock = spin; const U = this.U; if (paper) this.shown = Math.round(s);
      U.s.value = this.shown; U.t.value = t; U.open.value = 1 - sstep(0, .5, flat); U.lamp.value = this.lampGain = lamp; U.run.value = spin; this.palette(1e3); this.place(); this.frameCamera(); this.tassels.forEach((q, i) => q.h.rotation.set(-sway, 0, -sway * .5 + Math.sin(t * 1.3 + i * 1.7) * .012));
      if (paper !== !!this.sheets) { this.sheets = paper; this.stages.forEach((st, i) => { st.run = paper; st.paper?.(paper); if (!paper) st.unstill?.(); else this.paint(i); }); } if (!paper) for (let i = 0; i < N; i++) this.paint(i);
      this.drawAtlas(); this.render();
    }
    render() { this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera); }

    /* 屏幕上一点落在哪一面、画面里的哪个位置 */
    pick(x, y) {
      const V = this.view, R = this._ray ||= new THREE.Raycaster(); this.lantern.updateMatrixWorld(true); R.setFromCamera(new THREE.Vector2(x / V.w * 2 - 1, 1 - y / V.h * 2), this.camera); const hit = R.intersectObjects(this.segs.map(s => s.userData.pane))[0]; if (!hit) return null;
      const F = ZM.FACE; return { face: hit.object.userData.face, u: hit.uv.x, v: hit.uv.y, x: F.cx + (hit.uv.x - .5) * F.w, y: F.cy + (hit.uv.y - .5) * F.h };
    }
  };
})();
