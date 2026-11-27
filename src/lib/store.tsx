import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AppData, Profile } from '../types';
import { buildChapters } from './syllabus';
import { defaultExamDate } from './util';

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

interface Store {
  data: AppData;
  update: (mutator: (draft: AppData) => void) => void;
  signIn: (profile: Profile) => void;
  signOut: () => void;
  wipe: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadData);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* storage full or blocked */
    }
  }, [data]);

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

  const wipe = useCallback(() => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    setData(base());
  }, []);

  const value = useMemo<Store>(
    () => ({ data, update, signIn, signOut, wipe }),
    [data, update, signIn, signOut, wipe],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
};
