/**
 * Email accounts and per-user cloud sync on the Supabase client that also
 * powers groups and rooms. Everything degrades to "local only" when the
 * Supabase env vars are missing.
 */
import type { User } from '@supabase/supabase-js';
import type { AppData } from '../types';
import { getClient } from './supabase';

export interface CloudUser {
  id: string;
  email: string;
}

const TABLE = 'xp_state';
const NOT_CONFIGURED =
  'Email accounts need Supabase keys. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then redeploy.';

const toUser = (user: User | null): CloudUser | null =>
  user ? { id: user.id, email: user.email ?? '' } : null;

const requireClient = () => {
  const sb = getClient();
  if (!sb) throw new Error(NOT_CONFIGURED);
  return sb;
};

export async function getSessionUser(): Promise<CloudUser | null> {
  const sb = getClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return toUser(data.session?.user ?? null);
}

export function onAuthChange(callback: (user: CloudUser | null, event: string) => void) {
  const sb = getClient();
  if (!sb) return () => undefined;
  const { data } = sb.auth.onAuthStateChange((event, session) => {
    callback(toUser(session?.user ?? null), event);
  });
  return () => data.subscription.unsubscribe();
}

export async function signUpEmail(email: string, password: string) {
  const sb = requireClient();
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) throw new Error(error.message);
  return { user: toUser(data.user), needsConfirm: !data.session };
}

export async function signInEmail(email: string, password: string) {
  const sb = requireClient();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  return toUser(data.user);
}

/** Global sign-out, falling back to clearing just this browser when offline. */
export async function signOutCloud() {
  const sb = getClient();
  if (!sb) return;
  try {
    await sb.auth.signOut();
  } catch {
    await sb.auth.signOut({ scope: 'local' });
  }
}

/** Emails a password reset link; it lands back on `redirectTo` with a recovery token. */
export async function sendResetEmail(email: string, redirectTo: string) {
  const sb = requireClient();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw new Error(error.message);
}

/** Sets a new password for the signed-in (recovery) session. */
export async function updatePassword(password: string) {
  const sb = requireClient();
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

/**
 * Supabase reports expired or already-used links in the URL. Snapshot it at
 * module load: the auth client strips the hash while it initialises.
 */
const readUrlError = () => {
  try {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const query = new URLSearchParams(window.location.search);
    const detail = hash.get('error_description') || query.get('error_description');
    return detail ? detail.replace(/\+/g, ' ') : '';
  } catch {
    return '';
  }
};

const REDIRECT_ERROR = readUrlError();

export const readAuthRedirectError = () => REDIRECT_ERROR || readUrlError();

/** Strip one-time recovery tokens (or an error report) out of the address bar. */
export function cleanAuthUrl() {
  if (!window.location.hash && !window.location.search) return;
  window.history.replaceState(null, '', window.location.pathname);
}

/** Values that belong to the device, never to the account. */
const stripDeviceValues = (data: AppData): AppData => ({
  ...data,
  settings: {
    ...data.settings,
    geminiKey: '',
    discordClientId: '',
    discordRpc: false,
  },
});

/**
 * Remote data is the account's source of truth; the device keeps its own
 * Gemini key, Discord app id and presence toggle.
 */
export const mergeRemote = (remote: AppData, local: AppData): AppData => ({
  ...remote,
  profile: { ...remote.profile, signedIn: true },
  settings: {
    ...remote.settings,
    geminiKey: local.settings.geminiKey,
    discordClientId: local.settings.discordClientId,
    discordRpc: local.settings.discordRpc,
  },
});

export async function loadCloudData(userId: string): Promise<AppData | null> {
  const sb = getClient();
  if (!sb) return null;
  const { data, error } = await sb.from(TABLE).select('data').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.data as AppData | undefined) ?? null;
}

export async function saveCloudData(userId: string, data: AppData) {
  const sb = getClient();
  if (!sb) return;
  const { error } = await sb.from(TABLE).upsert(
    { user_id: userId, data: stripDeviceValues(data), updated_at: new Date().toISOString() },
    { onConflict: 'user_id' },
  );
  if (error) throw new Error(error.message);
}

export async function deleteCloudData(userId: string) {
  const sb = getClient();
  if (!sb) return;

  const exists = await sb.from(TABLE).select('user_id').eq('user_id', userId).maybeSingle();
  if (exists.error) throw new Error(exists.error.message);
  if (!exists.data) return; // nothing stored for this account

  const { error } = await sb.from(TABLE).delete().eq('user_id', userId);
  if (error) throw new Error(error.message);

  // A missing delete policy removes nothing without erroring, so confirm.
  const check = await sb.from(TABLE).select('user_id').eq('user_id', userId).maybeSingle();
  if (check.error) throw new Error(check.error.message);
  if (check.data) throw new Error('The saved workspace is still on the server. Sign in again and retry.');
}
