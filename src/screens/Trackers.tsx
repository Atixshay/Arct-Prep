import { useState } from 'react';
import { useStore } from '../lib/store';
import { MISTAKE_TYPES, subjectsFor } from '../lib/syllabus';
import { addDays, prettyDate, today, uid } from '../lib/util';

/* ── Mock analytics ─────────────────────────────── */
export function Mocks() {
  const { data, update } = useStore();
  const [name, setName] = useState('');
  const [score, setScore] = useState('');
  const [max, setMax] = useState('300');

  const pcts = data.mocks.map((m) => (m.max ? (m.score / m.max) * 100 : 0));
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const best = pcts.length ? Math.round(Math.max(...pcts)) : 0;

  const add = () => {
    if (!name.trim() || score === '') return;
    update((d) => {
      d.mocks.push({
        id: uid(),
        name: name.trim(),
        score: Number(score) || 0,
        max: Number(max) || 300,
        date: today(),
      });
    });
    setName('');
    setScore('');
  };

  const W = 620;
  const H = 150;
  const pts = pcts.map((v, i) => {
    const x = pcts.length === 1 ? W / 2 : (i / (pcts.length - 1)) * (W - 24) + 12;
    const y = H - 14 - (v / 100) * (H - 28);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div className="stack">
      <div className="panel glass">
        <h4>Log a mock</h4>
        <div className="row">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mock name (e.g. AITS-4)" />
          <input
            value={score}
            onChange={(e) => setScore(e.target.value)}
            type="number"
            placeholder="Score"
            style={{ maxWidth: 110 }}
          />
          <input
            value={max}
            onChange={(e) => setMax(e.target.value)}
            type="number"
            placeholder="Max"
            style={{ maxWidth: 110 }}
          />
          <button className="btn btn-primary btn-sm" onClick={add}>
            Add mock
          </button>
        </div>
      </div>

      <div className="grid-3">
        <div className="panel glass">
          <h4>Tests taken</h4>
          <div className="big">{data.mocks.length}</div>
        </div>
        <div className="panel glass">
          <h4>Average</h4>
          <div className="big">{avg}%</div>
        </div>
        <div className="panel glass">
          <h4>Best</h4>
          <div className="big">{best}%</div>
        </div>
      </div>

      <div className="panel glass">
        <h4>Performance trajectory</h4>
        {pcts.length >= 2 ? (
          <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg">
            <defs>
              <linearGradient id="mockFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#aab4ff" stopOpacity="0.45" />
                <stop offset="1" stopColor="#aab4ff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points={`12,${H - 14} ${pts.join(' ')} ${W - 12},${H - 14}`} fill="url(#mockFill)" />
            <polyline
              points={pts.join(' ')}
              fill="none"
              stroke="#c7cdff"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {pts.map((p, i) => {
              const [x, y] = p.split(',');
              return <circle key={i} cx={x} cy={y} r="4" fill="#fff" />;
            })}
          </svg>
        ) : (
          <p className="empty">Add at least two mocks to see the trend.</p>
        )}
      </div>

      <div className="panel glass">
        <h4>History</h4>
        {data.mocks.length ? (
          [...data.mocks].reverse().map((m) => (
            <div className="list-item" key={m.id}>
              <span className="t">{m.name}</span>
              <span className="tag">{m.score}/{m.max}</span>
              <span className="tiny">{prettyDate(m.date)}</span>
              <button
                className="x"
                onClick={() =>
                  update((d) => {
                    d.mocks = d.mocks.filter((x) => x.id !== m.id);
                  })
                }
              >
                ✕
              </button>
            </div>
          ))
        ) : (
          <p className="empty">No mocks logged yet.</p>
        )}
      </div>
    </div>
  );
}

/* ── Mistake notebook ───────────────────────────── */
export function Mistakes() {
  const { data, update } = useStore();
  const subjects = subjectsFor(data.profile.exam);
  const [subject, setSubject] = useState(subjects[0]);
  const [type, setType] = useState(MISTAKE_TYPES[0]);
  const [chapter, setChapter] = useState('');
  const [note, setNote] = useState('');

  const counts = MISTAKE_TYPES.map((t) => ({
    type: t,
    n: data.mistakes.filter((m) => m.type === t).length,
  }));

  const add = () => {
    if (!chapter.trim()) return;
    update((d) => {
      d.mistakes.unshift({
        id: uid(),
        subject,
        type,
        chapter: chapter.trim(),
        note: note.trim(),
        date: today(),
      });
    });
    setChapter('');
    setNote('');
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="panel glass">
        <h4>Log a mistake</h4>
        <div className="stack" style={{ gap: 9 }}>
          <div className="row">
            <select value={subject} onChange={(e) => setSubject(e.target.value)}>
              {subjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {MISTAKE_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <input value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="Chapter / topic" />
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What exactly went wrong?" rows={3} />
          <button className="btn btn-primary btn-sm" onClick={add} style={{ justifySelf: 'start' }}>
            Log mistake
          </button>
        </div>
      </div>

      <div className="stack">
        <div className="panel glass">
          <h4>Mistake profile · {data.mistakes.length} total</h4>
          {counts.map((c) => (
            <div key={c.type} style={{ marginBottom: 10 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="muted">{c.type}</span>
                <span className="tiny">{c.n}</span>
              </div>
              <div className="bar">
                <i style={{ width: `${data.mistakes.length ? (c.n / data.mistakes.length) * 100 : 0}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="panel glass">
          <h4>Recent errors</h4>
          {data.mistakes.length ? (
            data.mistakes.slice(0, 12).map((m) => (
              <div className="list-item" key={m.id}>
                <span className="tag">{m.subject}</span>
                <span className="tag">{m.type}</span>
                <span className="t">
                  <b>{m.chapter}</b> {m.note && <span className="tiny">— {m.note}</span>}
                </span>
                <button
                  className="x"
                  onClick={() =>
                    update((d) => {
                      d.mistakes = d.mistakes.filter((x) => x.id !== m.id);
                    })
                  }
                >
                  ✕
                </button>
              </div>
            ))
          ) : (
            <p className="empty">Log your first mistake — patterns hide in here.</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Daily questions ───────────────────────────── */
export function Questions() {
  const { data, update } = useStore();
  const [draft, setDraft] = useState(String(data.questions[today()] ?? 0));
  const target = data.profile.questionTarget;

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today(), -(6 - i));
    return { d, n: data.questions[d] ?? 0 };
  });
  const peak = Math.max(...last7.map((x) => x.n), target, 1);
  const total = Object.values(data.questions).reduce((a, b) => a + b, 0);

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="panel glass">
        <h4>Today</h4>
        <div className="big">
          {data.questions[today()] ?? 0} <span style={{ fontSize: 18, color: '#9a9aa6' }}>/ {target}</span>
        </div>
        <div className="bar" style={{ margin: '12px 0' }}>
          <i style={{ width: `${Math.min(((data.questions[today()] ?? 0) / target) * 100, 100)}%` }} />
        </div>
        <div className="row">
          <input
            type="number"
            min={0}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Questions solved today"
          />
          <button
            className="btn btn-primary btn-sm"
            onClick={() =>
              update((d) => {
                d.questions[today()] = Math.max(0, Number(draft) || 0);
              })
            }
          >
            Save
          </button>
        </div>
        <p className="tiny" style={{ marginTop: 10 }}>Total solved all time: {total}</p>
      </div>

      <div className="stack">
        <div className="panel glass">
          <h4>Last 7 days</h4>
          <div className="timeline-bars">
            {last7.map((x) => (
              <div key={x.d} title={`${x.d} · ${x.n} questions`} style={{ height: `${Math.max((x.n / peak) * 100, 5)}%` }} />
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
          <h4>Daily target</h4>
          <div className="row">
            <input
              type="number"
              value={target}
              onChange={(e) =>
                update((d) => {
                  d.profile.questionTarget = Math.max(1, Number(e.target.value) || 50);
                })
              }
            />
            <span className="tiny">questions per day</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Targets ───────────────────────────────────── */
const STAGE_NAMES = ['To Do', 'In Progress', 'Done'] as const;

export function Targets() {
  const { data, update } = useStore();
  const [title, setTitle] = useState('');
  const [horizon, setHorizon] = useState<'weekly' | 'long'>('weekly');

  const add = () => {
    if (!title.trim()) return;
    update((d) => {
      d.targets.push({ id: uid(), title: title.trim(), stage: 0, horizon });
    });
    setTitle('');
  };

  return (
    <div className="stack">
      <div className="panel glass">
        <div className="row">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder="New target (e.g. Finish Electrostatics)"
          />
          <select value={horizon} onChange={(e) => setHorizon(e.target.value as 'weekly' | 'long')} style={{ maxWidth: 150 }}>
            <option value="weekly">Weekly</option>
            <option value="long">Long term</option>
          </select>
          <button className="btn btn-primary btn-sm" onClick={add}>
            Add target
          </button>
        </div>
      </div>

      <div className="grid-3">
        {STAGE_NAMES.map((stage, i) => {
          const list = data.targets.filter((t) => t.stage === i);
          return (
            <div className="panel glass" key={stage}>
              <h4>
                {stage} · {list.length}
              </h4>
              {list.map((t) => (
                <div className="list-item" key={t.id}>
                  <span className="t">{t.title}</span>
                  <span className="tag">{t.horizon === 'weekly' ? 'W' : 'L'}</span>
                  <button
                    className="chip"
                    onClick={() =>
                      update((d) => {
                        const x = d.targets.find((y) => y.id === t.id);
                        if (x) x.stage = ((x.stage + 1) % 3) as 0 | 1 | 2;
                      })
                    }
                  >
                    {i < 2 ? '→' : '↺'}
                  </button>
                  <button
                    className="x"
                    onClick={() =>
                      update((d) => {
                        d.targets = d.targets.filter((y) => y.id !== t.id);
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
              ))}
              {!list.length && <p className="empty">Empty</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
