#!/usr/bin/env node
/**
 * X Prep · Discord presence companion
 * ----------------------------------
 * Browsers cannot open Discord's local RPC socket, so X Prep talks to this
 * small loopback-only server, and this server speaks Discord's real IPC pipe.
 *
 *   npm run presence
 *
 * Reads VITE_DISCORD_CLIENT_ID from .env (or DISCORD_CLIENT_ID from the shell).
 * Keeps retrying if Discord is closed, and clears the activity on exit.
 *
 * Optional env:
 *   XPREP_BRIDGE_PORT=6464          port on 127.0.0.1
 *   XPREP_ORIGINS=https://a.com     comma separated allowlist (default: any)
 *   XPREP_DISCORD_ASSET=xprep       uploaded Discord app asset key (optional)
 */

import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.XPREP_BRIDGE_PORT || 6464);
const ASSET = (process.env.XPREP_DISCORD_ASSET || '').trim();
const ORIGINS = (process.env.XPREP_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function readEnvFile() {
  try {
    const text = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
    const out = {};
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
    return out;
  } catch {
    return {};
  }
}

const fileEnv = readEnvFile();
let CLIENT_ID = (
  process.env.DISCORD_CLIENT_ID ||
  process.env.VITE_DISCORD_CLIENT_ID ||
  fileEnv.VITE_DISCORD_CLIENT_ID ||
  ''
).trim();

const log = (...args) => console.log('[xprep presence]', ...args);

/* ── Discord IPC ─────────────────────────────────── */
let socket = null;
let connected = false;
let connecting = false;
let buffer = Buffer.alloc(0);
let retry = null;
let current = null;

function ipcPaths() {
  if (process.platform === 'win32') {
    return Array.from({ length: 10 }, (_, i) => `\\\\?\\pipe\\discord-ipc-${i}`);
  }
  const dirs = [
    process.env.XDG_RUNTIME_DIR,
    process.env.TMPDIR,
    process.env.TMP,
    process.env.TEMP,
    os.tmpdir(),
    '/tmp',
  ].filter(Boolean);
  const paths = [];
  for (const dir of [...new Set(dirs)]) {
    for (let i = 0; i < 10; i += 1) paths.push(path.join(dir, `discord-ipc-${i}`));
  }
  return paths;
}

function sendFrame(op, payload) {
  if (!socket || socket.destroyed) return false;
  const json = Buffer.from(JSON.stringify(payload), 'utf8');
  const head = Buffer.alloc(8);
  head.writeInt32LE(op, 0);
  head.writeInt32LE(json.length, 4);
  socket.write(Buffer.concat([head, json]));
  return true;
}

function activityPayload(presence) {
  const activity = {
    type: 0,
    details: String(presence.details || 'Studying with X Prep').slice(0, 128),
    state: String(presence.state || 'In the X Prep workspace').slice(0, 128),
  };
  const start = Number(presence.start);
  if (Number.isFinite(start) && start > 0) {
    activity.timestamps = { start: start < 1e12 ? Math.round(start * 1000) : Math.round(start) };
  }
  if (ASSET) activity.assets = { large_image: ASSET, large_text: 'X Prep' };
  return activity;
}

function setActivity(presence) {
  current = presence;
  if (!connected) return false;
  return sendFrame(1, {
    cmd: 'SET_ACTIVITY',
    args: { pid: process.pid, activity: activityPayload(presence) },
    nonce: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  });
}

function clearActivity() {
  current = null;
  if (!connected) return false;
  return sendFrame(1, {
    cmd: 'SET_ACTIVITY',
    args: { pid: process.pid },
    nonce: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  });
}

function scheduleRetry() {
  if (retry) return;
  retry = setTimeout(() => {
    retry = null;
    connectIpc();
  }, 5000);
}

function restartIpc() {
  connected = false;
  connecting = false;
  if (retry) {
    clearTimeout(retry);
    retry = null;
  }
  if (socket) {
    socket.removeAllListeners();
    socket.destroy();
    socket = null;
  }
  buffer = Buffer.alloc(0);
  connectIpc();
}

/** Accept the application id from the app, so it never has to live in a file. */
function setClientId(value) {
  const id = String(value ?? '').trim();
  if (!/^\d{5,25}$/.test(id)) return false;
  if (id === CLIENT_ID) return true;
  CLIENT_ID = id;
  log(`using Discord application ${id}`);
  restartIpc();
  return true;
}

function handleFrame(payload) {
  let msg;
  try {
    msg = JSON.parse(payload);
  } catch {
    return;
  }
  if (msg.evt === 'READY') {
    connected = true;
    log(`connected to Discord as ${msg.data?.user?.username ?? 'unknown user'}`);
    if (current) setActivity(current);
  } else if (msg.evt === 'ERROR') {
    log('Discord rejected a frame:', msg.data?.message ?? payload);
  }
}

function onData(chunk) {
  buffer = Buffer.concat([buffer, chunk]);
  while (buffer.length >= 8) {
    const op = buffer.readInt32LE(0);
    const len = buffer.readInt32LE(4);
    if (buffer.length < 8 + len) break;
    const payload = buffer.subarray(8, 8 + len).toString('utf8');
    buffer = buffer.subarray(8 + len);
    if (op === 3) {
      sendFrame(4, {});
      continue;
    }
    handleFrame(payload);
  }
}

function onClose() {
  if (connected) log('Discord closed the connection — will keep retrying');
  connected = false;
  socket = null;
  scheduleRetry();
}

function connectIpc() {
  if (connecting || connected || !CLIENT_ID) return;
  connecting = true;
  const paths = ipcPaths();
  let index = 0;

  const tryNext = () => {
    if (index >= paths.length) {
      connecting = false;
      log('Discord IPC not found — is the Discord desktop app running?');
      scheduleRetry();
      return;
    }
    const candidate = paths[index++];
    const sock = net.createConnection(candidate);
    const fail = () => {
      sock.destroy();
      tryNext();
    };
    sock.once('error', fail);
    sock.once('connect', () => {
      sock.removeListener('error', fail);
      socket = sock;
      connecting = false;
      buffer = Buffer.alloc(0);
      sock.on('data', onData);
      sock.on('error', (err) => log('IPC socket error:', err.message));
      sock.on('close', onClose);
      sendFrame(0, { v: 1, client_id: CLIENT_ID });
    });
  };

  tryNext();
}

/* ── loopback HTTP bridge ────────────────────────── */
function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Private-Network': 'true',
    Vary: 'Origin',
    'Cache-Control': 'no-store',
  };
}

function originAllowed(origin) {
  if (!ORIGINS.length) return true;
  if (!origin) return true; // curl / local scripts
  return ORIGINS.includes(origin);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 8192) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('invalid json'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const headers = { 'Content-Type': 'application/json', ...corsHeaders(origin) };
  const url = req.url?.split('?')[0] ?? '/';

  if (req.method === 'OPTIONS') {
    res.writeHead(204, headers);
    res.end();
    return;
  }

  if (!originAllowed(origin)) {
    res.writeHead(403, headers);
    res.end(JSON.stringify({ ok: false, error: 'origin-not-allowed', allowed: ORIGINS }));
    return;
  }

  if (req.method === 'GET' && url === '/health') {
    res.writeHead(200, headers);
    res.end(
      JSON.stringify({
        ok: true,
        companion: true,
        clientId: Boolean(CLIENT_ID),
        discord: connected,
        presence: current,
      }),
    );
    return;
  }

  if (req.method === 'POST' && url === '/config') {
    let body;
    try {
      body = await readBody(req);
    } catch (err) {
      res.writeHead(400, headers);
      res.end(JSON.stringify({ ok: false, error: err.message }));
      return;
    }
    if (!setClientId(body.clientId)) {
      res.writeHead(400, headers);
      res.end(JSON.stringify({ ok: false, error: 'invalid-client-id' }));
      return;
    }
    res.writeHead(200, headers);
    res.end(JSON.stringify({ ok: true, clientId: true, discord: connected }));
    return;
  }

  if (req.method === 'POST' && url === '/presence') {
    if (!CLIENT_ID) {
      res.writeHead(503, headers);
      res.end(JSON.stringify({ ok: false, error: 'missing-client-id' }));
      return;
    }
    let body;
    try {
      body = await readBody(req);
    } catch (err) {
      res.writeHead(400, headers);
      res.end(JSON.stringify({ ok: false, error: err.message }));
      return;
    }
    if (typeof body.details !== 'string' || !body.details.trim()) {
      res.writeHead(400, headers);
      res.end(JSON.stringify({ ok: false, error: 'details-required' }));
      return;
    }
    const applied = setActivity({
      details: body.details.trim(),
      state: typeof body.state === 'string' ? body.state.trim() : '',
      start: body.start,
    });
    res.writeHead(applied ? 200 : 503, headers);
    res.end(JSON.stringify({ ok: applied, discord: connected, error: applied ? undefined : 'discord-not-connected' }));
    return;
  }

  if (req.method === 'POST' && url === '/clear') {
    clearActivity();
    res.writeHead(200, headers);
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  res.writeHead(404, headers);
  res.end(JSON.stringify({ ok: false, error: 'not-found' }));
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    log(`port ${PORT} is already in use — another companion is probably running.`);
  } else {
    log('bridge error:', err.message);
  }
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', () => {
  log(`bridge listening on http://127.0.0.1:${PORT}`);
  if (!CLIENT_ID) {
    log('no client id yet. Add your Discord Application ID in X Prep → Settings → Integrations.');
  } else {
    log(`using Discord application ${CLIENT_ID}`);
    connectIpc();
  }
  log('leave this running while you study. Ctrl+C to stop.');
});

function shutdown() {
  clearActivity();
  setTimeout(() => process.exit(0), 150);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
