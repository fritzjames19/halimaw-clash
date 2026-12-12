/* render.js - arena background, fighters and every skill effect that is not a plain particle. */
(function () {
  const { W, H, GY, DW, DH, S, imgs } = Eng, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const R = Fx.mulberry(777);

  /* ---------- static background: a Philippine jungle at night with a volcano and a huge moon ---------- */
  let bg = null, flies = [];
  function makeBg() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    let g = x.createLinearGradient(0, 0, 0, GY); g.addColorStop(0, '#040d1c'); g.addColorStop(0.5, '#0c2a3a'); g.addColorStop(1, '#1d4a45'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 120; i++) { x.fillStyle = 'rgba(255,255,255,' + (0.2 + R() * 0.6) + ')'; const s = R() < 0.1 ? 2 : 1; x.fillRect(R() * W, R() * 260, s, s); }
    const mg = x.createRadialGradient(700, 130, 20, 700, 130, 300); mg.addColorStop(0, 'rgba(255,236,170,.55)'); mg.addColorStop(0.3, 'rgba(255,220,140,.14)'); mg.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = mg; x.fillRect(400, 0, 560, 440);
    const md = x.createRadialGradient(684, 116, 4, 700, 130, 56); md.addColorStop(0, '#fffbe6'); md.addColorStop(1, '#e8cf8a'); x.fillStyle = md; x.beginPath(); x.arc(700, 130, 52, 0, TAU); x.fill();
    x.fillStyle = 'rgba(170,140,80,.25)'; [[684, 118, 12], [716, 142, 9], [694, 148, 6]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); });
    // volcano (symmetric cone) + ridges
    x.fillStyle = '#0a1b2a'; x.beginPath(); x.moveTo(0, 360); x.lineTo(120, 330); x.lineTo(260, 350); x.lineTo(380, 250); x.lineTo(420, 215); x.lineTo(450, 205); x.lineTo(480, 215); x.lineTo(520, 250); x.lineTo(640, 340); x.lineTo(780, 320); x.lineTo(900, 345); x.lineTo(960, 335); x.lineTo(960, GY); x.lineTo(0, GY); x.fill();
    g = x.createLinearGradient(0, 200, 0, 380); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 200, W, 180);
    x.fillStyle = '#0c2433'; x.beginPath(); x.moveTo(0, 400); for (let i = 0; i <= 960; i += 30) x.lineTo(i, 380 - 22 * Math.sin(i * 0.013) - 14 * Math.sin(i * 0.037 + 1)); x.lineTo(960, GY); x.lineTo(0, GY); x.fill();
    // distant balete + palm silhouettes
    const tree = (px, py, s, col) => { x.fillStyle = col; x.fillRect(px - 5 * s, py - 70 * s, 10 * s, 70 * s); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; x.beginPath(); x.ellipse(px + Math.cos(a) * 26 * s, py - 80 * s + Math.sin(a) * 14 * s, 30 * s, 17 * s, 0, 0, TAU); x.fill(); } x.beginPath(); x.ellipse(px, py - 92 * s, 36 * s, 20 * s, 0, 0, TAU); x.fill(); };
    [[80, GY - 4, 1.2], [330, GY - 4, 0.9], [610, GY - 4, 1.0], [870, GY - 4, 1.3]].forEach(([a, b, s]) => tree(a, b, s, '#0a2a2a'));
    const palm = (px, s, col) => { x.strokeStyle = col; x.lineWidth = 6 * s; x.beginPath(); x.moveTo(px, GY); x.quadraticCurveTo(px + 14 * s, GY - 90 * s, px + 6 * s, GY - 170 * s); x.stroke(); for (let k = 0; k < 7; k++) { const a = -2.7 + k * 0.62; x.lineWidth = 3 * s; x.beginPath(); x.moveTo(px + 6 * s, GY - 170 * s); x.quadraticCurveTo(px + 6 * s + Math.cos(a) * 36 * s, GY - 170 * s + Math.sin(a) * 30 * s - 10 * s, px + 6 * s + Math.cos(a) * 70 * s, GY - 170 * s + Math.sin(a) * 40 * s + 18 * s); x.stroke(); } };
    palm(190, 1.0, '#0b2020'); palm(760, 1.1, '#0b2020'); palm(520, 0.8, '#0c2626');
    // bahay kubo (nipa hut) silhouette
    x.fillStyle = '#071a1a'; x.beginPath(); x.moveTo(430, GY - 76); x.lineTo(500, GY - 140); x.lineTo(570, GY - 76); x.closePath(); x.fill(); x.fillRect(446, GY - 76, 108, 36); [452, 480, 508, 536].forEach((px) => x.fillRect(px, GY - 40, 6, 40));
    x.fillStyle = 'rgba(255,190,90,.75)'; x.fillRect(486, GY - 70, 22, 20); const lg = x.createRadialGradient(497, GY - 60, 2, 497, GY - 60, 60); lg.addColorStop(0, 'rgba(255,190,90,.35)'); lg.addColorStop(1, 'rgba(255,190,90,0)'); x.fillStyle = lg; x.fillRect(430, GY - 130, 130, 130);
    // ground: packed earth, grass, stones
    g = x.createLinearGradient(0, GY - 6, 0, H); g.addColorStop(0, '#2a2418'); g.addColorStop(0.15, '#3a3122'); g.addColorStop(1, '#14100a'); x.fillStyle = g; x.fillRect(0, GY - 4, W, H - GY + 4);
    for (let i = 0; i < 260; i++) { x.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0' : '200,170,110') + ',' + (0.04 + R() * 0.08) + ')'; x.beginPath(); x.ellipse(R() * W, GY + 4 + R() * (H - GY), 6 + R() * 30, 1 + R() * 5, 0, 0, TAU); x.fill(); }
    for (let i = 0; i < 90; i++) { const px = R() * W, py = GY + 6 + R() * (H - GY - 10), s = 4 + R() * 12; const sg = x.createLinearGradient(px - s, py - s, px + s, py + s); sg.addColorStop(0, '#6a6252'); sg.addColorStop(1, '#2b261c'); x.fillStyle = sg; x.beginPath(); x.ellipse(px, py, s, s * 0.45, 0, 0, TAU); x.fill(); }
    x.strokeStyle = '#122a14'; x.lineWidth = 2; for (let i = 0; i < 360; i++) { const px = R() * W, h = 6 + R() * 16; x.strokeStyle = R() < 0.5 ? '#1d4a1e' : '#12331a'; x.beginPath(); x.moveTo(px, GY + 2); x.quadraticCurveTo(px + (R() - 0.5) * 8, GY - h * 0.6, px + (R() - 0.5) * 14, GY - h); x.stroke(); }
    g = x.createLinearGradient(0, GY - 2, 0, GY + 22); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, GY - 2, W, 24);
    // vignette
    g = x.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 620); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 36; i++) flies.push({ x: R() * W, y: 200 + R() * 270, ph: R() * 6, sp: 0.2 + R() * 0.5 });
    return c;
  }
  function drawBg(c) {
    bg = bg || makeBg(); c.drawImage(bg, 0, 0);
    const fg = c.createLinearGradient(0, GY - 70, 0, GY + 10); const o = (S.time * 12) % W; c.save(); c.globalAlpha = 0.16; c.fillStyle = Fx.soft(170, 210, 200, 128, [[0, 0.8], [1, 0]]) && 'rgba(170,210,200,.5)'; for (let i = -1; i < 3; i++) { c.beginPath(); c.ellipse(i * 560 + o, GY - 6, 380, 34, 0, 0, TAU); c.fill(); } c.restore();
    c.save(); c.globalCompositeOperation = 'lighter'; flies.forEach((f) => { const a = 0.35 + 0.65 * Math.abs(Math.sin(S.time * f.sp * 3 + f.ph)); c.globalAlpha = a * 0.8; const x = f.x + Math.sin(S.time * f.sp + f.ph) * 30, y = f.y + Math.cos(S.time * f.sp * 1.3 + f.ph) * 18; c.drawImage(Fx.soft(220, 255, 140, 32, [[0, 1], [0.4, 0.4], [1, 0]]), x - 8, y - 8, 16, 16); }); c.restore();
  }

  /* ---------- fighters ---------- */
  function body(c, s, alpha, tint) { const p = s.p; c.save(); c.beginPath(); c.rect(0, 0, W, GY + 3); c.clip(); c.translate(s.x + p.dx * s.face, GY - s.h + p.dy + p.sink * DH * 0.95); c.rotate(p.rot * Math.PI / 180 * s.face); c.scale(p.sx * s.face, p.sy); c.globalAlpha = clamp(p.a * alpha, 0, 1); c.drawImage(tint || imgs[s.id], -DW / 2, -DH, DW, DH); c.restore(); }
  function drawFighter(c, f) {
    if (f.hidden) return; const p = Eng.poseOf(f), s = { id: f.id, x: f.x, h: f.h, face: f.face, p };
    c.save(); c.globalAlpha = 0.4 * (1 - Math.min(1, f.h / 340)) * (1 - p.sink * 0.8) * p.a; const sg = c.createRadialGradient(f.x, GY + 3, 4, f.x, GY + 3, 76 * (1 - f.h / 800)); sg.addColorStop(0, 'rgba(0,0,0,.9)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sg; c.save(); c.translate(0, GY + 3); c.scale(1, 0.18); c.translate(0, -(GY + 3)); c.beginPath(); c.arc(f.x, GY + 3, 76 * (1 - f.h / 800), 0, TAU); c.fill(); c.restore(); c.restore();
    if (f.buffs.eclipse) { Fx.glow && 0; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.drawImage(Fx.soft(255, 200, 90, 96, [[0, 0.7], [0.5, 0.25], [1, 0]]), f.x - 150, GY - f.h - 320, 300, 340); c.restore(); }
    body(c, s, 1);
    if (f.flash > 0) body(c, s, (f.flash / 0.12) * 0.9, Eng.silhouette(f.id, '#ffffff'));
    if (f.st.burn) body(c, s, 0.25 + 0.15 * Math.sin(S.time * 18), Eng.silhouette(f.id, '#ff7a1a'));
    if (f.st.curse) body(c, s, 0.3, Eng.silhouette(f.id, '#9b4dff'));
    if (f.st.charm) body(c, s, 0.22, Eng.silhouette(f.id, '#ff7ab8'));
    if (f.st.blind) body(c, s, 0.3, Eng.silhouette(f.id, '#555566'));
    if (f.armor > 0) { c.save(); c.globalCompositeOperation = 'lighter'; body(c, s, 0.22 + 0.1 * Math.sin(S.time * 10), Eng.silhouette(f.id, '#b98a50')); c.restore(); }
    if (f.bk) { c.save(); const cx0 = f.x + f.face * 40, g = c.createRadialGradient(cx0, GY - f.h - 150, 10, cx0, GY - f.h - 150, 120); g.addColorStop(0, 'rgba(150,210,255,.0)'); g.addColorStop(0.72, 'rgba(150,210,255,' + (f.bh < 0.15 ? 0.7 : 0.42) + ')'); g.addColorStop(1, 'rgba(150,210,255,0)'); c.fillStyle = g; c.globalCompositeOperation = 'lighter'; c.fillRect(cx0 - 125, GY - f.h - 150 - 125, 250, 250); c.restore(); }
    if (f.st.root) { for (let i = -2; i <= 2; i++) Fx.vine(c, f.x + i * 22, GY + 3, f.x + i * 14 + Math.sin(S.time * 2 + i) * 4, GY - 80 - Math.abs(i) * 14, 8, 8, S.time, true); }
    if (f.st.dizzy) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { const a = S.time * 5 + i * 2.1, x = f.x + Math.cos(a) * 42, y = GY - f.h - DH - 14 + Math.sin(a) * 9; c.drawImage(Fx.soft(255, 220, 90, 48, [[0, 1], [0.4, 0.5], [1, 0]]), x - 16, y - 16, 32, 32); } c.restore(); }
  }

  /* ---------- skill objects ---------- */
  const CLEAR = null;
  function drawWorldBelow(c) {
    S.beams.forEach((b) => { const u = b.t / b.max, a = Math.min(1, u * 8) * (1 - Math.max(0, u - 0.8) / 0.2), g = c.createLinearGradient(b.x - 70, 0, b.x + 70, 0); g.addColorStop(0, 'rgba(255,224,120,0)'); g.addColorStop(0.5, 'rgba(255,240,170,' + 0.55 * a + ')'); g.addColorStop(1, 'rgba(255,224,120,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(b.x - 70, 0, 140, GY); c.restore(); });
  }
  function drawBat(c, x, y, sz, flap) { c.save(); c.translate(x, y); c.scale(sz, sz); const w = Math.sin(flap) * 0.9; c.fillStyle = '#12060c'; c.beginPath(); c.ellipse(0, 0, 7, 10, 0, 0, TAU); c.fill(); for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(4, -2); c.bezierCurveTo(14, -16 - w * 10, 28, -14 - w * 14, 34, 2 + w * 8); c.bezierCurveTo(28, 2, 24, 8, 20, 4); c.bezierCurveTo(16, 10, 12, 8, 8, 8); c.closePath(); c.fill(); c.restore(); } c.fillStyle = '#ff3355'; c.beginPath(); c.arc(-3, -5, 1.6, 0, TAU); c.arc(3, -5, 1.6, 0, TAU); c.fill(); c.restore(); }
  function drawWorldAbove(c) {
    S.walls.forEach((w) => { const u = w.t / w.max, grow = Math.min(1, w.t / 0.35), fade = 1 - Math.max(0, u - 0.82) / 0.18; c.save(); c.globalAlpha = fade; for (let k = -1; k <= 1; k++) { const bx = w.x + k * 32, h = 240 * grow; Fx.vine(c, bx, GY + 3, bx + Math.sin(S.time * 2 + k) * 8, GY - h, 10, 11, S.time + k, true); for (let i = 1; i <= 4; i++) { const fy = GY - h * (i / 4.2), fx = bx + Math.sin(S.time * 2 + k + i) * 6 * (i / 4); if (grow > i / 4.5) Fx.flower(c, fx + (i % 2 ? 12 : -12), fy, 15 + (i === 4 ? 6 : 0), i + k, null); } } c.restore(); });
    S.groves.forEach((g) => { const fade = 1 - Math.max(0, g.t - (g.max - 0.5)) / 0.5; c.save(); c.globalAlpha = fade; g.v.forEach((v, i) => { const k = clamp((g.t - v.delay) / 0.55, 0, 1), e = 1 - Math.pow(1 - k, 3), h = v.h * e; if (h < 4) return; Fx.vine(c, v.x, GY + 4, v.x + Math.sin(S.time * 1.6 + v.ph) * v.sway, GY - h, v.sway, 16, S.time + v.ph, true);
      for (let j = 1; j <= 3; j++) if (e > j / 3.4) Fx.flower(c, v.x + Math.sin(S.time * 1.6 + v.ph) * v.sway * (j / 3) + (j % 2 ? 14 : -14), GY - h * (j / 3.4), 14 + j * 2, v.ph + j, null);
      if (v.tip && e > 0.95) { const tx = v.x + Math.sin(S.time * 1.6 + v.ph) * v.sway; c.save(); c.globalCompositeOperation = 'lighter'; c.drawImage(Fx.soft(200, 255, 170, 96, [[0, 0.8], [1, 0]]), tx - 60, GY - h - 60, 120, 120); c.restore(); Fx.flower(c, tx, GY - h, 30, S.time * 0.4 + v.ph, null); } }); c.restore(); });
    S.herds.forEach((h) => { const u = Math.min(1, h.t / h.dur), a = 1 - Math.max(0, h.t - h.dur) / 0.2; for (let i = h.n - 1; i >= 0; i--) { const x = (h.dir > 0 ? -220 : W + 220) + h.dir * ((W + 440) * u - i * 150), bob = -Math.abs(Math.sin(h.t * 16 + i * 1.7)) * 34, s = { id: 'tikbalang', x, h: 0, face: h.dir, p: Object.assign({}, Motion.D, { dy: bob, rot: 8, dx: 20 }) }; if (x < -150 || x > W + 150) continue;
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 * a; c.drawImage(Fx.soft(170, 100, 255, 96, [[0, 0.7], [1, 0]]), x - 170, GY - 330, 340, 380); c.restore(); body(c, s, 0.78 * a); body(c, s, 0.55 * a, Eng.silhouette('tikbalang', '#8a4dff')); } });
    S.bats.forEach((b) => { const a = 1 - Math.max(0, b.t - b.dur) / 0.2; c.save(); c.globalAlpha = a; b.bats.forEach((bt) => { const k = clamp(b.t / b.dur - bt.off * 0.35, 0, 1), x = (b.dir > 0 ? -90 : W + 90) + b.dir * (W + 180) * k, y = bt.y + Math.sin(b.t * 3 + bt.ph) * bt.amp; if (k > 0) drawBat(c, x, y, bt.sz * b.dir, b.t * bt.fl + bt.ph); }); c.restore(); });
    S.tides.forEach((w) => { const a = 1 - clamp((Math.abs(w.x - 480) - 700) / 200, 0, 1); Fx.drawWave(c, w.x, w.dir, w.h, w.len, S.time * 2, a); });
    S.whirls.forEach((w) => { Fx.drawWhirl(c, w.t0.x, GY - 6, S.time * 3, w.t / w.max); });
    S.projs.forEach((p) => { c.save(); c.translate(p.x, p.y);
      if (p.shape === 'fire') { c.restore(); Fx.fireball(c, p.x, p.y, p.r, S.time, false); return; }
      if (p.shape === 'arcane') { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { c.globalAlpha = 0.85 - i * 0.18; c.strokeStyle = i % 2 ? '#e1c2ff' : '#a45cff'; c.lineWidth = 7 - i; c.shadowColor = '#b46bff'; c.shadowBlur = 18; c.beginPath(); c.ellipse(-i * 22, 0, p.r - i * 6, (p.r - i * 6) * (0.75 + 0.2 * Math.sin(S.time * 14 + i)), 0, 0, TAU); c.stroke(); } c.drawImage(Fx.soft(190, 120, 255, 96, [[0, 0.9], [1, 0]]), -p.r * 1.5, -p.r * 1.5, p.r * 3, p.r * 3); }
      else if (p.shape === 'seed') { c.globalCompositeOperation = 'lighter'; c.drawImage(Fx.soft(200, 255, 160, 64, [[0, 1], [1, 0]]), -30, -30, 60, 60); c.globalCompositeOperation = 'source-over'; c.rotate(p.t * 8); const g = c.createRadialGradient(-3, -4, 1, 0, 0, 14); g.addColorStop(0, '#fff'); g.addColorStop(1, '#bfe9a0'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 9, 14, 0, 0, TAU); c.fill(); }
      else if (p.shape === 'coin') { c.globalCompositeOperation = 'lighter'; c.drawImage(Fx.soft(255, 210, 90, 64, [[0, 0.9], [1, 0]]), -34, -34, 68, 68); c.globalCompositeOperation = 'source-over'; const sx = Math.abs(Math.cos(p.t * 12)); const g = c.createRadialGradient(-4, -4, 1, 0, 0, 16); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#f2b922'); g.addColorStop(1, '#a8700c'); c.fillStyle = g; c.strokeStyle = '#7a4d08'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 3 + sx * 13, 16, 0, 0, TAU); c.fill(); c.stroke(); }
      c.restore(); });
  }

  Eng.render = (c) => {
    c.save(); if (S.shake > 0.3) c.translate((Math.random() - 0.5) * S.shake * 2, (Math.random() - 0.5) * S.shake * 2);
    drawBg(c); S.fxs.forEach((e) => { if (e.layer === 'back') { c.save(); e.draw(c, e.t / e.max); c.restore(); } }); drawWorldBelow(c); Fx.draw(c, 'back');
    S.ghosts.forEach((gh) => { const u = gh.t / gh.max; body(c, { id: gh.id, x: gh.x, h: gh.h, face: gh.face, p: gh.p }, 0.45 * (1 - u), Eng.silhouette(gh.id, gh.col)); });
    S.fighters.forEach((f) => drawFighter(c, f)); drawWorldAbove(c);
    S.fxs.forEach((e) => { if (e.layer !== 'back') { c.save(); e.draw(c, e.t / e.max); c.restore(); } }); Fx.draw(c, 'front');
    c.restore();
    S.overlays.forEach((o) => { const u = o.t / o.max, a = o.alpha * Math.min(1, u * 8) * (1 - Math.max(0, u - 0.8) / 0.2); c.fillStyle = o.color; c.globalAlpha = a; c.fillRect(0, 0, W, H); c.globalAlpha = 1; });
  };
})();
