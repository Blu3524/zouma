/* 放声音。所有声音都由 SuperCollider 事先渲染好：八条能叠在一起的旋律，加一张短声表 */
(function () {
  'use strict';
  const STEMS = ['three', 'anime', 'tween', 'ammo', 'texture', 'sound', 'frames', 'cut', 'hoof'], LOOP = 10, LOUD = .9, HEAD = .1, PENTA = [0, 3, 5, 7, 10];
  ZM.Audio = class {
    constructor(clock) { this.clock = clock; this.on = true; this.buf = {}; this.gain = {}; this.wantFace = 0; this.wantRun = 0; this.recent = {}; try { this.on = localStorage.getItem('zouma-sound') !== 'off'; } catch (e) { /* 存不了就算了 */ } }
    /* 先取回来解好码，等第一次点击再出声 */
    async fetch(base = '') {
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!Off) return; const dec = new Off(2, 1, 44100);
      const get = async n => { const r = await fetch(`${base}audio/${n}.mp3`); if (!r.ok) throw new Error(n); return dec.decodeAudioData(await r.arrayBuffer()); };
      const ui = this.buf.ui = await get('ui'), d = ui.getChannelData(0); let i = 0; while (i < 8000 && Math.abs(d[i]) < .08) i++; this.lag = i < 8000 ? i / ui.sampleRate : 0;   /* 解码器在开头垫了多少空白 */
      for (const n of STEMS) { this.buf[n] = await get(n); if (this.ctx) this.startStem(n); }
    }
    unlock() {
      if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.ctx = new AC({ latencyHint: 'interactive' }); c.resume();
      this.master = c.createGain(); this.master.gain.value = this.on ? 1 : 0; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .16; this.master.connect(lim).connect(c.destination);
      this.music = c.createGain(); this.music.gain.value = LOUD; this.music.connect(this.master); this.fx = c.createGain(); this.fx.gain.value = .85; this.fx.connect(this.master);
      this.t0 = c.currentTime + .05 - (this.clock() % LOOP); STEMS.forEach(n => this.buf[n] && this.startStem(n)); this.mixdown(.8);
    }
    startStem(n) {
      if (this.gain[n]) return; const c = this.ctx, s = c.createBufferSource(), g = this.gain[n] = c.createGain(), a = HEAD + (this.lag || 0); g.gain.value = 0; s.buffer = this.buf[n]; s.loop = true; s.loopStart = a; s.loopEnd = a + LOOP; s.connect(g).connect(this.music); const at = Math.max(c.currentTime + .03, this.t0); s.start(at, a + (((at - this.t0) % LOOP) + LOOP) % LOOP); this.mixdown(.6);
    }
    /* 平时只放当前这一条；跑起来，八条一起进，加上马蹄 */
    mixdown(sec = .35) {
      if (!this.ctx) return; const t = this.ctx.currentTime, r = this.wantRun; STEMS.forEach((n, i) => { const g = this.gain[n]; if (!g) return; const solo = i === this.wantFace ? (n === 'sound' ? .5 : 1.45) : 0, full = n === 'hoof' ? .8 : .52, v = solo + (full - solo) * r; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, sec / 3); });
    }
    face(i) { if (i !== this.wantFace) { this.wantFace = i; this.mixdown(.5); } }
    run(k) { if (Math.abs(k - this.wantRun) > .04 || (k === 0 && this.wantRun)) { this.wantRun = k; this.mixdown(.3); } }
    toggle() { this.on = !this.on; try { localStorage.setItem('zouma-sound', this.on ? 'on' : 'off'); } catch (e) { /* 同上 */ } if (this.ctx) this.master.gain.setTargetAtTime(this.on ? 1 : 0, this.ctx.currentTime, .04); return this.on; }
    duck(on) { if (this.ctx) this.music.gain.setTargetAtTime(on ? 0 : LOUD, this.ctx.currentTime, .15); }
    play(name, { rate = 1, gain = 1, pan = 0, every = 0 } = {}) {
      const c = this.ctx, p = (window.ZM_UI || {})[name]; if (!c || !this.on || !this.buf.ui || !p) return; if (every && c.currentTime - (this.recent[name] ?? -9) < every) return; this.recent[name] = c.currentTime;
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf.ui; s.playbackRate.value = rate; g.gain.value = gain; let out = g; if (pan && c.createStereoPanner) { const q = c.createStereoPanner(); q.pan.value = pan; g.connect(q); out = q; } s.connect(g); out.connect(this.fx); s.start(0, p[0] + (this.lag || 0), p[1]);
    }
    /* 琴弦：从左到右音越来越高，五声音阶 */
    pluck(note, v, pitch) { const d = Math.round(note * 17) - 9, o = Math.floor(d / 5), semi = PENTA[d - o * 5] + o * 12 + pitch, hi = semi > 6; this.play(hi ? 'high' : 'low', { rate: Math.pow(2, (semi - (hi ? 12 : 0)) / 12), gain: .30 + v * .38, pan: note * 1.2 - .6 }); }
  };
})();
