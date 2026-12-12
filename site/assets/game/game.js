/* game.js - Halimaw Clash: menus, input, CPU AI, rounds, HUD, audio and the main loop. */
(function () {
  const { W, H, GY, CH, byId, S, imgs } = Eng, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const cv = document.getElementById('game'), c = cv.getContext('2d');
  const FONT_H = '"Big Shoulders Display", Impact, sans-serif', FONT_B = '"DM Sans", system-ui, sans-serif';
  const Q = new URLSearchParams(location.search);

  /* ---------- audio ---------- */
  let AC = null, muted = localStorage.getItem('hc_mute') === '1';
  function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function tone(f, d, type, v, slide, delay) { const a = ac(); if (!a || muted) return; const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d); g.gain.setValueAtTime(v || 0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.02); }
  function noise(d, v, hp, delay) { const a = ac(); if (!a || muted) return; const t = a.currentTime + (delay || 0), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(); f.type = hp ? 'highpass' : 'lowpass'; f.frequency.value = hp || 1800; s.buffer = b; g.gain.value = v || 0.2; s.connect(f); f.connect(g); g.connect(a.destination); s.start(t); }
  const SFX = {
    hit: () => { noise(0.1, 0.22, 900); tone(180, 0.09, 'square', 0.1, 0.5); },
    heavy: () => { noise(0.22, 0.32, 400); tone(90, 0.25, 'sawtooth', 0.2, 0.4); },
    block: () => { tone(520, 0.07, 'triangle', 0.12, 0.7); noise(0.05, 0.12, 2400); },
    parry: () => { tone(1500, 0.12, 'sine', 0.16, 0.6); tone(2200, 0.18, 'sine', 0.1, 0.7, 0.04); },
    break: () => { noise(0.4, 0.3, 300); tone(140, 0.4, 'sawtooth', 0.18, 0.3); },
    dodge: () => { noise(0.14, 0.14, 2600); tone(600, 0.12, 'sine', 0.06, 1.8); },
    skill: () => { tone(300, 0.2, 'sawtooth', 0.11, 2.2); noise(0.18, 0.12, 1800); },
    cine: () => { tone(110, 1.0, 'sawtooth', 0.16, 2.8); tone(220, 1.0, 'square', 0.08, 2.4); noise(0.8, 0.14, 700); },
    super: () => { tone(70, 0.8, 'sawtooth', 0.22, 0.4); noise(0.6, 0.3, 300); tone(660, 0.3, 'triangle', 0.1, 0.5, 0.05); },
    ko: () => { tone(220, 0.8, 'sawtooth', 0.2, 0.2); noise(0.5, 0.3, 300); },
    ui: () => tone(720, 0.06, 'square', 0.07, 1.3), ok: () => { tone(520, 0.08, 'square', 0.08); tone(780, 0.12, 'square', 0.08, 1, 0.07); },
    round: () => { tone(330, 0.2, 'triangle', 0.14); tone(330, 0.2, 'triangle', 0.14, 1, 0.25); }, fight: () => { tone(220, 0.4, 'sawtooth', 0.18, 2); noise(0.3, 0.2, 1200); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, 1, i * 0.14)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.1, 1, i * 0.16)),
  };
  Eng.onSfx = (n) => SFX[n] && SFX[n]();

  /* ---------- input ---------- */
  const down = {}, edge = {}; let touchOn = false;
  const KEYS = {
    0: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: ['ArrowDown', 'KeyZ'], atk: 'Space', dodge: ['ShiftLeft', 'ShiftRight'], q: 'KeyQ', w: 'KeyW', e: 'KeyE', r: 'KeyR', x: 'KeyX' },
    1: { left: 'KeyJ', right: 'KeyL', jump: 'KeyI', block: ['KeyK'], atk: 'Semicolon', dodge: ['Comma'], q: 'Digit7', w: 'Digit8', e: 'Digit9', r: 'Digit0', x: 'KeyP' },
  };
  const touch = { held: {}, edge: {} };
  const P = [{}, {}];
  const is = (k, code) => (Array.isArray(k) ? k.includes(code) : k === code);
  addEventListener('keydown', (e) => { if (Online.panelOpen) { if (e.code === 'Escape') Online.hidePanel(); return; } if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space|Tab)/.test(e.code) || ['Comma', 'Semicolon'].includes(e.code)) e.preventDefault(); ac(); if (!down[e.code]) { edge[e.code] = true; sceneKey(e.code); } down[e.code] = true; });
  addEventListener('keyup', (e) => { down[e.code] = false; });
  addEventListener('blur', () => { for (const k in down) down[k] = false; });
  function held(side, name) { const k = KEYS[side][name]; if (Array.isArray(k)) return k.some((x) => down[x]); return !!down[k]; }
  function pressed(side, name) { const k = KEYS[side][name]; return Array.isArray(k) ? k.some((x) => edge[x]) : !!edge[k]; }
  function humanIntent(side) {
    const I = { mv: (held(side, 'right') ? 1 : 0) - (held(side, 'left') ? 1 : 0), jump: pressed(side, 'jump'), atk: pressed(side, 'atk'), block: held(side, 'block'), dodge: pressed(side, 'dodge'), skill: null };
    ['q', 'w', 'e', 'r', 'x'].forEach((k) => { if (pressed(side, k)) I.skill = k; });
    if (side === 0 && touchOn) { const t = touch; I.mv += (t.held.right ? 1 : 0) - (t.held.left ? 1 : 0); I.mv = clamp(I.mv, -1, 1); I.block = I.block || !!t.held.block; I.jump = I.jump || !!t.edge.jump; I.atk = I.atk || !!t.edge.atk; I.dodge = I.dodge || !!t.edge.dodge; ['q', 'w', 'e', 'r', 'x'].forEach((k) => { if (t.edge[k]) I.skill = k; }); }
    return I;
  }

  /* ---------- CPU ---------- */
  function cpuIntent(f, o, dt) {
    const a = f.ai || (f.ai = { t: 0, mv: 0, block: 0, hold: 0, react: 0 }), L = f.lvl, I = { mv: a.mv, jump: false, atk: false, block: a.block > 0, dodge: false, skill: null };
    a.t -= dt; a.block -= dt; a.react -= dt; const dist = Math.abs(o.x - f.x), threat = o.act && dist < 300 && (o.act.slot || '').length;
    if (threat && a.react <= 0 && f.stun <= 0 && !f.act) { a.react = 0.35 - L * 0.2; const r = Math.random(); if (r < 0.15 + L * 0.5) { a.block = 0.35 + Math.random() * 0.3; I.block = true; } else if (r < 0.28 + L * 0.5 && f.dcd <= 0) { I.dodge = true; I.mv = -f.face; } else if (r < 0.4 + L * 0.5 && o.act.slot !== 'x') I.jump = Math.random() < 0.3; }
    if (a.t <= 0) { a.t = 0.12 + (1 - L) * 0.35 + Math.random() * 0.15; const want = 120 + f.def.range * 28 + (f.def.range > 7 ? 120 : 0); a.mv = dist > want + 60 ? f.face : dist < want - 80 ? -f.face : Math.random() < 0.3 ? f.face * (Math.random() < 0.5 ? 1 : -1) : 0;
      if (f.act || f.stun > 0 || f.hidden) return I; const r = Math.random();
      if (f.mt >= 100 && dist < 700 && r < 0.7) I.skill = 'x';
      else if (f.cd[3] <= 0 && dist < 650 && r < 0.3 + L * 0.2) I.skill = 'r';
      else if (f.cd[2] <= 0 && dist < 520 && r < 0.4) I.skill = 'e';
      else if (f.cd[1] <= 0 && dist > 120 && dist < 560 && r < 0.45) I.skill = 'w';
      else if (f.cd[0] <= 0 && dist < 280 && r < 0.5) I.skill = 'q';
      else if (dist < 200 && r < 0.35 + L * 0.5) I.atk = true;
      else if (dist < 240 && f.chainT > 0 && r < 0.8) I.atk = true;
      else if (Math.random() < 0.04 + L * 0.03) I.jump = true;
      a.mv = I.skill || I.atk ? 0 : a.mv; I.mv = a.mv; } else I.mv = a.mv; return I;
  }

  /* ---------- scene state ---------- */
  const M = { scene: 'title', cur: 0, mode: 'arcade', sel: [0, 0], pick: 0, stage: 0, order: [], bg: 0, t: 0, pausedFrom: null, fight: null, result: null, hover: -1 };
  const heads = {};
  let ready = 0;
  CH.forEach((ch) => { const a = new Image(); a.onload = () => { ready++; }; a.src = 'assets/fighters/' + ch.id + '.webp'; imgs[ch.id] = a; const h = new Image(); h.src = 'assets/fighters/' + ch.id + '-head.webp'; heads[ch.id] = h; });

  const MENU = [['1P ARCADE', 'arcade'], ['2P VERSUS', 'versus'], ['TRAINING', 'training'], ['ONLINE', 'online'], ['HOW TO PLAY', 'howto']];
  const menuY = (i) => 256 + i * 52, ONL = ['QUICK MATCH', 'CREATE ROOM', 'JOIN ROOM', 'ACCOUNT', 'RANKS', 'BACK'], onlY = (i) => 168 + i * 46;
  function go(scene) { M.scene = scene; M.t = 0; SFX.ui(); }
  function startMatch(p1, p2, mode, lvl) {
    Eng.reset(); const a = Eng.makeFighter(byId[p1], 0), b = Eng.makeFighter(byId[p2], 1);
    a.human = true; b.human = mode === 'versus'; b.ai = null; b.lvl = lvl || 0.5; S.fighters = [a, b]; S.training = mode === 'training';
    M.fight = { mode, wins: [0, 0], round: 1, phase: 'intro', pt: 0, time: 60, ts: 1, msg: '', p1, p2, lvl, rtt: 0, trail: [1, 1] }; M.scene = 'fight'; newRound(); S.phase = 'intro';
  }
  function newRound() {
    const F = M.fight, [a, b] = S.fighters; Eng.reset(); [a, b].forEach((f, i) => { Object.assign(f, { x: i ? 700 : 260, h: 0, vy: 0, vx: 0, hp: f.maxhp, gd: 100, cd: [0, 0, 0, 0], dcd: 0, dd: 0, inv: 0, stun: 0, bk: false, act: null, st: {}, buffs: {}, hidden: false, spinT: 0, spinA: 0, koT: 0, dead: false, combo: 0, comboT: 0, chain: 0, chainT: 0, armor: 0, face: i ? -1 : 1, hurtT: 0, flash: 0, pull: null, burnT: 0, atkBuf: 0 }); if (F.mode !== 'training' || F.round === 1) f.mt = F.round === 1 ? 0 : f.mt * 0; });
    F.phase = 'intro'; F.pt = 0; F.time = 60; F.trail = [1, 1]; F.msg = ''; S.phase = 'intro'; SFX.round();
  }
  function endRound(winner) {
    const F = M.fight; F.phase = 'ko'; F.pt = 0; S.phase = 'ko'; F.winner = winner; F.ts = 0.35; if (winner >= 0) F.wins[winner]++; else { F.wins[0]++; F.wins[1]++; }
    SFX.ko(); const lo = S.fighters[winner === 0 ? 1 : 0]; if (winner >= 0 && lo.hp <= 0) lo.koT = 1.6;
  }
  function afterKo() {
    const F = M.fight; if (F.mode === 'training') { newRound(); S.phase = 'fight'; F.phase = 'fight'; return; }
    if (F.wins[0] >= 2 || F.wins[1] >= 2) { const w = F.wins[0] > F.wins[1] ? 0 : F.wins[1] > F.wins[0] ? 1 : 0; F.phase = 'result'; S.phase = 'result'; F.pt = 0; F.matchWinner = w; if (F.mode === 'online') { const me = Online.me; Online.reportOnline({ my: CH.findIndex((x) => x.id === S.fighters[me].id), opp: CH.findIndex((x) => x.id === S.fighters[1 - me].id), won: F.wins[me] > F.wins[1 - me], mr: F.wins[me], or: F.wins[1 - me] }); } else if (F.mode === 'arcade') Online.reportArcade(w === 0); (F.mode === 'arcade' ? (w === 0 ? SFX.win : SFX.lose) : F.mode === 'online' ? (w === Online.me ? SFX.win : SFX.lose) : SFX.win)(); }
    else { F.round++; newRound(); }
  }
  function startArcade(id) { const ids = CH.map((x) => x.id).filter((x) => x !== id); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } M.order = ids; M.stage = 0; M.mainPick = id; startMatch(id, ids[0], 'arcade', 0.28); }
  function confirmSelect() {
    const id = CH[M.sel[M.pick]].id; SFX.ok();
    if (M.mode === 'online') { M.myPick = M.sel[0]; Online.send({ t: 'pick', c: M.myPick }); M.scene = 'waitpick'; M.t = 0; return tryStartOnline(); }
    if (M.mode === 'arcade') return startArcade(id);
    if (M.mode === 'versus') { if (M.pick === 0) { M.p1 = id; M.pick = 1; M.sel[1] = Math.min(M.sel[0] + 1, 7) % 8; return; } return startMatch(M.p1, id, 'versus'); }
    if (M.mode === 'training') { const dummy = CH[(M.sel[0] + 1) % 8].id; return startMatch(id, dummy, 'training'); }
  }
  function resultNext() {
    const F = M.fight; SFX.ok();
    if (F.mode === 'arcade') { if (F.matchWinner === 0) { M.stage++; if (M.stage >= M.order.length) { M.scene = 'champion'; M.t = 0; SFX.win(); return; } return startMatch(M.mainPick, M.order[M.stage], 'arcade', 0.28 + M.stage * 0.1); } return startMatch(M.mainPick, M.order[M.stage], 'arcade', 0.28 + M.stage * 0.1); }
    startMatch(F.p1, F.p2, F.mode);
  }


  /* ---------- online flow ---------- */
  function onlineAction(i) {
    SFX.ok(); const need = () => { if (!Online.on) { Online.accountPanel(); return true; } return false; };
    if (i === 0) { if (!Online.on || !Online.signedIn()) { Online.accountPanel(); return; } Online.quick(); M.scene = 'wait'; M.t = 0; }
    else if (i === 1) { if (Online.createRoom()) { M.scene = 'wait'; M.t = 0; } }
    else if (i === 2) Online.joinPanel();
    else if (i === 3) Online.accountPanel();
    else if (i === 4) { if (!need()) Online.ranksPanel('online'); }
    else go('title');
  }
  function tryStartOnline() {
    if (!Online.host || M.myPick == null || M.opPick == null || M.starting) return; M.starting = true;
    const key = Array.from({ length: 12 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');
    Online.send({ t: 'start', key, p1: M.myPick, p2: M.opPick }); startOnline(M.myPick, M.opPick, key);
  }
  function startOnline(p1, p2, key) {
    M.starting = false; Online.key = key; startMatch(CH[p1].id, CH[p2].id, 'online'); const F = M.fight; const me = Online.name() || 'You', op = Online.opp || 'Opponent';
    F.names = Online.me === 0 ? [me, op] : [op, me]; Online.lock.reset(); Online.beat('playing'); S.phase = 'intro';
  }
  function leaveOnline(msg) { Online.close(msg || '', 1); M.omsg = msg || ''; M.ocur = 0; Online.beat('menu'); go('online'); }
  Online.on_('connected', () => { M.mode = 'online'; M.pick = 0; M.myPick = null; M.opPick = null; M.starting = false; M.sel = [M.sel[0], 0]; M.scene = 'select'; M.t = 0; SFX.ok(); });
  Online.on_('msg', (m) => { if (m.t === 'pick') { M.opPick = m.c | 0; tryStartOnline(); } else if (m.t === 'start' && !Online.host) startOnline(m.p1 | 0, m.p2 | 0, String(m.key)); });
  Online.on_('closed', (msg) => { if (M.scene === 'fight' && M.fight.phase === 'result') return; if (M.scene !== 'title') { M.omsg = msg || 'Disconnected'; M.scene = 'online'; M.ocur = 0; M.t = 0; } });
  Online.on_('join', (code) => { if (Online.joinRoom(code)) { M.scene = 'wait'; M.t = 0; } });

  function sceneKey(code) {
    const left = code === 'ArrowLeft' || (M.pick === 1 && code === 'KeyJ'), right = code === 'ArrowRight' || (M.pick === 1 && code === 'KeyL'), up = code === 'ArrowUp' || code === 'KeyW', dn = code === 'ArrowDown' || code === 'KeyS', ok = code === 'Enter' || code === 'Space', esc = code === 'Escape';
    if (code === 'KeyM') { muted = !muted; localStorage.setItem('hc_mute', muted ? '1' : '0'); return; }
    if (M.scene === 'title') { if (up) { M.cur = (M.cur + MENU.length - 1) % MENU.length; SFX.ui(); } else if (dn) { M.cur = (M.cur + 1) % MENU.length; SFX.ui(); } else if (ok) pickMenu(M.cur); }
    else if (M.scene === 'select') { if (esc) { if (M.mode === 'online') { Online.close('', 1); go('online'); } else go('title'); return; } let s = M.sel[M.pick]; if (left) s = (s + 7) % 8; else if (right) s = (s + 1) % 8; else if (up) s = (s + 4) % 8; else if (dn) s = (s + 4) % 8; else if (ok) { confirmSelect(); return; } if (s !== M.sel[M.pick]) { M.sel[M.pick] = s; SFX.ui(); } else if (up || dn) { M.sel[M.pick] = s; SFX.ui(); } }
    else if (M.scene === 'online') { if (esc) go('title'); else if (up) { M.ocur = (M.ocur + ONL.length - 1) % ONL.length; SFX.ui(); } else if (dn) { M.ocur = (M.ocur + 1) % ONL.length; SFX.ui(); } else if (ok) onlineAction(M.ocur); }
    else if (M.scene === 'wait' || M.scene === 'waitpick') { if (esc) { Online.close('', 1); go('online'); } }
    else if (M.scene === 'howto' || M.scene === 'champion') { if (ok || esc) go('title'); }
    else if (M.scene === 'fight' && M.fight.mode === 'online') { const F = M.fight; if (F.phase === 'result') { if (ok || esc) leaveOnline(); } else if (esc) F.leave = !F.leave; else if (F.leave && code === 'KeyQ') leaveOnline('You left the match'); }
    else if (M.scene === 'fight') { const F = M.fight; if (esc && F.phase === 'fight') { F.phase = 'pause'; S.phase = 'pause'; SFX.ui(); } else if (F.phase === 'pause') { if (esc || ok) { F.phase = 'fight'; S.phase = 'fight'; SFX.ui(); } else if (code === 'KeyQ') { M.scene = 'title'; } } else if (F.phase === 'result' && ok) resultNext(); else if (F.phase === 'result' && esc) { M.scene = 'title'; } else if (esc && F.mode === 'training') { M.scene = 'title'; } }
  }
  function pickMenu(i) { SFX.ok(); M.cur = i; const m = MENU[i][1]; if (m === 'howto') return go('howto'); if (m === 'online') { M.ocur = 0; M.omsg = ''; Online.beat('menu'); return go('online'); } M.mode = m; M.pick = 0; M.sel = [M.sel[0], (M.sel[0] + 1) % 8]; go('select'); }

  /* ---------- pointer (menus + touch buttons) ---------- */
  function toCanvas(e) { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; }
  const TB = (() => { const b = []; const add = (k, x, y, r, label, col) => b.push({ k, x, y, r, label, col }); add('left', 70, 450, 38, '◀'); add('right', 190, 450, 38, '▶'); add('jump', 130, 392, 36, '▲'); add('block', 130, 490, 32, '⛨'); add('atk', 846, 436, 46, 'ATK', '#ffd34d'); add('jump2', 0, 0, 0, ''); add('dodge', 770, 490, 34, 'DODGE', '#7ad7ff'); add('q', 740, 392, 28, 'Q'); add('w', 800, 360, 28, 'W'); add('e', 868, 350, 28, 'E'); add('r', 922, 366, 28, 'R'); add('x', 912, 482, 30, 'X', '#ff5a8a'); return b.filter((x) => x.r); })();
  const tpoint = {};
  function tbAt(x, y) { let best = null, bd = 1e9; TB.forEach((b) => { const d = Math.hypot(b.x - x, b.y - y); if (d < b.r + 14 && d < bd) { bd = d; best = b; } }); return best; }
  cv.addEventListener('pointerdown', (e) => {
    ac(); const [x, y] = toCanvas(e);
    if (e.pointerType === 'touch') touchOn = true;
    if (M.scene === 'fight' && M.fight.phase === 'fight' || (M.scene === 'fight' && M.fight.phase === 'pause')) { if (x > 440 && x < 520 && y < 20) { } }
    if (M.scene === 'fight') {
      const F = M.fight;
      if (F.mode === 'online') { if (F.phase === 'result') return leaveOnline(); if (x > 440 && x < 520 && y > 66 && y < 100) { F.leave = !F.leave; return; } if (F.leave && y > 330) return leaveOnline('You left the match'); }
      if (F.phase === 'result') return resultNext();
      if (F.phase === 'pause') { if (y > 330 && y < 390) { F.phase = 'fight'; S.phase = 'fight'; } else if (y > 400) M.scene = 'title'; return; }
      if (x > 440 && x < 520 && y > 66 && y < 100 && F.phase === 'fight') { F.phase = 'pause'; S.phase = 'pause'; return; }
      if (touchOn && F.phase === 'fight') { const b = tbAt(x, y); if (b) { cv.setPointerCapture(e.pointerId); tpoint[e.pointerId] = b.k; touch.held[b.k] = true; touch.edge[b.k] = true; e.preventDefault(); } }
      return;
    }
    if (M.scene === 'title') { MENU.forEach((m, i) => { const by = menuY(i); if (x > 340 && x < 620 && y > by - 24 && y < by + 24) pickMenu(i); }); }
    else if (M.scene === 'select') {
      if (x > 20 && x < 120 && y < 50) { if (M.mode === 'online') { Online.close('', 1); return go('online'); } return go('title'); }
      for (let i = 0; i < 8; i++) { const [cx, cy] = cardPos(i); if (x > cx && x < cx + CW && y > cy && y < cy + CHH) { if (M.sel[M.pick] === i) confirmSelect(); else { M.sel[M.pick] = i; SFX.ui(); } return; } }
      if (x > 330 && x < 630 && y > 490 && y < 532) confirmSelect();
    } else if (M.scene === 'online') { ONL.forEach((m, i) => { const by = onlY(i); if (x > 330 && x < 630 && y > by - 20 && y < by + 20) onlineAction(i); }); }
    else if (M.scene === 'wait' || M.scene === 'waitpick') { if (M.scene === 'wait' || y > 400) { Online.close('', 1); go('online'); } }
    else if (M.scene === 'howto' || M.scene === 'champion') go('title');
  });
  const up = (e) => { const k = tpoint[e.pointerId]; if (k) { touch.held[k] = false; delete tpoint[e.pointerId]; } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointermove', (e) => { const [x, y] = toCanvas(e); if (M.scene === 'title') { MENU.forEach((m, i) => { const by = menuY(i); if (x > 340 && x < 620 && y > by - 24 && y < by + 24 && M.cur !== i) { M.cur = i; } }); } });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- drawing helpers ---------- */
  function txt(s, x, y, size, col, align, font, stroke) { c.font = (font === 'b' ? '700 ' : '800 ') + size + 'px ' + (font === 'b' ? FONT_B : FONT_H); c.textAlign = align || 'left'; c.textBaseline = 'middle'; if (stroke) { c.lineWidth = Math.max(3, size / 7); c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); } c.fillStyle = col || '#fff'; c.fillText(s, x, y); }
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  const CW = 214, CHH = 136, cardPos = (i) => [24 + (i % 4) * (CW + 14), 66 + Math.floor(i / 4) * (CHH + 10)];
  function bgMenu(t) { c.fillStyle = '#05101a'; c.fillRect(0, 0, W, H); Eng.render(c); c.fillStyle = 'rgba(2,8,14,.62)'; c.fillRect(0, 0, W, H); }
  function stat(label, v, x, y, col) { txt(label, x, y, 12, '#9db', 'left', 'b'); for (let i = 0; i < 10; i++) { c.fillStyle = i < v ? col : 'rgba(255,255,255,.12)'; c.fillRect(x + 60 + i * 11, y - 5, 9, 10); } }

  function drawTitle() {
    bgMenu(); const t = M.t; c.save(); c.translate(W / 2, 116); c.rotate(-0.02);
    c.shadowColor = '#ffb23a'; c.shadowBlur = 36; txt('HALIMAW', 0, -34, 108, '#ffcf5a', 'center', 'h', '#2a0f00'); c.shadowBlur = 0; txt('CLASH', 0, 52, 96, '#ffffff', 'center', 'h', '#0b2a20'); c.restore();
    txt('PHILIPPINE FOLKLORE FIGHTING GAME', W / 2, 214, 14, '#8fe3c2', 'center', 'b');
    MENU.forEach((m, i) => { const y = menuY(i), on = M.cur === i; c.save(); if (on) { c.shadowColor = '#ffcf5a'; c.shadowBlur = 18; } rr(340, y - 22, 280, 44, 10); c.fillStyle = on ? 'rgba(255,207,90,.95)' : 'rgba(255,255,255,.07)'; c.fill(); c.lineWidth = 2; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.3)'; c.stroke(); c.restore(); txt(m[0], W / 2, y + 1, 28, on ? '#1b0f00' : '#fff', 'center'); });
    txt('↑ ↓  Enter / Space  ·  or tap  ·  M = sound', W / 2, 520, 12, '#789', 'center', 'b');
  }
  function drawSelect() {
    bgMenu(); txt(M.mode === 'online' ? 'CHOOSE · VS ' + String(Online.opp || 'OPPONENT').toUpperCase() : M.mode === 'versus' ? (M.pick === 0 ? 'PLAYER 1 · CHOOSE' : 'PLAYER 2 · CHOOSE') : M.mode === 'training' ? 'TRAINING · CHOOSE' : 'CHOOSE YOUR HALIMAW', W / 2, 36, 38, '#ffcf5a', 'center'); txt('‹ BACK', 24, 28, 15, '#9db', 'left', 'b'); if (M.mode === 'online') txt('Pick your fighter. The match starts when both of you are ready.', W - 24, 28, 12, '#7aa', 'right', 'b');
    CH.forEach((ch, i) => { const [x, y] = cardPos(i), on = M.sel[M.pick] === i, o2 = M.mode === 'versus' && M.pick === 1 && M.sel[0] === i; c.save(); rr(x, y, CW, CHH, 12); c.fillStyle = on ? rgba(ch.color, 0.28) : 'rgba(255,255,255,.06)'; c.fill(); c.lineWidth = on ? 3 : 1.5; c.strokeStyle = on ? ch.color : o2 ? '#fff' : 'rgba(255,255,255,.2)'; if (on) { c.shadowColor = ch.color; c.shadowBlur = 16; } c.stroke(); c.restore();
      c.save(); rr(x, y, CW, CHH, 12); c.clip(); const h = heads[ch.id]; if (h && h.complete) c.drawImage(h, x + 4, y + 2, 126, 138); c.restore(); txt(ch.name.toUpperCase(), x + CW - 8, y + 26, 26, ch.color, 'right'); txt(ch.role, x + CW - 8, y + 48, 13, '#bcd', 'right', 'b'); txt('HP ' + ch.hp, x + CW - 8, y + CHH - 14, 13, '#9db', 'right', 'b'); if (o2) txt('P1', x + 14, y + 18, 16, '#fff', 'left'); });
    const ch = CH[M.sel[M.pick]], px = 24, py = 66 + 2 * (CHH + 10) - 2; txt(ch.blurb, px, py + 14, 14, '#dfe', 'left', 'b');
    const mv = [['Q', ch.q], ['W', ch.w], ['E', ch.e], ['R', ch.r], ['X', ch.x]]; mv.forEach((m, i) => { const x = px + i * 188; rr(x, py + 30, 176, 40, 8); c.fillStyle = i === 4 ? 'rgba(255,90,138,.22)' : 'rgba(255,255,255,.07)'; c.fill(); txt(m[0], x + 18, py + 50, 24, i === 4 ? '#ff7aa5' : ch.color, 'center'); txt(m[1], x + 36, py + 50, 14, '#fff', 'left', 'b'); });
    stat('POWER', ch.power, px + 0, py + 84, '#ff9a4d'); stat('SPEED', ch.speed, px + 200, py + 84, '#7ad7ff'); stat('DEFENSE', ch.defense, px + 400, py + 84, '#8ef06a'); stat('RANGE', ch.range, px + 600, py + 84, '#c27cff');
    const label = M.mode === 'online' ? 'READY' : M.mode === 'arcade' ? 'START ARCADE' : M.mode === 'versus' ? (M.pick === 0 ? 'LOCK P1' : 'FIGHT!') : 'ENTER TRAINING'; rr(330, 492, 300, 40, 10); c.fillStyle = '#ffcf5a'; c.fill(); txt(label + '  ⏎', W / 2, 513, 24, '#1b0f00', 'center');
  }

  function drawOnline() {
    bgMenu(); txt('ONLINE', W / 2, 60, 64, '#ffcf5a', 'center'); const who = Online.signedIn() ? 'Signed in as ' + Online.name().toUpperCase() : Online.on ? 'Not signed in  ·  sign in for ranked Quick Match' : 'Friend rooms work now  ·  Quick Match, accounts and ranks need setup (SETUP-ONLINE.md)';
    txt(who, W / 2, 112, 15, '#8fe3c2', 'center', 'b'); if (M.omsg) txt(M.omsg, W / 2, 138, 15, '#ff8a8a', 'center', 'b');
    ONL.forEach((m, i) => { const y = onlY(i), on = M.ocur === i, off = !Online.on && (i === 0 || i === 4); c.save(); if (on) { c.shadowColor = '#ffcf5a'; c.shadowBlur = 16; } rr(330, y - 20, 300, 40, 9); c.fillStyle = on ? 'rgba(255,207,90,.95)' : 'rgba(255,255,255,.07)'; c.fill(); c.lineWidth = 2; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.3)'; c.stroke(); c.restore();
      let label = m; if (i === 3) label = Online.signedIn() ? 'ACCOUNT · ' + Online.name().toUpperCase() : 'SIGN IN / CREATE ACCOUNT'; txt(label, W / 2, y + 1, i === 3 && label.length > 14 ? 20 : 25, on ? '#1b0f00' : off ? '#789' : '#fff', 'center'); });
    txt('Fights run on both devices at once, so a steady connection matters. Wi-Fi works best.', W / 2, 505, 12, '#789', 'center', 'b'); txt('Esc = back', W / 2, 524, 12, '#789', 'center', 'b');
  }
  function drawWait() {
    bgMenu(); const dots = '.'.repeat(1 + Math.floor(M.t * 2) % 3); if (M.scene === 'waitpick') { txt('READY', W / 2, 200, 80, '#ffcf5a', 'center'); txt('Waiting for ' + (Online.opp || 'your opponent') + ' to choose' + dots, W / 2, 280, 22, '#fff', 'center', 'b'); txt('tap below or Esc to leave', W / 2, 440, 14, '#789', 'center', 'b'); return; }
    txt(Online.qm ? 'QUICK MATCH' : 'FRIEND ROOM', W / 2, 120, 72, '#ffcf5a', 'center');
    if (Online.code && !Online.qm) { txt('SHARE THIS CODE', W / 2, 205, 16, '#9db', 'center', 'b'); txt(Online.code, W / 2, 275, 110, '#fff', 'center', 'h', 'rgba(0,0,0,.6)'); }
    txt((Online.status || 'Starting') + (Online.linked ? '' : dots), W / 2, 380, 20, '#8fe3c2', 'center', 'b'); txt('tap or press Esc to cancel', W / 2, 470, 14, '#789', 'center', 'b');
  }

  function drawHow() {
    bgMenu(); txt('HOW TO PLAY', W / 2, 44, 46, '#ffcf5a', 'center'); const L = [['MOVE', '← →  walk   ·   ↑  jump'], ['ATTACK', 'SPACE  – tap up to 3 times for a combo'], ['SKILLS', 'Q heavy  ·  W mobility  ·  E control  ·  R ultimate'], ['SUPER', 'X  – when the meter is full. Unblockable, but you can dodge it'], ['BLOCK', 'Hold ↓ or Z. Block right as a hit lands to PARRY and stun them'], ['DODGE', 'SHIFT  – quick dash with a split second of invincibility'], ['PLAYER 2', 'J L move · I jump · K block · ; attack · , dodge · 7 8 9 0 skills · P super'], ['PAUSE', 'ESC  ·  M toggles sound']];
    L.forEach((r, i) => { const y = 100 + i * 48; rr(60, y - 18, 840, 38, 8); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill(); txt(r[0], 80, y + 1, 22, '#ffcf5a', 'left'); txt(r[1], 220, y + 1, 16, '#fff', 'left', 'b'); });
    txt('Guard runs out if you turtle – a broken guard leaves you stunned.', W / 2, 500, 14, '#9db', 'center', 'b'); txt('press any key', W / 2, 522, 12, '#789', 'center', 'b');
  }
  function drawChampion() { bgMenu(); c.save(); c.shadowColor = '#ffb23a'; c.shadowBlur = 30; txt('CHAMPION', W / 2, 150, 120, '#ffcf5a', 'center', 'h', '#2a0f00'); c.restore(); const id = M.mainPick, im = imgs[id]; if (im) c.drawImage(im, W / 2 - 120, 190, 240, 360); txt('All seven halimaw have fallen.', W / 2, 190, 18, '#fff', 'center', 'b'); }

  /* ---------- HUD ---------- */
  function drawHud() {
    const F = M.fight, [a, b] = S.fighters; [[a, 0], [b, 1]].forEach(([f, i]) => {
      const x = i ? W - 30 - 400 : 30, w = 400, dir = i ? -1 : 1, fx = (v) => (i ? x + w - v : x);
      c.fillStyle = 'rgba(0,0,0,.55)'; rr(x - 4, 14, w + 8, 56, 8); c.fill(); const pct = f.hp / f.maxhp; F.trail[i] += (pct - F.trail[i]) * 0.04; if (F.trail[i] < pct) F.trail[i] = pct;
      const bar = (p, col, yy, hh) => { c.fillStyle = col; const ww = w * clamp(p, 0, 1); c.fillRect(i ? x + w - ww : x, yy, ww, hh); };
      c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x, 32, w, 20); bar(F.trail[i], '#ff8a5a', 32, 20); const g = c.createLinearGradient(0, 32, 0, 52); g.addColorStop(0, pct > 0.3 ? '#9dff7a' : '#ff6b6b'); g.addColorStop(1, pct > 0.3 ? '#2fb34a' : '#b81d2a'); c.fillStyle = g; const ww = w * clamp(pct, 0, 1); c.fillRect(i ? x + w - ww : x, 32, ww, 20);
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.strokeRect(x, 32, w, 20);
      txt(f.def.name.toUpperCase() + (F.mode === 'training' && i ? ' (DUMMY)' : F.mode === 'arcade' && i ? ' · CPU' : F.mode === 'online' && F.names ? ' · ' + String(F.names[i]).toUpperCase() : ''), i ? x + w : x, 25, 18, f.def.color, i ? 'right' : 'left');
      const mt = f.mt / 100; c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x, 56, 260 * (i ? 1 : 1), 8); const mw = 260 * mt; c.fillStyle = mt >= 1 ? (Math.sin(S.time * 14) > 0 ? '#ffe27a' : '#ff5a8a') : '#ffb23a'; c.fillRect(i ? x + w - mw : x, 56, mw, 8); if (i) { c.fillStyle = 'rgba(0,0,0,0)'; }
      txt(mt >= 1 ? 'SUPER READY – X' : 'SUPER', i ? x + w : x + 266, 60, 11, mt >= 1 ? '#ffe27a' : '#9db', i ? 'right' : 'left', 'b'); if (i) { }
      if (f.gd < 100) { c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x, 66, 120, 3); c.fillStyle = f.gd < 30 ? '#ff6b6b' : '#8fd3ff'; const gw = 120 * f.gd / 100; c.fillRect(i ? x + w - gw : x, 66, gw, 3); }
      for (let k = 0; k < 2; k++) { const px = i ? W - 30 - 400 - 4 + 0 : 0; c.beginPath(); c.arc(i ? x + 14 + k * 20 : x + w - 14 - k * 20, 78, 6, 0, TAU); c.fillStyle = F.wins[i] > k ? '#ffcf5a' : 'rgba(255,255,255,.2)'; c.fill(); }
    });
    c.fillStyle = 'rgba(0,0,0,.6)'; rr(W / 2 - 40, 14, 80, 56, 10); c.fill(); txt(F.mode === 'training' ? '∞' : String(Math.max(0, Math.ceil(F.time))), W / 2, 40, 40, F.time <= 10 && F.mode !== 'training' ? '#ff6b6b' : '#fff', 'center'); txt('ROUND ' + F.round, W / 2, 62, 11, '#9db', 'center', 'b');
    if (!touchOn && !(window.HC && window.HC.tut)) { [[a, 0], [b, 1]].forEach(([f, i]) => { if (i && F.mode !== 'versus') return; const keys = i ? ['7', '8', '9', '0', 'P'] : ['Q', 'W', 'E', 'R', 'X']; keys.forEach((k, s) => { const x = i ? W - 30 - 5 * 44 + s * 44 : 30 + s * 44, y = H - 44, sz = 38, isX = s === 4, cdv = isX ? 0 : f.cd[s] / [1.2, 3, 5, 12][s], rdy = isX ? f.mt >= 100 : f.cd[s] <= 0; rr(x, y, sz, sz, 7); c.fillStyle = 'rgba(0,0,0,.6)'; c.fill(); c.lineWidth = 2; c.strokeStyle = rdy ? (isX ? '#ff5a8a' : f.def.color) : 'rgba(255,255,255,.25)'; c.stroke(); txt(k, x + sz / 2, y + sz / 2 + 1, 20, rdy ? '#fff' : '#789', 'center'); if (cdv > 0) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x + 2, y + 2 + (sz - 4) * (1 - cdv), sz - 4, (sz - 4) * cdv); txt(f.cd[s].toFixed(1), x + sz / 2, y + sz / 2, 11, '#fff', 'center', 'b'); } }); }); }
    if (touchOn) { c.fillStyle = 'rgba(0,0,0,.35)'; rr(W / 2 - 40, 70, 80, 28, 8); c.fill(); txt(F.mode === 'online' ? 'LEAVE' : 'II  PAUSE', W / 2, 85, 12, '#cde', 'center', 'b'); }
  }
  function drawTouch() {
    const f = S.fighters[0]; TB.forEach((b) => { const on = touch.held[b.k], idx = { q: 0, w: 1, e: 2, r: 3 }[b.k], cdr = idx !== undefined ? f.cd[idx] > 0 : b.k === 'x' ? f.mt < 100 : b.k === 'dodge' ? f.dcd > 0 : false; c.save(); c.globalAlpha = on ? 0.95 : 0.55; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fillStyle = on ? (b.col || '#fff') : 'rgba(10,20,30,.8)'; c.fill(); c.lineWidth = 3; c.strokeStyle = cdr ? 'rgba(255,255,255,.2)' : (b.col || '#cfe'); c.stroke(); c.restore(); txt(b.label, b.x, b.y + 1, b.label.length > 2 ? 14 : 22, on ? '#111' : cdr ? '#789' : '#fff', 'center'); if (idx !== undefined && cdr) txt(f.cd[idx].toFixed(0), b.x, b.y + b.r - 8, 10, '#fff', 'center', 'b'); });
  }
  function drawCine() {
    const k = S.cine; if (!k) return; const u = k.t / k.max, a = Math.min(1, u * 6) * (1 - Math.max(0, u - 0.88) / 0.12); c.save(); c.globalAlpha = a * 0.72; c.fillStyle = '#02040a'; c.fillRect(0, 0, W, H); c.globalAlpha = a; c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 28; i++) { const y = ((i * 97 + S.time * 900) % (H + 100)) - 50; c.fillStyle = rgba(k.color, 0.14); c.fillRect(0, y, W, 2 + (i % 4)); } c.globalCompositeOperation = 'source-over';
    const im = imgs[k.f.id], sx = k.f.side ? 1 : -1, ex = Math.min(1, u * 4), px = (k.f.side ? 700 : 260) + sx * 80 * (1 - ex); const hh = 520, ww = hh * (2 / 3); c.save(); c.translate(px, 528); c.scale(1.0 + u * 0.08, 1.0 + u * 0.08); c.shadowColor = k.color; c.shadowBlur = 40; c.drawImage(im, -ww / 2, -hh, ww, hh); c.restore();
    const bx = (k.f.side ? 1 : -1) * (1 - Math.min(1, u * 5)) * 400; c.translate(bx, 0); c.fillStyle = rgba(k.color, 0.9); c.beginPath(); c.moveTo(-40, 228); c.lineTo(W + 40, 200); c.lineTo(W + 40, 312); c.lineTo(-40, 340); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.moveTo(-40, 340); c.lineTo(W + 40, 312); c.lineTo(W + 40, 322); c.lineTo(-40, 350); c.fill();
    c.save(); c.translate(W / 2, 272); c.rotate(-0.04); txt(k.name, 0, 4, 88, '#fff', 'center', 'h', 'rgba(0,0,0,.6)'); txt(k.f.def.name.toUpperCase() + ' · SUPER', 0, -44, 18, 'rgba(0,0,0,.7)', 'center', 'b'); c.restore(); c.restore();
  }
  function drawFightOverlay() {
    const F = M.fight; S.texts.forEach((t) => { const u = t.t / t.max, s = t.size * (u < 0.12 ? 0.6 + (u / 0.12) * 0.6 : 1.2 - u * 0.2); c.globalAlpha = 1 - Math.max(0, u - 0.7) / 0.3; txt(t.str, t.x, t.y, s, t.color, 'center', 'h', 'rgba(0,0,0,.75)'); c.globalAlpha = 1; });
    drawHud(); const [a, b] = S.fighters;
    [a, b].forEach((f) => { if (f.combo >= 2 && f.comboT > 0) { const x = f.side ? W - 120 : 120; txt(f.combo + ' HITS', x, 130, 36, '#ffd34d', 'center', 'h', 'rgba(0,0,0,.7)'); } });
    if (F.phase === 'intro') { const u = F.pt; if (u < 1.0) { txt('ROUND ' + F.round, W / 2, H / 2 - 20, 80, '#fff', 'center', 'h', 'rgba(0,0,0,.7)'); txt(a.def.name.toUpperCase() + '  VS  ' + b.def.name.toUpperCase(), W / 2, H / 2 + 36, 22, '#ffcf5a', 'center'); } else { const s = 1 + (u - 1) * 0.4; c.save(); c.globalAlpha = clamp(1 - (u - 1.0) * 1.8, 0, 1); c.translate(W / 2, H / 2); c.scale(s, s); txt('FIGHT!', 0, 0, 120, '#ffcf5a', 'center', 'h', '#3a1200'); c.restore(); } }
    if (F.phase === 'ko') { txt(a.hp <= 0 || b.hp <= 0 ? 'K.O.' : 'TIME UP', W / 2, H / 2 - 20, 130, '#ff5a5a', 'center', 'h', 'rgba(0,0,0,.75)'); if (F.pt > 0.6) txt(F.winner < 0 ? 'DRAW' : S.fighters[F.winner].def.name.toUpperCase() + ' WINS THE ROUND', W / 2, H / 2 + 50, 26, '#fff', 'center'); }
    if (F.phase === 'result') { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(0, 0, W, H); const w = F.matchWinner, win = F.mode === 'arcade' ? w === 0 : F.mode === 'online' ? w === Online.me : true; txt(F.mode === 'online' ? (w === Online.me ? 'VICTORY' : 'DEFEAT') : F.mode === 'arcade' ? (w === 0 ? 'VICTORY' : 'DEFEAT') : S.fighters[w].def.name.toUpperCase() + ' WINS', W / 2, 190, 110, win ? '#ffcf5a' : '#ff6b6b', 'center', 'h', 'rgba(0,0,0,.7)'); txt(F.mode === 'arcade' ? (w === 0 ? (M.stage + 1 < M.order.length ? 'Next opponent: ' + byId[M.order[M.stage + 1]].name : 'Final fight cleared!') : 'Continue? Rematch the same opponent') : F.mode === 'online' ? String(F.names[w]).toUpperCase() + ' takes the match' : 'Rematch', W / 2, 270, 22, '#fff', 'center', 'b'); txt(F.mode === 'online' ? 'press ENTER / tap to go back online' : 'press ENTER / tap  ·  ESC for menu', W / 2, 320, 16, '#9db', 'center', 'b'); }
    if (F.phase === 'pause') { c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(0, 0, W, H); txt('PAUSED', W / 2, 200, 90, '#fff', 'center'); txt('ESC / ENTER  –  RESUME', W / 2, 360, 24, '#ffcf5a', 'center'); txt('Q  –  QUIT TO MENU', W / 2, 420, 24, '#9db', 'center'); }
    if (F.leave && F.mode === 'online' && F.phase !== 'result') { c.fillStyle = 'rgba(0,0,0,.72)'; rr(W / 2 - 230, 190, 460, 150, 14); c.fill(); txt('LEAVE THE MATCH?', W / 2, 236, 40, '#fff', 'center'); txt('The fight keeps going while this is open.', W / 2, 272, 13, '#9db', 'center', 'b'); txt('Q  =  LEAVE (counts as a loss)   ·   ESC  =  KEEP FIGHTING', W / 2, 310, 14, '#ffcf5a', 'center', 'b'); }
    if (F.mode === 'arcade' && F.phase !== 'result') txt('STAGE ' + (M.stage + 1) + ' / ' + M.order.length, W / 2, H - 16, 12, '#789', 'center', 'b');
    if (F.mode === 'training') txt('TRAINING · cooldowns fast · meter fills fast · ESC = menu', W / 2, H - 16, 12, '#789', 'center', 'b');
    if (touchOn && F.phase === 'fight') drawTouch();
  }

  /* ---------- main loop ---------- */
  let last = 0, acc = 0;
  function stepFight(dt) {
    const F = M.fight; if (F.phase === 'pause' || F.phase === 'result') { if (F.phase === 'result') Eng.step(dt * 0.5, [{}, {}]); return true; }
    const [a, b] = S.fighters; let NI = null;
    if (F.mode === 'online') {
      if (!Online.linked) return true; NI = Online.lock.tick(() => humanIntent(0)); if (!NI) { if (Online.lock.stall > 420) Online.close('Connection lost'); return false; }
      const fi = Online.lock.f - 1, L = Online.lock; if (fi % 90 === 0) { if (Online.host) Online.send({ t: 'snap', f: fi, s: [a, b].map((q) => ({ x: q.x, h: q.h, vy: q.vy, vx: q.vx, hp: q.hp, mt: q.mt, gd: q.gd, stun: q.stun })), tm: F.time }); } if (L.snaps[fi]) { const sn = L.snaps[fi]; [a, b].forEach((q, k) => Object.assign(q, sn[k])); delete L.snaps[fi]; } for (const k in L.snaps) if (+k < fi) delete L.snaps[k];
    }
    F.pt += dt;
    if (F.phase === 'intro') { Eng.step(dt, [{ mv: 0 }, { mv: 0 }]); if (F.pt > 1.0 && !F.fightSfx) { F.fightSfx = true; SFX.fight(); } if (F.pt > 1.6) { F.phase = 'fight'; S.phase = 'fight'; F.fightSfx = false; } return true; }
    if (F.phase === 'ko') { F.ts = Math.min(1, F.ts + dt * 0.4); Eng.step(dt * F.ts, [{}, {}]); if (F.pt > 2.3) afterKo(); return true; }
    if (!S.cine && S.freeze <= 0 && F.mode !== 'training') F.time -= dt;
    const I0 = NI ? NI[0] : F.mode === 'demo' ? cpuIntent(a, b, dt) : humanIntent(0), I1 = NI ? NI[1] : F.mode === 'demo' ? cpuIntent(b, a, dt) : F.mode === 'versus' ? humanIntent(1) : F.mode === 'training' ? { mv: 0 } : cpuIntent(b, a, dt);
    Eng.step(dt, [I0, I1]); if (F.mode === 'training') { if (b.hp < b.maxhp * 0.3) b.hp = b.maxhp; if (a.hp < a.maxhp * 0.3) a.hp = a.maxhp; }
    if (a.hp <= 0 || b.hp <= 0) { if (a.hp <= 0 && b.hp <= 0) endRound(-1); else endRound(a.hp <= 0 ? 1 : 0); }
    else if (F.time <= 0) { const pa = a.hp / a.maxhp, pb = b.hp / b.maxhp; endRound(Math.abs(pa - pb) < 0.001 ? -1 : pa > pb ? 0 : 1); }
    return true;
  }
  /* ---------- tutorial caption overlay (used when rendering the tutorial video) ---------- */
  const lit = {};
  function drawTut() {
    const T = window.HC && window.HC.tut; if (!T) return; const a = T.a === undefined ? 1 : T.a; c.save(); c.globalAlpha = a;
    c.fillStyle = 'rgba(2,10,16,.74)'; rr(36, 436, 888, 86, 14); c.fill(); c.fillStyle = '#ffcf5a'; rr(36, 436, 8, 86, 4); c.fill();
    txt(T.title || '', 64, 470, 40, '#ffcf5a', 'left'); txt(T.sub || '', 64, 504, 17, '#e6f4ee', 'left', 'b');
    const ks = T.keys || []; ks.forEach((k, n) => { const w = k[0].length > 2 ? 78 : 50, x = 916 - ks.slice(n).reduce((t, q) => t + (q[0].length > 2 ? 78 : 50) + 8, 0) + 8, on = down[k[1]] || lit[k[1]] > 0; rr(x, 458, w, 44, 9); c.fillStyle = on ? '#ffcf5a' : 'rgba(255,255,255,.1)'; c.fill(); c.lineWidth = 2; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.35)'; c.stroke(); txt(k[0], x + w / 2, 481, k[0].length > 2 ? 18 : 26, on ? '#1b0f00' : '#fff', 'center'); });
    c.restore();
  }
  let manual = false;
  function frame(ts) {
    requestAnimationFrame(frame); if (manual) return; const dt0 = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts; M.t += dt0; acc += dt0;
    while (acc >= 1 / 60) { acc -= 1 / 60; let adv = true; if (M.scene === 'fight') adv = stepFight(1 / 60); else { S.time += 1 / 60; Fx.update(1 / 60); } if (adv === false) { acc = Math.min(acc, 0.05); break; } for (const k in edge) delete edge[k]; for (const k in touch.edge) delete touch.edge[k]; }
    drawScene();
  }
  function drawScene() {
    if (ready < CH.length) { c.fillStyle = '#05101a'; c.fillRect(0, 0, W, H); txt('LOADING…', W / 2, H / 2, 40, '#ffcf5a', 'center'); return; }
    if (M.scene === 'fight') { Eng.render(c); drawFightOverlay(); drawCine(); }
    else { if (!S.fighters.length) { S.fighters = [Eng.makeFighter(CH[0], 0), Eng.makeFighter(CH[7], 1)]; S.fighters.forEach((f) => (f.hidden = true)); } if (M.scene === 'title') drawTitle(); else if (M.scene === 'select') drawSelect(); else if (M.scene === 'online') drawOnline(); else if (M.scene === 'wait' || M.scene === 'waitpick') drawWait(); else if (M.scene === 'howto') drawHow(); else if (M.scene === 'champion') drawChampion(); }
    if (muted && !(window.HC && window.HC.tut)) txt('MUTED', W - 10, 10, 11, '#789', 'right', 'b');
    drawTut();
  }
  requestAnimationFrame(frame);

  /* ---------- fit canvas + debug hooks ---------- */
  window.HC = { Eng, M, S, setManual: (v) => { manual = v; }, draw: drawScene, kd: (k) => { down[k] = true; }, ku: (k) => { down[k] = false; }, kp: (k) => { edge[k] = true; lit[k] = 8; }, tick: (n) => { for (let i = 0; i < n; i++) { let adv = true; if (M.scene === 'fight') adv = stepFight(1 / 60); else { S.time += 1 / 60; Fx.update(1 / 60); } M.t += 1 / 60; if (adv !== false) { for (const q in edge) delete edge[q]; } for (const q in lit) if (lit[q] > 0) lit[q]--; } }, start: (a, b, mode, lvl) => { startMatch(a, b, mode || 'training', lvl); const F = M.fight; F.phase = 'fight'; S.phase = 'fight'; F.pt = 9; }, step: (n, I) => { for (let i = 0; i < n; i++) { Eng.step(1 / 60, I || [{}, {}]); } }, setMuted: (v) => (muted = v), touchOn: () => { touchOn = true; }, key: sceneKey };
  if (Q.get('demo')) { // attract mode: CPU vs CPU for the landing page
    const ids = CH.map((x) => x.id); let i = Math.floor(Math.random() * 8), j = (i + 1 + Math.floor(Math.random() * 7)) % 8; muted = true; document.body.classList.add('demo');
    const run = () => { startMatch(ids[i], ids[j], 'demo', 0.8); const F = M.fight; F.mode = 'demo'; S.training = false; F.phase = 'fight'; S.phase = 'fight'; F.pt = 9; S.fighters[0].lvl = 0.8; S.fighters[1].lvl = 0.8; S.fighters[1].human = false; };
    run(); const origStep = stepFight; M.demo = true;
    setInterval(() => { const F = M.fight; if (!F || M.scene !== 'fight') return; if (F.phase === 'result' || F.wins[0] >= 2 || F.wins[1] >= 2) { i = j; j = (j + 1 + Math.floor(Math.random() * 6)) % 8; if (j === i) j = (i + 1) % 8; run(); } }, 700);
  }
})();
