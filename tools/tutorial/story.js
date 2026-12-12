/* Tutorial storyboard. One yield = one video frame (30 fps = 2 game ticks). Rendered by render.py */
(function () {
  const H = window.HC, E = H.Eng, S = H.S, CH = window.CHARS, byId = E.byId;
  let frameNo = 0, capF = 0;
  function* wait(n) { for (let i = 0; i < n; i++) yield; }
  const cap = (title, sub, keys) => { H.tut = { title, sub, keys: keys || [], a: 0 }; capF = frameNo; };
  function* tap(code, n) { H.kp(code); yield* wait(n || 1); }
  function* hold(code, n) { H.kd(code); yield* wait(n); H.ku(code); }
  const me = () => S.fighters[0], dm = () => S.fighters[1], KEY = (l, c) => [l, c];
  function* approach(d) { let g = 0; while (Math.abs(dm().x - me().x) > d && g++ < 150) { H.kd(dm().x > me().x ? 'ArrowRight' : 'ArrowLeft'); yield; } H.ku('ArrowRight'); H.ku('ArrowLeft'); yield; }
  function* idle() { let g = 0; while ((me().act || me().stun > 0 || me().h > 0 || S.cine) && g++ < 200) yield; yield* wait(6); }
  function place(d) { const f = S.fighters; f[0].x = 320; f[1].x = 320 + d; f[0].vx = f[1].vx = 0; f[0].stun = f[1].stun = 0; f[0].act = f[1].act = null; f[0].face = 1; f[1].face = -1; f[1].hp = f[1].maxhp; }
  function setup(a, b, ax, bx) { H.start(a, b, 'training'); const f = S.fighters; f[0].x = ax; f[1].x = bx; f[0].mt = 0; f[1].mt = 0; H.M.fight.time = 99; }
  const hitFrames = (id, slot) => { const d = E.ACT[id][slot]; const ev = d.ev && d.ev.find((e) => /strike/.test(String(e.fn))); return Math.round(((ev ? ev.t : 0.4) * d.dur * 60) / 2); };

  H.story = function* () {
    // ---- title + menus
    H.M.scene = 'title'; H.M.cur = 0; cap('HOW TO PLAY', 'Halimaw Clash · 8 Philippine folklore fighters', []); yield* wait(70);
    cap('PICK A MODE', 'Training is the best place to try every move.', [KEY('↑', 'ArrowUp'), KEY('↓', 'ArrowDown'), KEY('ENTER', 'Enter')]);
    yield* tap('ArrowDown'); H.key('ArrowDown'); yield* wait(14); yield* tap('ArrowDown'); H.key('ArrowDown'); yield* wait(16); yield* tap('Enter'); H.key('Enter'); yield* wait(10);
    cap('CHOOSE YOUR HALIMAW', 'Every fighter has their own Q, W, E, R and super.', [KEY('←', 'ArrowLeft'), KEY('→', 'ArrowRight'), KEY('ENTER', 'Enter')]);
    yield* wait(30); for (let i = 0; i < 3; i++) { yield* tap('ArrowRight'); H.key('ArrowRight'); yield* wait(16); } yield* wait(24);
    yield* tap('Enter'); H.key('Enter'); cap('ROUND START', 'Best of three rounds. Win two rounds to win the match.', []);
    let g = 0; while (H.M.fight.phase !== 'fight' && g++ < 400) yield; yield* wait(8);
    S.fighters[0].x = 260; S.fighters[1].x = 700; const ch = byId.kapre, id = 'kapre';

    // ---- move + jump
    cap('MOVE AND JUMP', 'Walk with the arrow keys. Press up to jump.', [KEY('←', 'ArrowLeft'), KEY('→', 'ArrowRight'), KEY('↑', 'ArrowUp')]);
    yield* wait(12); yield* hold('ArrowRight', 36); yield* tap('ArrowUp'); yield* wait(34); yield* hold('ArrowLeft', 18); yield* wait(10);
    // ---- combo
    cap('ATTACK COMBO', 'Tap Space up to three times. The third hit hits hardest.', [KEY('SPACE', 'Space')]);
    place(135); yield* wait(10); for (let i = 0; i < 3; i++) { yield* tap('Space'); yield* wait(i < 2 ? 11 : 26); } yield* idle();
    // ---- QWER
    const slots = [['q', 'KeyQ', 'Heavy attack. Short cooldown, hits hard.'], ['w', 'KeyW', ch.wd], ['e', 'KeyE', ch.ed], ['r', 'KeyR', ch.rd]];
    for (const [k, code, desc] of slots) {
      cap(k.toUpperCase() + '  ·  ' + ch[k], desc, [KEY('Q', 'KeyQ'), KEY('W', 'KeyW'), KEY('E', 'KeyE'), KEY('R', 'KeyR')]);
      S.fighters[1].hp = S.fighters[1].maxhp; place(k === 'r' ? 200 : 150); yield* wait(14); yield* tap(code); yield* wait(10); yield* idle(); yield* wait(12);
    }
    // ---- super
    S.fighters[0].mt = 100; S.fighters[1].hp = S.fighters[1].maxhp; place(200);
    cap('SUPER  ·  ' + E.ACT[id].x.super, 'Land hits to fill the meter. Press X for a cinematic super that cannot be blocked.', [KEY('X', 'KeyX')]);
    yield* wait(40); yield* tap('KeyX'); yield* wait(40); { let n = 0; while ((S.cine || me().act) && n++ < 400) yield; } yield* wait(30);

    // ---- block, parry, dodge (the dummy swings so you can see it)
    const dummy = 'duwende'; const swing = function* (slot) { const f = S.fighters; f[0].x = 380; f[1].x = 505; f[0].face = 1; f[1].face = -1; f[1].act = null; E.startAct(f[1], slot); yield; };
    cap('BLOCK', 'Hold down (or Z) to block. You only take chip damage, but your guard bar drains.', [KEY('↓', 'ArrowDown'), KEY('Z', 'KeyZ')]);
    S.fighters[0].gd = 100; yield* wait(14); { const hf = hitFrames(dummy, 'a2'); yield* swing('a2'); H.kd('ArrowDown'); yield* wait(hf + 26); H.ku('ArrowDown'); } yield* wait(24);
    cap('PARRY', 'Press block right as the hit lands to stun the attacker and gain meter.', [KEY('↓', 'ArrowDown')]);
    S.fighters[0].stun = 0; { const hf = hitFrames(dummy, 'a2'); yield* swing('a2'); yield* wait(Math.max(0, hf - 3)); H.kp('ArrowDown'); H.kd('ArrowDown'); yield* wait(30); H.ku('ArrowDown'); } yield* wait(36);
    S.fighters[1].stun = 0; S.fighters[1].act = null; yield* wait(14);
    cap('DODGE', 'Tap Shift to dash with a split second of invincibility.', [KEY('SHIFT', 'ShiftLeft')]);
    { const hf = hitFrames(dummy, 'a3'); yield* swing('a3'); yield* wait(Math.max(0, hf - 4)); yield* tap('ShiftLeft'); yield* wait(40); } yield* wait(20);

    // ---- supers montage
    const reel = [['sirena', 'kapre'], ['santelmo', 'tikbalang'], ['bakunawa', 'diwata'], ['tiktik', 'duwende']];
    for (const [a, b] of reel) {
      setup(a, b, 270, 560); S.fighters[0].mt = 100; const nm = byId[a];
      cap(nm.name.toUpperCase() + '  ·  ' + E.ACT[a].x.super, nm.blurb, [KEY('X', 'KeyX')]); yield* wait(26); yield* tap('KeyX'); yield* wait(40); { let n = 0; while ((S.cine || S.fighters[0].act) && n++ < 400) yield; } yield* wait(26);
    }
    // ---- outro
    H.M.scene = 'title'; H.M.cur = 0; cap('PLAY FREE IN YOUR BROWSER', 'Arcade · 2P Versus · Training · Online. Pick your halimaw and clash.', []); yield* wait(110);
  };
  const gen = H.story();
  H.next = () => { const r = gen.next(); H.tick(2); frameNo++; if (H.tut) H.tut.a = Math.min(1, (frameNo - capF) / 6); H.draw(); return r.done; };
})();
