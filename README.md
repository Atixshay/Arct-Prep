# X Prep

A free, ad-free study workspace for JEE and NEET aspirants: planner with a real
calendar, weekly view, Pomodoro/flow timer, syllabus tracker per goal, mock and
mistake logs, daily questions, learning groups and rooms, a Gemini study mentor,
and Discord rich presence.

All study data lives in the browser (localStorage). No account or server is
required; Settings → Data can export it as JSON or delete everything.

## Requirements

- Node.js 20 or newer (npm)
- Optional: the Discord desktop app, for rich presence

## Install

```bash
npm install
```

## Dev server

```bash
npm run dev
```

Open http://localhost:3000. For a production bundle:

```bash
npm run build && npm run preview
```

## Your own keys

- **Gemini mentor:** Settings → AI mentor (or the mentor page) → paste your key
  from https://aistudio.google.com/apikey. It is stored only in your browser.
- **Discord:** create an application at https://discord.com/developers/applications
  and copy its **Application ID** (not a bot token) into
  Settings → Integrations → Your Discord Application ID. Save it there; no
  restart is needed.

## Discord presence companion

Browsers cannot set Discord presence directly, so a small local companion does
it over Discord's IPC pipe. Keep the Discord desktop app open, then:

```bash
npm run presence
```

The companion listens on `http://127.0.0.1:6464` and the app hands it your
Application ID when you enable presence. Enabling the switch in
Settings → Integrations should now show “Activity on your profile — live”.
Activity clears when you stop the timer or stop the companion.

Optional environment variables for the companion:

| Variable | Purpose |
| --- | --- |
| `XPREP_BRIDGE_PORT` | Change the bridge port (match `VITE_DISCORD_BRIDGE_URL`) |
| `XPREP_ORIGINS` | Comma-separated origin allowlist (default: any origin on loopback) |
| `XPREP_DISCORD_ASSET` | Uploaded Discord app asset key for a large image |

Presence only appears in the desktop Discord app — never in browser or mobile
Discord.

## Supabase (learning groups and rooms)

Groups and rooms work locally without this. For live sync:

1. Create a project at https://supabase.com.
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql)
   (creates `xp_groups`, `xp_rooms`, and their access policies).
3. Copy **Project URL** and the **publishable key** (older projects: anon public
   key) from the Connect dialog or Settings → API Keys into `.env`:

   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_xxx
   ```

   `VITE_SUPABASE_PUBLISHABLE_KEY` is accepted as an alias for the second one.

4. Restart `npm run dev`. Settings → Integrations should read
   “Supabase connected”.

`.env` is gitignored and never contains user keys.

### Email accounts (optional)

The same Supabase project powers email sign-up and per-account sync. The
`xp_state` table in `schema.sql` stores one workspace per account, protected by
row-level security so only its owner can read or write it. Nothing else is
needed.

1. Supabase → **Authentication → Providers** → Email: keep it enabled.
2. Optional, for instant sign-in during testing: **Authentication → Sign In /
   Providers → Email** → turn off **Confirm email**. With it on (the default),
   users get a confirmation link before their first sign-in.
3. **Authentication → URL Configuration** → set Site URL to your deployed URL
   (e.g. `https://xprep.vercel.app`) and add `http://localhost:3000` as a
   redirect URL.

### Password resets

The sign-in form has a **Forgot password?** link. It asks Supabase to email a
recovery link that returns to the site, where the app opens a "Set a new
password" dialog and calls `updateUser` for the signed-in recovery session.
Expired or already-used links show the reason Supabase returns instead of
silently failing.

For the link to come back to the right place:

1. **Authentication → URL Configuration → Redirect URLs** must include every
   origin you use, e.g. `https://your-site.vercel.app/**` and
   `http://localhost:3000/**`.
2. Supabase's built-in email sender is rate-limited and meant for testing. For
   real traffic configure **Authentication → Emails → SMTP Settings**.

Without keys the app keeps working as a guest account in the browser; the
email form explains that instead of failing silently.

Per-device secrets (Gemini API key, Discord Application ID) are never uploaded —
only planner, syllabus, sessions, mocks, mistakes, targets, questions and chat
are synced.

## Project layout

```
src/         React app (screens, components, state, helpers)
public/      favicon
companion/   Discord presence bridge (Node, no dependencies)
supabase/    SQL schema for groups and rooms
```

## Credits

Built for aspirants, not advertisers. Developed by **ARCT Developments**.
