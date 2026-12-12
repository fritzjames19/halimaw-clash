/*
 * fx.js - realistic effects for Halimaw Clash.
 * Everything here is drawn with soft gradients, layered translucent shapes and additive light,
 * not flat circles or lines: flames with a white-hot core, billowing smoke, curling water with foam,
 * bark-textured trees, leaves, rock chunks and petals.
 */
(function (root) {
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function mulberry(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const mix = (a, b, u) => a + (b - a) * u;
  function ramp(keys, u) { // keys: [[u,[r,g,b]],...]
    for (let i = 0; i < keys.length - 1; i++) { const a = keys[i], b = keys[i + 1]; if (u <= b[0]) { const k = (u - a[0]) / (b[0] - a[0] || 1); return [mix(a[1][0], b[1][0], k), mix(a[1][1], b[1][1], k), mix(a[1][2], b[1][2], k)]; } }
    return keys[keys.length - 1][1];
  }

  /* ---------- cached soft sprites ---------- */
  const cache = {};
  function soft(r, g, b, size, stops) {
    const key = [r | 0, g | 0, b | 0, size, stops].join(); if (cache[key]) return cache[key];
    const c = mk(size, size), x = c.getContext('2d'), gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    (stops || [[0, 1], [0.35, 0.6], [0.7, 0.18], [1, 0]]).forEach(([p, a]) => gr.addColorStop(p, 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a + ')'));
    x.fillStyle = gr; x.fillRect(0, 0, size, size); return (cache[key] = c);
  }
  const FIRE = [[0, [255, 236, 170]], [0.15, [255, 205, 80]], [0.4, [255, 150, 40]], [0.72, [220, 60, 14]], [1, [70, 24, 12]]];
  const BLUE = [[0, [190, 230, 255]], [0.15, [110, 175, 255]], [0.4, [60, 130, 255]], [0.72, [30, 60, 210]], [1, [12, 20, 90]]];
  const fireSprites = { fire: [], blue: [] };
  function fireSprite(kind, u) { const arr = fireSprites[kind], i = clamp(Math.round(u * 23), 0, 23); if (!arr[i]) { const c = ramp(kind === 'blue' ? BLUE : FIRE, i / 23); arr[i] = soft(c[0], c[1], c[2], 64, [[0, 1], [0.25, 0.7], [0.6, 0.22], [1, 0]]); } return arr[i]; }
  const puffs = {};
  function puffSprite(col, n) {
    const key = col + n; if (puffs[key]) return puffs[key]; const s = 128, c = mk(s, s), x = c.getContext('2d'), R = mulberry(n * 977 + 13); const m = col.match(/\d+/g).map(Number);
    for (let i = 0; i < 9; i++) { const px = s / 2 + (R() - 0.5) * 46, py = s / 2 + (R() - 0.5) * 40, r = 22 + R() * 26, gr = x.createRadialGradient(px, py, 0, px, py, r);
      const sh = (R() - 0.5) * 30; gr.addColorStop(0, 'rgba(' + clamp(m[0] + sh, 0, 255) + ',' + clamp(m[1] + sh, 0, 255) + ',' + clamp(m[2] + sh, 0, 255) + ',.55)'); gr.addColorStop(0.6, 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',.25)'); gr.addColorStop(1, 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',0)');
      x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); }
    return (puffs[key] = c);
  }

  /* ---------- shapes: leaf, petal, rock ---------- */
  function leafPath(x, s) { x.beginPath(); x.moveTo(0, -s); x.bezierCurveTo(s * 0.7, -s * 0.5, s * 0.6, s * 0.5, 0, s); x.bezierCurveTo(-s * 0.6, s * 0.5, -s * 0.7, -s * 0.5, 0, -s); x.closePath(); }
  const leafCache = {};
  function leafSprite(col, dark) {
    const key = col + dark; if (leafCache[key]) return leafCache[key]; const c = mk(48, 48), x = c.getContext('2d'); x.translate(24, 24); x.scale(0.55, 0.9);
    const g = x.createLinearGradient(-18, 0, 18, 0); g.addColorStop(0, col); g.addColorStop(1, dark); x.fillStyle = g; leafPath(x, 21); x.fill();
    x.strokeStyle = 'rgba(20,50,10,.55)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, -19); x.lineTo(0, 19); x.stroke();
    for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(0, i * 5); x.lineTo(7, i * 5 - 5); x.moveTo(0, i * 5); x.lineTo(-7, i * 5 - 5); x.lineWidth = 0.8; x.stroke(); }
    return (leafCache[key] = c);
  }
  const LEAF = [['#8fcf4a', '#3f7a22'], ['#6fb83a', '#2f6a1c'], ['#a5d95a', '#4d8a2a'], ['#5aa032', '#255a18'], ['#c1d94a', '#5d8a22']];
  function petalSprite(col) {
    const key = 'p' + col; if (leafCache[key]) return leafCache[key]; const c = mk(40, 40), x = c.getContext('2d'); x.translate(20, 20);
    const g = x.createRadialGradient(0, 8, 1, 0, 0, 20); g.addColorStop(0, '#ffe9a0'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(1, col || '#f6f0e0'); x.fillStyle = g;
    x.beginPath(); x.moveTo(0, 17); x.bezierCurveTo(14, 8, 12, -14, 0, -17); x.bezierCurveTo(-12, -14, -14, 8, 0, 17); x.fill(); x.strokeStyle = 'rgba(190,170,110,.4)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, 14); x.lineTo(0, -12); x.stroke();
    return (leafCache[key] = c);
  }
  const rockCache = {};
  function rockSprite(kind, n) {
    const key = kind + n; if (rockCache[key]) return rockCache[key]; const s = 48, c = mk(s, s), x = c.getContext('2d'), R = mulberry(n * 31 + 7); const pal = { rock: ['#a79f93', '#5e574d', '#3a342d'], wood: ['#a9784a', '#6b4526', '#3d2410'], dirt: ['#8a6a46', '#5a4128', '#33230f'], ice: ['#e7f6ff', '#a5d6ee', '#6aa2c2'] }[kind] || ['#aaa', '#666', '#333'];
    const pts = []; const k = 6 + Math.floor(R() * 3); for (let i = 0; i < k; i++) { const a = (i / k) * TAU, r = 14 + R() * 8; pts.push([s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r * 0.85]); }
    x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); const g = x.createLinearGradient(8, 8, 40, 40); g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[1]); g.addColorStop(1, pal[2]); x.fillStyle = g; x.fill();
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1.5; x.stroke(); x.strokeStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); x.lineTo(pts[1][0], pts[1][1]); x.lineTo(pts[2][0], pts[2][1]); x.stroke();
    return (rockCache[key] = c);
  }

  /* ---------- particle system ---------- */
  const P = [];
  const MAX = 1800;
  function add(o) { if (P.length > MAX) P.shift(); o.t = 0; o.seed = Math.random() * 100; o.layer = o.layer || 'front'; P.push(o); return o; }

  const Fx = { P, add, soft, mulberry, rnd, clamp };

  Fx.fire = (x, y, o) => { o = o || {}; const n = o.n || 1; for (let i = 0; i < n; i++) add({ k: 'fire', blue: o.blue, x: x + rnd(-1, 1) * (o.spread || 0), y: y + rnd(-1, 1) * (o.spread || 0) * 0.4, vx: (o.vx || 0) + rnd(-1, 1) * (o.jit || 30), vy: (o.vy || 0) - rnd(60, 160) * (o.rise || 1), size: (o.size || 26) * rnd(0.7, 1.2), max: (o.life || 0.7) * rnd(0.7, 1.25), layer: o.layer }); };
  Fx.ember = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 3); i++) add({ k: 'ember', x, y, vx: rnd(-1, 1) * (o.speed || 160), vy: -rnd(40, 1) * (o.speed || 160) * 1.2, size: rnd(1.5, 3.2), max: rnd(0.6, 1.4), blue: o.blue }); };
  Fx.smoke = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 1); i++) add({ k: 'smoke', col: o.col || 'rgb(95,95,100)', n: Math.floor(rnd(0, 4)), x: x + rnd(-1, 1) * (o.spread || 0), y: y + rnd(-1, 1) * (o.spread || 0) * 0.5, vx: (o.vx || 0) + rnd(-1, 1) * 30, vy: (o.vy || 0) - rnd(10, 60), size: (o.size || 40) * rnd(0.7, 1.2), grow: o.grow || 1.8, max: (o.life || 1.6) * rnd(0.8, 1.2), a: o.a || 0.55, rot: rnd(0, TAU), vr: rnd(-0.6, 0.6), layer: o.layer }); };
  Fx.dust = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 6); i++) add({ k: 'smoke', col: o.col || 'rgb(168,150,120)', n: Math.floor(rnd(0, 4)), x: x + rnd(-1, 1) * (o.spread || 30), y, vx: rnd(-1, 1) * (o.speed || 120), vy: -rnd(5, 40), size: (o.size || 22) * rnd(0.7, 1.2), grow: 1.6, max: rnd(0.5, 0.9), a: 0.5, rot: rnd(0, TAU), vr: rnd(-1, 1), drag: 3 }); };
  Fx.water = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 8); i++) { const a = o.up ? -Math.PI * rnd(0.15, 0.85) : rnd(0, TAU), s = (o.speed || 300) * rnd(0.3, 1); add({ k: 'drop', x: x + rnd(-1, 1) * (o.spread || 0), y, vx: o.vx !== undefined ? o.vx + rnd(-60, 60) : Math.cos(a) * s, vy: o.vy !== undefined ? o.vy + rnd(-60, 60) : Math.sin(a) * s, g: 900, size: (o.size || 4) * rnd(0.6, 1.3), max: rnd(0.5, 1.0), col: o.col }); } };
  Fx.foam = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 4); i++) add({ k: 'foam', x: x + rnd(-1, 1) * (o.spread || 20), y: y + rnd(-1, 1) * 8, vx: (o.vx || 0) + rnd(-40, 40), vy: -rnd(10, 70), size: (o.size || 16) * rnd(0.6, 1.2), max: rnd(0.4, 0.9) }); };
  Fx.leaf = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 6); i++) { const pal = LEAF[Math.floor(rnd(0, LEAF.length))]; add({ k: 'leaf', x: x + rnd(-1, 1) * (o.spread || 40), y: y + rnd(-1, 1) * (o.spread || 40) * 0.5, vx: rnd(-1, 1) * (o.speed || 200), vy: -rnd(0, 1) * (o.speed || 200) * 0.8, g: 160, size: rnd(0.55, 1.1) * (o.size || 1), max: rnd(1.2, 2.2), rot: rnd(0, TAU), vr: rnd(-6, 6), col: pal[0], dark: pal[1], flutter: rnd(3, 7) }); } };
  Fx.petal = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 6); i++) add({ k: 'petal', x: x + rnd(-1, 1) * (o.spread || 40), y: y + rnd(-1, 1) * (o.spread || 20), vx: (o.vx || 0) + rnd(-1, 1) * (o.speed || 80), vy: (o.vy !== undefined ? o.vy : -rnd(0, 60)), g: o.g !== undefined ? o.g : 90, size: rnd(0.6, 1.1) * (o.size || 1), max: rnd(1.4, 2.6), rot: rnd(0, TAU), vr: rnd(-4, 4), col: o.col, flutter: rnd(2, 5) }); };
  Fx.debris = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 8); i++) { const a = o.up ? -Math.PI * rnd(0.1, 0.9) : rnd(0, TAU), s = (o.speed || 380) * rnd(0.3, 1); add({ k: 'rock', kind: o.kind || 'rock', n: Math.floor(rnd(0, 6)), x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 1300, size: (o.size || 14) * rnd(0.5, 1.2), max: rnd(0.8, 1.5), rot: rnd(0, TAU), vr: rnd(-12, 12), bounce: 0 }); } };
  Fx.spark = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 10); i++) { const a = o.up ? -Math.PI * rnd(0.1, 0.9) : rnd(0, TAU), s = (o.speed || 500) * rnd(0.3, 1); add({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: o.g !== undefined ? o.g : 700, size: rnd(1.4, 2.8), max: rnd(0.25, 0.6), col: o.col || [255, 220, 130] }); } };
  Fx.coin = (x, y, o) => { o = o || {}; for (let i = 0; i < (o.n || 6); i++) add({ k: 'coin', x: x + rnd(-1, 1) * (o.spread || 20), y, vx: rnd(-1, 1) * (o.speed || 200), vy: o.vy !== undefined ? o.vy + rnd(-100, 100) : -rnd(200, 520), g: 1500, size: rnd(9, 14), max: rnd(1, 1.6), rot: rnd(0, TAU), vr: rnd(6, 14), bounce: 0 }); };
  Fx.glow = (x, y, o) => add({ k: 'glow', x, y, size: o.size || 120, max: o.life || 0.35, col: o.col || [255, 220, 150], a: o.a || 0.9, grow: o.grow || 1.0, layer: o.layer });
  Fx.note = (x, y, o) => add({ k: 'note', x, y, vx: o.vx || 60, vy: o.vy || -80, size: o.size || 24, max: 1.1, col: o.col || '#ffffff' });
  Fx.heart = (x, y) => add({ k: 'note', x, y, vx: rnd(-20, 20), vy: -60, size: 22, max: 1.0, col: '#ff7ab8', ch: '♥' });

  /* ---------- composite effects ---------- */
  Fx.explosion = (x, y, s) => { s = s || 1; Fx.glow(x, y, { size: 380 * s, life: 0.3, col: [255, 214, 140], a: 1 }); Fx.fire(x, y, { n: Math.round(26 * s), spread: 50 * s, size: 44 * s, life: 0.9, jit: 160 * s, vy: -40, rise: 1.2 });
    Fx.smoke(x, y - 20, { n: Math.round(10 * s), spread: 60 * s, size: 60 * s, col: 'rgb(70,64,60)', life: 2, grow: 2.2 }); Fx.spark(x, y, { n: Math.round(24 * s), speed: 700 * s }); Fx.ember(x, y, { n: Math.round(18 * s), speed: 260 * s }); Fx.debris(x, y + 10, { n: Math.round(10 * s), up: 1, size: 12 * s, speed: 520 * s, kind: 'dirt' }); };
  Fx.splash = (x, y, s) => { s = s || 1; Fx.water(x, y, { n: Math.round(26 * s), up: 1, speed: 560 * s, spread: 30 * s, size: 4.5 }); Fx.foam(x, y, { n: Math.round(12 * s), spread: 50 * s, size: 22 * s }); Fx.glow(x, y - 10, { size: 150 * s, life: 0.25, col: [200, 240, 255], a: 0.5 }); };
  Fx.treeBurst = (x, y, s) => { s = s || 1; Fx.leaf(x, y - 40, { n: Math.round(40 * s), spread: 90 * s, speed: 420 * s, size: 1.2 }); Fx.debris(x, y, { n: Math.round(16 * s), up: 1, kind: 'wood', size: 16 * s, speed: 560 * s }); Fx.debris(x, y, { n: Math.round(10 * s), up: 1, kind: 'dirt', size: 14 * s, speed: 420 * s }); Fx.dust(x, y, { n: Math.round(14 * s), spread: 120 * s, size: 40 * s, speed: 260 * s }); };

  /* ---------- update & draw particles ---------- */
  Fx.update = (dt) => {
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; const u = p.t / p.max;
      if (u >= 1) { P.splice(i, 1); continue; }
      switch (p.k) {
        case 'fire': p.vx += Math.sin(p.t * 9 + p.seed) * 140 * dt; p.vy -= 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt; break;
        case 'ember': p.vx += Math.sin(p.t * 7 + p.seed) * 80 * dt; p.vy -= 40 * dt; p.x += p.vx * dt; p.y += p.vy * dt; break;
        case 'smoke': { const dr = p.drag || 0.8; p.vx *= 1 - dr * dt; p.vy *= 1 - dr * dt; p.vx += Math.sin(p.t * 2 + p.seed) * 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; break; }
        case 'drop': p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > 472 && p.vy > 0) { p.vy *= -0.18; p.vx *= 0.5; p.y = 472; if (Math.random() < 0.5) p.max = p.t + 0.08; } break;
        case 'foam': p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; break;
        case 'leaf': case 'petal': p.vx += Math.sin(p.t * p.flutter + p.seed) * 220 * dt; p.vy += p.g * dt; p.vx *= 0.99; p.vy *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.y > 476) { p.y = 476; p.vy = 0; p.vx *= 0.9; p.vr *= 0.5; } break;
        case 'rock': case 'coin': p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.y > 474 && p.vy > 0) { p.y = 474; p.vy *= -0.38; p.vx *= 0.7; p.vr *= 0.6; if (Math.abs(p.vy) < 60) { p.vy = 0; p.vr = 0; } } break;
        case 'spark': p.vy += p.g * dt; p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt; break;
        case 'note': p.x += p.vx * dt; p.y += p.vy * dt; break;
      }
    }
  };
  Fx.draw = (ctx, layer) => {
    for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.layer !== layer) continue; const u = p.t / p.max;
      switch (p.k) {
        case 'fire': { const s = p.size * (u < 0.2 ? 0.6 + u * 2 : 1 - (u - 0.2) * 0.75), sp = fireSprite(p.blue ? 'blue' : 'fire', u); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp((1 - u) * 1.1, 0, 1) * 0.42; ctx.drawImage(sp, p.x - s, p.y - s, s * 2, s * 2); break; }
        case 'ember': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - u; ctx.fillStyle = p.blue ? '#9fd0ff' : '#ffb347'; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); break;
        case 'smoke': { const s = p.size * (1 + u * p.grow), sp = puffSprite(p.col, p.n); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = p.a * Math.sin(Math.min(1, u * 5) * 1.57) * (1 - u); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(sp, -s, -s, s * 2, s * 2); ctx.restore(); break; }
        case 'drop': { const sp = Math.hypot(p.vx, p.vy), l = clamp(sp * 0.018, 2, 14), a = Math.atan2(p.vy, p.vx); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (1 - u) * 0.9; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); const g = ctx.createLinearGradient(-l, 0, l * 0.4, 0); g.addColorStop(0, 'rgba(150,215,255,0)'); g.addColorStop(1, 'rgba(235,250,255,.95)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, l, p.size * 0.55, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(l * 0.1, -p.size * 0.3, l * 0.3, p.size * 0.25); ctx.restore(); break; }
        case 'foam': { const s = p.size * (0.6 + u * 0.6); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (1 - u) * 0.8; const sp = soft(240, 250, 255, 48, [[0, 0.95], [0.5, 0.55], [1, 0]]); ctx.drawImage(sp, p.x - s, p.y - s, s * 2, s * 2); break; }
        case 'leaf': { const sp = leafSprite(p.col, p.dark), s = 22 * p.size, sx = Math.cos(p.t * p.flutter + p.seed); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = u > 0.8 ? (1 - u) * 5 : 1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(0.4 + Math.abs(sx) * 0.6, 1); ctx.drawImage(sp, -s, -s, s * 2, s * 2); ctx.restore(); break; }
        case 'petal': { const sp = petalSprite(p.col), s = 12 * p.size; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = u > 0.8 ? (1 - u) * 5 : 1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(0.5 + Math.abs(Math.cos(p.t * p.flutter + p.seed)) * 0.5, 1); ctx.drawImage(sp, -s, -s, s * 2, s * 2); ctx.restore(); break; }
        case 'rock': { const sp = rockSprite(p.kind, p.n), s = p.size; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = u > 0.75 ? (1 - u) * 4 : 1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(sp, -s, -s, s * 2, s * 2); ctx.restore(); break; }
        case 'spark': { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - u; const c = p.col; ctx.strokeStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; ctx.lineWidth = p.size; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.px !== undefined ? p.px : p.x, p.py !== undefined ? p.py : p.y); ctx.lineTo(p.x, p.y); ctx.stroke(); break; }
        case 'coin': { const sx = Math.abs(Math.cos(p.rot)), s = p.size; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = u > 0.8 ? (1 - u) * 5 : 1; ctx.save(); ctx.translate(p.x, p.y); const g = ctx.createRadialGradient(-s * 0.3, -s * 0.3, 1, 0, 0, s); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#f2b922'); g.addColorStop(1, '#a8700c'); ctx.fillStyle = g; ctx.strokeStyle = '#7a4d08'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 0, s * (0.15 + sx * 0.85), s, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); break; }
        case 'glow': { const s = p.size * (1 + u * p.grow * 0.6), sp = soft(p.col[0], p.col[1], p.col[2], 96, [[0, 1], [0.3, 0.55], [1, 0]]); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = p.a * (1 - u); ctx.drawImage(sp, p.x - s, p.y - s, s * 2, s * 2); break; }
        case 'note': ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 - u; ctx.fillStyle = p.col; ctx.font = p.size + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.ch || '♪', p.x, p.y); break;
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  };
  Fx.clear = () => { P.length = 0; };

  /* ---------- fireball (core + flame trail) ---------- */
  Fx.fireball = (ctx, x, y, r, t, blue, dirx) => {
    const kind = blue ? 'blue' : 'fire'; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const outer = soft(blue ? 70 : 255, blue ? 140 : 110, blue ? 255 : 30, 128, [[0, 0.4], [0.4, 0.2], [1, 0]]); ctx.globalAlpha = 0.8; ctx.drawImage(outer, x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
    for (let i = 0; i < 9; i++) { const a = t * 7 + i * 0.7, rr = r * (0.7 + 0.14 * Math.sin(t * 11 + i)) * (1 - i * 0.04), sp = fireSprite(kind, 0.12 + i * 0.07); ctx.globalAlpha = 0.5; ctx.drawImage(sp, x + Math.cos(a) * r * 0.35 - rr, y + Math.sin(a) * r * 0.3 - rr, rr * 2, rr * 2); }
    const core = fireSprite(kind, 0.02); ctx.globalAlpha = 0.75; ctx.drawImage(core, x - r * 0.5, y - r * 0.5, r, r); ctx.restore();
  };
  Fx.fireTrail = (x, y, r, blue, vx) => { Fx.fire(x, y, { n: 2, spread: r * 0.6, size: r * 0.85, life: 0.6, jit: 50, vx: -(vx || 0) * 0.2, blue }); if (Math.random() < 0.5) Fx.ember(x, y, { n: 1, speed: 120, blue }); if (Math.random() < 0.25) Fx.smoke(x, y - r * 0.4, { n: 1, size: r * 0.7, col: 'rgb(50,46,46)', life: 1.1, a: 0.35 }); };

  /* ---------- water wave (rolling wall with curling crest, foam and spray) ---------- */
  Fx.drawWave = (ctx, x, dir, h, len, t, alpha) => {
    alpha = alpha === undefined ? 1 : alpha; ctx.save(); ctx.translate(x, 472); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
    const N = 36, top = (i) => { const u = i / N, rise = Math.pow(u, 0.7), body = h * rise, rip = Math.sin(u * 18 - t * 9) * 5 * u + Math.sin(u * 7 - t * 5) * 6 * u; return -(body + rip); };
    // body
    const g = ctx.createLinearGradient(0, -h, 0, 6); g.addColorStop(0, 'rgba(205,244,255,.95)'); g.addColorStop(0.2, 'rgba(110,205,235,.92)'); g.addColorStop(0.6, 'rgba(32,128,186,.92)'); g.addColorStop(1, 'rgba(8,56,118,.95)');
    ctx.beginPath(); ctx.moveTo(-len, 6); for (let i = 0; i <= N; i++) ctx.lineTo(-len + (len * i) / N, top(i)); // crest lip
    ctx.bezierCurveTo(h * 0.12, -h * 1.12, h * 0.52, -h * 1.0, h * 0.5, -h * 0.55); ctx.bezierCurveTo(h * 0.45, -h * 0.82, h * 0.22, -h * 0.86, h * 0.02, -h * 0.5); ctx.lineTo(h * 0.1, 6); ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    // inner light bands
    ctx.save(); ctx.clip(); for (let k = 0; k < 7; k++) { const yy = -h * (0.15 + k * 0.12), ph = t * (3 + k * 0.4) + k; ctx.strokeStyle = 'rgba(220,250,255,' + (0.28 - k * 0.02) + ')'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const xx = -len + (len * i) / 24; i ? ctx.lineTo(xx, yy + Math.sin(i * 0.8 + ph) * 5) : ctx.moveTo(xx, yy + Math.sin(ph) * 5); } ctx.stroke(); }
    const sh = ctx.createLinearGradient(-len, 0, h * 0.5, 0); sh.addColorStop(0, 'rgba(0,30,70,.45)'); sh.addColorStop(1, 'rgba(0,30,70,0)'); ctx.fillStyle = sh; ctx.fillRect(-len, -h * 1.2, len + h * 0.6, h * 1.3); ctx.restore();
    // foam line along crest
    ctx.fillStyle = 'rgba(255,255,255,.9)'; const R = mulberry(Math.floor(t * 14)); for (let i = 0; i < 46; i++) { const u = 0.55 + R() * 0.45, ii = u * N, px = -len + len * u, py = top(Math.round(ii)); ctx.globalAlpha = alpha * (0.35 + R() * 0.55); ctx.beginPath(); ctx.arc(px + R() * 8, py + R() * 8 - 2, 2 + R() * 6 * u, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = alpha; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(h * 0.02, -h * 0.5); ctx.bezierCurveTo(h * 0.22, -h * 0.86, h * 0.45, -h * 0.82, h * 0.5, -h * 0.55); ctx.stroke();
    ctx.restore();
  };
  Fx.waveSpray = (x, dir, h) => { Fx.water(x + dir * h * 0.4, 472 - h * 0.9, { n: 3, vx: dir * 240, vy: -240, speed: 0, size: 4, spread: 20 }); Fx.foam(x, 470 - h * 0.2, { n: 2, spread: 40, vx: dir * 80, size: 22 }); if (Math.random() < 0.5) Fx.splash(x + dir * 20, 470, 0.35); };

  /* ---------- whirlpool ---------- */
  Fx.drawWhirl = (ctx, x, y, t, u) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.32); for (let k = 0; k < 7; k++) { const r = 28 + k * 17, ph = t * (6 - k * 0.5) + k * 1.3; ctx.lineWidth = 8 - k * 0.8; ctx.strokeStyle = 'rgba(' + (120 + k * 15) + ',' + (210 + k * 5) + ',255,' + (0.7 - k * 0.07) * (1 - u * 0.6) + ')'; ctx.beginPath(); ctx.arc(0, 0, r, ph, ph + 3.6); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,' + 0.5 * (1 - u) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r + 2, ph + 0.4, ph + 2.2); ctx.stroke(); }
    ctx.restore(); if (Math.random() < 0.7) Fx.water(x + rnd(-80, 80), y + rnd(-14, 14), { n: 1, up: 1, speed: 360, size: 3.5 });
  };

  /* ---------- procedural tree (bark texture, branches, foliage, vines) ---------- */
  let treeSprite = null;
  Fx.tree = () => {
    if (treeSprite) return treeSprite; const W = 460, H = 1000, c = mk(W, H), x = c.getContext('2d'), R = mulberry(20260612), cx = 230, base = 970;
    const pts = [], ys = []; const top = 330;
    for (let y = base; y >= top; y -= 6) { const u = (base - y) / (base - top), flare = Math.pow(1 - u, 6) * 70, w = 38 + (1 - u) * 20 + flare + Math.sin(y * 0.05) * 3 + (R() - 0.5) * 3, sway = Math.sin(u * 3.4) * 14 + u * -10; pts.push([cx + sway, y, w]); }
    const L = pts.map((p) => [p[0] - p[2] + (R() - 0.5) * 2, p[1]]), Rr = pts.map((p) => [p[0] + p[2] + (R() - 0.5) * 2, p[1]]);
    // roots
    const roots = [[-1, 60, 38], [1, 62, 36], [-1, 28, 30], [1, 30, 28]];
    roots.forEach(([s, l, th], i) => { x.beginPath(); x.moveTo(cx + s * 30, base - 50); x.bezierCurveTo(cx + s * (50 + l * 0.4), base - 20, cx + s * (70 + l * 0.7), base + 6, cx + s * (92 + l), base + 14 - i); x.lineTo(cx + s * (88 + l), base + 24); x.bezierCurveTo(cx + s * (66 + l * 0.6), base + 22, cx + s * 40, base + 12, cx + s * 14, base - 4); x.closePath(); x.fillStyle = '#3d2814'; x.fill(); });
    const trunkPath = () => { x.beginPath(); x.moveTo(L[0][0], L[0][1]); L.forEach((p) => x.lineTo(p[0], p[1])); for (let i = Rr.length - 1; i >= 0; i--) x.lineTo(Rr[i][0], Rr[i][1]); x.closePath(); };
    trunkPath(); const g = x.createLinearGradient(cx - 90, 0, cx + 90, 0); g.addColorStop(0, '#9a7040'); g.addColorStop(0.28, '#7a5430'); g.addColorStop(0.62, '#4f3320'); g.addColorStop(1, '#241509'); x.fillStyle = g; x.fill();
    x.save(); trunkPath(); x.clip();
    // bark: long fissures following the trunk
    for (let i = 0; i < 260; i++) { const k = R(), len = 8 + Math.floor(R() * 14), si = Math.floor(R() * (pts.length - len - 1)); const off = (R() * 2 - 1) * 0.92; x.beginPath(); for (let j = 0; j < len; j++) { const p = pts[si + j]; const px = p[0] + off * p[2] + Math.sin(j * 0.9 + i) * 2.2, py = p[1]; j ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.lineWidth = 1 + R() * 2.6; x.strokeStyle = k < 0.7 ? 'rgba(22,12,5,' + (0.25 + R() * 0.4) + ')' : 'rgba(210,170,110,' + (0.08 + R() * 0.14) + ')'; x.stroke(); }
    // bark plates / ridges
    for (let i = 0; i < 90; i++) { const p = pts[Math.floor(R() * pts.length)], px = p[0] + (R() * 2 - 1) * p[2] * 0.85; x.fillStyle = 'rgba(0,0,0,' + (0.05 + R() * 0.1) + ')'; x.beginPath(); x.ellipse(px, p[1], 3 + R() * 7, 8 + R() * 16, (R() - 0.5) * 0.3, 0, TAU); x.fill(); }
    // knots
    [[0.38, -0.3], [0.62, 0.35], [0.2, 0.2]].forEach(([u, o]) => { const p = pts[Math.floor(u * (pts.length - 1))], px = p[0] + o * p[2]; for (let r = 18; r > 2; r -= 4) { x.fillStyle = r % 8 === 2 ? '#1c0f06' : '#3b2512'; x.beginPath(); x.ellipse(px, p[1], r * 0.55, r, 0, 0, TAU); x.fill(); } });
    // moss on the lit side and base
    for (let i = 0; i < 70; i++) { const u = R() * R(), p = pts[Math.floor(u * (pts.length - 1))], px = p[0] - p[2] * (0.4 + R() * 0.55), s = 10 + R() * 26, gr = x.createRadialGradient(px, p[1], 0, px, p[1], s); gr.addColorStop(0, 'rgba(98,150,52,.7)'); gr.addColorStop(1, 'rgba(60,100,30,0)'); x.fillStyle = gr; x.beginPath(); x.arc(px, p[1], s, 0, TAU); x.fill(); }
    // soft shading: light left rim, dark right
    const sh = x.createLinearGradient(cx - 100, 0, cx + 100, 0); sh.addColorStop(0, 'rgba(255,225,170,.28)'); sh.addColorStop(0.3, 'rgba(255,225,170,0)'); sh.addColorStop(0.7, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.5)'); x.fillStyle = sh; x.fillRect(0, 0, W, H);
    const v = x.createLinearGradient(0, base, 0, base - 90); v.addColorStop(0, 'rgba(0,0,0,.5)'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, base - 90, W, 100);
    x.restore();
    // branches with taper + textured lines
    const tp = pts[pts.length - 1], topX = tp[0], topY = tp[1], branches = [[-1, 150, -90, 36], [1, 160, -100, 38], [-1, 70, -150, 28], [1, 80, -160, 30], [0, 0, -140, 34]];
    branches.forEach(([s, dx, dy, th], bi) => { const ex = topX + s * dx, ey = topY + dy, mx = topX + s * dx * 0.4, my = topY + dy * 0.25 - 12;
      x.beginPath(); x.moveTo(topX - th * 0.6, topY + 18); x.quadraticCurveTo(mx - th * 0.5, my, ex - th * 0.18, ey); x.lineTo(ex + th * 0.18, ey); x.quadraticCurveTo(mx + th * 0.5, my + 6, topX + th * 0.6, topY + 18); x.closePath();
      const bg = x.createLinearGradient(topX - 40, 0, topX + 40, 0); bg.addColorStop(0, '#8a6038'); bg.addColorStop(1, '#3a2412'); x.fillStyle = bg; x.fill(); x.save(); x.clip();
      for (let i = 0; i < 18; i++) { x.strokeStyle = 'rgba(25,14,6,' + (0.25 + R() * 0.3) + ')'; x.lineWidth = 1 + R() * 2; const o = (R() - 0.5) * th * 0.8; x.beginPath(); x.moveTo(topX + o * 0.6, topY + 12); x.quadraticCurveTo(mx + o * 0.7, my, ex + o * 0.2, ey); x.stroke(); } x.restore(); });
    // foliage clusters
    const clusters = [[topX - 150, topY - 90, 105], [topX + 160, topY - 100, 110], [topX - 70, topY - 150, 95], [topX + 80, topY - 160, 98], [topX, topY - 140, 115], [topX - 30, topY - 50, 80], [topX + 40, topY - 55, 78]];
    clusters.forEach(([fx, fy, r]) => { const sg = x.createRadialGradient(fx, fy + 10, 0, fx, fy + 10, r * 1.2); sg.addColorStop(0, 'rgba(18,46,14,.85)'); sg.addColorStop(1, 'rgba(18,46,14,0)'); x.fillStyle = sg; x.beginPath(); x.arc(fx, fy + 10, r * 1.2, 0, TAU); x.fill(); });
    for (let layer = 0; layer < 3; layer++) clusters.forEach(([fx, fy, r]) => { for (let i = 0; i < 90; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * (layer === 0 ? 1 : 0.85), px = fx + Math.cos(a) * d, py = fy + Math.sin(a) * d * 0.78, pal = LEAF[Math.floor(R() * LEAF.length)], shade = layer / 2;
      const lit = (py < fy - r * 0.1 ? 0.35 : 0) + (px < fx ? 0.15 : 0); x.save(); x.translate(px, py); x.rotate(R() * TAU); x.scale(0.7 + R() * 0.5, 0.9); const lg = x.createLinearGradient(-8, 0, 8, 0); lg.addColorStop(0, shade < 0.4 ? '#21501a' : pal[0]); lg.addColorStop(1, shade < 0.4 ? '#173a12' : pal[1]); x.fillStyle = lg; leafPath(x, 11 + R() * 7); x.fill();
      if (lit > 0.3) { x.fillStyle = 'rgba(255,255,170,' + lit * 0.35 + ')'; leafPath(x, 8); x.fill(); } x.strokeStyle = 'rgba(15,40,8,.5)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -10); x.lineTo(0, 10); x.stroke(); x.restore(); } });
    // hanging vines with small leaves
    for (let i = 0; i < 12; i++) { const vx0 = topX + (R() - 0.5) * 340, vy0 = topY - 60 + R() * 60, len = 70 + R() * 120; x.strokeStyle = '#3f6a22'; x.lineWidth = 2; x.beginPath(); x.moveTo(vx0, vy0); const ex = vx0 + (R() - 0.5) * 20; x.bezierCurveTo(vx0 + 10, vy0 + len * 0.3, ex - 10, vy0 + len * 0.7, ex, vy0 + len); x.stroke();
      for (let j = 1; j <= 5; j++) { const px = vx0 + (ex - vx0) * (j / 5) + (j % 2 ? 7 : -7), py = vy0 + (len * j) / 5; x.save(); x.translate(px, py); x.rotate(j % 2 ? 0.8 : -0.8); x.fillStyle = '#6fb83a'; leafPath(x, 7); x.fill(); x.restore(); } }
    treeSprite = c; return c;
  };
  // draw the tree with its base at (0,0), pointing up, scaled to the given height
  Fx.drawTree = (ctx, height, alpha) => { const s = Fx.tree(), k = height / 970; ctx.save(); ctx.globalAlpha = alpha === undefined ? 1 : alpha; ctx.drawImage(s, -230 * k, -970 * k, 460 * k, 1000 * k); ctx.restore(); };

  /* ---------- flowers & vines (Diwata) ---------- */
  Fx.flower = (ctx, x, y, r, rot, col) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate((i / 6) * TAU); const g = ctx.createLinearGradient(0, 0, 0, -r); g.addColorStop(0, '#fff3c0'); g.addColorStop(0.4, '#ffffff'); g.addColorStop(1, col || '#f3ecd8'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(r * 0.55, -r * 0.2, r * 0.45, -r * 0.95, 0, -r); ctx.bezierCurveTo(-r * 0.45, -r * 0.95, -r * 0.55, -r * 0.2, 0, 0); ctx.fill(); ctx.strokeStyle = 'rgba(170,150,90,.35)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); }
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.28); cg.addColorStop(0, '#ffe37a'); cg.addColorStop(1, '#d99a1e'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, r * 0.26, 0, TAU); ctx.fill(); ctx.restore(); };
  Fx.vine = (ctx, x0, y0, x1, y1, sway, th, t, leaves) => {
    const dx = x1 - x0, dy = y1 - y0, n = 18; ctx.save(); let px = x0, py = y0;
    for (let i = 1; i <= n; i++) { const u = i / n, w = Math.sin(u * 6 + t * 3) * sway * (0.3 + u), nx = x0 + dx * u + w, ny = y0 + dy * u; ctx.strokeStyle = i % 2 ? '#3c6a22' : '#2f5a1a'; ctx.lineWidth = th * (1 - u * 0.65); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
      if (leaves && i % 3 === 0) { ctx.save(); ctx.translate(nx, ny); ctx.rotate(i % 2 ? 0.9 : -0.9); const s = 9 * (1 - u * 0.4); const g = ctx.createLinearGradient(-s, 0, s, 0); g.addColorStop(0, '#8fcf4a'); g.addColorStop(1, '#3f7a22'); ctx.fillStyle = g; leafPath(ctx, s); ctx.fill(); ctx.restore(); } px = nx; py = ny; }
    ctx.restore(); };

  /* ---------- soft shockwave on the ground ---------- */
  Fx.drawShock = (ctx, x, y, r, u, col) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.28); const rr = 10 + r * Math.sqrt(u), c = col || [255, 235, 190], g = ctx.createRadialGradient(0, 0, rr * 0.55, 0, 0, rr); g.addColorStop(0, 'rgba(' + c.join() + ',0)'); g.addColorStop(0.75, 'rgba(' + c.join() + ',' + 0.5 * (1 - u) + ')'); g.addColorStop(1, 'rgba(' + c.join() + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,' + 0.7 * (1 - u) + ')'; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.arc(0, 0, rr * 0.92, 0, TAU); ctx.stroke(); ctx.restore(); };
  // blade-like slash with motion blur
  Fx.drawSlash = (ctx, x, y, face, size, u, col) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(face, 1); const c = col || '#ffffff'; for (let i = 0; i < 4; i++) { const k = i / 4; ctx.globalAlpha = (1 - u) * (0.65 - k * 0.5); ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.lineWidth = (22 - i * 4) * (1 - u * 0.7); ctx.beginPath(); ctx.arc(-size * 0.3, 0, size - i * 3, -1.0 + u * 0.7 - k * 0.3, 0.9 + u * 0.7 - k * 0.3); ctx.stroke(); }
    ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * (1 - u); ctx.beginPath(); ctx.arc(-size * 0.3, 0, size, -0.8 + u * 0.7, 0.8 + u * 0.7); ctx.stroke(); ctx.restore(); };

  root.Fx = Fx;
})(window);
