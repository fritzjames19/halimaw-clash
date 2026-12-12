/*
 * motion.js - movement + skill library for Halimaw Clash (v2).
 *
 * Actions per fighter:  a1 a2 a3 (Space combo)  q  w  e  r  (skills)  x (super)
 * Each action: { dur, frames | pose(t,f), move, ev:[{t,fn(g,f)}], tick(g,f,t,dt), pass }
 * g is the game API implemented in game.js. Visuals use Fx (fx.js): flames, smoke, water, bark tree, leaves...
 */
(function (root) {
  const D = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, a: 1, sink: 0 };
  const F = (o) => Object.assign({}, D, o);
  const sm = (u) => u * u * (3 - 2 * u);
  const TAU = Math.PI * 2, GY = 470;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function kf(fr, t) {
    if (t <= fr[0][0]) return fr[0][1];
    for (let i = 0; i < fr.length - 1; i++) {
      const t0 = fr[i][0], t1 = fr[i + 1][0];
      if (t <= t1) { const u = sm((t - t0) / (t1 - t0 || 1)), a = fr[i][1], b = fr[i + 1][1], o = {}; for (const k in D) o[k] = a[k] + (b[k] - a[k]) * u; return o; }
    }
    return fr[fr.length - 1][1];
  }
  function mv(m, t) {
    if (!m) return 0; if (t <= m[0][0]) return m[0][1];
    for (let i = 0; i < m.length - 1; i++) { const t0 = m[i][0], t1 = m[i + 1][0]; if (t <= t1) return m[i][1] + (m[i + 1][1] - m[i][1]) * sm((t - t0) / (t1 - t0 || 1)); }
    return m[m.length - 1][1];
  }
  const env = (t, a, b) => Math.max(0, Math.min(1, Math.min(t / a, (1 - t) / (1 - b))));
  const hop = (t, h, n) => -Math.abs(Math.sin(t * n)) * h;
  const heads = (f) => [f.x + f.face * 30, GY - f.h - 215];

  /* ---------- Space combo: three hits (a1, a2, a3), tuned by the fighter's speed and power ---------- */
  function basics(c) {
    const k = 1.28 - c.speed * 0.04, reach = 118 + c.range * 7;
    const hitFn = (dmg, kb, stun, big) => (g, f) => g.strike(f, { dmg, reach: reach + (big ? 24 : 0), kb, stun, color: c.color, shake: big ? 5 : 2 });
    return {
      a1: { name: c.light, dur: 0.3 * k, frames: [[0, F()], [0.2, F({ dx: -8, rot: -4, sx: 0.97, sy: 1.02 })], [0.42, F({ dx: 34, rot: 9, sx: 1.06, sy: 0.97 })], [1, F()]], move: [[0, 0], [0.2, 0], [0.42, 36], [1, 36]], ev: [{ t: 0.42, fn: hitFn(20 + c.power * 2.6, 90, 0.26) }] },
      a2: { name: c.light, dur: 0.3 * k, frames: [[0, F()], [0.2, F({ dx: -10, rot: 5, sx: 0.97, sy: 0.98 })], [0.42, F({ dx: 38, rot: -9, sx: 1.07, sy: 1.0, dy: -6 })], [1, F()]], move: [[0, 0], [0.2, 0], [0.42, 40], [1, 40]], ev: [{ t: 0.42, fn: hitFn(22 + c.power * 2.8, 100, 0.28) }] },
      a3: { name: c.light, dur: 0.46 * k, frames: [[0, F()], [0.4, F({ dx: -20, rot: -11, sx: 0.96, sy: 0.95 })], [0.6, F({ dx: 62, rot: 16, sx: 1.1, sy: 0.96 })], [1, F()]], move: [[0, 0], [0.4, -12], [0.6, 62], [1, 62]], ev: [{ t: 0.6, fn: hitFn(36 + c.power * 4, 260, 0.4, 1) }] },
    };
  }
  function qSkill(c) { // Q: heavy skill, cooldown 1.2s
    const k = 1.3 - c.speed * 0.045, big = 0.8 + c.power * 0.05;
    return { name: c.heavy, dur: 0.6 * k, frames: [[0, F()], [0.45, F({ dx: -26, rot: -14, sx: 0.96, sy: 0.93 })], [0.62, F({ dx: 70 * big, rot: 18, sx: 1.1, sy: 0.95 })], [1, F()]], move: [[0, 0], [0.45, -20], [0.62, 90 * big], [1, 90 * big]],
      ev: [{ t: 0.62, fn: (g, f) => g.strike(f, { dmg: 46 + c.power * 5, reach: 150 + c.range * 7, kb: 280, stun: 0.45, color: c.color, shake: 6 }) }] };
  }

  const SK = {};

  /* ========================= TIKBALANG ========================= */
  SK.tikbalang = (c) => ({
    e: { // Maze Hex
      dur: 1.0, frames: [[0, F()], [0.25, F({ rot: -12, sy: 1.07, sx: 0.96, dx: -14 })], [0.45, F({ rot: 8, dx: 20, sy: 1.04 })], [0.7, F({ rot: 4, dx: 10 })], [1, F()]],
      ev: [{ t: 0.45, fn: (g, f) => { g.shock(f.x + f.face * 50, g.mid(f), 70, [190, 120, 255]);
        g.proj({ owner: f, x: f.x + f.face * 70, y: g.mid(f), vx: f.face * 680, r: 38, color: c.color, shape: 'arcane', dmg: 30, kb: 80, status: ['dizzy', 3], life: 1.6 }); } }],
    },
    w: { // Gallop Rush
      dur: 0.85,
      pose: (t) => { const b = kf([[0, F()], [0.15, F({ dx: -20, rot: -8, sy: 0.94 })], [0.3, F({ dx: 30, rot: 8 })], [0.9, F({ dx: 30, rot: 6 })], [1, F()]], t); if (t > 0.18 && t < 0.88) b.dy += hop(t, 30, 26); return b; },
      move: [[0, 0], [0.15, -20], [0.3, 120], [0.8, 440], [1, 440]],
      tick: (g, f, t) => { if (t > 0.2 && t < 0.85) { g.trail(f); g.dustAt(f.x - f.face * 30, 3); if (Math.random() < 0.4) Fx.spark(f.x - f.face * 30, GY - 6, { n: 2, up: 1, speed: 260, col: [210, 150, 255] }); } },
      ev: [{ t: 0.82, fn: (g, f) => g.strike(f, { dmg: 70, reach: 170, kb: 320, stun: 0.5, color: c.color, shake: 7 }) }],
    },
    r: { // Stampede
      dur: 2.3,
      pose: (t) => { const b = F({ dx: 20, rot: 7 }); b.dy = hop(t, 34, 30); if (t < 0.06) b.dx = -20 * (t / 0.06); if (t > 0.94) { b.dy = 0; b.dx = 20 * (1 - t) / 0.06; } return b; },
      move: [[0, 0], [0.08, -40], [0.28, 300], [0.36, 300], [0.5, -40], [0.66, 300], [0.74, 300], [0.88, -40], [1, 300]],
      tick: (g, f) => { g.trail(f); g.dustAt(f.x - f.face * 30, 2); },
      ev: [{ t: 0.3, fn: (g, f) => g.strike(f, { dmg: 45, reach: 190, kb: 160, stun: 0.4, color: c.color, shake: 6 }) },
           { t: 0.68, fn: (g, f) => g.strike(f, { dmg: 45, reach: 190, kb: 160, stun: 0.4, color: c.color, shake: 6 }) },
           { t: 0.98, fn: (g, f) => { g.strike(f, { dmg: 90, reach: 200, kb: 520, launch: 600, stun: 0.7, color: c.color, shake: 14 }); g.overlay('#ffffff', 0.45, 0.2); } }],
    },
    x: { // Wild Herd (super)
      dur: 2.7, super: 'WILD HERD',
      frames: [[0, F()], [0.12, F({ rot: -10, sy: 1.08, dx: -12 })], [0.3, F({ rot: 6, dx: 14 })], [1, F()]],
      ev: [{ t: 0.1, fn: (g, f) => { g.overlay('#1a0830', 0.55, 2.1); g.herd(f, { n: 7, color: '#b46bff', dur: 1.5 }); } },
        ...[0.3, 0.4, 0.5, 0.6, 0.7].map((tt) => ({ t: tt, fn: (g, f) => g.strike(f, { dmg: 38, reach: 9999, kb: 140, stun: 0.5, color: c.color, shake: 7, slash: false, unblock: true }) })),
        { t: 0.8, fn: (g, f) => { g.strike(f, { dmg: 80, reach: 9999, kb: 520, launch: 560, stun: 0.9, color: c.color, shake: 16, slash: false, unblock: true }); g.overlay('#ffffff', 0.5, 0.25); } }],
    },
  });

  /* ========================= DIWATA ========================= */
  SK.diwata = (c) => ({
    e: { // Bloom Wall
      dur: 1.0, frames: [[0, F()], [0.3, F({ dy: -40, sy: 1.04 })], [0.55, F({ dy: -48, rot: -4, dx: 10 })], [1, F()]],
      ev: [{ t: 0.5, fn: (g, f) => { const x = f.x + f.face * 200; g.wall(f, x, 3.5); Fx.petal(x, 400, { n: 18, spread: 70, speed: 200 });
        const t = g.target(f); if (Math.abs(t.x - x) < 90) g.strike(f, { dmg: 25, reach: 9999, kb: 240, stun: 0.5, color: c.color, slash: false }); } }],
    },
    w: { // Sampaguita Seed
      dur: 0.9, frames: [[0, F()], [0.3, F({ rot: -6, dx: -8, dy: -8 })], [0.5, F({ rot: 6, dx: 20, dy: -14 })], [1, F()]],
      ev: [{ t: 0.45, fn: (g, f) => { const t = g.target(f), y0 = g.mid(f) - 40, fl = (380 + Math.sqrt(380 * 380 + 2 * 950 * (GY - y0))) / 950, dx = t.x - f.x - f.face * 40;
        g.proj({ owner: f, x: f.x + f.face * 40, y: y0, vx: dx / fl, vy: -380, grav: 950, r: 12, color: '#ffffff', shape: 'seed', life: 3, noHit: true,
          onLand: (p) => { g.shock(p.x, GY, 110, [160, 255, 140]); Fx.petal(p.x, GY - 30, { n: 22, spread: 60, speed: 240, vy: -240 }); Fx.leaf(p.x, GY - 30, { n: 8, speed: 220 });
            if (Math.abs(p.x - t.x) < 120) { g.status(t, 'root', 2); g.strike(f, { dmg: 35, reach: 9999, kb: 0, color: c.color, slash: false }); } } }); } }],
    },
    r: { // Sampaguita Storm
      dur: 2.6,
      pose: (t) => { const b = kf([[0, F()], [0.15, F({ dy: -70, sy: 1.05 })], [0.88, F({ dy: -76 })], [1, F()]], t); b.rot += Math.sin(t * 18) * 3; return b; },
      tick: (g, f, t) => { if (t > 0.15 && t < 0.9) { Fx.petal(60 + Math.random() * 840, -10, { n: 2, spread: 0, vy: 140, g: 120, speed: 60, size: 1.2 }); if (Math.random() < 0.2) Fx.glow(f.x, GY - f.h - 160, { size: 60, life: 0.4, col: [200, 255, 170], a: 0.5 }); } },
      ev: [0.3, 0.42, 0.54, 0.66, 0.78].map((tt) => ({ t: tt, fn: (g, f) => g.strike(f, { dmg: 22, reach: 9999, kb: 40, stun: 0.3, color: c.color, slash: false, shake: 2 }) }))
        .concat([{ t: 0.9, fn: (g, f) => { g.heal(f, 60); g.shock(f.x, GY, 170, [160, 255, 140]); } }]),
    },
    x: { // Balete Grove (super)
      dur: 3.1, super: 'BALETE GROVE',
      pose: (t) => { const b = kf([[0, F()], [0.12, F({ dy: -30, sy: 1.05 })], [0.8, F({ dy: -44 })], [1, F()]], t); b.rot += Math.sin(t * 14) * 2; return b; },
      tick: (g, f, t) => { if (t > 0.2 && t < 0.85) { Fx.petal(60 + Math.random() * 840, 260 + Math.random() * 200, { n: 1, spread: 0, vy: -50, g: -20, speed: 90, size: 1.1 }); } },
      ev: [{ t: 0.1, fn: (g, f) => { g.overlay('#0a2a12', 0.5, 2.6); g.grove(f, 2.8); g.shake(8); } },
        ...[0.3, 0.4, 0.5, 0.6].map((tt) => ({ t: tt, fn: (g, f) => { g.strike(f, { dmg: 36, reach: 9999, kb: 40, stun: 0.5, color: c.color, slash: false, shake: 5, unblock: true }); g.status(g.target(f), 'root', 2.4); } })),
        { t: 0.72, fn: (g, f) => { g.strike(f, { dmg: 70, reach: 9999, kb: 260, launch: 520, stun: 0.8, color: c.color, slash: false, shake: 14, unblock: true }); g.heal(f, 110); g.overlay('#d8ffcf', 0.5, 0.3); } }],
    },
  });

  /* ========================= TIKTIK ========================= */
  SK.tiktik = (c) => ({
    e: { // Dive Screech
      dur: 1.15,
      frames: [[0, F()], [0.15, F({ sy: 0.88, sx: 1.1 })], [0.4, F({ dy: -140, sy: 1.12, sx: 0.92, rot: -10 })], [0.52, F({ dy: -150, rot: -8 })], [0.74, F({ dy: 0, rot: 55, dx: 50, sx: 0.9, sy: 1.1 })], [0.82, F({ rot: 25, sy: 0.9, sx: 1.12 })], [1, F()]],
      move: [[0, 0], [0.4, 40], [0.52, 60], [0.74, 330], [1, 330]],
      tick: (g, f, t) => { if (t > 0.5 && t < 0.76) { g.trail(f); Fx.smoke(f.x, GY - f.h - 120, { n: 1, size: 26, col: 'rgb(40,20,60)', life: 0.7, a: 0.45 }); } },
      ev: [{ t: 0.74, fn: (g, f) => { g.strike(f, { dmg: 80, reach: 150, kb: 220, stun: 0.6, color: c.color, status: ['dizzy', 1.5], shake: 9 }); g.shock(f.x, GY, 130, [255, 120, 150]); g.dustAt(f.x, 10); } }],
    },
    w: { // Wing Gust
      dur: 0.85,
      pose: (t) => { const e = env(t, 0.2, 0.8), w = Math.sin(t * 40); return F({ dy: -22 * e, sx: 1 + 0.15 * w * e, sy: 1 - 0.06 * w * e, rot: -4 * e }); },
      tick: (g, f, t) => { if (t > 0.25 && t < 0.7) { const x = f.x + f.face * (60 + Math.random() * 160), y = GY - 40 - Math.random() * 190; Fx.smoke(x, y, { n: 1, size: 20, col: 'rgb(150,150,170)', vx: f.face * 520, life: 0.5, a: 0.3, grow: 1.5 }); Fx.leaf(x, y, { n: 1, speed: 80, size: 0.8 }); } },
      ev: [0.35, 0.55].map((tt) => ({ t: tt, fn: (g, f) => g.strike(f, { dmg: 15, reach: 400, kb: 230, stun: 0.3, color: c.color, slash: false }) })),
    },
    r: { // Midnight Hunt
      dur: 1.8,
      frames: [[0, F()], [0.15, F({ sy: 0.9, sx: 1.06 })], [0.25, F({ a: 0, sy: 0.7 })], [0.55, F({ a: 0, sy: 0.7 })], [0.6, F({ a: 1, rot: 15, dx: 20 })], [0.7, F({ rot: 45, dx: 80, sx: 1.1 })], [1, F()]],
      ev: [
        { t: 0.2, fn: (g, f) => { Fx.smoke(f.x, 400, { n: 14, spread: 50, size: 56, col: 'rgb(34,16,52)', life: 1.2, a: 0.7 }); g.overlay('#1a0020', 0.45, 1.0); } },
        { t: 0.5, fn: (g, f) => { const t = g.target(f); g.tp(f, t.x + f.face * 110); Fx.smoke(f.x, 400, { n: 12, spread: 50, size: 50, col: 'rgb(34,16,52)', life: 1.0, a: 0.7 }); } },
        { t: 0.7, fn: (g, f) => { g.strike(f, { dmg: 110, reach: 190, kb: 260, stun: 0.6, color: c.color, shake: 12 }); g.overlay('#ff2040', 0.4, 0.2); } },
      ],
    },
    x: { // Night of Wings (super)
      dur: 2.6, super: 'NIGHT OF WINGS',
      pose: (t) => { const e = env(t, 0.12, 0.85); return F({ dy: -34 * e, sx: 1 + 0.1 * Math.sin(t * 36) * e, rot: -4 * e }); },
      ev: [{ t: 0.1, fn: (g, f) => { g.overlay('#2a0010', 0.6, 2.2); g.bats(f, { n: 46, dur: 1.4 }); } },
        ...[0.3, 0.4, 0.5, 0.6].map((tt) => ({ t: tt, fn: (g, f) => { g.strike(f, { dmg: 40, reach: 9999, kb: 120, stun: 0.5, color: c.color, shake: 6, slash: false, unblock: true }); g.heal(f, 12); } })),
        { t: 0.72, fn: (g, f) => { g.strike(f, { dmg: 95, reach: 9999, kb: 460, launch: 520, stun: 0.9, color: c.color, shake: 15, slash: false, unblock: true }); g.heal(f, 30); g.overlay('#ff3050', 0.5, 0.25); } }],
    },
  });

  /* ========================= KAPRE ========================= */
  SK.kapre = (c) => ({
    e: { // Smoke Ring
      dur: 1.0, frames: [[0, F()], [0.3, F({ rot: -8, dx: -14, sy: 1.03 })], [0.5, F({ rot: 4, dx: 16 })], [1, F()]],
      ev: [{ t: 0.45, fn: (g, f) => { Fx.smoke(f.x + f.face * 60, g.mid(f) - 70, { n: 8, spread: 14, size: 26, vx: f.face * 180, col: 'rgb(214,214,214)', life: 1.1, a: 0.6 });
        g.proj({ owner: f, x: f.x + f.face * 90, y: g.mid(f) - 70, vx: f.face * 360, r: 40, grow: 55, color: '#d8d8d8', shape: 'smoke', dmg: 20, kb: 60, status: ['blind', 3], life: 2.2 }); } }],
    },
    w: { // Bark Skin
      dur: 1.2, frames: [[0, F()], [0.25, F({ sy: 0.93, sx: 1.07 })], [0.5, F({ sy: 1.07, sx: 0.98 })], [0.7, F({ sy: 0.97, sx: 1.04 })], [1, F()]],
      ev: [{ t: 0.45, fn: (g, f) => { g.armor(f, 4); g.aura(f, '#a87a42', 4); Fx.debris(f.x, GY - f.h - 150, { n: 16, kind: 'wood', size: 11, speed: 380 }); Fx.leaf(f.x, GY - f.h - 140, { n: 12, spread: 60, speed: 260 }); g.shock(f.x, GY, 120, [190, 150, 90]); g.shake(4); } }],
    },
    r: { // Acacia Slam
      dur: 1.9,
      frames: [[0, F()], [0.3, F({ rot: -22, dy: -14, sy: 1.1, dx: -20 })], [0.5, F({ rot: -26, dy: -30, sy: 1.12 })], [0.62, F({ rot: 28, dx: 90, sy: 0.92, sx: 1.1 })], [0.8, F({ rot: 22, dx: 80 })], [1, F()]],
      move: [[0, 0], [0.5, -10], [0.62, 120], [1, 120]],
      ev: [{ t: 0.45, fn: (g, f) => { Fx.dust(f.x, GY, { n: 8, spread: 40, size: 26 }); Fx.debris(f.x, GY - 4, { n: 8, up: 1, kind: 'dirt', size: 10, speed: 260 }); } },
        { t: 0.6, fn: (g, f) => { g.treeSwing(f, { height: 470, from: -2.2, to: 0.7, dur: 0.34, x: 40, y: 190 }); } },
        { t: 0.7, fn: (g, f) => { g.strike(f, { dmg: 150, reach: 270, kb: 460, launch: 360, stun: 0.9, color: c.color, shake: 18, slash: false }); const ix = f.x + f.face * 190; Fx.treeBurst(ix, GY - 10, 1.1); g.shock(ix, GY, 240, [200, 170, 110]); g.dustAt(ix, 14); } }],
    },
    x: { // Ancient Balete (super)
      dur: 2.6, super: 'ANCIENT BALETE',
      frames: [[0, F()], [0.15, F({ rot: -14, dy: -16, sy: 1.1, dx: -16 })], [0.4, F({ rot: -22, dy: -24, sy: 1.14 })], [0.55, F({ rot: 20, dx: 40, sy: 0.92, sx: 1.08 })], [1, F()]],
      ev: [{ t: 0.1, fn: (g, f) => { g.overlay('#071a05', 0.55, 2.0); g.shake(6); Fx.leaf(480, 100, { n: 30, spread: 420, speed: 80, size: 1 }); } },
        { t: 0.3, fn: (g, f) => g.treeFall(f, { height: 760, dur: 0.75 }) },
        { t: 0.58, fn: (g, f) => { const t = g.target(f); g.strike(f, { dmg: 300, reach: 9999, kb: 280, launch: 460, stun: 1.4, color: c.color, shake: 26, slash: false, unblock: true }); Fx.treeBurst(t.x, GY - 10, 2.0); g.shock(t.x, GY, 360, [200, 170, 110]); g.dustAt(t.x, 24); g.overlay('#ffffff', 0.4, 0.2); } }],
    },
  });

  /* ========================= DUWENDE ========================= */
  SK.duwende = (c) => {
    const burrow = (hitT, hitFn, dur, tpT) => ({
      dur,
      frames: [[0, F()], [0.12, F({ sy: 0.9, sx: 1.06 })], [0.28, F({ sink: 1, sy: 0.9 })], [0.62, F({ sink: 1, sy: 0.9 })], [0.74, F({ sink: 0, sy: 1.14, sx: 0.92 })], [0.86, F({ sy: 0.96 })], [1, F()]],
      tick: (g, f, t) => { if ((t > 0.1 && t < 0.3) || (t > 0.62 && t < 0.76)) { Fx.debris(f.x, GY - 4, { n: 1, up: 1, kind: 'dirt', size: 8, speed: 220 }); Fx.dust(f.x, GY, { n: 1, spread: 20, size: 18 }); } },
      ev: [{ t: tpT, fn: (g, f) => { const t = g.target(f); g.tp(f, t.x + f.face * 100); } }, { t: hitT, fn: hitFn }],
    });
    return {
      e: { // Bad Luck Charm
        dur: 1.0,
        pose: (t) => { const e = t < 0.6 ? 1 : 0; return F({ dy: hop(t, 22, 18) * e, rot: Math.sin(t * 18) * 6 * e, sx: 1 + 0.03 * Math.sin(t * 36) * e }); },
        ev: [{ t: 0.55, fn: (g, f) => { const t = g.target(f);
          g.proj({ owner: f, x: f.x + f.face * 50, y: g.mid(f) - 20, vx: (t.x - f.x) / 0.6, vy: -240, grav: 800, r: 14, color: c.color, shape: 'coin', dmg: 25, kb: 60, status: ['curse', 4], life: 2 }); } }],
      },
      w: burrow(0.74, (g, f) => { g.strike(f, { dmg: 55, reach: 140, kb: 160, launch: 300, stun: 0.6, color: c.color, shake: 6 }); g.dustAt(f.x, 8); Fx.debris(f.x, GY - 6, { n: 10, up: 1, kind: 'dirt', size: 11, speed: 380 }); }, 1.4, 0.45),
      r: burrow(0.76, (g, f) => { const t = g.target(f); Fx.debris(t.x, GY - 6, { n: 26, up: 1, kind: 'dirt', size: 14, speed: 640 }); Fx.debris(t.x, GY - 6, { n: 10, up: 1, kind: 'rock', size: 14, speed: 560 }); g.dustAt(t.x, 18); g.shock(t.x, GY, 220, [190, 150, 90]);
        g.strike(f, { dmg: 120, reach: 9999, kb: 40, launch: 760, stun: 1.0, color: c.color, shake: 15, slash: false, status: ['dizzy', 2] }); g.overlay('#ffe9a0', 0.35, 0.2); }, 1.8, 0.4),
      x: { // Rain of Fortune (super)
        dur: 3.0, super: 'RAIN OF FORTUNE',
        pose: (t) => { const e = env(t, 0.1, 0.85); return F({ dy: hop(t, 26, 16) * e, rot: Math.sin(t * 16) * 5 * e }); },
        tick: (g, f, t) => { if (t > 0.12 && t < 0.8) { const tx = g.target(f).x; for (let i = 0; i < 2; i++) Fx.coin(tx + (Math.random() - 0.5) * 420, -20, { n: 1, vy: 520, speed: 120 }); if (Math.random() < 0.3) Fx.glow(tx + (Math.random() - 0.5) * 300, 460, { size: 70, life: 0.4, col: [255, 220, 100], a: 0.7 }); } },
        ev: [{ t: 0.1, fn: (g, f) => { g.overlay('#3a2a00', 0.45, 2.4); g.beam(g.target(f).x, [255, 224, 120], 2.2); } },
          ...[0.22, 0.3, 0.38, 0.46, 0.54, 0.62, 0.7].map((tt) => ({ t: tt, fn: (g, f) => { g.strike(f, { dmg: 32, reach: 9999, kb: 60, stun: 0.35, color: c.color, slash: false, shake: 4, unblock: true }); Fx.explosion && Fx.spark(g.target(f).x, 330, { n: 14, speed: 420, col: [255, 220, 120] }); } })),
          { t: 0.78, fn: (g, f) => { g.status(g.target(f), 'curse', 5); g.strike(f, { dmg: 70, reach: 9999, kb: 300, launch: 520, stun: 0.8, color: c.color, slash: false, shake: 14, unblock: true }); g.overlay('#fff0b0', 0.5, 0.25); } }],
      },
    };
  };

  /* ========================= SANTELMO ========================= */
  SK.santelmo = (c) => ({
    e: { // Flicker Dash
      dur: 0.75,
      frames: [[0, F()], [0.15, F({ sx: 1.22, sy: 0.78 })], [0.25, F({ a: 0, sx: 0.7, sy: 1.3 })], [0.5, F({ a: 0, sx: 0.7, sy: 1.3 })], [0.58, F({ a: 1, sx: 0.85, sy: 1.2 })], [0.72, F({ sx: 1.1, sy: 0.95 })], [1, F()]],
      ev: [{ t: 0.22, fn: (g, f) => { Fx.fire(f.x, 400, { n: 14, spread: 30, size: 40, life: 0.6 }); Fx.spark(f.x, 400, { n: 20, speed: 420 }); } },
           { t: 0.5, fn: (g, f) => { const t = g.target(f); g.tp(f, t.x + f.face * 100); Fx.fire(f.x, 400, { n: 14, spread: 30, size: 40, life: 0.6, blue: true }); } },
           { t: 0.58, fn: (g, f) => g.strike(f, { dmg: 65, reach: 150, kb: 200, stun: 0.5, color: c.color, shake: 6 }) }],
    },
    w: { // Spark Burst
      dur: 0.8,
      frames: [[0, F()], [0.3, F({ sx: 1.25, sy: 0.75 })], [0.45, F({ sx: 0.8, sy: 1.3, dy: -10 })], [0.7, F({ sx: 1.1, sy: 0.95 })], [1, F()]],
      ev: [{ t: 0.45, fn: (g, f) => { Fx.explosion(f.x, g.mid(f), 0.8); g.shock(f.x, GY, 220, [255, 170, 80]); g.overlay('#ffcf80', 0.3, 0.15); g.strike(f, { dmg: 50, reach: 220, kb: 300, stun: 0.5, color: c.color, shake: 9, slash: false }); } }],
    },
    r: { // Wildfire Wisp
      dur: 2.0,
      pose: (t) => { const b = kf([[0, F()], [0.2, F({ sy: 0.88, sx: 1.05 })], [0.4, F({ sx: 1.3, sy: 1.3, dy: -10 })], [0.85, F({ sx: 1.3, sy: 1.3, dy: -10 })], [1, F()]], t); const w = Math.sin(t * 40) * 0.03; b.sx += w; b.sy -= w; return b; },
      tick: (g, f, t) => { if (t > 0.3 && t < 0.9) { Fx.fire(f.x + (Math.random() - 0.5) * 100, GY - f.h - 60 - Math.random() * 120, { n: 1, size: 30, life: 0.7, blue: Math.random() < 0.5 }); Fx.ember(f.x, GY - f.h - 150, { n: 1, speed: 120 }); } },
      ev: [{ t: 0.4, fn: (g, f) => { g.overlay('#ff6a00', 0.3, 0.3); g.proj({ owner: f, x: f.x + f.face * 80, y: g.mid(f), vx: f.face * 820, r: 50, color: '#ff8a3d', shape: 'fire', dmg: 40, kb: 120, status: ['burn', 4], life: 1.5, onHit: (p) => Fx.explosion(p.x, p.y, 0.9) }); } }],
    },
    x: { // Hellfire Orb (super)
      dur: 3.0, super: 'HELLFIRE ORB',
      pose: (t) => { const b = kf([[0, F()], [0.15, F({ sy: 0.88, sx: 1.05 })], [0.3, F({ sx: 1.35, sy: 1.35, dy: -14 })], [0.8, F({ sx: 1.35, sy: 1.35, dy: -14 })], [1, F()]], t); const w = Math.sin(t * 40) * 0.03; b.sx += w; b.sy -= w; return b; },
      tick: (g, f, t) => { if (t > 0.2 && t < 0.8) { Fx.fire(f.x + (Math.random() - 0.5) * 120, GY - f.h - 70 - Math.random() * 140, { n: 2, size: 34, life: 0.8, blue: Math.random() < 0.5 }); } },
      ev: [{ t: 0.12, fn: (g, f) => { g.overlay('#3a0a00', 0.55, 2.2); g.shake(8); g.fireOrb(f, { dur: 0.85 }); } },
        { t: 0.42, fn: (g, f) => { const t = g.target(f); g.strike(f, { dmg: 280, reach: 9999, kb: 300, launch: 520, stun: 1.2, color: c.color, slash: false, shake: 24, unblock: true, status: ['burn', 5] }); Fx.explosion(t.x, GY - 90, 2.3); g.shock(t.x, GY, 380, [255, 150, 60]); g.fires(t.x, 4.5, f); g.overlay('#ffffff', 0.6, 0.25); } }],
    },
  });

  /* ========================= SIRENA ========================= */
  SK.sirena = (c) => ({
    e: { // Whirlpool Grab
      dur: 1.4, frames: [[0, F()], [0.2, F({ dx: -10, rot: -5 })], [0.35, F({ dx: 50, rot: 10, sx: 1.06 })], [0.8, F({ dx: 40, rot: 6 })], [1, F()]],
      ev: [{ t: 0.35, fn: (g, f) => { const t = g.target(f);
          if ((t.x - f.x) * f.face < 320) { g.pull(t, f.x + f.face * 95, 0.35); g.whirl(t, 0.9); }
          Fx.splash(f.x + f.face * 70, GY - 90, 0.8); } },
        { t: 0.65, fn: (g, f) => { const t = g.target(f); if (Math.abs(t.x - f.x) < 160) { g.spin(t, 0.5); g.strike(f, { dmg: 90, reach: 200, kb: 420, launch: 380, stun: 0.9, color: c.color, shake: 10, slash: false }); Fx.splash(t.x, GY - 40, 1.4); } } }],
    },
    w: { // Wave Surf
      dur: 0.9,
      pose: (t) => { const e = env(t, 0.15, 0.8); return F({ rot: (-6 + 12 * t) * e, dy: -8 * e + Math.sin(t * 22) * 3 * e, dx: 10 * e }); },
      move: [[0, 0], [0.2, 40], [0.7, 380], [1, 420]],
      tick: (g, f, t) => { if (t > 0.1 && t < 0.8) { g.trail(f); Fx.waveSpray(f.x - f.face * 20, f.face, 40); } },
      ev: [{ t: 0, fn: (g, f) => g.fx(0.9, 'back', (ctx, u) => Fx.drawWave(ctx, f.x - f.face * 6, f.face, 74, 190, u * 3, 1 - Math.max(0, u - 0.82) / 0.18)) },
        { t: 0.7, fn: (g, f) => { g.strike(f, { dmg: 55, reach: 170, kb: 240, stun: 0.5, color: c.color, shake: 6 }); Fx.splash(f.x + f.face * 90, GY - 30, 1.1); } }],
    },
    r: { // Siren's Song
      dur: 2.4,
      pose: (t) => { const e = env(t, 0.12, 0.85), w = Math.sin(t * 30); return F({ dy: -12 * e, sy: 1 + 0.05 * w * e, sx: 1 - 0.02 * w * e, rot: Math.sin(t * 9) * 3 * e }); },
      tick: (g, f, t) => { if (t > 0.1 && t < 0.85 && Math.random() < 0.2) Fx.note(f.x + f.face * 40, g.mid(f) - 110, { vx: f.face * (80 + Math.random() * 140), vy: -60 - Math.random() * 60, size: 18 + Math.random() * 14, col: '#d6fbff' }); },
      ev: [{ t: 0.12, fn: (g, f) => { g.shock(f.x + f.face * 30, g.mid(f) - 110, 160, [120, 230, 255]); g.status(g.target(f), 'charm', 3); } },
           { t: 0.4, fn: (g, f) => g.shock(f.x + f.face * 30, g.mid(f) - 110, 220, [120, 230, 255]) },
           { t: 0.7, fn: (g, f) => g.shock(f.x + f.face * 30, g.mid(f) - 110, 280, [120, 230, 255]) },
           { t: 0.92, fn: (g, f) => { g.strike(f, { dmg: 100, reach: 220, kb: 380, launch: 200, stun: 0.8, color: c.color, shake: 12 }); g.overlay('#aefcff', 0.35, 0.2); Fx.splash(f.x + f.face * 100, GY - 40, 1.2); } }],
    },
    x: { // Bagyong Dagat (super)
      dur: 3.2, super: 'BAGYONG DAGAT',
      pose: (t) => { const e = env(t, 0.1, 0.85), w = Math.sin(t * 22); return F({ dy: -26 * e, sy: 1 + 0.04 * w * e, rot: Math.sin(t * 7) * 3 * e }); },
      tick: (g, f, t) => { if (t > 0.08 && t < 0.9) { for (let i = 0; i < 3; i++) Fx.water(Math.random() * 960, -10, { n: 1, vx: -120, vy: 900, speed: 0, size: 2.5 }); } },
      ev: [{ t: 0.06, fn: (g, f) => { g.overlay('#04162e', 0.6, 2.8); g.lightning(2.2); g.shake(8); } },
        { t: 0.28, fn: (g, f) => g.tide(f, { h: 330, len: 560, speed: 560, dmg: 270, from: f.x - f.face * 420, super: true }) }],
    },
  });

  /* ========================= BAKUNAWA ========================= */
  SK.bakunawa = (c) => ({
    e: { // Eclipse
      dur: 1.6, frames: [[0, F()], [0.25, F({ sy: 0.95, sx: 1.04 })], [0.5, F({ dy: -12, sx: 1.12, sy: 1.12 })], [1, F()]],
      ev: [{ t: 0.35, fn: (g, f) => { g.overlay('#05051a', 0.6, 3.6); g.aura(f, '#ffcf5a', 5); g.shake(8); g.moon(3.6); g.buff(f, 'eclipse', 5); } }],
    },
    w: { // Wave Crash
      dur: 1.0, frames: [[0, F()], [0.3, F({ rot: -10, dx: -20, sy: 0.95 })], [0.5, F({ rot: 14, dx: 40 })], [1, F()]],
      ev: [{ t: 0.5, fn: (g, f) => { g.tide(f, { h: 120, len: 260, speed: 700, dmg: 60, from: f.x + f.face * 60 }); g.shake(6); } }],
    },
    r: { // Moon Devour
      dur: 1.9, frames: [[0, F()], [0.3, F({ dx: -30, rot: -8, sy: 0.94 })], [0.5, F({ dx: 100, sx: 1.22, sy: 0.95, rot: 6 })], [0.66, F({ dx: 100, sx: 1.3, sy: 0.95 })], [1, F()]],
      move: [[0, 0], [0.3, -20], [0.5, 150], [0.7, 150], [1, 150]],
      ev: [{ t: 0.5, fn: (g, f) => { const t = g.target(f);
          if ((t.x - f.x) * f.face < 300) { g.strike(f, { dmg: 140, reach: 9999, kb: 0, color: c.color, slash: false, shake: 14 }); g.swallow(t); }
          g.shock(f.x + f.face * 100, g.mid(f) - 90, 200, [255, 233, 160]); g.overlay('#ffcf5a', 0.45, 0.3); } },
        { t: 0.86, fn: (g, f) => { g.spit(g.target(f), f.face * 520); Fx.glow(f.x + f.face * 120, g.mid(f), { size: 200, life: 0.4, col: [255, 233, 160] }); Fx.spark(f.x + f.face * 120, g.mid(f), { n: 24, speed: 520, col: [255, 233, 160] }); } }],
    },
    x: { // Lunar Devour (super)
      dur: 3.3, super: 'LUNAR DEVOUR',
      frames: [[0, F()], [0.12, F({ dy: -10, sx: 1.1, sy: 1.1 })], [0.8, F({ dy: -14, sx: 1.12, sy: 1.12 })], [1, F()]],
      ev: [{ t: 0.05, fn: (g, f) => { g.overlay('#02020f', 0.7, 3.0); g.moon(3.0); g.shake(10); } },
        { t: 0.22, fn: (g, f) => g.dragon(f, { dur: 1.5, scale: 3.4 }) },
        { t: 0.5, fn: (g, f) => { const t = g.target(f); g.strike(f, { dmg: 330, reach: 9999, kb: 0, stun: 1.6, color: c.color, slash: false, shake: 24, unblock: true }); g.swallow(t); g.overlay('#ffcf5a', 0.6, 0.35); Fx.glow(t.x, 330, { size: 320, life: 0.5, col: [255, 220, 130], a: 1 }); } },
        { t: 0.76, fn: (g, f) => { g.spit(g.target(f), f.face * 600); Fx.splash(g.target(f).x, GY - 30, 1.6); } }],
    },
  });

  const actions = {};
  function build(chars) {
    chars.forEach((c) => { const sk = (SK[c.id] || (() => ({})))(c); actions[c.id] = Object.assign({}, basics(c), { q: qSkill(c) }, sk); const A = actions[c.id]; A.a1.slot = 'a1'; });
    return actions;
  }
  root.Motion = { D, F, kf, mv, build, actions, SK };
})(window);
