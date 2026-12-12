# Turn on online play, accounts and ranks (free, about 15 minutes)

Until you do this, the game works fully offline and the ONLINE menu says it is not set up yet.
Online fights are peer to peer (PeerJS); Supabase is used for accounts, Quick Match, who is online and ranks.

## Step 1: Make a Supabase project
1. Go to https://supabase.com and sign up (free).
2. **New project**. Name it `halimaw-clash`. Pick the region closest to your players (Singapore for the Philippines).
3. Choose and save a database password. Click **Create new project** and wait about 2 minutes.

## Step 2: Create the tables and rules
1. Left menu **SQL Editor**, then **New query**.
2. Open `supabase/schema.sql` from this folder, copy ALL of it, paste it in, and click **Run**.
   You should see "Success. No rows returned". It is safe to run again later.

## Step 3: Let players sign up with just a username
1. Left menu **Authentication**, then **Sign In / Providers** (older dashboards: **Providers**).
2. Open **Email**. Turn **OFF** "Confirm email". Keep sign-ups allowed. **Save**.

Players use a username and a password. The game turns the username into a hidden email
(`username@halimaw.player`), so nobody needs a real email address.

## Step 4: Copy your two keys
**Project Settings**, then **API**: copy the **Project URL** and the **anon public** key (starts with `eyJ`).
Never use the `service_role` key anywhere.

## Step 5: Paste them into `site/config.js`
    window.HALIMAW_CONFIG = {
      url: 'https://abcdxyz.supabase.co',
      key: 'eyJhbGciOi...your anon key...'
    };
Commit and push. Netlify redeploys on its own. Then bump `VERSION` in `site/sw.js` so players do not get a stale copy.

## Step 6: Try it
Open the game on two devices, **ONLINE** then **ACCOUNT** to sign up, then **QUICK MATCH** on both.
You can also play a friend with **CREATE ROOM** (share the 5-letter code) and **JOIN ROOM**, no account needed (unranked).

## Good to know
- Ranked online results count only when both players' games report the same winner.
- **Forgot password:** there is no email, so make a new account, or set a new password in Supabase under Authentication > Users (`username@halimaw.player`).
- **Removing a cheater:** Table Editor > profiles, delete the row.
- **Free plan:** Supabase pauses a free project after a week with no use. Open the dashboard and click Restore.
- Online play uses free public STUN/TURN servers. A few strict networks may fail to connect; try another network or a friend room.
