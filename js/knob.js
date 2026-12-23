/* 旋钮：绕着拧、滚轮、方向键都行；换灯片时指针用 Tween.js 甩到新位置 */
(function () {
  'use strict';
  const SPAN = 270, polar = (a, r) => { const t = (a - 90) * Math.PI / 180; return [60 + Math.cos(t) * r, 60 + Math.sin(t) * r].map(v => v.toFixed(2)); };
  ZM.Knob = class {
    constructor(el, i, { group, change, tick }) {
      this.i = i; this.change = change; this.tick = tick; this.group = group; this.ang = { a: -SPAN / 2 };
      const ticks = Array.from({ length: 11 }, (_, k) => { const a = -SPAN / 2 + SPAN * k / 10; return `M${polar(a, 50)}L${polar(a, k % 5 ? 53.5 : 56)}`; }).join('');
      el.innerHTML = `<div class="dial" id="dial-${i}" role="slider" tabindex="0" aria-labelledby="dial-name-${i}"><svg viewBox="0 0 120 120" aria-hidden="true"><path d="${ticks}"/><path class="fill"/></svg><div class="top"><div class="grip"></div><div class="face"></div><div class="mark"></div></div></div><span class="name" id="dial-name-${i}"></span><output for="dial-${i}"></output>`;
      this.dial = el.querySelector('.dial'); this.fill = el.querySelector('.fill'); this.name = el.querySelector('.name'); this.out = el.querySelector('output'); const d = this.dial; let last = null, acc = 0;
      const angle = e => { const r = d.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return { a: Math.atan2(y, x) * 180 / Math.PI, far: Math.hypot(x, y) > r.width * .16, x: e.clientX, y: e.clientY }; };
      d.addEventListener('pointerdown', e => { if (e.button) return; d.setPointerCapture(e.pointerId); last = angle(e); acc = this.pos(); this.stop(); });
      d.addEventListener('pointermove', e => { if (!last) return; const n = angle(e); let g = n.far && last.far ? n.a - last.a : (n.x - last.x - (n.y - last.y)) * .9; g = ((g + 540) % 360) - 180; last = n; acc += g / (this.k.loop ? 360 : SPAN); if (!this.k.loop) acc = Math.max(0, Math.min(1, acc)); this.to(this.k.min + acc * this.range(), acc); });
      const up = () => { if (last) { last = null; this.draw(this.pos()); } }; d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up); this.held = () => !!last;
      let roll = 0; d.addEventListener('wheel', e => { e.preventDefault(); roll -= e.deltaY || e.deltaX; const n = Math.trunc(roll / 24); if (n) { roll -= n * 24; this.nudge(n); } }, { passive: false });
      d.addEventListener('keydown', e => { const big = Math.max(1, Math.round((this.k.max - this.k.min) / this.k.step / 8)), n = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: big, PageDown: -big }[e.key]; if (n) this.nudge(n); else if (e.key === 'Home') this.to(this.k.min); else if (e.key === 'End') this.to(this.k.max); else return; e.preventDefault(); e.stopPropagation(); });
    }
    range() { return this.k.max - this.k.min + (this.k.loop ? this.k.step : 0); }
    pos(v = this.v) { return (v - this.k.min) / this.range(); }
    label(v) { return this.k.text ? this.k.text(v) : v + (this.k.unit || ''); }
    nudge(n) { this.to(this.v + n * this.k.step); }
    to(v, at) {
      const k = this.k; if (k.loop) { const r = this.range(); v = k.min + ((v - k.min) % r + r) % r; } v = k.min + Math.round((v - k.min) / k.step) * k.step; v = Math.max(k.min, Math.min(k.max, +v.toFixed(4)));
      if (v !== this.v) { this.v = v; this.write(); this.change(this.i, v); this.tick(); } this.stop(); this.draw(at ?? this.pos());
    }
    write() { const s = this.label(this.v); this.out.textContent = s; this.dial.setAttribute('aria-valuenow', this.v); this.dial.setAttribute('aria-valuetext', s); }
    draw(p) { const a = this.k.loop ? p * 360 : -SPAN / 2 + p * SPAN; this.ang.a = a; this.dial.style.setProperty('--a', a.toFixed(2) + 'deg'); const zero = this.k.loop ? 0 : this.k.min < 0 && this.k.max > 0 ? -SPAN / 2 + this.pos(0) * SPAN : -SPAN / 2, lo = Math.min(zero, a), hi = Math.max(zero, a); this.fill.setAttribute('d', this.k.loop || hi - lo < 1 ? '' : `M${polar(lo, 48)}A48 48 0 ${hi - lo > 180 ? 1 : 0} 1 ${polar(hi, 48)}`); }
    stop() { this.tw?.stop(); this.tw = null; }
    /* 换成另一幅画面的旋钮 */
    use(k, v, quick) {
      const had = this.k, from = this.ang.a; this.k = k; this.v = v; this.name.textContent = k.name; this.dial.setAttribute('aria-valuemin', k.min); this.dial.setAttribute('aria-valuemax', k.max); this.write(); this.stop(); const end = this.pos(), a0 = k.loop ? from / 360 : (from + SPAN / 2) / SPAN; if (!had || quick) return this.draw(end);
      const o = { p: Math.max(-.02, Math.min(1.02, a0)) }; this.tw = new TWEEN.Tween(o, this.group).to({ p: end }, 460).easing(TWEEN.Easing.Back.Out).onUpdate(() => this.draw(o.p)).start(performance.now());
    }
    show(v) { if (v !== null && v !== this.v && !this.held()) { this.v = v; this.write(); this.draw(this.pos()); } }
  };
})();
