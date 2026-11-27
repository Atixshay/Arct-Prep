/**
 * Discord Rich Presence via the local companion (companion/presence.mjs).
 *
 * A web page can't open Discord's IPC socket, so the browser only talks to the
 * loopback bridge, and the bridge talks to Discord over its official pipe.
 * Every status here describes what was actually observed — nothing is implied.
 */

const env = import.meta.env as Record<string, string | undefined>;

export const BRIDGE_URL = ((env.VITE_DISCORD_BRIDGE_URL ?? 'http://127.0.0.1:6464').trim()).replace(/\/+$/, '');
export const BRIDGE_COMMAND = 'npm run presence';

const BRIDGE_DOWN = `No companion on ${BRIDGE_URL}. Start it with “${BRIDGE_COMMAND}”.`;
const NO_CLIENT_ID = 'Add your Discord Application ID in Settings → Integrations.';

export type PresenceStatus =
  | 'off'
  | 'checking'
  | 'connected'
  | 'bridge-missing'
  | 'discord-missing'
  | 'no-client'
  | 'error';

export interface Presence {
  details: string;
  state: string;
  start?: number;
}

export interface PresenceState {
  status: PresenceStatus;
  message: string;
}

let state: PresenceState = { status: 'off', message: '' };
let last: Presence | null = null;
let clientId = '';
let sentBody = '';
let loop: number | null = null;
let probing = false;

const listeners = new Set<(state: PresenceState) => void>();

const setState = (status: PresenceStatus, message = '') => {
  state = { status, message };
  listeners.forEach((listener) => listener(state));
};

export const getPresenceState = () => state;

export const onPresenceStatus = (listener: (state: PresenceState) => void) => {
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
};

async function configureBridge() {
  const res = await fetch(`${BRIDGE_URL}/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId }),
  });
  return res.ok;
}

async function send(presence: Presence) {
  const body = JSON.stringify(presence);
  if (body === sentBody && state.status === 'connected') return;

  try {
    const res = await fetch(`${BRIDGE_URL}/presence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (res.ok) {
      sentBody = body;
      if (state.status !== 'connected') setState('connected', 'Study activity is live in Discord.');
      return;
    }
    const info = (await res.json().catch(() => ({}))) as { error?: string };
    if (res.status === 503) {
      setState('discord-missing', info.error === 'missing-client-id' ? NO_CLIENT_ID : 'The companion is running, but Discord is not connected.');
    } else {
      setState('error', `Companion replied ${res.status}${info.error ? `: ${info.error}` : '.'}`);
    }
  } catch {
    setState('bridge-missing', BRIDGE_DOWN);
  }
}

export async function probePresence() {
  if (probing) return;
  probing = true;
  try {
    if (!clientId) {
      setState('no-client', NO_CLIENT_ID);
      return;
    }
    if (!(await configureBridge())) {
      setState('error', 'The companion rejected that application ID. Use the numeric Application ID from discord.com/developers.');
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
    const res = await fetch(`${BRIDGE_URL}/health`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const health = (await res.json()) as { clientId?: boolean; discord?: boolean };
    if (!health.clientId) {
      setState('no-client', NO_CLIENT_ID);
      return;
    }
    if (!health.discord) {
      setState('discord-missing', 'Companion is running. Open the Discord desktop app to finish the connection.');
      return;
    }
    setState('connected', 'Study activity is live in Discord.');
    if (last) {
      sentBody = '';
      await send(last);
    }
  } catch {
    setState('bridge-missing', BRIDGE_DOWN);
  } finally {
    probing = false;
  }
}

/** Start watching the companion while presence is enabled. */
export function connectPresence(initial: Presence | undefined, applicationId: string) {
  if (initial) last = initial;
  clientId = applicationId.trim();
  if (!clientId) {
    setState('no-client', NO_CLIENT_ID);
    return;
  }
  setState('checking', `Looking for the companion on ${BRIDGE_URL}…`);
  void probePresence();
  if (loop !== null) window.clearInterval(loop);
  loop = window.setInterval(() => void probePresence(), 5000);
}

/** Queue/refresh the activity. Sends only when the companion reports Discord. */
export function updatePresence(presence: Presence) {
  last = presence;
  if (state.status === 'connected') void send(presence);
}

function clearBridgeActivity() {
  last = null;
  sentBody = '';
  if (state.status !== 'connected' && state.status !== 'discord-missing') return;
  void fetch(`${BRIDGE_URL}/clear`, { method: 'POST' }).catch(() => undefined);
}

export function disconnectPresence() {
  if (loop !== null) {
    window.clearInterval(loop);
    loop = null;
  }
  clearBridgeActivity();
  setState('off');
}
