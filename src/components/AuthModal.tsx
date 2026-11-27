import { useState } from 'react';
import type { ExamKind, Profile } from '../types';
import { useStore } from '../lib/store';
import { defaultExamDate, daysLeft } from '../lib/util';

interface Props {
  onClose?: () => void;
}

const years = [2026, 2027, 2028, 2029];

export default function AuthModal({ onClose }: Props) {
  const { data, signIn } = useStore();
  const existing = data.profile;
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

  const submit = () => {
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
      <div className="modal glass" role="dialog" aria-modal="true" aria-label="Set up your workspace">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h3>Set up your prep</h3>
            <p className="muted" style={{ marginTop: 6 }}>
              Your goal shapes your countdown and the syllabus list. Everything stays on this device.
            </p>
          </div>
          {onClose && (
            <button className="x" onClick={onClose} aria-label="Close">
              ✕
            </button>
          )}
        </div>

        <div className="stack" style={{ marginTop: 16 }}>
          <label className="field">
            Display name
            <input
              autoFocus
              value={name}
              placeholder="What should your mentor call you?"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={`choice${year === y ? ' on' : ''}`}
                  style={{ textAlign: 'center', padding: '9px 4px' }}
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
            <button className="btn btn-primary" onClick={submit} type="button">
              Enter workspace →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

