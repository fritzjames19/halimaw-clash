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

## Online play
Follow `site/SETUP-ONLINE.md` (free Supabase project, about 15 minutes). Friend rooms work without it.

## Re-making the tutorial video
Serve `site/` on port 8766, then `python3 tools/tutorial/render.py` and encode `tools/tutorial/frames` with ffmpeg (see the command in the git history message). Edit `tools/tutorial/story.js` to change the storyboard.

## Not included yet
The Android app.
