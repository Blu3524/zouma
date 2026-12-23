/* 灯笼多大、字放哪儿，都跟着窗口和机身的高度算 */
ZM.layout = function (w, h, deckTop, deckLeft) {
  const side = h <= 520 && w >= 560; if (side) { w = deckLeft; deckTop = h; }
  const narrow = w < 721, A = deckTop, F = narrow ? Math.min(A / 1.98, w * .82) : Math.min((A - 14) / 1.78, w * .27, 470), top = narrow ? (A - F * 1.72) * .72 : Math.max(16, (A - F * 1.74) * .5), cy = top + F * .98;
  let zi; if (narrow) { const size = Math.min(w * .29, top + F * .36); zi = { size, x: w / 2 - size / 2 - 12, y: size / 2 + 8 }; } else { const room = w / 2 - F * 1.02, size = Math.min(F * 1.12, room * .86); zi = { size, x: F * 1.02 + room / 2, y: cy - F * .10 }; }
  zi.on = zi.size > 60 ? 1 : 0;
  /* 摊开成胶片时：胶片往下让一让，两个字搬到上面 */
  const flatH = Math.min(A * (narrow ? .60 : .66), narrow ? w * .66 : w / 5.9 / .863), flatCy = narrow ? A * .62 : A * .63, gap = flatCy - flatH * .62, fs = Math.min(gap * .82, w * .3), flatZi = { size: fs, x: narrow ? w / 2 - fs / 2 - 14 : Math.min(w * .30, fs * 2.2), y: gap * .52 };
  return { faceH: F, cx: side ? w / 2 : null, cy, flatH, flatCy, zi, flatZi };
};
/* 灯还没亮的时候，先用真字把位置占住 */
ZM.placeCover = function () { const c = document.getElementById('cover'), d = document.getElementById('deck'), r = c.getBoundingClientRect(), L = ZM.layout(r.width, r.height, d.offsetTop, d.offsetLeft), mid = L.cx ?? r.width / 2; c.style.setProperty('--x', mid - L.zi.x + 'px'); c.style.setProperty('--x2', mid + L.zi.x + 'px'); c.style.setProperty('--xm', mid + 'px'); c.style.setProperty('--y', L.zi.y + 'px'); c.style.setProperty('--s', L.zi.size * .8 + 'px'); return L; };
