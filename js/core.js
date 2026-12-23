/* 公共部分：读取马的数据，提供每幅画面都要用的相机、剪影函数和小工具 */
(function () {
  'use strict';
  const ZM = window.ZM = window.ZM || {};
  const { vec2, vec3, float, texture, textureLoad, ivec2, int, Fn, clamp, max, abs, length, mix, smoothstep, fract, sin, uv } = TSL;

  /* 每一面灯片取景的范围，单位和马一致（肩高 = 1） */
  ZM.FACE = { w: 2.52, h: 2.92, cx: -0.05, cy: 0.86 };
  ZM.STRIDE_SEC = 0.625;                       /* 一个完整步子 = 96 拍/分的一拍 */
  const FR = ZM.FR = { cols: 8, rows: 4, n: 32, w: 196, h: 144, x0: -1.30, y1: 1.76, sx: 2.45, sy: 1.80, range: 0.16 };
  const COL = ZM.color = hex => new THREE.Color(hex);

  /* 模型压缩后写在脚本里：二进制文件在公开页面上取不到 */
  async function horse(url) {
    if (!ZM.horse64) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = () => no(new Error('读不到 ' + url)); document.head.append(s); });
    const s = atob(ZM.horse64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); ZM.horse64 = null;
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  ZM.image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('读不到 ' + src)); i.src = src; });
  ZM.tex = (img, opt = {}) => {
    const t = new THREE.Texture(img); t.colorSpace = opt.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = !!opt.mips;
    t.minFilter = opt.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = opt.mips ? 4 : 1; t.needsUpdate = true; return t;
  };

  ZM.load = async function (base = '') {
    ZM.base = base;
    const [img, buf, cards, clip, onPaper] = await Promise.all([ZM.image(base + 'data/gallop.png'), horse(base + 'data/horse.js'), ZM.image(base + 'data/cards.webp'), ZM.image(base + 'data/clips-0.webp'), ZM.image(base + 'data/clips-paper.webp').catch(() => null)]);
    ZM.clipsPaper = onPaper && ZM.tex(onPaper, { srgb: true });
    ZM.cards = ZM.tex(cards, { srgb: true }); ZM.clips = [ZM.tex(clip, { srgb: true })];
    ZM.moreClips = () => Promise.all([1, 2, 3].map(async i => { ZM.clips[i] ||= ZM.tex(await ZM.image(base + `data/clips-${i}.webp`), { srgb: true }); }));
    ZM.gallop = ZM.tex(img);
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0); ZM.px = cx.getImageData(0, 0, img.width, img.height);
    const head = new Uint32Array(buf, 0, 25), n = head[0]; let o = 100; const at4 = b => Math.ceil(b / 4) * 4;
    ZM.models = Array.from({ length: n }, (_, i) => {
      const nv = head[1 + i * 2], ni = head[2 + i * 2], g = new THREE.BufferGeometry();
      const p16 = new Int16Array(buf, o, nv * 3); o += at4(nv * 6); const n8 = new Int8Array(buf, o, nv * 4); o += at4(nv * 4);
      const r16 = new Int16Array(buf, o, nv * 2); o += at4(nv * 4); const ix = new Uint16Array(buf, o, ni); o += at4(ni * 2);
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), R = new Float32Array(nv * 4);
      for (let j = 0; j < nv; j++) {
        for (let a = 0; a < 3; a++) { P[j * 3 + a] = p16[j * 3 + a] / 32767 * 2; N[j * 3 + a] = n8[j * 4 + a] / 127; }
        R[j * 4] = r16[j * 2] / 32767 * 2; R[j * 4 + 1] = r16[j * 2 + 1] / 32767 * 2; R[j * 4 + 2] = P[j * 3 + 2]; R[j * 4 + 3] = n8[j * 4 + 3] / 127;
      }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      g.setAttribute('rest', new THREE.BufferAttribute(R, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); return g;
    });
    /* 骨头表：每根骨头两格，32 个瞬间；粒子在显卡里按它跟着马跑 */
    const L0 = HorseRig.bones(0), W = L0.length * 2, H = 32, D = new Float32Array(W * H * 4);
    for (let f = 0; f < H; f++) HorseRig.bones(f / H).forEach((b, j) => D.set([b.a[0], b.a[1], b.z, b.ra, b.b[0], b.b[1], b.group, b.rb], (f * W + j * 2) * 4));
    ZM.boneTex = new THREE.DataTexture(D, W, H, THREE.RGBAFormat, THREE.FloatType); ZM.boneTex.minFilter = ZM.boneTex.magFilter = THREE.NearestFilter; ZM.boneTex.needsUpdate = true; ZM.boneList = L0;
  };

  /* 在内存里查剪影：返回 [身体, 远侧腿, 鬃尾] 三个距离，小于 0 就在马身上 */
  ZM.sd = function (x, y, phase) {
    const f = Math.floor((phase - Math.floor(phase)) * FR.n) % FR.n, u = (x - FR.x0) / FR.sx, v = (FR.y1 - y) / FR.sy;
    const cu = Math.min(.996, Math.max(.004, u)), cv = Math.min(.996, Math.max(.004, v)), ix = Math.floor(cu * FR.w) + (f % FR.cols) * FR.w, iy = Math.floor(cv * FR.h) + Math.floor(f / FR.cols) * FR.h;
    const k = (iy * ZM.px.width + ix) * 4, D = ZM.px.data, out = Math.hypot((u - cu) * FR.sx, (v - cv) * FR.sy);
    return [0, 1, 2].map(c => (0.5 - D[k + c] / 255) * 2 * FR.range + out);
  };
  /* 同一件事的显卡版本 */
  ZM.horse = (p, phase) => {
    const f = fract(phase).mul(FR.n).floor(), q = vec2(p.x.sub(FR.x0).div(FR.sx), float(FR.y1).sub(p.y).div(FR.sy)).toVar(), c = clamp(q, .004, .996);
    const t = texture(ZM.gallop, vec2(c.x.add(f.mod(FR.cols)).div(FR.cols), c.y.add(f.div(FR.cols).floor()).div(FR.rows))).rgb;
    return vec3(.5).sub(t).mul(2 * FR.range).add(length(q.sub(c).mul(vec2(FR.sx, FR.sy))));
  };
  /* 骨头表里取一根骨头，两个瞬间之间平滑过渡 */
  ZM.bone = (index, phase) => {
    const f = fract(phase).mul(32), f0 = f.floor(), f1 = f0.add(1).mod(32), k = fract(f), x = int(index).mul(2);
    const get = dx => mix(textureLoad(ZM.boneTex, ivec2(x.add(dx), int(f0))), textureLoad(ZM.boneTex, ivec2(x.add(dx), int(f1))), k);
    return [get(0).toVar(), get(1).toVar()];
  };

  ZM.camera = (dist = 7, lift = 0) => {
    const F = ZM.FACE, c = new THREE.PerspectiveCamera(2 * Math.atan(F.h / 2 / dist) * 180 / Math.PI, F.w / F.h, 0.1, 60);
    c.position.set(F.cx, F.cy + lift, dist); c.lookAt(F.cx, F.cy, 0); c.updateMatrixWorld(); return c;
  };
  /* 灯片底色：中间亮、边上暗，像后面有灯 */
  ZM.backdrop = (inner, outer, extra) => {
    const F = ZM.FACE, m = new THREE.MeshBasicNodeMaterial({ depthWrite: false, depthTest: false }), p = uv().sub(.5).mul(vec2(F.w, F.h));
    const ci = TSL.uniform(COL(inner)), co = TSL.uniform(COL(outer)), g = smoothstep(.25, 1.75, length(p.sub(vec2(0, .05)).mul(vec2(1, .92))));
    let c = mix(ci, co, g); if (extra) c = extra(c, p.add(vec2(F.cx, F.cy)));
    m.colorNode = c; const q = new THREE.Mesh(new THREE.PlaneGeometry(F.w * 1.7, F.h * 1.7), m);
    const s = float(1.7); m.colorNode = Fn(() => { const pp = uv().sub(.5).mul(vec2(F.w, F.h)).mul(s); let k = mix(ci, co, smoothstep(.25, 1.75, length(pp.sub(vec2(0, .05)).mul(vec2(1, .92))))); if (extra) k = extra(k, pp.add(vec2(F.cx, F.cy))); return k; })();
    q.position.set(F.cx, F.cy, 0); q.renderOrder = -10; q.frustumCulled = false; q.userData = { inner: ci, outer: co }; return q;
  };
  /* 高速旋转时八面统一换成米色灯纸：颜色不闪，只有马在变 */
  ZM.PAPER = ['#f8ebd2', '#dfc9a2'];
  ZM.paper = (bg, on) => { const d = bg.userData, k = d.keep ||= [d.inner.value.clone(), d.outer.value.clone()]; d.inner.value.copy(on ? COL(ZM.PAPER[0]) : k[0]); d.outer.value.copy(on ? COL(ZM.PAPER[1]) : k[1]); };
  /* 可以重复的随机数，保证每次播放都一样 */
  ZM.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  ZM.stages = {};
  ZM.reg = (id, make) => { ZM.stages[id] = make; };
})();
