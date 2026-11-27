import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { STATUS_LABELS, subjectsFor } from '../lib/syllabus';
import { uid } from '../lib/util';

export default function Syllabus() {
  const { data, update } = useStore();
  const subjects = subjectsFor(data.profile.exam);
  const [subject, setSubject] = useState(subjects[0]);
  const [query, setQuery] = useState('');
  const [newChapter, setNewChapter] = useState('');

  const bySubject = useMemo(
    () => data.chapters.filter((c) => c.subject === subject),
    [data.chapters, subject],
  );

  const visible = bySubject.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()));
  const done = data.chapters.filter((c) => c.status >= 2).length;
  const overall = data.chapters.length ? Math.round((done / data.chapters.length) * 100) : 0;

  const setStatus = (id: string, status: 0 | 1 | 2 | 3) =>
    update((d) => {
      const c = d.chapters.find((x) => x.id === id);
      if (c) c.status = status;
    });

  const addChapter = () => {
    const name = newChapter.trim();
    if (!name) return;
    update((d) => {
      d.chapters.push({ id: uid(), subject, name, status: 0 });
    });
    setNewChapter('');
  };

  const subjectProgress = (s: string) => {
    const list = data.chapters.filter((c) => c.subject === s);
    const finished = list.filter((c) => c.status >= 2).length;
    return { total: list.length, finished, pct: list.length ? Math.round((finished / list.length) * 100) : 0 };
  };

  return (
    <div className="stack">
      <div className="panel glass">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h4 style={{ marginBottom: 6 }}>Overall progress · {data.profile.exam}</h4>
            <div className="big" style={{ fontSize: 30 }}>
              {overall}%
            </div>
          </div>
          <div className="row" style={{ gap: 18 }}>
            {subjects.map((s) => {
              const p = subjectProgress(s);
              return (
                <div key={s}>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{p.pct}%</div>
                  <span className="stat-label">
                    {s} · {p.finished}/{p.total}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="bar" style={{ marginTop: 14 }}>
          <i style={{ width: `${overall}%` }} />
        </div>
        <p className="tiny" style={{ marginTop: 10 }}>
          Every {data.profile.exam} chapter is pre-loaded. Pick a status for each chapter as you go.
        </p>
      </div>

      <div className="panel glass">
        <div className="row">
          <div className="row" style={{ gap: 6 }}>
            {subjects.map((s) => (
              <button
                key={s}
                className={`chip${subject === s ? ' on' : ''}`}
                onClick={() => setSubject(s)}
                style={{ padding: '6px 13px' }}
              >
                {s}
              </button>
            ))}
          </div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chapters"
            style={{ maxWidth: 240, marginLeft: 'auto' }}
          />
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <input
            value={newChapter}
            onChange={(e) => setNewChapter(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addChapter()}
            placeholder={`Add a custom ${subject} chapter`}
          />
          <button className="btn btn-sm" onClick={addChapter}>
            Add chapter
          </button>
        </div>
      </div>

      <div className="panel glass">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <h4 style={{ margin: 0 }}>
            {subject} · {bySubject.filter((c) => c.status >= 2).length}/{bySubject.length} done
          </h4>
        </div>
        {visible.length ? (
          visible.map((c) => (
            <div className="chapter" key={c.id}>
              <span className="t" style={{ opacity: c.status >= 2 ? 0.65 : 1 }}>
                {c.name}
              </span>
              <div className="status-set" role="group" aria-label={`Status for ${c.name}`}>
                {STATUS_LABELS.map((label, i) => (
                  <button
                    key={label}
                    className={`s${i}${c.status === i ? ' on' : ''}`}
                    aria-pressed={c.status === i}
                    onClick={() => setStatus(c.id, i as 0 | 1 | 2 | 3)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                className="x"
                onClick={() =>
                  update((d) => {
                    d.chapters = d.chapters.filter((x) => x.id !== c.id);
                  })
                }
                aria-label="remove chapter"
              >
                ✕
              </button>
            </div>
          ))
        ) : (
          <p className="empty">No chapters match “{query}”.</p>
        )}
      </div>
    </div>
  );
}
