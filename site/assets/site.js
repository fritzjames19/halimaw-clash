/* Halimaw Clash - landing page: fireflies, ticker, roster browser, hero swap, install button */
(function () {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, CH = window.CHARS || [];
  /* fireflies + drifting leaves */
  const cv = document.getElementById('fx');
  if (cv && !RM) {
    const x = cv.getContext('2d'); let W, H, P = [], dpr = Math.min(2, devicePixelRatio || 1);
    const mk = (r) => ({ x: Math.random() * W, y: r ? Math.random() * H : H + 10, r: Math.random() * 2 + 0.8, s: Math.random() * 0.4 + 0.15, w: Math.random() * 6.28, c: Math.random() < 0.7 ? '220,255,140' : '255,207,90' });
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; x.setTransform(dpr, 0, 0, dpr, 0, 0); P = Array.from({ length: Math.round(Math.min(90, (W * H) / 16000)) }, () => mk(1)); };
    let last = 0; const tick = (t) => { const dt = Math.min(50, t - last) / 16.7; last = t; x.clearRect(0, 0, W, H);
      for (const f of P) { f.y -= f.s * dt; f.w += 0.03 * dt; f.x += Math.sin(f.w) * 0.5 * dt; if (f.y < -10) Object.assign(f, mk(0)); const a = 0.35 + 0.65 * Math.abs(Math.sin(f.w * 0.7)); x.beginPath(); x.fillStyle = 'rgba(' + f.c + ',' + a + ')'; x.shadowBlur = 12; x.shadowColor = 'rgba(' + f.c + ',1)'; x.arc(f.x, f.y, f.r, 0, 6.283); x.fill(); }
      if (!document.hidden) requestAnimationFrame(tick); };
    size(); addEventListener('resize', size); requestAnimationFrame(tick); document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); requestAnimationFrame(tick); } });
  }
  /* ticker */
  const tk = document.getElementById('tk'); if (tk && CH.length) { const s = CH.map((c) => c.name + ' · ' + c.x).join('  ✦  ') + '  ✦  '; tk.textContent = s + s + s + s; }
  /* roster */
  const grid = document.getElementById('grid'), det = document.getElementById('detail');
  const bar = (l, v) => '<div class="bar">' + l + ' <i>' + Array.from({ length: 10 }, (_, i) => '<s class="' + (i < v ? 'on' : '') + '"></s>').join('') + '</i></div>';
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  function show(i) {
    const c = CH[i]; [...grid.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); det.style.setProperty('--c', c.color);
    const m = [['Q', c.q, 'Heavy attack'], ['W', c.w, c.wd], ['E', c.e, c.ed], ['R', c.r, c.rd], ['X', c.x, 'Super: cinematic, unblockable, dodgeable']];
    det.innerHTML = '<img src="assets/fighters/' + c.id + '.webp" alt="' + esc(c.name) + '"><div><div class="eyebrow" style="color:' + c.color + '">' + esc(c.role) + ' · HP ' + c.hp + '</div><h3>' + esc(c.name) + '</h3><p class="lead" style="margin:6px 0 0">' + esc(c.blurb) + '</p><div class="moves">' + m.map((a) => '<div class="mv' + (a[0] === 'X' ? ' x' : '') + '"><kbd>' + a[0] + '</kbd><div><b>' + esc(a[1]) + '</b><span>' + esc(a[2] || '') + '</span></div></div>').join('') + '</div><div class="bars">' + bar('Power', c.power) + bar('Speed', c.speed) + bar('Defense', c.defense) + bar('Range', c.range) + '</div></div>';
  }
  if (grid) { CH.forEach((c, i) => { const b = document.createElement('button'); b.className = 'rc'; b.type = 'button'; b.style.setProperty('--c', c.color); b.innerHTML = '<img src="assets/fighters/' + c.id + '-head.webp" alt="" loading="lazy"><div class="meta"><h3>' + esc(c.name) + '</h3><small>' + esc(c.role) + '</small></div>'; b.onclick = () => show(i); grid.appendChild(b); }); show(0); }
  /* hero fighters rotate */
  const f1 = document.getElementById('hf1'), f2 = document.getElementById('hf2');
  if (f1 && f2 && !RM) { let k = 3; setInterval(() => { k = (k + 1) % CH.length; const a = CH[k], b = CH[(k + 3) % CH.length]; f1.src = 'assets/fighters/' + a.id + '.webp'; f1.alt = a.name; f2.src = 'assets/fighters/' + b.id + '.webp'; f2.alt = b.name; }, 6000); }
  /* install */
  let dp; const inst = document.getElementById('inst'); addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); dp = e; if (inst) inst.hidden = false; });
  if (inst) inst.onclick = async () => { if (!dp) return; dp.prompt(); await dp.userChoice; dp = null; inst.hidden = true; };
})();

/* share */
(function () {
  const url = location.origin + location.pathname.replace(/index\.html$/, ''), txt = 'Halimaw Clash: a free fighting game with Philippine folklore creatures. Tikbalang, Kapre, Diwata and more!', e = encodeURIComponent;
  const L = { fb: 'https://www.facebook.com/sharer/sharer.php?u=' + e(url), x: 'https://twitter.com/intent/tweet?text=' + e(txt) + '&url=' + e(url), tg: 'https://t.me/share/url?url=' + e(url) + '&text=' + e(txt), wa: 'https://wa.me/?text=' + e(txt + ' ' + url) };
  document.querySelectorAll('.share a[data-s]').forEach((a) => { a.href = L[a.dataset.s]; });
  const n = document.getElementById('shn'), c = document.getElementById('shc');
  if (n && navigator.share) { n.hidden = false; n.onclick = () => navigator.share({ title: 'Halimaw Clash', text: txt, url }).catch(() => {}); }
  if (c) c.onclick = async () => { try { await navigator.clipboard.writeText(url); c.textContent = 'Copied!'; } catch (x) { prompt('Copy this link', url); } setTimeout(() => { c.textContent = 'Copy link'; }, 1800); };
})();
