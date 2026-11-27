import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { subjectsFor } from '../lib/syllabus';
import { addDays, clock, mmss, minutesOfDay, streak, today, uid } from '../lib/util';
import { updatePresence } from '../lib/discord';

type Mode = 'pomodoro' | 'flow';

const PRESETS: [number, number][] = [
  [25, 5],
  [50, 10],
  [90, 20],
];

const beep = () => {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    setTimeout(() => {
      osc.stop();
      ctx.close();
    }, 420);
  } catch {
    /* audio blocked */
  }
};

export default function Timer() {
  const { data, update } = useStore();
  const subjects = subjectsFor(data.profile.exam);
  const focus = data.settings.focusMinutes;
  const brk = data.settings.breakMinutes;

  const [mode, setMode] = useState<Mode>('pomodoro');
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [remaining, setRemaining] = useState(focus * 60);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState(subjects[0]);
  const startedAt = useRef<number | null>(null);

  const logSession = (seconds: number, m: Mode) => {
    if (seconds < 30) return;
    update((d) => {
      d.sessions.push({
        id: uid(),
        date: today(),
        subject,
        seconds,
        mode: m,
      });
    });
  };

  useEffect(() => {
    if (!running) return;
    const iv = window.setInterval(() => {
      if (mode === 'pomodoro') setRemaining((r) => Math.max(0, r - 1));
      else setElapsed((e) => e + 1);
    }, 1000);
    return () => window.clearInterval(iv);
  }, [running, mode]);

  useEffect(() => {
    if (mode !== 'pomodoro' || !running || remaining > 0) return;
    beep();
    if (phase === 'focus') {
      logSession(focus * 60, 'pomodoro');
      setPhase('break');
      setRemaining(brk * 60);
    } else {
      setPhase('focus');
      setRemaining(focus * 60);
    }
  }, [remaining, running, mode, phase]);

  useEffect(() => {
    if (running) {
      startedAt.current = startedAt.current ?? Date.now();
      updatePresence({
        details: `${phase === 'focus' ? 'Deep focus' : 'On a break'} · ${subject}`,
        state: mode === 'pomodoro' ? `Pomodoro ${focus}/${brk}` : 'Flow state',
        start: startedAt.current,
      });
    } else if (startedAt.current) {
      startedAt.current = null;
      updatePresence({
        details: `Aiming for ${data.profile.exam} ${data.profile.targetYear}`,
        state: 'Planning in X Prep',
      });
    }
  }, [running, phase, subject, mode, focus, brk, data.profile.exam, data.profile.targetYear]);

  useEffect(() => {
    if (!running) {
      setPhase('focus');
      setRemaining(focus * 60);
    }
  }, [focus, brk]);

  const applyPreset = (f: number, b: number) => {
    setRunning(false);
    setMode('pomodoro');
    setPhase('focus');
    setElapsed(0);
    setRemaining(f * 60);
    update((d) => {
      d.settings.focusMinutes = f;
      d.settings.breakMinutes = b;
    });
  };

  const toggle = () => setRunning((current) => !current);

  const endSession = () => {
    setRunning(false);
    const focused = mode === 'pomodoro' ? focus * 60 - remaining : elapsed;
    logSession(focused, mode);
    setRemaining(focus * 60);
    setElapsed(0);
    setPhase('focus');
  };

  const total = mode === 'pomodoro' ? (phase === 'focus' ? focus * 60 : brk * 60) : 0;
  const shown = mode === 'pomodoro' ? remaining : elapsed;
  const progress = mode === 'pomodoro' ? 1 - remaining / Math.max(total, 1) : 0;
  const R = 118;
  const C = 2 * Math.PI * R;

  const todayMinutes = minutesOfDay(data.sessions, today());
  const todaySessions = data.sessions.filter((s) => s.date === today());
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today(), -(6 - i));
    return { d, m: minutesOfDay(data.sessions, d) };
  });
  const peak = Math.max(...last7.map((x) => x.m), 1);
  const heat = Array.from({ length: 28 }, (_, i) => {
    const d = addDays(today(), -(27 - i));
    const m = minutesOfDay(data.sessions, d);
    return { d, m };
  });
  const avg = todaySessions.length
    ? Math.round(todaySessions.reduce((a, s) => a + s.seconds, 0) / todaySessions.length / 60)
    : 0;

  return (
    <div className="stack">
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="panel glass timer-wrap">
          <div className="preset-row">
            <button
              className={`chip${mode === 'flow' ? ' on' : ''}`}
              onClick={() => {
                setRunning(false);
                setMode(mode === 'flow' ? 'pomodoro' : 'flow');
                setElapsed(0);
                setRemaining(focus * 60);
              }}
            >
              {mode === 'flow' ? 'Flow mode' : 'Pomodoro'}
            </button>
            {PRESETS.map(([f, b]) => (
              <button
                key={f}
                className={`chip${mode === 'pomodoro' && focus === f && brk === b ? ' on' : ''}`}
                onClick={() => applyPreset(f, b)}
              >
                {f}/{b}
              </button>
            ))}
          </div>

          <div className="timer-ring">
            <svg viewBox="0 0 260 260" aria-hidden="true">
              <defs>
                <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset="1" stopColor="#8b94ff" />
                </linearGradient>
              </defs>
              <circle cx="130" cy="130" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
              {mode === 'pomodoro' && (
                <circle
                  cx="130"
                  cy="130"
                  r={R}
                  fill="none"
                  stroke="url(#ringGrad)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - Math.min(Math.max(progress, 0), 1))}
                  style={{ transition: 'stroke-dashoffset .5s linear' }}
                />
              )}
              {mode === 'flow' && running && (
                <circle
                  cx="130"
                  cy="130"
                  r={R}
                  fill="none"
                  stroke="url(#ringGrad)"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={`${C * 0.35} ${C}`}
                  style={{ animation: 'spin 2.6s linear infinite', transformOrigin: '130px 130px' }}
                />
              )}
            </svg>
            <div style={{ textAlign: 'center' }}>
              <div className="val">{mode === 'pomodoro' ? mmss(remaining) : clock(elapsed).slice(3)}</div>
              <div className="phase">
                {mode === 'flow' ? 'Flow state' : phase === 'focus' ? 'Focus' : 'Break'}
              </div>
            </div>
          </div>

          <div className="row" style={{ justifyContent: 'center', marginBottom: 14 }}>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} style={{ width: 'auto' }}>
              {subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={toggle}>
              {running ? 'Pause' : phase === 'break' ? 'Start break' : 'Start focus'}
            </button>
            <button className="btn" onClick={endSession} disabled={!shown && !elapsed}>
              Log & reset
            </button>
          </div>
          <p className="tiny" style={{ marginTop: 14 }}>
            {mode === 'pomodoro'
              ? `${focus} min focus · ${brk} min break · sessions over 30s log automatically`
              : 'Open-ended deep work. Stop whenever — the time is logged.'}
          </p>
        </div>

        <div className="stack">
          <div className="panel glass">
            <h4>Today</h4>
            <div className="row" style={{ gap: 26 }}>
              <div>
                <div className="big">{todayMinutes}m</div>
                <span className="stat-label">Focused today</span>
              </div>
              <div>
                <div className="big">{streak(data.sessions)}d</div>
                <span className="stat-label">Study streak</span>
              </div>
              <div>
                <div className="big">{avg}m</div>
                <span className="stat-label">Avg session</span>
              </div>
            </div>
          </div>

          <div className="panel glass">
            <h4>Last 7 days</h4>
            <div className="timeline-bars">
              {last7.map((x) => (
                <div
                  key={x.d}
                  title={`${x.d} · ${x.m}m`}
                  style={{ height: `${Math.max((x.m / peak) * 100, 5)}%` }}
                />
              ))}
            </div>
            <div className="row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
              {last7.map((x) => (
                <span key={x.d} className="tiny" style={{ flex: 1, textAlign: 'center' }}>
                  {new Date(`${x.d}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'narrow' })}
                </span>
              ))}
            </div>
          </div>

          <div className="panel glass">
            <h4>Focus heatmap · 28 days</h4>
            <div className="heat">
              {heat.map((x) => (
                <i
                  key={x.d}
                  title={`${x.d} · ${x.m}m`}
                  style={{
                    background: x.m
                      ? `rgba(160,170,255,${Math.min(0.25 + x.m / 160, 0.95)})`
                      : undefined,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="panel glass">
        <h4>Timer settings</h4>
        <div className="row">
          <label className="field" style={{ minWidth: 150 }}>
            Focus minutes
            <input
              type="number"
              min={5}
              max={180}
              value={focus}
              onChange={(e) =>
                update((d) => {
                  d.settings.focusMinutes = Math.min(180, Math.max(5, Number(e.target.value) || 25));
                })
              }
            />
          </label>
          <label className="field" style={{ minWidth: 150 }}>
            Break minutes
            <input
              type="number"
              min={1}
              max={60}
              value={brk}
              onChange={(e) =>
                update((d) => {
                  d.settings.breakMinutes = Math.min(60, Math.max(1, Number(e.target.value) || 5));
                })
              }
            />
          </label>
          <p className="tiny" style={{ flex: 1, minWidth: 200 }}>
            Discord rich presence updates automatically when enabled in Settings → Integrations.
          </p>
        </div>
      </div>

      <div className="panel glass">
        <h4>Recent sessions</h4>
        {data.sessions.length ? (
          [...data.sessions]
            .slice(-8)
            .reverse()
            .map((s) => (
              <div className="list-item" key={s.id}>
                <span className="tag">{s.subject}</span>
                <span className="t">
                  {Math.round(s.seconds / 60)}m · {s.mode}
                </span>
                <span className="tiny">{s.date}</span>
              </div>
            ))
        ) : (
          <p className="empty">No sessions logged yet. Start a Pomodoro.</p>
        )}
      </div>

    </div>
  );
}
