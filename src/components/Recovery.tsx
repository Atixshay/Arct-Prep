import { useState } from 'react';
import { useStore } from '../lib/store';

const friendly = (err: unknown) => {
  const raw = err instanceof Error ? err.message : '';
  if (!raw || /failed to fetch|network|load failed|fetch failed/i.test(raw)) {
    return 'Could not reach Supabase. Check your connection and try again.';
  }
  return raw;
};

/** Shown when the app is opened from a Supabase password-recovery link. */
export function NewPasswordModal() {
  const { updatePassword, finishRecovery } = useStore();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async () => {
    if (password.length < 6) {
      setError('Use at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Those passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await updatePassword(password);
      setDone(true);
      setTimeout(() => finishRecovery(), 1800);
    } catch (err) {
      setError(friendly(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && finishRecovery()}>
      <div className="modal glass" role="dialog" aria-modal="true" aria-label="Set a new password">
        <div className="modal-head">
          <div>
            <h3>Set a new password</h3>
            <p className="muted" style={{ marginTop: 6 }}>
              You opened a reset link, so pick a new password for your X Prep account.
            </p>
          </div>
          <button className="x" onClick={() => finishRecovery()} aria-label="Close">
            ✕
          </button>
        </div>

        {done ? (
          <div className="stack" style={{ marginTop: 16 }}>
            <p className="tiny recovery-done">Password updated. You are signed in — taking you to your workspace…</p>
          </div>
        ) : (
          <div className="stack" style={{ marginTop: 16 }}>
            <label className="field">
              New password
              <div className="row" style={{ gap: 6 }}>
                <input
                  autoFocus
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  placeholder="At least 6 characters"
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button className="btn btn-sm" type="button" onClick={() => setShow((v) => !v)}>
                  {show ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            <label className="field">
              Confirm password
              <input
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirm}
                placeholder="Type it again"
                onChange={(e) => setConfirm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !busy && void submit()}
              />
            </label>

            {error && (
              <p className="tiny" style={{ color: '#ffb3b3' }}>
                {error}
              </p>
            )}

            <button className="btn btn-primary" onClick={() => void submit()} disabled={busy}>
              {busy ? 'Saving…' : 'Update password →'}
            </button>
            <button className="link-btn" type="button" onClick={() => finishRecovery()}>
              Not now
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Expired or already-used links: Supabase puts the reason in the URL. */
export function AuthNotice() {
  const { authNotice, dismissAuthNotice } = useStore();
  if (!authNotice) return null;
  return (
    <div className="auth-notice glass" role="status">
      <span>{authNotice} Open “Sign in” and request a fresh reset link.</span>
      <button className="x" onClick={dismissAuthNotice} aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
