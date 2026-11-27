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
3. Copy **Project URL** and **anon public key** from Project Settings → API into
   `.env`:

   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

4. Restart `npm run dev`. Settings → Integrations should read
   “Supabase connected”.

`.env` is gitignored and never contains user keys.

## Project layout

```
src/         React app (screens, components, state, helpers)
public/      favicon
companion/   Discord presence bridge (Node, no dependencies)
supabase/    SQL schema for groups and rooms
```

## Credits

Built for aspirants, not advertisers. Developed by **ARCT Developments**.
