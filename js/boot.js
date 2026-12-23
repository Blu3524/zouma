/* 开场：先把字摆好，再一件一件取零件，进度是真的 */
(function () {
  'use strict';
  window.ZM = window.ZM || {};
  const $ = id => document.getElementById(id), cover = $('cover'), text = $('cover-text'), bar = $('cover-bar');
  const parts = [['js/palette.js', 1], ['js/layout.js', 1], ['js/film.js', 1], ['vendor/tools.js', 30], ['js/rig.js', 1], ['js/core.js', 1], ['js/ui-sounds.js', 1], ['js/cut-sizes.js', 1], ...['three', 'anime', 'tween', 'ammo', 'texture', 'sound', 'frames', 'cut'].map(n => [`js/stages/${n}.js`, 1]), ['js/walls.js', 1], ['js/world.js', 1], ['js/audio.js', 1], ['js/knob.js', 1], ['js/main.js', 1]];
  let done = 0; const total = 100;
  ZM.progress = (add, say) => { done = Math.min(total, done + add); bar.style.setProperty('--p', done / total); bar.setAttribute('aria-valuenow', Math.round(done)); if (say) text.textContent = say; };
  ZM.fail = (msg, again) => { cover.classList.remove('done'); text.textContent = msg; text.classList.add('long'); bar.hidden = true; $('cover-again').hidden = !again; };
  $('cover-again').onclick = () => location.reload();
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => no(new Error(src)); document.body.append(s); });
  ZM.script = add;
  (async () => {
    try { await Promise.all(parts.map(([src, w]) => add(src).then(() => { ZM.progress(w); if (src === 'js/layout.js') ZM.placeCover(); }))); } catch (e) { return ZM.fail('有零件没取到，可能是网络断了一下。', true); }
    try { await ZM.main(); } catch (e) { console.error(e); if (!ZM.failed) ZM.fail('灯没点着。这台设备可能不支持三维画面，换个浏览器再试；短片在下面还能看。', true); }
  })();
})();
