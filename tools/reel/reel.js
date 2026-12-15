/* Reels storyboard: fast supers montage. One yield = one video frame (30 fps = 2 game ticks). */
(function () {
  const H = window.HC, E = H.Eng, S = H.S, byId = E.byId;
  function* wait(n) { for (let i = 0; i < n; i++) yield; }
  function* tap(code) { H.kp(code); yield; }
  const CLIPS = [['bakunawa', 'diwata', 78], ['santelmo', 'tikbalang', 78], ['sirena', 'kapre', 78], ['kapre', 'sirena', 78], ['tikbalang', 'santelmo', 78], ['tiktik', 'bakunawa', 78]];
  H.meta = { clip: 0, f: 0, id: '', sup: '', outro: 0 };
  H.story = function* () {
    H.tut = { a: 0, title: '', sub: '', keys: [] };
    for (let i = 0; i < CLIPS.length; i++) {
      const [a, b, L] = CLIPS[i];
      H.start(a, b, 'training'); const f = S.fighters; f[0].x = 270; f[1].x = 560; f[0].mt = 100; f[1].mt = 0; H.M.fight.time = 99; f[0].face = 1; f[1].face = -1;
      H.meta.clip = i; H.meta.id = a; H.meta.sup = E.ACT[a].x.super; H.meta.outro = 0;
      for (let k = 0; k < L; k++) { H.meta.f = k; if (k === 8) H.kp('KeyX'); yield; }
    }
    H.M.scene = 'title'; H.M.cur = 0; H.meta.clip = 99; H.meta.outro = 1;
    for (let k = 0; k < 132; k++) { H.meta.f = k; yield; }
  };
  const gen = H.story();
  H.next = () => { const r = gen.next(); H.tick(2); H.draw(); return r.done; };
})();
