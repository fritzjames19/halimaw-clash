# Halimaw Clash

Static site: `site/index.html` (landing) and `site/play.html` (the game). No build step.

## Deploy (same as Christmas Clash)
1. Put this folder in a new GitHub repo (the `netlify.toml` publishes `site/`).
2. In Netlify: Add new site -> Import from Git -> pick the repo -> Deploy.
3. After changing a game file, bump `VERSION` in `site/sw.js` so players get the update.

## Test locally
`cd site && python3 -m http.server 8000` then open http://localhost:8000

## Controls
P1: arrows, Space (combo), Q W E R skills, X super, Down/Z block, Shift dodge. P2: J L I move/jump, K block, ; attack, `,` dodge, 7 8 9 0 skills, P super. Esc pause, M sound.

## Not included yet
Online play, accounts and ranks (Supabase/PeerJS), and the Android app. Add `site/config.js` with your own Supabase keys when those are built.
