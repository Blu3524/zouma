/* 短片窗口：灯暗下来，片子放出来 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  ZM.film = function (page) {
    const dlg = $('film'), v = $('film-video'), save = $('film-save'); if (dlg.dataset.ready) { dlg.page = page || dlg.page; return; } dlg.dataset.ready = 1; dlg.page = page;
    const audio = () => dlg.page?.audio;
    $('b-film').addEventListener('click', () => { audio()?.unlock(); audio()?.play('on'); audio()?.duck(true); v.muted = audio() ? !audio().on : false; dlg.showModal(); v.currentTime = 0; v.play().catch(() => {}); });
    $('film-close').addEventListener('click', () => dlg.close()); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { v.pause(); audio()?.duck(false); audio()?.play('off'); });
    v.addEventListener('error', () => { $('film-name').textContent = '短片没取到，关掉窗口再点一次试试。'; });
    /* 在 claude.ai 里，存文件要走它给的通道，没有就不显示按钮；放在普通网站上，直接下载 */
    if (!window.claude && window === top) { save.hidden = false; save.addEventListener('click', () => { const a = document.createElement('a'); a.href = v.getAttribute('src') || v.currentSrc; a.download = 'zouma.mp4'; a.click(); }); return; }
    (async () => { const d = window.claude && claude.use ? await claude.use('downloads').catch(() => null) : null; if (!d) return; save.hidden = false; save.addEventListener('click', async () => { const label = save.textContent; save.disabled = true; save.textContent = '正在取片'; try { const r = await fetch(v.src); if (!r.ok) throw 0; await d.save({ filename: '一匹马八种工具.mp4', data: await r.blob() }); save.textContent = '存好了'; } catch (e) { save.textContent = '没存成，再试一次'; } save.disabled = false; setTimeout(() => { save.textContent = label; }, 2600); }); })();
  };
  ZM.film();
})();
