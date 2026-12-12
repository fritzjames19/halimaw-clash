/* online.js - Halimaw Clash online: Supabase accounts + ranks + Quick Match, PeerJS link, lockstep input sync, DOM panels. */
(function () {
  const CFG = window.HALIMAW_CONFIG || {}, ON = !!(CFG.url && CFG.key);
  const UOK = /^[a-z0-9_]{3,16}$/, EM = (u) => u + '@halimaw.player';
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }, { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' }, { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }, { urls: 'turns:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }];
  const O = { on: ON, ses: null, status: '', code: '', opp: '', oppUser: '', host: false, me: 0, linked: false, handlers: {}, tx: null, qmTimer: 0, hbTimer: 0, key: '' };
  window.Online = O;
  const emit = (n, d) => O.handlers[n] && O.handlers[n](d);
  O.on_ = (n, f) => { O.handlers[n] = f; };

  /* ---------- Supabase (plain fetch, no library) ---------- */
  try { O.ses = JSON.parse(localStorage.getItem('halimaw.session') || 'null'); } catch (e) {}
  const save = () => { try { O.ses ? localStorage.setItem('halimaw.session', JSON.stringify(O.ses)) : localStorage.removeItem('halimaw.session'); } catch (e) {} };
  async function sb(path, body, anon) {
    const r = await fetch(CFG.url.replace(/\/$/, '') + path, { method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json', Authorization: 'Bearer ' + ((!anon && O.ses && O.ses.token) || CFG.key) }, body: JSON.stringify(body || {}) });
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw Object.assign(new Error((j && (j.msg || j.message || j.error_description || j.error)) || 'HTTP ' + r.status), { status: r.status });
    return j;
  }
  function setSes(j, name) { O.ses = { token: j.access_token, refresh: j.refresh_token, exp: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), name: name || (O.ses && O.ses.name) || '' }; save(); }
  async function fresh() { if (!O.ses || O.ses.exp * 1000 - Date.now() > 60000) return; try { setSes(await sb('/auth/v1/token?grant_type=refresh_token', { refresh_token: O.ses.refresh }, 1)); } catch (e) { O.ses = null; save(); } }
  async function rpc(fn, args, authed) { if (authed) await fresh(); return sb('/rest/v1/rpc/' + fn, args); }
  O.rpc = rpc;
  O.name = () => (O.ses && O.ses.name) || '';
  O.signedIn = () => !!(ON && O.ses && O.ses.token);
  O.signUp = async (u, p) => {
    u = (u || '').trim().toLowerCase(); if (!UOK.test(u)) throw Error('Username: 3 to 16 letters, numbers or _'); if ((p || '').length < 6) throw Error('Password needs 6 or more characters');
    if (!(await rpc('username_free', { name: u }))) throw Error('That username is taken');
    const j = await sb('/auth/v1/signup', { email: EM(u), password: p }, 1); if (!j.access_token) throw Error('Turn OFF "Confirm email" in Supabase (see SETUP-ONLINE.md)');
    setSes(j, u); const c = await rpc('claim_username', { name: u }, 1); if (c !== 'ok') { O.ses = null; save(); throw Error(c === 'taken' ? 'That username is taken' : 'Could not create the account'); }
    startBeat();
  };
  O.signIn = async (u, p) => { u = (u || '').trim().toLowerCase(); const j = await sb('/auth/v1/token?grant_type=password', { email: EM(u), password: p || '' }, 1); setSes(j, u); const pr = await rpc('my_profile', {}, 1); if (!pr) { const c = await rpc('claim_username', { name: u }, 1); if (c !== 'ok') throw Error('Could not finish creating the account (' + c + ')'); } else O.ses.name = pr.username; save(); startBeat(); };
  O.signOut = () => { O.ses = null; save(); clearInterval(O.hbTimer); };
  let beatSt = 'menu'; O.beat = (st) => { beatSt = st; if (O.signedIn()) rpc('heartbeat', { st }, 1).catch(() => {}); };
  function startBeat() { clearInterval(O.hbTimer); O.beat(beatSt); O.hbTimer = setInterval(() => O.beat(beatSt), 30000); }
  if (O.signedIn()) startBeat();
  O.reportArcade = (won) => { if (O.signedIn()) rpc('submit_match', { won }, 1).catch(() => {}); };
  O.reportOnline = (r) => { if (O.signedIn() && O.ranked && O.oppUser) rpc('submit_online_result', { match_key: O.key, opponent: O.oppUser, my_char: r.my, opp_char: r.opp, won: r.won, my_rounds: Math.min(3, r.mr), opp_rounds: Math.min(3, r.or) }, 1).catch(() => {}); };

  /* ---------- link to the other player (PeerJS) ---------- */
  let peer = null, conn = null;
  const code5 = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  function say(s) { O.status = s; emit('status', s); }
  O.close = (msg, silent) => {
    clearInterval(O.qmTimer); O.qmTimer = 0; const was = O.linked || !!peer;
    if (O.qm) { O.qm = false; if (O.signedIn()) rpc('cancel_quick_match', {}, 1).catch(() => {}); }
    try { conn && O.linked && conn.send({ t: 'bye' }); } catch (e) {} try { conn && conn.close(); } catch (e) {} try { peer && peer.destroy(); } catch (e) {}
    conn = peer = null; O.linked = false; O.code = ''; O.opp = ''; O.oppUser = ''; O.tx = null; O.ranked = false; O.beat('menu'); say(msg || ''); if (was && !silent) emit('closed', msg || '');
  };
  function wire(c, host) {
    conn = c; O.host = host; O.me = host ? 0 : 1;
    const up = () => { if (O.linked) return; O.linked = true; O.qm = false; O.tx = (m) => { try { c.send(m); } catch (e) {} }; clearInterval(O.qmTimer); O.qmTimer = 0; O.tx({ t: 'hello', u: O.signedIn() ? O.name() : '' }); O.beat('lobby'); };
    c.on('open', up); if (c.open) up();
    c.on('data', (m) => O.rx(m)); c.on('close', () => { if (conn === c) O.close('Opponent disconnected'); }); c.on('error', () => { if (conn === c) O.close('Connection problem'); });
  }
  O.rx = (m) => {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') { O.oppUser = String(m.u || '').toLowerCase(); O.opp = O.oppUser || (O.host ? 'Guest' : 'Host'); O.ranked = !!(O.oppUser && O.signedIn() && O.qmRanked); say('Connected to ' + O.opp); emit('connected', { host: O.host, opp: O.opp }); }
    else if (m.t === 'bye') O.close('Opponent left'); else emit('msg', m);
  };
  O.send = (m) => O.tx && O.tx(m);
  function mkPeer(id) { if (typeof Peer === 'undefined') { say('Online play is not available here.'); return null; } try { return new Peer(id, { config: { iceServers: ICE } }); } catch (e) { say('Online play is not available here.'); return null; } }
  function pErr(e) { const t = e && e.type; O.close(t === 'peer-unavailable' ? 'Room not found. Check the code and try again.' : t === 'unavailable-id' ? 'That room code was taken. Try again.' : 'Could not reach the online server. Check your connection.'); }
  O.createRoom = () => {
    O.close('', 1); O.qmRanked = false; const rc = code5(); peer = mkPeer('halimaw-' + rc); if (!peer) return false; O.code = rc; O.host = true; O.me = 0; say('Opening room…');
    peer.on('open', () => say('Room ' + rc + ' is open. Waiting for a friend…')); peer.on('connection', (c) => { if (conn) { c.close(); return; } wire(c, true); }); peer.on('error', pErr); O.beat('lobby'); return true;
  };
  O.joinRoom = (code) => {
    code = String(code || '').trim().toUpperCase(); if (!/^[A-Z0-9]{5}$/.test(code)) { say('Enter the 5-letter room code.'); return false; }
    O.close('', 1); O.qmRanked = false; peer = mkPeer(); if (!peer) return false; O.host = false; O.me = 1; say('Connecting…');
    peer.on('open', () => wire(peer.connect('halimaw-' + code, { reliable: true, serialization: 'json' }), false)); peer.on('error', pErr);
    setTimeout(() => { if (peer && !O.linked) O.close('Could not connect. Check the code.'); }, 15000); return true;
  };
  O.quick = async () => {
    if (!O.signedIn()) { say('Sign in first to use Quick Match.'); return false; }
    O.close('', 1); O.qmRanked = true; const tryN = async (n) => {
      const rc = code5(); if (peer) { try { peer.destroy(); } catch (e) {} peer = null; } peer = mkPeer('halimaw-' + rc); if (!peer) return; O.code = rc; say('Looking for an opponent…');
      peer.on('connection', (c) => { if (conn) { c.close(); return; } say('Opponent found! Connecting…'); wire(c, true); });
      peer.on('error', (e) => { if (O.qm && !O.linked && e && e.type === 'peer-unavailable' && n < 4) { tryN(n + 1); return; } pErr(e); });
      peer.on('open', async () => {
        let r; try { r = await rpc('quick_match', { room: rc }, 1); } catch (e) { O.close('Quick Match is not available. Is the database up to date?'); return; }
        if (!r || r.role === 'error') { O.close((r && r.msg) || 'Could not start Quick Match'); return; }
        if (r.role === 'guest') { O.host = false; O.me = 1; O.oppUser = String(r.opponent || ''); say('Opponent found: ' + r.opponent + ' · connecting…'); const c = peer.connect('halimaw-' + r.room, { reliable: true, serialization: 'json' }); wire(c, false); setTimeout(() => { if (O.qm && !O.linked) { O.qm = false; peer && tryN(n + 1); O.qm = true; } }, 9000); }
        else { O.host = true; O.me = 0; O.beat('queue'); O.qmTimer = setInterval(() => rpc('qm_keep', {}, 1).catch(() => {}), 8000); }
      });
    };
    O.qm = true; await tryN(0); return true;
  };
  O.cancel = () => O.close('', 0);

  /* ---------- lockstep: both games run the same frame with both players' inputs ---------- */
  const NEUTRAL = { mv: 0, jump: false, atk: false, block: false, dodge: false, skill: null };
  const pack = (i) => [i.mv, (i.jump ? 1 : 0) | (i.atk ? 2 : 0) | (i.block ? 4 : 0) | (i.dodge ? 8 : 0), i.skill || ''];
  const unpack = (a) => ({ mv: a[0] | 0, jump: !!(a[1] & 1), atk: !!(a[1] & 2), block: !!(a[1] & 4), dodge: !!(a[1] & 8), skill: a[2] || null });
  const L = (O.lock = { f: 0, D: 5, l: {}, r: {}, stall: 0, snaps: {}, active: false });
  L.reset = () => { L.f = 0; L.l = {}; L.r = {}; L.stall = 0; L.snaps = {}; for (let i = 0; i < L.D; i++) { L.l[i] = NEUTRAL; L.r[i] = NEUTRAL; } L.active = true; };
  O.on_('msg', null);
  const prev = O.rx; O.rx = (m) => { if (m && m.t === 'in') { L.r[m.f] = unpack(m.i); return; } if (m && m.t === 'snap') { L.snaps[m.f] = m.s; return; } prev(m); };
  // returns [intentP1, intentP2] for this frame, or null if the other player's input has not arrived yet
  L.tick = (sample) => {
    const tgt = L.f + L.D; if (!(tgt in L.l)) { const I = sample(); L.l[tgt] = I; O.send({ t: 'in', f: tgt, i: pack(I) }); }
    if (!(L.f in L.r)) { L.stall++; return null; } L.stall = 0;
    const a = L.l[L.f], b = L.r[L.f]; delete L.l[L.f]; delete L.r[L.f]; L.f++;
    return O.me === 0 ? [a, b] : [b, a];
  };

  /* ---------- panels (accounts, ranks, join code) ---------- */
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  O.panel = (html) => { const p = $('ov'); if (!p) return; p.innerHTML = '<div class="box">' + html + '</div>'; p.hidden = false; };
  O.hidePanel = () => { const p = $('ov'); if (p) { p.hidden = true; p.innerHTML = ''; } O.panelOpen = false; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); };
  O.accountPanel = () => {
    O.panelOpen = true;
    if (!ON) return O.panel('<h3>Not set up yet</h3><p>Online accounts need a free Supabase project. Follow <b>SETUP-ONLINE.md</b>, then fill in <b>config.js</b>.</p><div class="row"><button id="x">Close</button></div>'), ($('x').onclick = O.hidePanel);
    if (O.signedIn()) { O.panel('<h3>Signed in as ' + esc(O.name()) + '</h3><p>Your online wins are counted on the ranks board.</p><div class="row"><button id="so">Sign out</button><button id="x">Close</button></div>'); $('so').onclick = () => { O.signOut(); O.hidePanel(); }; $('x').onclick = O.hidePanel; return; }
    O.panel('<h3>Account</h3><p>Pick a username and password. No email needed.</p><input id="u" placeholder="username" maxlength="16" autocapitalize="none" autocomplete="username"><input id="p" type="password" placeholder="password (6+ characters)" autocomplete="current-password"><div class="err" id="e"></div><div class="row"><button id="in">Sign in</button><button id="up">Create account</button><button id="x" class="ghost">Close</button></div>');
    const go = async (fn) => { $('e').textContent = 'Working…'; try { await fn($('u').value, $('p').value); O.hidePanel(); emit('account', 1); } catch (e) { const m = String(e.message || ''); $('e').textContent = (fn === O.signIn && /invalid.*(login|credential)/i.test(m)) ? 'Wrong username or password' : (/username_free|claim_username|schema cache|Could not find the function/i.test(m) || e.status === 404) ? 'Database not set up: run supabase/schema.sql in the Supabase SQL Editor (' + m + ')' : m + (e.status ? ' [' + e.status + ']' : ''); } };
    $('in').onclick = () => go(O.signIn); $('up').onclick = () => go(O.signUp); $('x').onclick = O.hidePanel; $('p').onkeydown = (e) => { if (e.key === 'Enter') go(O.signIn); }; $('u').focus();
  };
  O.joinPanel = () => {
    O.panelOpen = true; O.panel('<h3>Join a room</h3><p>Type the 5-letter code your friend sees.</p><input id="c" placeholder="ABCDE" maxlength="5" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.3em;text-align:center;font-size:28px"><div class="row"><button id="go">Join</button><button id="x" class="ghost">Close</button></div>');
    const go = () => { const v = $('c').value; O.hidePanel(); emit('join', v); }; $('go').onclick = go; $('x').onclick = O.hidePanel; $('c').onkeydown = (e) => { if (e.key === 'Enter') go(); }; $('c').focus();
  };
  const NAMES = ['Tikbalang', 'Diwata', 'Tiktik', 'Kapre', 'Duwende', 'Santelmo', 'Sirena', 'Bakunawa'];
  O.ranksPanel = async (tab) => {
    O.panelOpen = true; tab = tab || 'online'; if (!ON) return O.accountPanel();
    const tabs = [['online', 'Online W/L'], ['week', 'This week'], ['arcade', 'Arcade wins'], ['recent', 'Recent'], ['who', "Who's online"]];
    O.panel('<h3>Ranks</h3><div class="tabs">' + tabs.map((t) => '<button data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '</button>').join('') + '</div><div id="rk" class="rk">Loading…</div><div class="row"><button id="x" class="ghost">Close</button></div>');
    $('x').onclick = O.hidePanel; document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => O.ranksPanel(b.dataset.t)));
    try {
      let h = '', rows;
      if (tab === 'online' || tab === 'week') { rows = await rpc('lb_online', { lim: 20, wk: tab === 'week' }); h = '<table><tr><th>#</th><th>Player</th><th>W</th><th>L</th></tr>' + rows.map((r) => '<tr><td>' + r.rank + '</td><td>' + esc(r.username) + '</td><td>' + r.wins + '</td><td>' + r.losses + '</td></tr>').join('') + '</table>'; }
      else if (tab === 'arcade') { rows = await rpc('lb_wins', { lim: 20 }); h = '<table><tr><th>#</th><th>Player</th><th>Wins</th><th>Matches</th></tr>' + rows.map((r) => '<tr><td>' + r.rank + '</td><td>' + esc(r.username) + '</td><td>' + r.wins + '</td><td>' + r.matches + '</td></tr>').join('') + '</table>'; }
      else if (tab === 'recent') { rows = await rpc('online_history', { lim: 15, mine: false }); h = '<table><tr><th>Winner</th><th></th><th>Loser</th><th>Score</th></tr>' + rows.map((r) => '<tr><td>' + esc(r.winner) + '</td><td class="m">' + NAMES[r.winner_char] + ' v ' + NAMES[r.loser_char] + '</td><td>' + esc(r.loser) + '</td><td>' + r.winner_rounds + '-' + r.loser_rounds + '</td></tr>').join('') + '</table>'; }
      else { rows = await rpc('online_players', {}); h = '<table><tr><th>Player</th><th>Doing</th></tr>' + rows.map((r) => '<tr><td>' + esc(r.username) + '</td><td>' + esc({ menu: 'in menus', queue: 'looking for a match', lobby: 'in a lobby', playing: 'in a fight' }[r.status] || r.status) + '</td></tr>').join('') + '</table>'; }
      $('rk').innerHTML = rows && rows.length ? h : '<p class="m">Nothing here yet. Be the first!</p>';
    } catch (e) { $('rk').textContent = 'The online database needs setup or an update (' + e.message + ')'; }
  };
})();
