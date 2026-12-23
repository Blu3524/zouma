/* 八种墙面。每种墙是一个公式：给出高低起伏和暗纹；开场时各烘焙一次，之后只管打光 */
(function () {
  'use strict';
  const { vec2, vec3, vec4, float, Fn, uv, fract, floor, sin, cos, abs, min, max, mix, smoothstep, length, dot, step, clamp, mod, select } = TSL;
  const hash2 = p => fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))).mul(43758.5453));
  const noise = p => TEX.noise(p), lum = c => dot(c, vec3(.3, .59, .11));
  const box = (p, half, r) => { const q = p.abs().sub(half).add(r); return length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(r); };

  /* 冰裂纹：每一片朝不同方向微微倾斜 */
  const ice = Fn(([p]) => {
    const s = p.mul(2.1).toVar(), g = floor(s), f = fract(s), d1 = float(9).toVar(), d2 = float(9).toVar(), id = vec2(0).toVar(), rel = vec2(0).toVar();
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const o = vec2(i, j), h = hash2(g.add(o)), r = o.add(h).sub(f), d = dot(r, r); d2.assign(min(d2, max(d, d1))); id.assign(select(d.lessThan(d1), h, id)); rel.assign(select(d.lessThan(d1), r, rel)); d1.assign(min(d1, d)); }
    const e = d2.sqrt().sub(d1.sqrt()), crack = smoothstep(.0, .055, e); return vec2(dot(rel, id.sub(.5)).mul(.16).add(crack.mul(.032)), crack.oneMinus().mul(.85).add(id.x.mul(.28)));
  });
  /* 编织：竹篾一上一下 */
  const weave = Fn(([p]) => {
    const s = p.mul(4.6), c = floor(s), f = fract(s).sub(.5), odd = mod(c.x.add(c.y), 2), a = select(odd.greaterThan(.5), f, f.yx), across = smoothstep(.47, .36, a.y.abs()), arch = cos(a.x.mul(3.0)), round = cos(a.y.mul(2.7));
    const fib = noise(vec3(select(odd.greaterThan(.5), p.mul(vec2(3, 60)), p.mul(vec2(60, 3))), 1)).mul(.10); return vec2(arch.mul(round).mul(across).mul(.075).add(fib.mul(.03)), across.oneMinus().mul(.95).add(arch.oneMinus().mul(.75)).add(fib));
  });
  /* 耙过的沙：一道道弯，有疏有密 */
  const sand = Fn(([p]) => {
    const q = p.add(vec2(0, sin(p.x.mul(.9).add(.6)).mul(.42).add(sin(p.x.mul(2.1).add(p.y.mul(.6))).mul(.12)))), y = q.y.add(sin(q.y.mul(1.7)).mul(.22)), w = fract(y.mul(7.5)), ridge = sin(w.mul(3.14159)).pow(.72);
    return vec2(ridge.mul(.026).add(noise(vec3(p.mul(46), 3)).mul(.0022)), ridge.oneMinus().mul(.55));
  });
  /* 方砖：每块都有一点歪，边角磨圆 */
  const tile = Fn(([p]) => {
    const s = p.mul(vec2(2.5, 2.5)).toVar(), row = floor(s.y); s.x.addAssign(mod(row, 2).mul(.5)); const c = floor(s), f = fract(s).sub(.5), h = hash2(c), d = box(f, vec2(.468), float(.05)), up = smoothstep(.0, -.06, d);
    return vec2(up.mul(.05).add(dot(f, h.sub(.5)).mul(.030)).add(noise(vec3(p.mul(9), 2)).mul(.004)), up.oneMinus().mul(.95).add(h.x.mul(.30)).add(noise(vec3(p.mul(5), 7)).mul(.06)));
  });
  /* 木板：木纹直接用 TSL Textures 的 wood */
  const plank = Fn(([p]) => {
    const s = p.x.mul(1.25), c = floor(s), f = fract(s), seam = smoothstep(.0, .014, min(f, f.oneMinus())), k = lum(TEX.wood({ position: vec3(p.x.mul(.62).add(c.mul(3.7)), p.y.mul(.13).add(c.mul(1.9)), c.mul(.37)), scale: 2.35, rings: 4.5, lengths: 1, fibers: .3, fibersDensity: 9, color: new THREE.Color(1, 1, 1), background: new THREE.Color(0, 0, 0) }));
    return vec2(seam.mul(.03).add(k.mul(.012)), k.oneMinus().mul(.78).add(seam.oneMinus().mul(.6)));
  });
  /* 吸音板：竖着的凹槽 */
  const flute = Fn(([p]) => { const f = fract(p.x.mul(7.2)), r = sin(f.mul(3.14159)).pow(.6); return vec2(r.mul(.062), r.oneMinus().pow(1.4).mul(1.0).add(noise(vec3(p.mul(30), 5)).mul(.03))); });
  /* 玻璃砖：一格一格，中间鼓起来 */
  const glass = Fn(([p]) => { const s = p.mul(vec2(2.6, 3.47)), f = fract(s).sub(.5), d = box(f, vec2(.455, .44), float(.12)), dome = smoothstep(.02, -.34, d), rim = smoothstep(.012, -.03, d); return vec2(rim.mul(.03).add(dome.mul(.045)), rim.oneMinus().mul(.9).add(dome.mul(.18))); });
  /* 剪纸：一层压一层 */
  const layers = Fn(([p]) => { const n = noise(vec3(p.mul(vec2(.62, .78)), 4)).mul(.5).add(.5).add(p.y.mul(.10)), k = n.mul(8), l = floor(k), f = fract(k), lip = smoothstep(.0, .09, f); return vec2(l.mul(.05).add(lip.mul(.05)), mod(l, 2).mul(.34).add(smoothstep(.32, .0, f).mul(.5)).add(noise(vec3(p.mul(55), 9)).mul(.05))); });

  const LIST = { three: ice, anime: weave, tween: sand, ammo: tile, texture: plank, sound: flute, frames: glass, cut: layers };
  const SIZE = ZM.WALL = { w: 7.2, h: 4.8 };
  /* 烘焙：红绿存朝向，蓝存凹处的暗，透明通道存暗纹 */
  ZM.bakeWall = function (renderer, id, px = 1536) {
    const rt = new THREE.RenderTarget(px, Math.round(px * SIZE.h / SIZE.w), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    rt.texture.wrapS = rt.texture.wrapT = THREE.MirroredRepeatWrapping; rt.texture.anisotropy = 4;
    const f = LIST[id], m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }), e = SIZE.w / px * 1.2;
    m.fragmentNode = Fn(() => { const p = uv().sub(.5).mul(vec2(SIZE.w, SIZE.h)).toVar(), a = f(p).toVar(), hx = f(p.add(vec2(e, 0))).x, hy = f(p.add(vec2(0, e))).x, n = vec2(a.x.sub(hx), a.x.sub(hy)).div(e); return vec4(n.div(length(n).add(1)).mul(.5).add(.5), clamp(a.x.mul(6), 0, 1), clamp(a.y, 0, 1)); })();
    const q = new THREE.QuadMesh(m), keep = renderer.getRenderTarget(); renderer.setRenderTarget(rt); q.render(renderer); renderer.setRenderTarget(keep); m.dispose(); return rt.texture;
  };
})();
