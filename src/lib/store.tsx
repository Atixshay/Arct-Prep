import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppData, Profile } from '../types';
import { buildChapters } from './syllabus';
import { defaultExamDate } from './util';
import {
  cleanAuthUrl,
  deleteCloudData,
  getSessionUser,
  loadCloudData,
  mergeRemote,
  onAuthChange,
  readAuthRedirectError,
  saveCloudData,
  sendResetEmail as cloudSendReset,
  signInEmail as cloudSignIn,
  signOutCloud,
  signUpEmail as cloudSignUp,
  updatePassword as cloudUpdatePassword,
  type CloudUser,
} from './cloud';
import { isConfigured } from './supabase';

const KEY = 'xprep.v1';

const base = (): AppData => {
  const year = new Date().getFullYear() + 1;
  return {
    profile: {
      name: '',
      exam: 'JEE',
      targetYear: year,
      examDate: defaultExamDate('JEE', year),
      questionTarget: 50,
      signedIn: false,
    },
    tasks: [],
    sessions: [],
    chapters: buildChapters('JEE'),
    mocks: [],
    mistakes: [],
    targets: [],
    groups: [],
    rooms: [],
    questions: {},
    settings: {
      geminiKey: '',
      discordClientId: '',
      discordRpc: false,
      showCountdown: true,
      focusMinutes: 25,
      breakMinutes: 5,
    },
    chat: [],
  };
};

const loadData = (): AppData => {
  const fresh = base();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      ...fresh,
      ...parsed,
      profile: { ...fresh.profile, ...(parsed.profile ?? {}) },
      settings: { ...fresh.settings, ...(parsed.settings ?? {}) },
      chapters: parsed.chapters?.length ? parsed.chapters : fresh.chapters,
      questions: parsed.questions ?? {},
      chat: parsed.chat ?? [],
    };
  } catch {
    return fresh;
  }
};

export type SyncState = 'local' | 'loading' | 'saving' | 'synced' | 'error';

export interface SyncInfo {
  state: SyncState;
  message: string;
}

interface Store {
  data: AppData;
  update: (mutator: (draft: AppData) => void) => void;
  signIn: (profile: Profile) => void;
  signOut: () => void;
  wipe: () => Promise<{ ok: boolean; error?: string }>;
  cloud: boolean;
  user: CloudUser | null;
  sync: SyncInfo;
  signUpEmail: (email: string, password: string) => Promise<{ needsConfirm: boolean }>;
  signInEmail: (email: string, password: string) => Promise<{ hasRemote: boolean }>;
  signOutAccount: () => Promise<void>;
  syncNow: () => Promise<void>;
  /** True while the user is back from a password-recovery link. */
  recovery: boolean;
  finishRecovery: () => void;
  sendReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  authNotice: string;
  dismissAuthNotice: () => void;
}

const StoreContext = createContext<Store | null>(null);

const LOCAL_ONLY: SyncInfo = {
  state: 'local',
  message: isConfigured ? 'Guest session · saved in this browser' : 'Saved in this browser',
};

const errorInfo = (err: unknown): SyncInfo => ({
  state: 'error',
  message: `Cloud sync failed: ${err instanceof Error ? err.message : 'unknown error'}`,
});

const persistLocal = (data: AppData) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked */
  }
};

const LOAD_FAILED =
  'You are signed in, but your saved workspace could not load. Check the Supabase schema (xp_state table and its policies), then retry from Settings → Account & sync.';

const clearLocal = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
};

/**
 * Local mirror of edits the account has not accepted yet. Without it, closing
 * the tab inside the debounce window (or signing out offline) would lose them.
 */
const PENDING_PREFIX = 'xprep.pending.';
const pendingKey = (id: string) => `${PENDING_PREFIX}${id}`;

const readPending = (id: string): AppData | null => {
  try {
    const raw = localStorage.getItem(pendingKey(id));
    return raw ? (JSON.parse(raw) as AppData) : null;
  } catch {
    return null;
  }
};

const writePending = (id: string, payload: string) => {
  try {
    localStorage.setItem(pendingKey(id), payload);
  } catch {
    /* storage full or blocked */
  }
};

const clearPending = (id: string) => {
  try {
    localStorage.removeItem(pendingKey(id));
  } catch {
    /* ignore */
  }
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadData);
  const [user, setUser] = useState<CloudUser | null>(null);
  const [sync, setSync] = useState<SyncInfo>(LOCAL_ONLY);
  const [recovery, setRecovery] = useState(false);
  const [authNotice, setAuthNotice] = useState(() => (isConfigured ? readAuthRedirectError() : ''));

  const dataRef = useRef(data);
  const hydrated = useRef(false);
  const hydrating = useRef<{ id: string; promise: Promise<boolean | null> } | null>(null);
  const lastSaved = useRef('');
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightSave = useRef<Promise<void> | null>(null);
  const savingBlocked = useRef(false);

  useEffect(() => {
    dataRef.current = data;
    persistLocal(data);
  }, [data]);

  /** true = loaded from cloud, false = new account, null = failed. */
  const hydrate = useCallback(async (next: CloudUser): Promise<boolean | null> => {
    const active = hydrating.current;
    if (active && active.id === next.id) return active.promise;

    const run = (async (): Promise<boolean | null> => {
      hydrated.current = false;
      setSync({ state: 'loading', message: 'Loading your saved workspace…' });
      try {
        // Unsynced edits from this browser beat the server copy: they are newer.
        const pending = readPending(next.id);
        const remote = pending ?? (await loadCloudData(next.id));
        if (remote) {
          setData((local) => {
            // base() fills any key an older saved row might be missing.
            const merged = mergeRemote({ ...base(), ...remote }, local);
            lastSaved.current = pending ? '' : JSON.stringify(merged);
            return merged;
          });
        } else {
          // First sign-in on this account: adopt what is already in the browser.
          await saveCloudData(next.id, dataRef.current);
          lastSaved.current = JSON.stringify(dataRef.current);
        }
        hydrated.current = true;
        setSync({ state: 'synced', message: `Signed in as ${next.email}` });
        return Boolean(remote);
      } catch (err) {
        // Leave saving off until a retry succeeds, otherwise every edit re-fails.
        setSync(errorInfo(err));
        return null;
      }
    })();

    hydrating.current = { id: next.id, promise: run };
    try {
      return await run;
    } finally {
      if (hydrating.current?.promise === run) hydrating.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isConfigured) return;
    let alive = true;

    // A link that came back broken: say why, then clean the address bar.
    if (readAuthRedirectError()) cleanAuthUrl();

    void getSessionUser().then((session) => {
      if (!alive || !session) return;
      setUser(session);
      void hydrate(session);
    });

    const off = onAuthChange((next, event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecovery(true);
        cleanAuthUrl();
      }
      if (next) {
        setUser((prev) => (prev?.id === next.id ? prev : next));
        // Covers recovery links and confirmed email links; explicit sign-in
        // already hydrated, and the in-flight guard prevents a double load.
        if (!hydrated.current) void hydrate(next);
      } else if (event !== 'PASSWORD_RECOVERY') {
        hydrated.current = false;
        lastSaved.current = '';
        setUser(null);
        setSync(LOCAL_ONLY);
      }
    });

    return () => {
      alive = false;
      off();
    };
  }, [hydrate]);

  // Push edits to the account row, debounced, skipping identical payloads.
  useEffect(() => {
    if (!user || !hydrated.current || savingBlocked.current) return;
    const payload = JSON.stringify(data);
    if (payload === lastSaved.current) return;
    setSync((prev) => (prev.state === 'error' ? prev : { state: 'saving', message: 'Saving changes…' }));
    writePending(user.id, payload);
    const timer = setTimeout(() => {
      saveTimer.current = null;
      const request = saveCloudData(user.id, data)
        .then(() => {
          lastSaved.current = payload;
          clearPending(user.id);
          setSync({ state: 'synced', message: `Synced · ${user.email}` });
        })
        .catch((err: unknown) => setSync(errorInfo(err)))
        .finally(() => {
          if (inFlightSave.current === request) inFlightSave.current = null;
        });
      inFlightSave.current = request;
    }, 1200);
    saveTimer.current = timer;
    return () => {
      clearTimeout(timer);
      if (saveTimer.current === timer) saveTimer.current = null;
    };
  }, [data, user]);

  const cancelPendingSave = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
  }, []);

  /** Write any debounced edit immediately. Returns false when it could not save. */
  const flushSave = useCallback(async () => {
    cancelPendingSave();
    if (!user || !hydrated.current) return true;
    if (inFlightSave.current) await inFlightSave.current.catch(() => undefined);
    const payload = JSON.stringify(dataRef.current);
    if (payload === lastSaved.current) return true;
    try {
      await saveCloudData(user.id, dataRef.current);
      lastSaved.current = payload;
      clearPending(user.id);
      setSync({ state: 'synced', message: `Synced · ${user.email}` });
      return true;
    } catch (err) {
      setSync(errorInfo(err));
      return false;
    }
  }, [user, cancelPendingSave]);

  const update = useCallback((mutator: (draft: AppData) => void) => {
    setData((prev) => {
      const draft = structuredClone(prev);
      mutator(draft);
      return draft;
    });
  }, []);

  const signIn = useCallback((profile: Profile) => {
    setData((prev) => {
      const examChanged = prev.profile.exam !== profile.exam;
      return {
        ...prev,
        profile: { ...profile, signedIn: true },
        chapters: examChanged || !prev.chapters.length ? buildChapters(profile.exam) : prev.chapters,
      };
    });
  }, []);

  const signOut = useCallback(() => {
    setData((prev) => ({ ...prev, profile: { ...prev.profile, signedIn: false } }));
  }, []);

  const resetLocal = useCallback(() => {
    cancelPendingSave();
    hydrated.current = false;
    lastSaved.current = '';
    savingBlocked.current = false;
    inFlightSave.current = null;
    clearLocal();
    setData(base());
    setSync(LOCAL_ONLY);
  }, [cancelPendingSave]);

  /**
   * Deletes the account's saved workspace, then the browser copy. Signing out
   * happens only after this reports success, so a failed delete can be retried.
   */
  const wipe = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!user) {
      resetLocal();
      return { ok: true };
    }

    savingBlocked.current = true;
    cancelPendingSave();
    try {
      // A save already on the wire would recreate the row after our delete.
      if (inFlightSave.current) await inFlightSave.current.catch(() => undefined);
      await deleteCloudData(user.id);
      clearPending(user.id);
      resetLocal();
      return { ok: true };
    } catch (err) {
      savingBlocked.current = false;
      return { ok: false, error: err instanceof Error ? err.message : 'Delete failed.' };
    }
  }, [user, cancelPendingSave, resetLocal]);

  const signUpEmail = useCallback(
    async (email: string, password: string) => {
      const result = await cloudSignUp(email.trim(), password);
      if (result.needsConfirm || !result.user) return { needsConfirm: true };
      setUser(result.user);
      if ((await hydrate(result.user)) === null) throw new Error(LOAD_FAILED);
      return { needsConfirm: false };
    },
    [hydrate],
  );

  const signInEmail = useCallback(
    async (email: string, password: string) => {
      const next = await cloudSignIn(email.trim(), password);
      if (!next) throw new Error('Sign-in did not return an account.');
      setUser(next);
      const hasRemote = await hydrate(next);
      if (hasRemote === null) throw new Error(LOAD_FAILED);
      return { hasRemote };
    },
    [hydrate],
  );

  const signOutAccount = useCallback(async () => {
    savingBlocked.current = true;
    const saved = await flushSave();
    try {
      await signOutCloud();
    } catch {
      /* the local-scope fallback already cleared the session */
    }

    if (saved) {
      resetLocal();
      return;
    }

    // Never throw away edits the cloud has not accepted: keep the local copy
    // and drop back to guest mode instead of wiping it.
    cancelPendingSave();
    hydrated.current = false;
    lastSaved.current = '';
    savingBlocked.current = false;
    setUser(null);
    setData((prev) => ({ ...prev, profile: { ...prev.profile, signedIn: false } }));
    setSync({
      state: 'error',
      message: 'Signed out, but your last changes could not upload — they are kept in this browser.',
    });
  }, [flushSave, resetLocal, cancelPendingSave]);

  const syncNow = useCallback(async () => {
    if (!user) return;
    // Upload pending edits first; loading the remote row would discard them.
    if (!(await flushSave())) return;
    await hydrate(user);
  }, [user, flushSave, hydrate]);

  const sendReset = useCallback(async (email: string) => {
    await cloudSendReset(email, `${window.location.origin}${window.location.pathname}`);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    await cloudUpdatePassword(password);
  }, []);

  const finishRecovery = useCallback(() => setRecovery(false), []);
  const dismissAuthNotice = useCallback(() => setAuthNotice(''), []);

  const value = useMemo<Store>(
    () => ({
      data,
      update,
      signIn,
      signOut,
      wipe,
      cloud: isConfigured,
      user,
      sync,
      signUpEmail,
      signInEmail,
      signOutAccount,
      syncNow,
      recovery,
      finishRecovery,
      sendReset,
      updatePassword,
      authNotice,
      dismissAuthNotice,
    }),
    [
      data,
      update,
      signIn,
      signOut,
      wipe,
      user,
      sync,
      signUpEmail,
      signInEmail,
      signOutAccount,
      syncNow,
      recovery,
      finishRecovery,
      sendReset,
      updatePassword,
      authNotice,
      dismissAuthNotice,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
};
