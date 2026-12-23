/* 把灯、机身、声音接到一起 */
(function () {
  'use strict';
  const N = 8, $ = id => document.getElementById(id), wrap = v => ((v % N) + N) % N, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const RUN = 12.8;   /* 每秒 12.8 面：正好一步八面，和每分钟 96 拍的马蹄声对上 */

  async function ammo() { const locateFile = f => 'vendor/' + f; try { if (typeof WebAssembly !== 'object') throw 0; await ZM.script('vendor/ammo.wasm.js'); return await Ammo({ locateFile }); } catch (e) { await ZM.script('vendor/ammo.js'); return await Ammo({ locateFile }); } }

  ZM.main = async function () {
    const view = $('view'), deck = $('deck'), root = document.documentElement, coarse = matchMedia('(pointer: coarse)').matches, tweens = new TWEEN.Group();
    const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) { ZM.failed = true; return ZM.fail('这台设备打不开三维画面。换个浏览器再试；下面的短片还能看。', true); } probe.getExtension('WEBGL_lose_context')?.loseContext();
    ZM.lite = coarse || Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
    await Promise.race([document.fonts.load('900 100px ZoumaSong', '走马'), new Promise(o => setTimeout(o, 2500))]);
    ZM.progress(2, '正在放马'); const [A] = await Promise.all([ammo().then(a => { ZM.progress(8); return a; }), ZM.load('').then(() => ZM.progress(16))]);
    const W = ZM.world = new ZM.World(view, { Ammo: A, webgl: true }); await W.init(async say => { ZM.progress(4, say ? '正在' + say : undefined); await new Promise(o => setTimeout(o, 0)); });

    let time = 0, cur = 0, running = false, drag = null, mode = 'rest', target = 0, dirtyFrames = 0; const values = W.stages.map(s => s.knobs.map(k => k.value));
    const audio = ZM.audio = new ZM.Audio(() => time); audio.fetch('').catch(() => {});

    /* ---- 键帽 ---- */
    const keys = $('keys'); const caps = [...keys.children];
    caps.forEach((b, i) => b.addEventListener('click', () => go(i)));

    /* ---- 旋钮 ---- */
    const knobs = [0, 1].map(i => new ZM.Knob($('knob-' + i), i, { group: tweens, change: (n, v) => { values[cur][n] = v; W.stages[cur].set(n, v); dirtyFrames = 3; }, tick: () => audio.play('tick' + i, { every: .035, gain: .8 }) }));
    ['knob-0', 'knob-1'].forEach(id => $(id).addEventListener('pointerdown', () => audio.unlock()));

    /* ---- 换灯片 ---- */
    function label(i, all) {
      const r = ZM.ROOMS[i], a = $('tool'); if (all) { a.textContent = '八种工具，一匹马'; a.removeAttribute('href'); $('line').textContent = '转得够快，一格一格就连成了跑。'; $('hint').textContent = '松手慢慢停下'; return; }
      a.textContent = r.tool; a.href = r.url; $('line').textContent = r.line; $('hint').textContent = r.hint;
    }
    function settle(i, first) {
      if (i === cur && !first) return; cur = i; caps.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); knobs.forEach((k, n) => k.use(W.stages[i].knobs[n], values[i][n], first || calm.matches)); label(i); audio.face(i); if (!first) $('say').textContent = `${ZM.ROOMS[i].tool}：${ZM.ROOMS[i].line}`;
      if (i === 7) ZM.moreClips?.().catch(() => {}); if (i === 4) W.stages[4].prepare?.(W.renderer, wrap((W.stages[4].style || 0) + 1));
      if (!first && !calm.matches) anime.animate(caps.map(b => b.firstElementChild), { translateY: [{ to: -5, duration: 90 }, { to: 0, duration: 380, ease: anime.createSpring({ stiffness: 420, damping: 14 }) }], delay: anime.stagger(26, { from: i }) });
    }
    function go(i, byKey) {
      audio.unlock(); running && stopRun(); let d = wrap(i - wrap(Math.round(W.s))); if (d > 4) d -= N; const t = Math.round(W.s) + d; audio.play('key' + i, { gain: .9 }); W.plate(i).catch(() => {}); if (d === 0) { target = t; mode = 'rest'; W.stages[i].nudge?.(); return settle(i); }
      target = t; mode = 'rest'; if (calm.matches) { W.s = t; W.v = 0; W.jump = null; } else W.leap(t); settle(i); if (byKey) caps[i].focus({ preventScroll: true });
    }

    /* ---- 跑 ---- */
    const bRun = $('b-run');
    function startRun() { if (running) return; audio.unlock(); audio.play('start', { gain: .8 }); running = true; bRun.classList.add('held'); W.jump = null; if (W.wantFlat) setFlat(false); if (!calm.matches) mode = 'run'; }
    function stopRun() { if (!running) return; running = false; bRun.classList.remove('held'); if (mode === 'run') mode = 'coast'; }
    bRun.addEventListener('pointerdown', e => { if (e.button) return; bRun.setPointerCapture(e.pointerId); startRun(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => bRun.addEventListener(n, stopRun)); bRun.addEventListener('contextmenu', e => e.preventDefault());
    bRun.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); startRun(); } }); bRun.addEventListener('keyup', e => { if (e.key === 'Enter') stopRun(); }); bRun.addEventListener('blur', stopRun);
    /* 读屏软件只会“点一下”：那就跑四秒 */
    bRun.addEventListener('click', e => { if (e.detail === 0 && !running) { startRun(); setTimeout(stopRun, 4000); } });

    /* ---- 摊开、声音、短片 ---- */
    function setFlat(on) { W.wantFlat = on ? 1 : 0; if (calm.matches) W.flat = W.wantFlat; const b = $('b-flat'); b.setAttribute('aria-pressed', on); b.lastElementChild.textContent = on ? '卷起' : '摊开'; b.setAttribute('aria-label', on ? '卷回灯笼' : '摊成胶片'); }
    $('b-flat').onclick = () => { audio.unlock(); audio.play('unroll'); setFlat(!W.wantFlat); };
    const bs = $('b-sound'), showSound = () => { bs.setAttribute('aria-pressed', audio.on); bs.setAttribute('aria-label', audio.on ? '声音，已打开' : '声音，已关掉'); }; showSound(); bs.onclick = () => { audio.unlock(); audio.toggle(); showSound(); audio.play('on'); };
    ZM.film?.({ audio, W });

    /* ---- 在灯上拖、点、滚 ---- */
    const at = e => { const r = view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    view.addEventListener('pointerdown', e => {
      if (e.button || drag) return; audio.unlock(); running && stopRun(); view.setPointerCapture(e.pointerId); const [x, y] = at(e), hit = W.pick(x, y); drag = { id: e.pointerId, x, y, x0: x, s0: W.s, t0: performance.now(), moved: 0, hit, trail: [], strum: hit && hit.face === cur && ZM.ROOMS[cur].id === 'sound' && !W.wantFlat ? hit.x : null }; if (drag.strum === null) { W.jump = null; mode = 'drag'; W.v = 0; } else W.stages[cur].tap(hit.x, hit.y, time); view.classList.add('held');
    });
    view.addEventListener('pointermove', e => {
      const [x, y] = at(e); if (!drag) { if (!coarse) { const h = W.pick(x, y); view.classList.toggle('touch', !!h && h.face === cur); } return; } if (e.pointerId !== drag.id) return; const dx = x - drag.x; drag.moved += Math.abs(dx) + Math.abs(y - drag.y) * .5; drag.x = x; drag.y = y;
      if (drag.strum !== null) { const h = W.pick(x, y); if (h && h.face === cur) { W.stages[cur].stroke(drag.strum, h.x, time); drag.strum = h.x; } return; }
      const f = W.flat, ds = -dx / W.pxUnit / (FACE() * (1 - f * .0)); W.s += ds; const now = performance.now(); drag.trail.push([now, W.s]); while (drag.trail.length > 2 && now - drag.trail[0][0] > 90) drag.trail.shift();
    });
    const FACE = () => 2 * Math.sin(Math.PI / 8);
    const lift = e => {
      if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; view.classList.remove('held'); if (d.strum !== null) return; const quick = performance.now() - d.t0 < 420 && d.moved < 9;
      if (quick) { mode = 'rest'; target = Math.round(d.s0); W.s = d.s0; const h = d.hit; if (!h) return; if (h.face !== cur) return go(h.face); const r = W.stages[cur].tap(h.x, h.y, time); if (r && 'knob' in r) { values[cur][r.knob] = r.value; knobs[r.knob].use(W.stages[cur].knobs[r.knob], r.value, calm.matches); } dirtyFrames = 60; const id = ZM.ROOMS[cur].id; audio.play({ three: 'snap', anime: 'key1', tween: 'key2', texture: 'key4', frames: 'shutter', cut: 'snip' }[id], { gain: .8 }); return; }
      const a = d.trail[0], b = d.trail[d.trail.length - 1], dt = a && b ? (b[0] - a[0]) / 1000 : 0, still = b && performance.now() - b[0] > 80; W.v = dt > .012 && !still ? Math.max(-14, Math.min(14, (b[1] - a[1]) / dt)) : 0; if (calm.matches) { W.v = 0; W.s = Math.round(W.s); } mode = 'coast';
    };
    view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
    let roll = 0, rolled = 0; view.addEventListener('wheel', e => { e.preventDefault(); audio.unlock(); const now = performance.now(); if (now - rolled > 260) roll = 0; rolled = now; roll += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(roll) > 50) { go(wrap(cur + Math.sign(roll))); roll = 0; rolled = now + 160; } }, { passive: false });

    /* ---- 键盘：1–8 换灯片，左右转，空格跑 ---- */
    /* 用鼠标点过的按钮还留着焦点，这时空格仍然是跑；用 Tab 走到的按钮，空格才归它自己 */
    let byMouse = true; addEventListener('pointerdown', () => { byMouse = true; }, true); addEventListener('keydown', e => { if (e.key === 'Tab') byMouse = false; }, true);
    const busy = e => $('film').open || e.ctrlKey || e.metaKey || e.altKey;
    addEventListener('keydown', e => { if (busy(e)) return; if (e.key >= '1' && e.key <= '8') { go(+e.key - 1); return; } if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const d = e.key === 'ArrowRight' ? 1 : -1; go(wrap(cur + d), keys.contains(document.activeElement)); e.preventDefault(); return; } if (e.key === ' ') { const f = document.activeElement, own = !byMouse && f && f !== bRun && f.matches('button,a'); if (own) return; e.preventDefault(); if (!e.repeat) startRun(); } });
    addEventListener('keyup', e => { if (e.key === ' ') { if (running) e.preventDefault(); stopRun(); } }); addEventListener('blur', stopRun);

    /* ---- 灯自己发出的声音 ---- */
    W.on = (n, d) => { if (running || W.lock > .1 || $('film').open) return; if (n === 'pluck' && ZM.ROOMS[cur].id === 'sound') audio.pluck(d.note, d.v, d.pitch); else if (n === 'throw') audio.play('back', { rate: 1.3, gain: .7 }); else if (n === 'crash') audio.play('clatter'); };

    /* ---- 尺寸和颜色 ---- */
    let ratio = Math.min(devicePixelRatio || 1, ZM.lite ? 1.75 : 2);
    const size = () => { const r = $('room').getBoundingClientRect(); W.layout(r.width, r.height, ratio, ZM.layout(r.width, r.height, deck.offsetTop, deck.offsetLeft)); dirtyFrames = 3; }; size(); new ResizeObserver(size).observe($('room')); new ResizeObserver(size).observe(deck);
    const css = {}, names = ['wall', 'wall2', 'lamp', 'plate', 'slot', 'key', 'ink', 'text', 'accent'], mats = [$('mat-a').getContext('2d'), $('mat-b').getContext('2d')], shown = [-1, -1]; let dark = null;
    function paint() {
      const c = W.colors(); for (const k of names) { const v = '#' + c[k].getHexString(); if (css[k] !== v) { css[k] = v; root.style.setProperty('--' + k, v); } } const a = c.accent, on = a.r * .3 + a.g * .59 + a.b * .11 > .32; if (on !== dark) { dark = on; root.style.setProperty('--on', on ? '#1c1206' : '#ffffff'); }
      const m = W.mix; [m.a, m.b].forEach((i, n) => { const img = W.plates[i]; if (img && shown[n] !== i) { mats[n].putImageData(img, 0, 0); shown[n] = i; } }); $('mat-b').style.opacity = shown[1] === m.b ? (m.k * (1 - W.calm)).toFixed(3) : 0; $('mat-a').style.opacity = shown[0] === m.a ? ((shown[1] === m.b ? 1 : 1 - m.k) * (1 - W.calm * .85)).toFixed(3) : 0;
    }

    /* ---- 每一帧 ---- */
    let last = performance.now(), slow = 0, fast = 0, near = 0, wasFull = false;
    function move(dt) {
      const before = Math.round(W.s); if (mode === 'run') { W.v += (RUN - W.v) * (1 - Math.exp(-dt * 1.9)); if (Math.abs(RUN - W.v) < .05) W.v = RUN; W.s += W.v * dt; } else if (mode === 'coast') { W.v *= Math.exp(-dt * 1.35); W.s += W.v * dt; if (Math.abs(W.v) < 2.4) { target = Math.round(W.s + W.v * .32); mode = 'rest'; } }
      else if (mode === 'rest') { if (W.jump) { const o = W.s; W.leaping(dt); W.v = (W.s - o) / Math.max(dt, .001); } else { const a = (target - W.s) * 95 - W.v * 13; W.v += a * dt; W.s += W.v * dt; if (Math.abs(target - W.s) < .0006 && Math.abs(W.v) < .01) { W.s = target; W.v = 0; } } } else if (mode === 'drag') W.v *= Math.exp(-dt * 8);
      const r = Math.round(W.s); if (r !== before && W.lock < .3 && !W.jump) audio.play(r % 2 ? 'clack0' : 'clack1', { every: .06, gain: .75 });
      const full = W.lock > .35; if (full !== wasFull) { wasFull = full; caps.forEach((b, i) => b.setAttribute('aria-pressed', full || i === cur)); if (full) label(0, true); else { cur = -1; settle(wrap(mode === 'rest' ? target : r)); } } else if (!full && mode !== 'rest' && !W.jump) settle(wrap(r)); else if (!full && mode === 'rest' && !W.jump) settle(wrap(target));
      audio.run(W.lock);
    }
    function frame(now) {
      requestAnimationFrame(frame); const raw = now - last; last = now; if (document.hidden || $('film').open && W.lampGain < .16) { return; } const dt = Math.min(.05, raw / 1000); tweens.update(now);
      const go = !calm.matches || running || near > 0 || dirtyFrames > 0; if (go) time += calm.matches && !running && !near ? 0 : Math.min(.25, raw / 1000); if (dirtyFrames) dirtyFrames--;
      move(dt); const lamp = $('film').open ? .12 : 1; W.lampGain += (lamp - W.lampGain) * (1 - Math.exp(-dt * (lamp < 1 ? 7 : 3.2))); W.update(dt, time); W.render(); paint(); const lv = W.stages[cur]?.live?.(); if (lv !== undefined && lv !== null && W.lock < .1) { values[cur][0] = lv; knobs[0].show(lv); }
      /* 带不动就先降清晰度 */
      if (raw < 200) { if (raw > 27) slow++; else if (raw < 19) fast++; if (slow + fast > 90) { if (slow > 55 && ratio > .7) { ratio = Math.max(.7, ratio * .82); size(); } slow = fast = 0; } }
    }
    addEventListener('visibilitychange', () => { last = performance.now(); if (!audio.ctx) return; document.hidden ? audio.ctx.suspend() : audio.ctx.resume(); });
    view.addEventListener('webglcontextlost', e => { e.preventDefault(); ZM.fail('画面断开了。', true); });

    settle(0, true); W.colors(); paint(); W.update(1 / 60, 0); W.render(); ZM.progress(100); await W.ready; await new Promise(o => setTimeout(o, 60)); last = performance.now(); requestAnimationFrame(frame); deck.querySelectorAll('[disabled]').forEach(b => { b.disabled = false; }); $('cover').classList.add('done'); ZM.ready = true; ZM.api = { go, startRun, stopRun, setFlat, W, audio, get cur() { return cur; }, get time() { return time; } };
  };
})();
