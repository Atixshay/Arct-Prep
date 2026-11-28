import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { buildChapters } from '../lib/syllabus';
import type { ExamKind } from '../types';
import { daysLeft, defaultExamDate } from '../lib/util';
import {
  BRIDGE_COMMAND,
  BRIDGE_URL,
  getPresenceState,
  onPresenceStatus,
  probePresence,
  type PresenceState,
} from '../lib/discord';
import { isConfigured } from '../lib/supabase';
import AuthModal from '../components/AuthModal';

function LinkRow({ label, value, ok }: { label: string; value: string; ok: boolean | null }) {
  return (
    <div className="row" style={{ justifyContent: 'space-between', padding: '5px 0', fontSize: 12.5 }}>
      <span className="muted">{label}</span>
      <span className="tag" style={{ color: ok === null ? undefined : ok ? '#b6ffd0' : '#ffd7a1' }}>
        {value}
      </span>
    </div>
  );
}

export default function SettingsScreen({ goHome }: { goHome?: () => void }) {
  const { data, update, wipe, user, sync, cloud, signOutAccount, syncNow } = useStore();
  const p = data.profile;
  const [form, setForm] = useState({
    name: p.name,
    exam: p.exam,
    targetYear: p.targetYear,
    examDate: p.examDate,
    questionTarget: p.questionTarget,
  });
  const [notice, setNotice] = useState('');
  const [keyDraft, setKeyDraft] = useState(data.settings.geminiKey);
  const [discordId, setDiscordId] = useState(data.settings.discordClientId);
  const [showKey, setShowKey] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [presence, setPresence] = useState<PresenceState>(getPresenceState());
  const [authOpen, setAuthOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setForm({
      name: p.name,
      exam: p.exam,
      targetYear: p.targetYear,
      examDate: p.examDate,
      questionTarget: p.questionTarget,
    });
    setDiscordId(data.settings.discordClientId);
  }, [p.name, p.exam, p.targetYear, p.examDate, p.questionTarget, data.settings.discordClientId]);

  useEffect(() => onPresenceStatus(setPresence), []);

  const bridgeUp = presence.status === 'connected' || presence.status === 'discord-missing';
  const discordUp = presence.status === 'connected';

  const saveProfile = () => {
    const examChanged = form.exam !== p.exam;
    update((d) => {
      d.profile = {
        ...d.profile,
        name: form.name.trim() || 'Aspirant',
        exam: form.exam,
        targetYear: Number(form.targetYear),
        examDate: form.examDate || defaultExamDate(form.exam, Number(form.targetYear)),
        questionTarget: Math.max(1, Number(form.questionTarget) || 50),
      };
      if (examChanged) d.chapters = buildChapters(form.exam);
    });
    setNotice(examChanged ? 'Saved. Syllabus rebuilt for your new goal.' : 'Saved.');
    setTimeout(() => setNotice(''), 2600);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'xprep-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const removeAll = async () => {
    setDeleting(true);
    setDeleteError('');
    const result = await wipe();
    setDeleting(false);

    if (!result.ok) {
      // Do not sign out with the cloud row still there.
      setDeleteError(
        `Nothing was deleted: ${result.error ?? 'unknown error'}. You are still signed in — fix the connection or schema and retry.`,
      );
      return;
    }

    if (user) await signOutAccount();
    else goHome?.();
    window.scrollTo({ top: 0 });
  };

  const years = [2026, 2027, 2028, 2029];

  return (
    <div className="stack">
      <div className="panel glass">
        <h4>Account &amp; sync</h4>
        {user ? (
          <>
            <p className="muted">
              Signed in as <b style={{ color: '#fff' }}>{user.email}</b>. Changes save to your account
              automatically, so your planner, syllabus and mocks follow you to another device.
            </p>
            <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              <span className={`tag sync-${sync.state}`}>{sync.message}</span>
              <button className="btn btn-sm" onClick={() => void syncNow()}>
                Sync now
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => void signOutAccount()}>
                Sign out
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">
              {cloud
                ? 'You are in guest mode, so this workspace stays in this browser. Sign in with email to sync it across devices.'
                : 'Email accounts are off in this build: add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, redeploy, then sign in here.'}
            </p>
            <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              <span className="tag">{sync.message}</span>
              {cloud && (
                <button className="btn btn-sm btn-primary" onClick={() => setAuthOpen(true)}>
                  Sign in with email
                </button>
              )}
            </div>
            {cloud && (
              <p className="tiny" style={{ marginTop: 8 }}>
                Guest data in this browser is kept for your account as soon as you sign in.
              </p>
            )}
          </>
        )}
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="panel glass">
          <h4>Profile &amp; exam</h4>
          <div className="stack" style={{ gap: 10 }}>
            <label className="field">
              Display name
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>

            <div>
              <p className="tiny" style={{ marginBottom: 6 }}>Goal</p>
              <div className="choice-grid">
                {(['JEE', 'NEET'] as ExamKind[]).map((exam) => (
                  <button
                    key={exam}
                    type="button"
                    className={`choice${form.exam === exam ? ' on' : ''}`}
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        exam,
                        examDate: defaultExamDate(exam, f.targetYear),
                      }))
                    }
                  >
                    {exam}
                    <small>{exam === 'JEE' ? 'PCM' : 'PCB'}</small>
                  </button>
                ))}
              </div>
            </div>

            <label className="field">
              Preparing for
              <select
                value={form.targetYear}
                onChange={(e) => {
                  const year = Number(e.target.value);
                  setForm((f) => ({ ...f, targetYear: year, examDate: defaultExamDate(f.exam, year) }));
                }}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              Exact exam date
              <input
                type="date"
                value={form.examDate}
                onChange={(e) => setForm({ ...form, examDate: e.target.value })}
              />
            </label>

            <label className="field">
              Daily question target
              <input
                type="number"
                value={form.questionTarget}
                onChange={(e) => setForm({ ...form, questionTarget: Number(e.target.value) })}
              />
            </label>

            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="tiny">{daysLeft(form.examDate)} days remaining</span>
              <button className="btn btn-primary btn-sm" onClick={saveProfile}>
                Save changes
              </button>
            </div>
            {notice && <p className="tiny" style={{ color: '#b6ffd0' }}>{notice}</p>}
          </div>
        </div>

        <div className="stack">
          <div className="panel glass">
            <h4>AI mentor · Gemini</h4>
            <p className="muted" style={{ marginBottom: 10 }}>
              Add your own Gemini API key. It stays in this browser and is used only for mentor chats.
            </p>
            <div className="row">
              <input
                type={showKey ? 'text' : 'password'}
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="AIza…"
              />
              <button className="btn btn-sm" onClick={() => setShowKey((v) => !v)}>
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  update((d) => {
                    d.settings.geminiKey = keyDraft.trim();
                  });
                  setNotice('Gemini key saved on this device.');
                  setTimeout(() => setNotice(''), 2600);
                }}
              >
                Save key
              </button>
              <a className="btn btn-sm" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                Get a key ↗
              </a>
            </div>
          </div>

          <div className="panel glass">
            <h4>Integrations</h4>
            <div className="toggle-row">
              <div className="txt">
                <b>Discord rich presence</b>
                <span className="tiny">Show your study activity in the Discord desktop app</span>
              </div>
              <button
                className={`switch${data.settings.discordRpc ? ' on' : ''}`}
                aria-label="toggle discord rich presence"
                onClick={() =>
                  update((d) => {
                    d.settings.discordRpc = !d.settings.discordRpc;
                  })
                }
              />
            </div>

            <div className="stack" style={{ gap: 8, marginTop: 10 }}>
              <label className="field">
                Your Discord Application ID
                <input
                  value={discordId}
                  onChange={(e) => setDiscordId(e.target.value.trim())}
                  placeholder="123456789012345678"
                  inputMode="numeric"
                />
              </label>
              <div className="row">
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    update((d) => {
                      d.settings.discordClientId = discordId;
                    });
                    setNotice('Discord application ID saved.');
                    setTimeout(() => setNotice(''), 2600);
                  }}
                >
                  Save ID
                </button>
                <a
                  className="btn btn-sm"
                  href="https://discord.com/developers/applications"
                  target="_blank"
                  rel="noreferrer"
                >
                  Create an app ↗
                </a>
              </div>
              <p className="tiny">
                Application ID from your own Discord app (not a bot token). It stays in this browser
                and is handed to the companion on this machine.
              </p>
            </div>

            {data.settings.discordRpc && (
              <div className="glass-soft" style={{ padding: 12, marginTop: 10 }}>
                <LinkRow
                  label="Your application ID"
                  value={data.settings.discordClientId ? 'set' : 'missing'}
                  ok={Boolean(data.settings.discordClientId)}
                />
                <LinkRow
                  label="Companion bridge"
                  value={
                    bridgeUp
                      ? 'running'
                      : presence.status === 'checking'
                        ? 'checking…'
                        : 'not reachable'
                  }
                  ok={presence.status === 'checking' ? null : bridgeUp}
                />
                <LinkRow
                  label="Discord desktop app"
                  value={discordUp ? 'connected' : bridgeUp ? 'not running' : 'unknown'}
                  ok={bridgeUp ? discordUp : null}
                />
                <LinkRow
                  label="Activity on your profile"
                  value={discordUp ? 'live' : 'nothing shown'}
                  ok={discordUp}
                />
                <p className="tiny" style={{ marginTop: 8 }}>{presence.message || 'Not checked yet.'}</p>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn btn-sm" onClick={() => void probePresence()}>
                    Check again
                  </button>
                </div>
              </div>
            )}

            <p className="tiny" style={{ marginTop: 10 }}>
              Discord gives no way for a web page to set presence by itself. Run{' '}
              <span className="kbd">{BRIDGE_COMMAND}</span> in the project folder on this computer and keep
              the Discord desktop app open; X Prep sends activity to that companion at{' '}
              <span className="kbd">{BRIDGE_URL}</span>. Mobile and browser Discord never show rich presence.
            </p>
            {presence.status === 'no-client' && (
              <p className="tiny" style={{ marginTop: 8, color: '#ffd7a1' }}>
                Add your Discord Application ID above, save it, then enable the switch. The companion
                picks it up without a restart.
              </p>
            )}
            <div className="divider" />
            <div className="toggle-row">
              <div className="txt">
                <b>Supabase cloud</b>
                <span className="tiny">
                  {isConfigured
                    ? 'Connected · groups and rooms sync live'
                    : 'Not configured · VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env'}
                </span>
              </div>
              <span className="tag" style={{ color: isConfigured ? '#b6ffd0' : '#ffd7a1' }}>
                {isConfigured ? 'On' : 'Local'}
              </span>
            </div>
          </div>

          <div className="panel glass">
            <h4>Preferences</h4>
            <div className="toggle-row">
              <div className="txt">
                <b>Exam countdown</b>
                <span className="tiny">Show days remaining in the top bar</span>
              </div>
              <button
                className={`switch${data.settings.showCountdown ? ' on' : ''}`}
                aria-label="toggle countdown"
                onClick={() =>
                  update((d) => {
                    d.settings.showCountdown = !d.settings.showCountdown;
                  })
                }
              />
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <label className="field" style={{ minWidth: 130 }}>
                Focus min
                <input
                  type="number"
                  value={data.settings.focusMinutes}
                  onChange={(e) =>
                    update((d) => {
                      d.settings.focusMinutes = Math.min(180, Math.max(5, Number(e.target.value) || 25));
                    })
                  }
                />
              </label>
              <label className="field" style={{ minWidth: 130 }}>
                Break min
                <input
                  type="number"
                  value={data.settings.breakMinutes}
                  onChange={(e) =>
                    update((d) => {
                      d.settings.breakMinutes = Math.min(60, Math.max(1, Number(e.target.value) || 5));
                    })
                  }
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      <div className="panel glass">
        <h4>Data &amp; account</h4>
        <p className="muted">
          {user
            ? 'Export a backup any time, or delete all of it for good. This removes the saved workspace on your account first, confirms it is gone, and only then signs you out and clears this browser.'
            : 'X Prep stores everything in this browser. Export a backup any time, or delete all of it for good — tasks, sessions, syllabus progress, mocks, mistakes, groups and chat.'}
        </p>
        <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-sm" onClick={exportJson}>
            Export JSON
          </button>
          <button className="btn btn-sm" onClick={() => (user ? void signOutAccount() : goHome?.())}>
            Sign out
          </button>
          {!confirmDelete ? (
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}>
              Delete all my data
            </button>
          ) : (
            <span className="row" style={{ gap: 8 }}>
              <span className="tiny">This cannot be undone. Delete everything?</span>
              <button className="btn btn-sm btn-danger" onClick={() => void removeAll()} disabled={deleting}>
                {deleting ? 'Deleting…' : 'Yes, delete everything'}
              </button>
              <button
                className="btn btn-sm"
                onClick={() => {
                  setConfirmDelete(false);
                  setDeleteError('');
                }}
                disabled={deleting}
              >
                Cancel
              </button>
            </span>
          )}
          {deleteError && (
            <p className="tiny" style={{ color: '#ffb3b3', marginTop: 10 }}>
              {deleteError}
            </p>
          )}
        </div>
      </div>

      <p className="tiny" style={{ textAlign: 'center', paddingBottom: 10 }}>
        X Prep · Developed by <span style={{ color: '#c9cdf0' }}>ARCT Developments</span>
      </p>

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </div>
  );
}
