/* engine.js - Halimaw Clash fight engine: fighters, hits, block / parry / dodge, super meter, projectiles and skill effects. */
(function (root) {
  const W = 960, H = 540, GY = 470, DW = 200, DH = 300, TAU = Math.PI * 2;
  const CH = window.CHARS, byId = {}; CH.forEach((c) => (byId[c.id] = c));
  const ACT = Motion.build(CH);
  const imgs = {}, silc = {};
  const CD = [1.2, 3, 5, 12], SLOT = { q: 0, w: 1, e: 2, r: 3 };
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const Eng = { W, H, GY, DW, DH, CH, byId, ACT, imgs, CD, onSfx: () => {} };
  const S = (Eng.S = { fighters: [], projs: [], fxs: [], overlays: [], texts: [], ghosts: [], walls: [], tides: [], herds: [], bats: [], groves: [], fires: [], whirls: [], beams: [], freeze: 0, shake: 0, time: 0, phase: 'idle', cine: null, banner: null, training: false, ts: 1, ghostT: 0 });
  const sfx = (t) => Eng.onSfx(t);

  function silhouette(id, color) {
    const k = id + color; if (silc[k]) return silc[k];
    const c = document.createElement('canvas'); c.width = 256; c.height = 384; const x = c.getContext('2d');
    x.drawImage(imgs[id], 0, 0, 256, 384); x.globalCompositeOperation = 'source-atop'; x.fillStyle = color; x.fillRect(0, 0, 256, 384); return (silc[k] = c);
  }
  Eng.silhouette = silhouette;

  /* ---------- fighters ---------- */
  Eng.makeFighter = (def, side) => ({ def, id: def.id, side, x: side ? 660 : 300, h: 0, vy: 0, vx: 0, face: side ? -1 : 1, hp: def.hp, maxhp: def.hp, mt: 0, gd: 100, cd: [0, 0, 0, 0], dcd: 0, dd: 0, inv: 0, stun: 0, bk: false, bh: 0, act: null, walkP: 0, moving: false, landT: 0, hurtT: 0, flash: 0, st: {}, buffs: {}, hidden: false, spinA: 0, spinT: 0, jw: 0, koT: 0, combo: 0, comboT: 0, chain: 0, chainT: 0, armor: 0, idleT: Math.random() * 6, burnT: 0, pull: null, trailT: 0, atkBuf: 0, human: true, ai: null, lvl: 0.5, dead: false, dodgeOk: false, lastDmg: 0, def_: def.defense, lean: 0 });
  const opp = (f) => S.fighters[1 - f.side];

  /* ---------- hit resolution: block, parry, dodge, armor, meter ---------- */
  function hit(a, b, o) {
    if (S.phase !== 'fight' && !S.training) return 'miss';
    if (b.hp <= 0 || b.hidden || b.koT > 0) return 'miss';
    if (b.inv > 0) { if (b.dd > 0 && !b.dodgeOk) { b.dodgeOk = true; b.mt = Math.min(100, b.mt + 6); G.text(b.x, GY - b.h - 300, 'DODGE!', '#7ad7ff', 30); Fx.glow(b.x, GY - b.h - 140, { size: 140, life: 0.3, col: [120, 210, 255], a: 0.7 }); sfx('dodge'); } return 'dodge'; }
    let d = o.dmg * (a.st.curse ? 0.8 : 1) * (a.buffs.eclipse ? 1.25 : 1) * (1 - b.def_ * 0.03);
    const ctr = b.act && b.stun <= 0 && !o.dot && !b.armor; if (ctr) d *= 1.25;
    if (b.armor > 0) d *= 0.6;
    if (a.comboT > 0 && !o.noscale) d *= Math.max(0.5, 1 - 0.06 * (a.combo || 0)); d = Math.round(d);
    const cx = b.x, cy = GY - b.h - 140;
    if (b.bk && b.h <= 0 && !o.unblock && !o.dot) {
      if (b.bh < 0.15) { a.stun = 0.5; a.act = null; a.vx = -a.face * 260; a.vy = 0; b.mt = Math.min(100, b.mt + 10); G.text(b.x, GY - 300, 'PARRY!', '#fff', 34); Fx.spark(b.x + b.face * 30, cy, { n: 18, speed: 520, col: [255, 255, 255] }); Fx.glow(b.x + b.face * 30, cy, { size: 170, life: 0.3, col: [255, 255, 255] }); G.shake(6); sfx('parry'); S.freeze = 0.1; return 'parry'; }
      b.gd -= (d / b.maxhp) * 100 * 1.6 + 2; b.mt = Math.min(100, b.mt + (d / b.maxhp) * 30); b.hp = Math.max(1, b.hp - Math.round(d * 0.2)); b.vx = a.face * 120;
      G.text(b.x, GY - 300, 'BLOCK', '#8fd3ff', 24); Fx.spark(b.x + b.face * 34, cy, { n: 8, speed: 300, col: [150, 210, 255] }); Fx.glow(b.x + b.face * 34, cy, { size: 90, life: 0.2, col: [150, 210, 255], a: 0.7 }); G.shake(2); sfx('block');
      if (b.gd <= 0) { b.gd = 0; b.bk = false; b.stun = 1.0; b.vy = 220; b.h = 1; G.text(b.x, GY - 330, 'GUARD BREAK', '#ff6b6b', 30); Fx.spark(b.x, cy, { n: 24, speed: 600, col: [255, 120, 120] }); sfx('break'); }
      return 'block';
    }
    b.hp = Math.max(0, b.hp - d); b.lastDmg = d;
    a.mt = Math.min(100, a.mt + (d / b.maxhp) * 110); b.mt = Math.min(100, b.mt + (d / b.maxhp) * 70);
    if (S.training) a.mt = Math.min(100, a.mt + (d / b.maxhp) * 200);
    if (a.comboT > 0) a.combo++; else a.combo = 1; a.comboT = 1.0;
    if (!o.dot) { b.hurtT = 0.3; b.flash = 0.12; if (b.armor <= 0) { b.stun = Math.max(b.stun, o.stun === undefined ? 0.28 : o.stun); if (b.act) { b.act = null; b.sink = 0; } b.vx = a.face * (o.kb || 100) * (1 - b.def_ * 0.03); if (o.launch) { b.vy = o.launch; b.h = Math.max(b.h, 1); } } else b.vx = a.face * (o.kb || 100) * 0.25; }
    if (o.status) { b.st[o.status[0]] = o.status[1]; if (o.status[0] === 'burn') b.burnT = 0.5; }
    if (!o.dot) {
      Fx.spark(cx, cy, { n: 10 + Math.min(18, d / 8), speed: 480, col: [255, 240, 200] }); Fx.glow(cx, cy, { size: 80 + d * 0.8, life: 0.22, col: [255, 235, 190], a: 0.85 });
      G.text(cx + rnd(-16, 16), GY - b.h - 310, String(d), d >= 80 ? '#ffd34d' : '#ffffff', d >= 80 ? 40 : 28);
      if (ctr) G.text(cx, GY - b.h - 340, 'COUNTER!', '#ff9a4d', 24);
      G.shake(o.shake || 3); S.freeze = Math.min(0.1, 0.025 + d / 2500); sfx(d >= 70 ? 'heavy' : 'hit');
    } else G.text(cx + rnd(-20, 20), GY - b.h - 300, String(d), '#ff9a4d', 20);
    return 'hit';
  }

  /* ---------- game API used by motion.js ---------- */
  const G = (Eng.G = {});
  G.target = opp; G.mid = (f) => GY - f.h - DH * 0.45;
  G.shake = (n) => { S.shake = Math.max(S.shake, n); };
  G.fx = (max, layer, draw, upd) => S.fxs.push({ t: 0, max, layer, draw, upd });
  G.overlay = (color, alpha, sec) => S.overlays.push({ color, alpha, t: 0, max: sec });
  G.text = (x, y, str, color, size) => S.texts.push({ x, y, str, color: color || '#fff', size: size || 28, t: 0, max: 0.95 });
  G.dustAt = (x, n) => Fx.dust(x, GY - 2, { n: n || 5, spread: 24 });
  G.shock = (x, y, r, col) => G.fx(0.55, 'back', (c, u) => Fx.drawShock(c, x, y > GY - 30 ? GY : y, r, u, col));
  G.heal = (f, n) => { f.hp = Math.min(f.maxhp, f.hp + n); G.text(f.x, GY - f.h - 320, '+' + n, '#7dff9a', 30); Fx.glow(f.x, GY - f.h - 140, { size: 160, life: 0.5, col: [140, 255, 160], a: 0.6 }); };
  G.status = (t, name, sec) => { t.st[name] = sec; if (name === 'burn') t.burnT = 0.5; };
  G.armor = (f, sec) => { f.armor = sec; };
  G.buff = (f, name, sec) => { f.buffs[name] = sec; };
  G.aura = (f, color, sec) => G.fx(sec, 'front', (c, u) => { const a = 0.4 * Math.min(1, u * 10) * (1 - Math.max(0, u - 0.85) / 0.15) * (0.8 + 0.2 * Math.sin(S.time * 12)); c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(f.x, GY - f.h - 150, 40, f.x, GY - f.h - 150, 190); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(f.x - 200, GY - f.h - 360, 400, 400); c.restore(); });
  G.trail = (f) => { f.trailT -= 1 / 60; if (f.trailT <= 0) { f.trailT = 0.035; S.ghosts.push({ id: f.id, x: f.x, h: f.h, face: f.face, p: Eng.poseOf(f), t: 0, max: 0.3, col: f.def.color }); } };
  G.tp = (f, x) => { Fx.glow(f.x, GY - f.h - 130, { size: 120, life: 0.3, col: [255, 255, 255] }); f.x = clamp(x, 60, 900); f.face = opp(f).x >= f.x ? 1 : -1; if (f.act) f.act.x0 = f.x; };
  G.pull = (t, toX, sec) => { t.pull = { from: t.x, to: toX, t: 0, dur: sec }; };
  G.spin = (t, sec) => { t.spinT = sec; };
  G.swallow = (t) => { t.hidden = true; Fx.glow(t.x, GY - 150, { size: 200, life: 0.4, col: [255, 233, 160] }); };
  G.spit = (t, kb) => { t.hidden = false; t.vx = kb; t.vy = 520; t.h = 2; t.hurtT = 0.4; t.flash = 0.12; G.shake(12); Fx.spark(t.x, GY - 150, { n: 24, speed: 560, col: [255, 233, 160] }); };
  G.slash = (x, y, face, size, col) => G.fx(0.22, 'front', (c, u) => Fx.drawSlash(c, x, y, face, size, u, col));
  G.strike = (f, o) => {
    const t = opp(f), dx = (t.x - f.x) * f.face; let reach = o.reach; if (f.st.blind && reach < 9000) reach *= 0.6;
    const hitOk = (reach > 9000 || (dx > -30 && dx <= reach)) && (reach > 9000 || Math.abs(t.h - f.h) < 230);
    if (o.slash !== false) G.slash(f.x + f.face * (Math.min(reach, 260) * 0.5 + 30), GY - f.h - 150, f.face, Math.min(reach, 260) * 0.55, o.color);
    if (!hitOk) return false; return hit(f, t, o) === 'hit';
  };
  G.proj = (o) => S.projs.push(Object.assign({ vy: 0, grav: 0, r: 20, t: 0, life: 2, grow: 0, shape: 'orb', color: '#fff', dmg: 20, kb: 60, spin: 0 }, o));

  G.wall = (f, x, sec) => S.walls.push({ owner: f, x, t: 0, max: sec });
  G.tide = (f, o) => S.tides.push({ owner: f, dir: f.face, x: o.from, h: o.h, len: o.len, speed: o.speed, dmg: o.dmg, t: 0, hit: false, sup: !!o.super });
  G.herd = (f, o) => S.herds.push({ owner: f, n: o.n, dir: f.face, t: 0, dur: o.dur, color: o.color });
  G.bats = (f, o) => { const bats = []; for (let i = 0; i < o.n; i++) bats.push({ y: rnd(80, 420), off: rnd(0, 1), amp: rnd(10, 60), ph: rnd(0, 6), sz: rnd(0.7, 1.5), fl: rnd(14, 22) }); S.bats.push({ owner: f, dir: f.face, t: 0, dur: o.dur, bats }); };
  G.grove = (f, sec) => { const v = []; for (let i = 0; i < 11; i++) v.push({ x: 40 + i * 88 + rnd(-20, 20), h: rnd(220, 380), delay: rnd(0, 0.35), sway: rnd(8, 22), ph: rnd(0, 6), tip: Math.random() < 0.8 }); S.groves.push({ owner: f, t: 0, max: sec, v }); };
  G.beam = (x, col, sec) => S.beams.push({ x, col, t: 0, max: sec });
  G.fires = (x, sec, owner) => S.fires.push({ x, t: 0, max: sec, owner, tick: 0 });
  G.whirl = (t, sec) => S.whirls.push({ t0: t, t: 0, max: sec });
  G.moon = (sec) => G.fx(sec, 'back', (c, u) => { const a = Math.min(1, u * 5) * (1 - Math.max(0, u - 0.85) / 0.15), y = 330 - Math.min(1, u * 2.5) * 210, cx = 480; c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(cx, y, 40, cx, y, 330); g.addColorStop(0, 'rgba(255,214,120,.55)'); g.addColorStop(0.4, 'rgba(255,150,60,.18)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(cx - 340, y - 340, 680, 680);
    for (let i = 0; i < 24; i++) { const an = (i / 24) * TAU + u; c.strokeStyle = 'rgba(255,225,150,' + (0.12 + 0.1 * Math.sin(i * 3 + S.time * 4)) + ')'; c.lineWidth = 3 + (i % 3) * 2; c.beginPath(); c.moveTo(cx + Math.cos(an) * 84, y + Math.sin(an) * 84); c.lineTo(cx + Math.cos(an) * (150 + (i % 4) * 30), y + Math.sin(an) * (150 + (i % 4) * 30)); c.stroke(); }
    c.globalCompositeOperation = 'source-over'; const mg = c.createRadialGradient(cx - 18, y - 18, 10, cx, y, 78); mg.addColorStop(0, '#fff3c8'); mg.addColorStop(1, '#e9b45a'); c.fillStyle = mg; c.beginPath(); c.arc(cx, y, 76, 0, TAU); c.fill();
    c.fillStyle = '#04030c'; c.beginPath(); c.arc(cx + 56 - u * 56, y + 4, 74, 0, TAU); c.fill(); c.restore(); });
  G.lightning = (sec) => { let next = 0; G.fx(sec, 'front', (c, u) => { const L = S._bolt; if (L && L.t < 0.25) { c.save(); c.strokeStyle = 'rgba(230,240,255,' + (1 - L.t * 4) + ')'; c.shadowColor = '#9fc8ff'; c.shadowBlur = 24; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); L.p.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); c.restore(); } },
    (dt, u) => { next -= dt; if (S._bolt) S._bolt.t += dt; if (next <= 0) { next = rnd(0.3, 0.7); let x = rnd(120, 840), y = 0; const p = [[x, y]]; while (y < GY) { y += rnd(30, 60); x += rnd(-40, 40); p.push([x, Math.min(y, GY)]); } S._bolt = { p, t: 0 }; G.overlay('#cfe4ff', 0.28, 0.12); G.shake(4); } }); };
  G.treeSwing = (f, o) => { const base = [f.x + f.face * o.x, GY - f.h - o.y]; G.fx(o.dur + 0.25, 'front', (c, u) => { const k = Math.min(1, u * (o.dur + 0.25) / o.dur), e = k * k * (3 - 2 * k);
      for (let i = 4; i >= 0; i--) { const kk = Math.max(0, k - i * 0.06), ee = kk * kk * (3 - 2 * kk), ang = (o.from + (o.to - o.from) * ee) * f.face; c.save(); c.translate(base[0], base[1]); c.rotate(ang); c.globalAlpha = i === 0 ? 1 - Math.max(0, u - 0.8) / 0.2 : 0.16 * (1 - i / 5); Fx.drawTree(c, o.height); c.restore(); } }); };
  G.treeFall = (f, o) => { const t = opp(f), H0 = o.height, bx = t.x - f.face * H0 * 0.74; G.fx(o.dur + 0.9, 'front', (c, u) => { const k = Math.min(1, (u * (o.dur + 0.9)) / o.dur), e = k * k * k, ang = (-0.2 + 1.72 * e) * f.face; c.save(); c.translate(bx, GY + 4); c.rotate(ang);
      if (k < 1) { c.globalAlpha = 0.25; c.translate(0, 0); } c.globalAlpha = Math.min(1, u * 9) * (1 - Math.max(0, (u - 0.8) / 0.2)); Fx.drawTree(c, H0); c.restore(); if (k > 0.5 && k < 1 && Math.random() < 0.7) Fx.leaf(bx + f.face * H0 * Math.sin(ang) * f.face * 0.9, GY - H0 * Math.cos(ang) * 0.6, { n: 1, spread: 30, speed: 120 }); }); };
  G.fireOrb = (f, o) => { const t = opp(f); G.fx(o.dur + 0.1, 'front', (c, u) => { const k = Math.min(1, u * (o.dur + 0.1) / o.dur), x = t.x + (1 - k) * f.face * -80, y = -140 + k * (GY - 150 + 140), r = 70 + k * 70; Fx.fireball(c, x, y, r, S.time, false); Fx.fireTrail(x, y - r * 0.4, r * 0.8, false, 0); Fx.fireTrail(x, y - r * 0.2, r * 0.7, true, 0); }); };


  G.dragon = (f, o) => { const t = opp(f), dir = f.face; G.fx(o.dur, 'front', (c, u) => {
      const head = (k) => { const e = k < 0.5 ? k * 2 : 1 - (k - 0.5) * 2, ee = e * e * (3 - 2 * e); return [480 + (t.x - 480) * ee * 0.9 + dir * (1 - ee) * 160, 70 + ee * (GY - 190)]; };
      const fade = Math.min(1, u * 8) * (1 - Math.max(0, u - 0.88) / 0.12), N = 34; c.save(); c.globalAlpha = fade; const pts = [];
      for (let i = 0; i < N; i++) { const k = clamp(u - i * 0.012, 0, 1), p = head(k); pts.push([p[0] + Math.sin(S.time * 7 - i * 0.55) * 22 * (i / N), p[1] + Math.cos(S.time * 5 - i * 0.5) * 16 * (i / N)]); }
      for (let i = N - 1; i >= 0; i--) { const w = (1 - i / N * 0.8) * 46 * (o.scale / 3.4), p = pts[i], g = c.createRadialGradient(p[0] - w * 0.3, p[1] - w * 0.3, 2, p[0], p[1], w); g.addColorStop(0, i % 2 ? '#ffe9a0' : '#ffd25a'); g.addColorStop(0.65, '#c98a1c'); g.addColorStop(1, '#5a3508'); c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1], w, 0, TAU); c.fill(); c.strokeStyle = 'rgba(70,35,0,.5)'; c.lineWidth = 2; c.stroke(); if (i % 3 === 0) { c.fillStyle = '#ff5a2a'; c.beginPath(); c.moveTo(p[0] - 6, p[1] - w); c.lineTo(p[0], p[1] - w - 16); c.lineTo(p[0] + 6, p[1] - w); c.fill(); } }
      const h = pts[0], a = Math.atan2(pts[0][1] - pts[3][1], pts[0][0] - pts[3][0]); c.translate(h[0], h[1]); c.rotate(a); const hs = 62 * (o.scale / 3.4); let g = c.createLinearGradient(0, -hs, 0, hs); g.addColorStop(0, '#ffe9a0'); g.addColorStop(1, '#b9791a'); c.fillStyle = g; c.beginPath(); c.moveTo(-hs * 0.4, -hs * 0.7); c.quadraticCurveTo(hs * 1.5, -hs * 0.6, hs * 1.7, 0); c.quadraticCurveTo(hs * 1.4, hs * 0.7, -hs * 0.3, hs * 0.8); c.closePath(); c.fill(); c.strokeStyle = '#5a3508'; c.lineWidth = 3; c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(hs * 0.55, -hs * 0.25, hs * 0.16, hs * 0.1, 0, 0, TAU); c.fill(); c.fillStyle = '#c4161c'; c.beginPath(); c.arc(hs * 0.6, -hs * 0.25, hs * 0.07, 0, TAU); c.fill();
      c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(hs * (0.9 + i * 0.16), hs * 0.05); c.lineTo(hs * (0.96 + i * 0.16), hs * 0.3); c.lineTo(hs * (1.02 + i * 0.16), hs * 0.05); c.fill(); }
      c.strokeStyle = '#ffcf5a'; c.lineWidth = 4; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(hs * 1.5, sg * hs * 0.1); c.quadraticCurveTo(hs * 2.1, sg * hs * 0.5 + Math.sin(S.time * 6) * 8, hs * 2.4, sg * hs * 0.3); c.stroke(); }
      c.restore(); const hp = head(u); if (Math.random() < 0.7) Fx.glow(hp[0], hp[1], { size: 110, life: 0.25, col: [255, 214, 120], a: 0.5 }); }); };

  /* ---------- pose: moved here so the renderer, trail ghosts and the engine all agree ---------- */
  Eng.poseOf = (f) => {
    const D = Motion.D; let p;
    if (f.act) { const a = f.act, t = Math.min(1, a.t); p = a.def.pose ? Object.assign({}, D, a.def.pose(t, f)) : Object.assign({}, Motion.kf(a.def.frames, t)); }
    else if (f.koT > 0 || f.dead) { const u = Math.min(1, f.koT > 0 ? (1.6 - f.koT) / 0.45 : 1); p = Object.assign({}, D, { rot: -82 * u, dy: 34 * u, dx: -44 * u }); }
    else if (f.hurtT > 0) { const u = f.hurtT / 0.3; p = Object.assign({}, D, { dx: -18 * u, rot: -10 * u, sx: 1 - 0.05 * u, sy: 1 + 0.04 * u }); }
    else if (f.dd > 0) p = Object.assign({}, D, { rot: 18, sx: 1.12, sy: 0.88, dx: 10, a: 0.65 });
    else if (f.bk) p = Object.assign({}, D, { sx: 1.06, sy: 0.9, dx: -14, rot: -4 });
    else if (f.jw > 0) p = Object.assign({}, D, { sx: 1.15, sy: 0.8 });
    else if (f.h > 0) p = Object.assign({}, D, { sy: 1 + Math.min(0.14, Math.abs(f.vy) / 7000), sx: 1 - Math.min(0.08, Math.abs(f.vy) / 12000), rot: (f.lean || 0) * 6 });
    else if (f.landT > 0) { const u = f.landT / 0.16; p = Object.assign({}, D, { sx: 1 + 0.18 * u, sy: 1 - 0.18 * u }); }
    else if (f.moving) p = Object.assign({}, D, { dy: -Math.abs(Math.sin(f.walkP)) * 9, rot: Math.sin(f.walkP) * 3, sx: 1 + Math.sin(f.walkP * 2) * 0.015, sy: 1 - Math.sin(f.walkP * 2) * 0.02 });
    else { const b = Math.sin(f.idleT * 3); p = Object.assign({}, D, { sy: 1 + b * 0.014, sx: 1 - b * 0.008 }); }
    if (f.st.dizzy) p.rot += Math.sin(S.time * 9) * 6; if (f.st.charm) p.rot += Math.sin(S.time * 7) * 4; if (f.spinT > 0) p.rot += f.spinA; return p;
  };

  /* ---------- actions ---------- */
  function startAct(f, slot) {
    const def = ACT[f.id][slot]; if (!def) return false;
    f.act = { def, t: 0, x0: f.x, i: 0, slot }; f.moving = false; f.bk = false; f.bh = 0;
    if (def.super) sfx('super'); else if (slot[0] !== 'a') sfx('skill');
    return true;
  }
  Eng.startAct = startAct;
  function updAct(f, o, dt) {
    const a = f.act, d = a.def; a.t += dt / d.dur; const t = Math.min(1, a.t);
    if (d.move) { let nx = a.x0 + f.face * Motion.mv(d.move, t); if (!d.pass && f.h < 80 && o.h < 80 && !o.hidden) { const side = f.x >= o.x ? 1 : -1; if ((nx - o.x) * side < 62) nx = o.x + side * 62; } f.x = clamp(nx, 40, 920); }
    if (d.tick) d.tick(G, f, t, dt);
    while (f.act && d.ev && a.i < d.ev.length && t >= d.ev[a.i].t) { const e = d.ev[a.i++]; e.fn(G, f); }
    if (f.act && a.t >= 1) { f.act = null; f.chainT = a.slot[0] === 'a' ? 0.6 : 0; if (a.slot[0] === 'a') f.chain = +a.slot[1]; f.hidden = false; }
  }

  /* ---------- per-fighter update ---------- */
  function updFighter(f, o, I, dt) {
    f.def_ = f.def.defense; f.idleT += dt;
    ['stun', 'inv', 'dcd', 'dd', 'landT', 'hurtT', 'flash', 'comboT', 'chainT', 'armor', 'atkBuf'].forEach((k) => { if (f[k] > 0) f[k] -= dt; });
    for (let i = 0; i < 4; i++) f.cd[i] = Math.max(0, f.cd[i] - dt * (S.training ? 5 : 1));
    for (const k in f.st) { f.st[k] -= dt; if (f.st[k] <= 0) delete f.st[k]; } for (const k in f.buffs) { f.buffs[k] -= dt; if (f.buffs[k] <= 0) delete f.buffs[k]; }
    if (f.dd <= 0) f.dodgeOk = false;
    if (f.spinT > 0) { f.spinT -= dt; f.spinA += 1440 * dt * f.face; if (f.spinT <= 0) { f.spinA = 0; f.spinT = 0; } }
    if (f.comboT <= 0) f.combo = 0;
    // physics
    if (f.h > 0 || f.vy > 0) { f.vy -= 2600 * dt; f.h += f.vy * dt; if (f.h <= 0) { f.h = 0; if (f.vy < -350) { f.landT = 0.16; G.dustAt(f.x, 4); } f.vy = 0; } }
    f.x = clamp(f.x + f.vx * dt, 40, 920); f.vx *= Math.pow(f.dd > 0 ? 0.25 : 0.03, dt);
    if (f.pull) { const p = f.pull; p.t += dt; f.x = p.from + (p.to - p.from) * Math.min(1, p.t / p.dur); if (p.t >= p.dur) f.pull = null; }
    // status effects
    if (f.st.burn) { f.burnT -= dt; Fx.fire(f.x + rnd(-36, 36), GY - f.h - rnd(30, 250), { n: 1, size: 24, life: 0.6, rise: 1.2 }); if (f.burnT <= 0) { f.burnT = 0.5; hit(S.fighters[1 - f.side], f, { dmg: Math.max(8, f.maxhp * 0.012), dot: true, noscale: true }); } }
    if (f.st.curse && Math.random() < dt * 5) Fx.smoke(f.x + rnd(-30, 30), GY - f.h - rnd(40, 260), { n: 1, size: 14, col: 'rgb(130,60,200)', life: 0.8, a: 0.4 });
    if (f.st.blind && Math.random() < dt * 6) Fx.smoke(f.x + rnd(-30, 30), GY - f.h - 250, { n: 1, size: 20, col: 'rgb(210,210,210)', life: 0.9, a: 0.5 });
    if (f.st.charm && Math.random() < dt * 4) Fx.heart(f.x + rnd(-20, 20), GY - f.h - 300);
    if (f.koT > 0) { f.koT -= dt; return; }
    if (f.hp <= 0) return;
    let mv = I.mv; if (f.st.dizzy) mv = -mv; if (f.st.root) mv = 0; if (f.st.charm) { mv = Math.abs(o.x - f.x) > 90 ? Math.sign(o.x - f.x) : 0; }
    const grounded = f.h <= 0 && f.vy <= 0, busy = f.hidden || (S.cine != null);
    f.moving = false; f.lean = mv;
    if (f.atkBuf <= 0 && I.atk) f.atkBuf = 0.28;
    if (f.stun > 0) { f.bk = false; f.bh = 0; if (f.gd < 100) f.gd = Math.min(100, f.gd + 12 * dt); return; }
    if (f.act) { updAct(f, o, dt); return; }
    if (f.dd > 0) return; if (busy) return;
    if (!f.dead) f.face = o.x >= f.x ? 1 : -1;
    f.bk = grounded && I.block && f.gd > 0; f.bh = f.bk ? f.bh + dt : 0; if (f.bk) mv = 0; else if (f.gd < 100) f.gd = Math.min(100, f.gd + 18 * dt);
    if (I.dodge && f.dcd <= 0 && grounded && f.jw <= 0) { f.dcd = 0.9; f.dd = 0.25; f.inv = 0.3; f.vx = (mv || -f.face) * 640; f.bk = false; G.dustAt(f.x, 5); sfx('dodge'); return; }
    if (f.jw > 0) { f.jw -= dt; if (f.jw <= 0) { f.vy = 900; f.h = 1; } return; }
    if (I.jump && grounded && !f.bk && !f.st.root) { f.jw = 0.09; G.dustAt(f.x, 4); return; }
    if (!f.bk) {
      const sk = I.skill;
      if (sk === 'x' && f.mt >= 100 && grounded) { f.mt = 0; S.cine = { t: 0, max: 1.05, f, name: ACT[f.id].x.super, color: f.def.color }; sfx('cine'); return; }
      if (sk && SLOT[sk] !== undefined && f.cd[SLOT[sk]] <= 0 && (grounded || sk === 'q')) { f.cd[SLOT[sk]] = CD[SLOT[sk]]; startAct(f, sk); return; }
      if (f.atkBuf > 0) { f.atkBuf = 0; const n = f.chainT > 0 ? (f.chain % 3) + 1 : 1; startAct(f, 'a' + n); return; }
    }
    if (mv && !f.bk) { const sp = (150 + f.def.speed * 28) * (f.st.curse ? 0.6 : 1) * (grounded ? 1 : 0.85); f.x = clamp(f.x + mv * sp * dt, 40, 920); f.moving = grounded; f.walkP += dt * (8 + f.def.speed); if (grounded && Math.random() < dt * 3) G.dustAt(f.x - mv * 20, 1); }
  }

  /* ---------- world update ---------- */
  function updWorld(dt) {
    S.fxs = S.fxs.filter((e) => { e.t += dt; if (e.upd) e.upd(dt, e.t / e.max); return e.t < e.max; });
    S.texts = S.texts.filter((e) => { e.t += dt; e.y -= 38 * dt; return e.t < e.max; });
    S.ghosts = S.ghosts.filter((e) => ((e.t += dt) < e.max));
    S.beams = S.beams.filter((e) => ((e.t += dt) < e.max));
    S.walls = S.walls.filter((w) => { w.t += dt; return w.t < w.max; });
    S.herds = S.herds.filter((h) => { h.t += dt; return h.t < h.dur + 0.2; });
    S.bats = S.bats.filter((b) => { b.t += dt; return b.t < b.dur + 0.2; });
    S.groves = S.groves.filter((g) => { g.t += dt; return g.t < g.max; });
    S.whirls = S.whirls.filter((w) => { w.t += dt; return w.t < w.max; });
    S.fires = S.fires.filter((fr) => { fr.t += dt; Fx.fire(fr.x + rnd(-110, 110), GY - 2, { n: 1, size: 34, life: 0.8, rise: 1.4, blue: Math.random() < 0.2 }); if (Math.random() < 0.3) Fx.ember(fr.x + rnd(-100, 100), GY - 10, { n: 1, speed: 100 }); if (Math.random() < 0.15) Fx.smoke(fr.x + rnd(-90, 90), GY - 40, { n: 1, size: 30, col: 'rgb(40,36,36)', life: 1.4, a: 0.35 });
      fr.tick -= dt; if (fr.tick <= 0) { fr.tick = 0.5; const t = opp(fr.owner); if (Math.abs(t.x - fr.x) < 110 && t.h < 40) hit(fr.owner, t, { dmg: 12, dot: true, noscale: true, status: ['burn', 1.2] }); } return fr.t < fr.max; });
    // herd + bats are timed sweeps; damage comes from the skill events
    S.herds.forEach((h) => { const u = Math.min(1, h.t / h.dur); for (let i = 0; i < h.n; i++) { const x = (h.dir > 0 ? -220 : W + 220) + h.dir * ((W + 440) * u - i * 150 * 1); if (Math.random() < 0.5 && x > -50 && x < W + 50) Fx.dust(x - h.dir * 40, GY - 2, { n: 1, spread: 10, size: 20, col: 'rgb(150,110,210)' }); } });
    // projectiles
    S.projs = S.projs.filter((p) => {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.r += p.grow * dt; const t = opp(p.owner);
      if (p.shape === 'fire') Fx.fireTrail(p.x, p.y, p.r, false, p.vx); else if (p.shape === 'smoke') Fx.smoke(p.x + rnd(-p.r * 0.5, p.r * 0.5), p.y + rnd(-p.r * 0.5, p.r * 0.5), { n: 1, size: p.r * 0.6, col: 'rgb(215,215,215)', life: 0.9, a: 0.5, vx: p.vx * 0.2 });
      else if (p.shape === 'arcane') { if (Math.random() < 0.6) Fx.glow(p.x - p.vx * 0.04, p.y + rnd(-20, 20), { size: 40, life: 0.3, col: [190, 120, 255], a: 0.6 }); if (Math.random() < 0.4) Fx.smoke(p.x, p.y, { n: 1, size: 18, col: 'rgb(120,60,190)', life: 0.6, a: 0.4 }); }
      else if (p.shape === 'coin') { Fx.spark(p.x, p.y, { n: 1, speed: 80, col: [255, 225, 120], g: 200 }); }
      for (const w of S.walls) if (w.owner !== p.owner && Math.abs(p.x - w.x) < 56 && w.t > 0.15) { Fx.petal(p.x, p.y, { n: 8, speed: 160 }); Fx.leaf(p.x, p.y, { n: 4 }); return false; }
      if (!p.noHit && !t.hidden && Math.abs(p.x - t.x) < p.r + 42 && Math.abs(p.y - (GY - t.h - 150)) < p.r + 140) {
        const r = hit(p.owner, t, p); if (r === 'dodge' && !p.pierce) { p.noHit = true; return true; }
        if (p.onHit) p.onHit(p); if (p.shape === 'smoke' && r === 'hit') { p.noHit = true; return true; } Fx.glow(p.x, p.y, { size: p.r * 3, life: 0.25, col: [255, 230, 190] }); return false; }
      if (p.grav && p.y >= GY && p.vy > 0) { if (p.onLand) p.onLand(p); return false; }
      return p.t < p.life && p.x > -100 && p.x < W + 100;
    });
    // tides (water waves)
    S.tides = S.tides.filter((w) => { w.t += dt; w.x += w.dir * w.speed * dt; const t = opp(w.owner);
      if (Math.random() < 0.9) Fx.waveSpray(w.x + w.dir * 10, w.dir, w.h * 0.6);
      if (!w.hit && !t.hidden && Math.abs(w.x - t.x) < 80 + (w.sup ? 20 : 0) && (w.sup || t.h < 120)) { w.hit = true; const r = hit(w.owner, t, { dmg: w.dmg, kb: w.sup ? 360 : 260, launch: w.sup ? 480 : 240, stun: w.sup ? 1.2 : 0.7, shake: w.sup ? 22 : 9, unblock: w.sup }); if (r === 'hit' || r === 'block') { Fx.splash(t.x, GY - 40, w.sup ? 2.4 : 1.3); if (w.sup) G.overlay('#cfeaff', 0.5, 0.25); } }
      return w.x > -700 && w.x < W + 700; });
    S.ghosts.forEach(() => {});
  }

  /* ---------- step ---------- */
  Eng.step = (dt, intents) => {
    S.time += dt; S.shake *= Math.pow(0.002, dt); Fx.update(dt);
    S.overlays = S.overlays.filter((e) => ((e.t += dt) < e.max));
    if (S.cine) { S.cine.t += dt; if (S.cine.t >= S.cine.max) { const f = S.cine.f; S.cine = null; f.inv = Math.max(f.inv, 0.4); startAct(f, 'x'); G.overlay('#ffffff', 0.5, 0.3); G.shake(10); } return; }
    if (S.freeze > 0) { S.freeze -= dt; return; }
    const [a, b] = S.fighters; if (!a || !b) return;
    updFighter(a, b, intents[0], dt); updFighter(b, a, intents[1], dt);
    // keep fighters from stacking
    if (a.h < 90 && b.h < 90 && !a.hidden && !b.hidden && !(a.act && a.act.def.pass) && !(b.act && b.act.def.pass)) { const d = b.x - a.x, m = 54 - Math.abs(d); if (m > 0 && !(a.act && a.act.def.move) && !(b.act && b.act.def.move)) { const s = d >= 0 ? 1 : -1; a.x = clamp(a.x - s * m * 0.5, 40, 920); b.x = clamp(b.x + s * m * 0.5, 40, 920); } }
    updWorld(dt);
  };
  Eng.reset = () => { S.projs = []; S.fxs = []; S.overlays = []; S.texts = []; S.ghosts = []; S.walls = []; S.tides = []; S.herds = []; S.bats = []; S.groves = []; S.fires = []; S.whirls = []; S.beams = []; S.cine = null; S.freeze = 0; Fx.clear(); };
  root.Eng = Eng;
})(window);
