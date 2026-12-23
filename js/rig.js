/* 马的骨架和步态。
   侧视，朝右跑；单位是「马肩高 = 1」，地面在 y = 0。
   bones(phase) 返回一组圆锥骨头，phase 0~1 是一整圈奔跑动作。
   同一套骨头既用来画剪影，也用来撒三维粒子和摆物理方块。 */
(function (root) {
  'use strict';
  const RAD = Math.PI / 180, TAU = Math.PI * 2;

  /* 周期曲线：关键帧之间用平滑插值，首尾相接 */
  function track(keys, col) {
    const n = keys.length, X = keys.map(k => k[0]), Y = keys.map(k => k[col]);
    const at = i => { const q = Math.floor(i / n), r = i - q * n; return [X[r] + q, Y[r]]; };
    const slope = i => { const [x0, y0] = at(i - 1), [x1, y1] = at(i + 1); return (y1 - y0) / (x1 - x0); };
    return p => {
      p -= Math.floor(p);
      let i = n - 1;
      while (i >= 0 && X[i] > p) i--;
      const [x0, y0] = at(i), [x1, y1] = at(i + 1), h = x1 - x0, t = (p - x0) / h;
      const m0 = slope(i) * h, m1 = slope(i + 1) * h, t2 = t * t, t3 = t2 * t;
      return y0 * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + y1 * (-2 * t3 + 3 * t2) + m1 * (t3 - t2);
    };
  }

  /* 前腿：相位、前臂角度、腕部弯曲、蹄部角度（竖直向下为 0，向前为正） */
  const FORE = [
    [0.00,  26,   0,  22], [0.06,  17,  -1,  46], [0.125, -2,  -3,  60], [0.20, -23,  0,  48],
    [0.25, -33,   8,  12], [0.32, -36,  40, -36], [0.42, -18, 92, -60], [0.52,  17, 112, -62],
    [0.62,  48,  98, -52], [0.72,  63,  60, -32], [0.82,  62, 20, -6], [0.90,  50,   3,   6], [0.96, 36, 0, 14]
  ];
  /* 后腿：相位、大腿、小腿、管骨、蹄 */
  const HIND = [
    [0.00, 46,  -8,  26,  20], [0.06, 40, -18, 16, 44], [0.125, 30, -30, 2, 57], [0.20, 16, -43, -18, 46],
    [0.25,  5, -52, -35,  10], [0.32,  1, -62, -60, -30], [0.42, 12, -74, -74, -46], [0.52, 36, -78, -50, -50],
    [0.62, 58, -67, -13, -48], [0.72, 70, -46,  16, -34], [0.82, 70, -23, 36, -10], [0.90, 62, -11, 39, 4], [0.96, 53, -8, 33, 14]
  ];
  const F = [1, 2, 3].map(c => track(FORE, c)), H = [1, 2, 3, 4].map(c => track(HIND, c));
  const STANCE = 0.25;
  /* 落地顺序：远侧后腿、近侧后腿、远侧前腿、近侧前腿，然后四蹄腾空 */
  const LAND = { farHind: 0.00, nearHind: 0.12, farFore: 0.36, nearFore: 0.49 };

  const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
  const down = (p, len, deg) => [p[0] + len * Math.sin(deg * RAD), p[1] - len * Math.cos(deg * RAD)];
  const lerp = (a, b, t) => a + (b - a) * t;

  const GROUP = { body: 0, far: 1, hair: 2 };

  function bones(phase) {
    const out = [], wave = (at, amp) => amp * Math.cos(TAU * (phase - at));
    /* k 是和前面骨头的融合程度：数值大，肌肉过渡更圆 */
    const add = (a, b, ra, rb, k, group, z) => out.push({ a, b, ra, rb, k, group, z: z || 0 });

    const pitch = wave(0.18, 4.6) * RAD, lift = 0.035 + wave(0.86, 0.034), curl = (3 + wave(0.93, 10)) * RAD;
    const C = [0, 0.855 + lift];
    const fore = (x, y) => { const q = rot(x, y, pitch); return [C[0] + q[0], C[1] + q[1]]; };
    const loin = fore(-0.20, 0.03);
    const hind = (x, y) => { const q = rot(x, y, pitch + curl); return [loin[0] + q[0], loin[1] + q[1]]; };

    /* 躯干：胸深、收腹、圆臀 */
    add(fore(0.235, -0.015), fore(0.02, -0.005), 0.196, 0.178, 0.02, 0);
    add(fore(0.02, 0.008), loin, 0.166, 0.138, 0.05, 0);
    add(loin, hind(-0.15, 0.022), 0.136, 0.166, 0.08, 0);
    add(hind(-0.15, 0.012), hind(-0.262, -0.035), 0.160, 0.112, 0.05, 0);
    add(fore(0.30, -0.02), fore(0.395, -0.065), 0.172, 0.112, 0.05, 0);
    add(fore(0.10, 0.118), fore(0.235, 0.142), 0.055, 0.070, 0.10, 0);

    /* 脖子和头 */
    const nk = 41 + wave(0.16, 5.5), nb = fore(0.345, 0.075);
    const seg = (p, len, deg) => [p[0] + len * Math.cos(deg * RAD), p[1] + len * Math.sin(deg * RAD)];
    const n1 = seg(nb, 0.215, nk - 2 + pitch / RAD), n2 = seg(n1, 0.18, nk + 5 + pitch / RAD), poll = seg(n2, 0.13, nk - 10 + pitch / RAD);
    add(nb, n1, 0.165, 0.112, 0.10, 0);
    add(n1, n2, 0.112, 0.084, 0.03, 0);
    add(n2, poll, 0.084, 0.064, 0.03, 0);
    const hd = -36 + wave(0.62, 4), off = (p, d, deg) => seg(p, d, deg);
    const brow = seg(poll, 0.055, hd + 14), cheek = off(seg(poll, 0.115, hd), 0.026, hd - 90);
    const nose = seg(poll, 0.375, hd - 1), lip = off(seg(poll, 0.345, hd - 1), 0.022, hd - 90);
    add(poll, brow, 0.068, 0.062, 0.03, 0);
    add(cheek, seg(cheek, 0.09, hd - 4), 0.074, 0.056, 0.03, 0);
    add(brow, nose, 0.052, 0.036, 0.018, 0);
    add(lip, seg(lip, 0.018, hd - 20), 0.030, 0.026, 0.016, 0);
    const ear = off(poll, 0.055, hd + 98);
    add(ear, seg(ear, 0.092, 104 + wave(0.1, 5)), 0.024, 0.005, 0.014, 0, 0.03);
    add(off(ear, 0.012, hd), seg(off(ear, 0.014, hd), 0.086, 88 + wave(0.1, 5)), 0.021, 0.005, 0.010, 0, -0.03);

    /* 蹄：前尖后圆，着地时蹄底放平，离地后跟着骹骨翻起来 */
    const hoof = (p, past, q, group, z) => {
      const flat = q < 0.17 ? 1 : q < STANCE ? 1 - (q - 0.17) / (STANCE - 0.17) : q > 0.93 ? (q - 0.93) / 0.07 : 0;
      const toe = (past + 48) * (1 - flat) + 90 * flat, sole = down(p, 0.030, toe - 90);
      const heel = down(sole, -0.020, toe), tip = down(sole, 0.040, toe);
      add(p, heel, 0.026, 0.014, 0.008, group, z); add(p, tip, 0.026, 0.013, 0.004, group, z); add(heel, tip, 0.014, 0.012, 0.004, group, z);
      out[out.length - 1].hoof = out[out.length - 2].hoof = out[out.length - 3].hoof = 1;
    };

    /* 腿 */
    const foreLeg = (land, group, z) => {
      const p = phase - land, q = p - Math.floor(p), a = F[0](p), knee = F[1](p), fet = F[2](p);
      const reach = Math.sin(a * RAD);
      let el = fore(0.255 + 0.055 * reach, -0.17 + 0.03 * Math.abs(reach));
      const build = e => { const k = down(e, 0.300, a), f = down(k, 0.222, a - knee), h = down(f, 0.080, a - knee + fet); return [k, f, h]; };
      let j = build(el);
      if (q < STANCE) { const s = Math.sin(Math.PI * q / STANCE), dy = Math.max(-0.075, Math.min(0.075, 0.043 - j[2][1])) * Math.min(1, s * 2.2); el = [el[0], el[1] + dy]; j = build(el); }
      const [k, f, h] = j, sh = fore(0.35 + 0.03 * reach, -0.06);
      add(sh, el, 0.120, 0.088, 0.05, group, z);
      add(el, k, 0.084, 0.037, 0.045, group, z);
      add(k, [lerp(k[0], f[0], 0.22), lerp(k[1], f[1], 0.22)], 0.043, 0.030, 0.014, group, z);
      add(k, f, 0.029, 0.026, 0.010, group, z);
      add(f, h, 0.032, 0.023, 0.012, group, z);
      hoof(h, a - knee + fet, q, group, z);
    };
    const hindLeg = (land, group, z) => {
      const p = phase - land, q = p - Math.floor(p), th = H[0](p), ti = H[1](p), me = H[2](p), fet = H[3](p);
      let hip = hind(-0.155, -0.035);
      const build = o => { const s = down(o, 0.245, th), k = down(s, 0.300, ti), f = down(k, 0.265, me), h = down(f, 0.080, me + fet); return [s, k, f, h]; };
      let j = build(hip);
      if (q < STANCE) { const s = Math.sin(Math.PI * q / STANCE), dy = Math.max(-0.075, Math.min(0.075, 0.043 - j[3][1])) * Math.min(1, s * 2.2); hip = [hip[0], hip[1] + dy]; j = build(hip); }
      const [s, k, f, h] = j;
      add(hip, s, 0.146, 0.092, 0.055, group, z);
      add(s, k, 0.086, 0.034, 0.045, group, z);
      const back = down(k, 0.034, me - 118);
      add(back, k, 0.022, 0.038, 0.014, group, z);
      add(k, f, 0.034, 0.027, 0.014, group, z);
      add(f, h, 0.033, 0.024, 0.012, group, z);
      hoof(h, me + fet, q, group, z);
    };
    hindLeg(LAND.farHind, 1, -0.10); foreLeg(LAND.farFore, 1, -0.09);
    hindLeg(LAND.nearHind, 0, 0.10); foreLeg(LAND.nearFore, 0, 0.09);

    /* 鬃毛和尾巴：一组逐渐变细的飘带，跟着步子起伏 */
    const strand = u => (0.50 + 2.1 * u) * Math.pow(1 - u, 0.85);
    const ribbon = (p, deg, lens, r0, bend, sway, lag, z) => {
      let a = deg, q = p;
      const n = lens.length;
      lens.forEach((len, i) => {
        a += bend + sway * Math.sin(TAU * (phase - lag - i * 0.16));
        const e = seg(q, len, a);
        add(q, e, r0 * strand(i / n), r0 * strand((i + 1) / n) + 0.0025, 0.040, 2, z); q = e;
      });
    };
    const crest = [[nb, n1, 0.50, 0.138], [n1, n2, 0.0, 0.106], [n1, n2, 0.45, 0.094], [n1, n2, 0.95, 0.080], [n2, poll, 0.50, 0.070], [n2, poll, 1.0, 0.058]];
    crest.forEach(([u, v, t, r], i) => {
      const dx = v[0] - u[0], dy = v[1] - u[1], L = Math.hypot(dx, dy), px = lerp(u[0], v[0], t) - dy / L * r * 0.82, py = lerp(u[1], v[1], t) + dx / L * r * 0.82;
      const g = 1 + i * 0.09;
      ribbon([px, py], 163 - i * 5, [0.075 * g, 0.078 * g, 0.072 * g, 0.055 * g], 0.041, 6, 9, i * 0.07, (i % 2 ? 1 : -1) * 0.012);
    });
    ribbon(off(poll, 0.045, hd + 80), 156, [0.06, 0.06, 0.05], 0.022, 5, 12, 0.5, 0);
    const dock = hind(-0.245, 0.118);
    ribbon(dock, 160, [0.10, 0.13, 0.15, 0.15, 0.14], 0.050, 8, 8, 0.10, 0);
    ribbon(dock, 168, [0.10, 0.13, 0.16, 0.13], 0.046, 11, 10, 0.20, 0.02);
    ribbon(dock, 152, [0.10, 0.13, 0.13, 0.12], 0.036, 6, 9, 0.02, -0.02);
    return out;
  }

  /* 圆锥骨头的距离（iq 的 round cone 公式） */
  function cone(px, py, b) {
    const bax = b.b[0] - b.a[0], bay = b.b[1] - b.a[1] + 1e-5, l2 = bax * bax + bay * bay, rr = b.ra - b.rb, a2 = l2 - rr * rr, il = 1 / l2;
    const x = px - b.a[0], y0 = py - b.a[1], y = x * bax + y0 * bay, z = y - l2;
    const vx = x * l2 - bax * y, vy = y0 * l2 - bay * y, x2 = vx * vx + vy * vy, y2 = y * y * l2, z2 = z * z * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il - b.rb;
    if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il - b.ra;
    return (Math.sqrt(x2 * a2 * il) + y * rr) * il - b.ra;
  }
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  /* 返回 [身体, 远侧腿, 毛发] 三个距离，小于 0 就在里面 */
  function dist(x, y, list) {
    const d = [9, 9, 9];
    for (const b of list) d[b.group] = smin(d[b.group], cone(x, y, b), b.k);
    return d;
  }
  root.HorseRig = { bones, dist, GROUP, STRIDE: 2.45, LAND, STANCE };
})(typeof window === 'undefined' ? globalThis : window);
