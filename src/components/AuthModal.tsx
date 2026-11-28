import { useState } from 'react';
import type { ExamKind, Profile } from '../types';
import { useStore } from '../lib/store';
import { defaultExamDate, daysLeft } from '../lib/util';

interface Props {
  onClose?: () => void;
}

const years = [2026, 2027, 2028, 2029];

type Step = 'account' | 'profile';
type Mode = 'signup' | 'signin';

export default function AuthModal({ onClose }: Props) {
  const { data, signIn, signUpEmail, signInEmail, sendReset, cloud } = useStore();
  const existing = data.profile;

  const [step, setStep] = useState<Step>(cloud ? 'account' : 'profile');
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const guestWork =
    !existing.signedIn &&
    data.tasks.length + data.sessions.length + data.mocks.length + data.mistakes.length > 0;

  const [name, setName] = useState(existing.name);
  const [exam, setExam] = useState<ExamKind>(existing.exam);
  const [year, setYear] = useState(existing.targetYear);
  const [date, setDate] = useState(existing.examDate || defaultExamDate(existing.exam, existing.targetYear));

  const pickExam = (next: ExamKind) => {
    setExam(next);
    setDate(defaultExamDate(next, year));
  };

  const pickYear = (next: number) => {
    setYear(next);
    setDate(defaultExamDate(exam, next));
  };

  const submitAccount = async () => {
    const mail = email.trim();
    if (!mail.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password needs at least 6 characters.');
      return;
    }
    setBusy(true);
    setError('');
    setInfo('');
    try {
      if (mode === 'signup') {
        const { needsConfirm } = await signUpEmail(mail, password);
        if (needsConfirm) {
          setInfo(`Almost there — confirm the link we sent to ${mail}, then sign in here.`);
          setMode('signin');
          return;
        }
        setName((current) => current || mail.split('@')[0]);
        setStep('profile');
      } else {
        const { hasRemote } = await signInEmail(mail, password);
        if (hasRemote) {
          onClose?.();
          return;
        }
        setName((current) => current || mail.split('@')[0]);
        setStep('profile');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const offline = !raw || /failed to fetch|network|load failed|fetch failed/i.test(raw);
      setError(
        offline
          ? 'Could not reach Supabase. Check your connection, the project URL, and the publishable key — then try again.'
          : /email not confirmed/i.test(raw)
            ? 'Confirm your email first — open the link Supabase sent you, then sign in.'
            : raw,
      );
    } finally {
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    const mail = email.trim();
    if (!mail.includes('@')) {
      setInfo('');
      setError('Type your email above first, then tap “Forgot password?”.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await sendReset(mail);
      setInfo(`Reset link sent to ${mail}. Check your inbox and spam folder, then open the link here.`);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const offline = !raw || /failed to fetch|network|load failed|fetch failed/i.test(raw);
      setError(
        offline
          ? 'Could not reach Supabase. Check your connection and the project keys, then try again.'
          : raw,
      );
    } finally {
      setBusy(false);
    }
  };

  const submitProfile = () => {
    const profile: Profile = {
      name: name.trim() || 'Aspirant',
      exam,
      targetYear: year,
      examDate: date || defaultExamDate(exam, year),
      questionTarget: existing.questionTarget || 50,
      signedIn: true,
    };
    signIn(profile);
    onClose?.();
  };

  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div
        className="modal glass"
        role="dialog"
        aria-modal="true"
        aria-label={step === 'account' ? 'Sign in with email' : 'Set up your workspace'}
      >
        <div className="modal-head">
          <div>
            <h3>{step === 'account' ? (mode === 'signup' ? 'Save your prep' : 'Welcome back') : 'Set up your prep'}</h3>
            <p className="muted" style={{ marginTop: 6 }}>
              {step === 'account'
                ? 'Create a free account and your workspace syncs across devices. Your Gemini key and Discord ID stay on this device.'
                : 'Your goal shapes your countdown and the syllabus list.'}
            </p>
          </div>
          {onClose && (
            <button className="x" onClick={onClose} aria-label="Close">
              ✕
            </button>
          )}
        </div>

        {step === 'account' ? (
          <div className="stack" style={{ marginTop: 16 }}>
            <div className="seg">
              <button
                type="button"
                className={mode === 'signup' ? 'on' : ''}
                onClick={() => {
                  setMode('signup');
                  setError('');
                  setInfo('');
                }}
              >
                Create account
              </button>
              <button
                type="button"
                className={mode === 'signin' ? 'on' : ''}
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setInfo('');
                }}
              >
                Sign in
              </button>
            </div>

            <label className="field">
              Email
              <input
                autoFocus
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                placeholder="you@example.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="field">
              Password
              <input
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                placeholder="At least 6 characters"
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !busy && void submitAccount()}
              />
            </label>

            <div className="row" style={{ justifyContent: 'space-between' }}>
              {mode === 'signin' ? (
                <button
                  className="link-btn"
                  type="button"
                  onClick={() => void forgotPassword()}
                  disabled={busy}
                >
                  Forgot password?
                </button>
              ) : (
                <span />
              )}
              <span className="tiny">6+ characters</span>
            </div>

            {guestWork && (
              <p className="tiny">
                Signing in loads that account’s saved workspace and replaces the guest data in this
                browser.
              </p>
            )}

            {error && (
              <p className="tiny" style={{ color: '#ffb3b3' }}>
                {error}
              </p>
            )}
            {info && (
              <p className="tiny" style={{ color: '#b6ffd0' }}>
                {info}
              </p>
            )}

            <button className="btn btn-primary" onClick={() => void submitAccount()} disabled={busy}>
              {busy ? 'Working…' : mode === 'signup' ? 'Create account →' : 'Sign in →'}
            </button>

            <div className="row" style={{ justifyContent: 'space-between' }}>
              <button className="link-btn" type="button" onClick={() => setStep('profile')}>
                Continue as guest
              </button>
              <span className="tiny">No card, no ads, ever.</span>
            </div>
          </div>
        ) : (
          <div className="stack" style={{ marginTop: 16 }}>
            {!cloud && (
              <p className="tiny" style={{ color: '#ffd7a1' }}>
                Email accounts are off in this build — add Supabase keys to enable them. Everything still
                saves in this browser.
              </p>
            )}

            <label className="field">
              Display name
              <input
                autoFocus
                value={name}
                placeholder="What should your mentor call you?"
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitProfile()}
              />
            </label>

            <div>
              <p className="tiny" style={{ marginBottom: 6 }}>Goal</p>
              <div className="choice-grid">
                {(['JEE', 'NEET'] as ExamKind[]).map((goal) => (
                  <button
                    key={goal}
                    className={`choice${exam === goal ? ' on' : ''}`}
                    onClick={() => pickExam(goal)}
                    type="button"
                  >
                    <b>{goal === 'JEE' ? 'JEE' : 'NEET'}</b>
                    <small>{goal === 'JEE' ? 'PCM · Mains & Advanced' : 'PCB · medical entrance'}</small>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="tiny" style={{ marginBottom: 6 }}>Preparing for which year?</p>
              <div className="seg-4">
                {years.map((y) => (
                  <button
                    key={y}
                    type="button"
                    className={`choice${year === y ? ' on' : ''}`}
                    onClick={() => pickYear(y)}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </div>

            <label className="field">
              Exam date
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>

            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="tiny">
                {daysLeft(date) >= 0 ? `${daysLeft(date)} days to go` : 'Pick a future date'}
              </span>
              <button className="btn btn-primary" onClick={submitProfile} type="button">
                Enter workspace →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
