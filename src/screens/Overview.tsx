import { useStore } from '../lib/store';
import { subjectsFor } from '../lib/syllabus';
import { daysLeft, minutesOfDay, streak, today } from '../lib/util';
import type { ViewKey } from '../types';

interface Card {
  key: ViewKey;
  title: string;
  icon: string;
  value: string;
  note: string;
}

export default function Overview({ go }: { go: (v: ViewKey) => void }) {
  const { data } = useStore();
  const subjects = subjectsFor(data.profile.exam);
  const todays = data.tasks.filter((t) => t.date === today());
  const doneTasks = todays.filter((t) => t.done).length;
  const doneChapters = data.chapters.filter((c) => c.status >= 2).length;
  const pct = data.chapters.length ? Math.round((doneChapters / data.chapters.length) * 100) : 0;
  const mockPcts = data.mocks.map((m) => (m.max ? (m.score / m.max) * 100 : 0));
  const avgMock = mockPcts.length
    ? Math.round(mockPcts.reduce((a, b) => a + b, 0) / mockPcts.length)
    : 0;
  const activeRoom = data.rooms.find((r) => r.joined);
  const openTargets = data.targets.filter((t) => t.stage < 2).length;
  const remaining = daysLeft(data.profile.examDate);

  const cards: Card[] = [
    {
      key: 'planner',
      title: 'Planner & calendar',
      icon: '▤',
      value: `${doneTasks}/${todays.length}`,
      note: 'tasks done today · open the week or month view',
    },
    {
      key: 'timer',
      title: 'Pomodoro',
      icon: '◐',
      value: `${minutesOfDay(data.sessions, today())}m`,
      note: `${streak(data.sessions)} day streak · focus ring, presets, session log`,
    },
    {
      key: 'syllabus',
      title: 'Syllabus matrix',
      icon: '▦',
      value: `${pct}%`,
      note: `${doneChapters}/${data.chapters.length} chapters · ${subjects.join(' · ')}`,
    },
    {
      key: 'mentor',
      title: 'AI mentor',
      icon: '✦',
      value: data.settings.geminiKey || import.meta.env.VITE_GEMINI_API_KEY ? 'Ready' : 'Add key',
      note: 'Gemini tutor that reads your dashboard',
    },
    {
      key: 'mocks',
      title: 'Mock analytics',
      icon: '↗',
      value: `${avgMock}%`,
      note: `${data.mocks.length} tests logged · trend chart`,
    },
    {
      key: 'mistakes',
      title: 'Mistake log',
      icon: '✎',
      value: String(data.mistakes.length),
      note: 'conceptual, calculational, silly and formula errors',
    },
    {
      key: 'questions',
      title: 'Daily questions',
      icon: '#',
      value: `${data.questions[today()] ?? 0}/${data.profile.questionTarget}`,
      note: 'problem-solving counter with weekly trend',
    },
    {
      key: 'targets',
      title: 'Targets',
      icon: '◎',
      value: String(openTargets),
      note: 'weekly and long-term targets, kanban style',
    },
    {
      key: 'groups',
      title: 'Learning groups',
      icon: '⇄',
      value: String(data.groups.length),
      note: 'invite codes · live when Supabase keys are set',
    },
    {
      key: 'rooms',
      title: 'Custom rooms',
      icon: '⌂',
      value: activeRoom ? activeRoom.name : String(data.rooms.length),
      note: activeRoom ? `you are in ${activeRoom.type}` : 'silent focus, Pomodoro and doubt rooms',
    },
    {
      key: 'settings',
      title: 'Settings',
      icon: '⚙',
      value: `${remaining}d`,
      note: 'exam target, Gemini key, Discord, delete all data',
    },
  ];

  return (
    <div className="stack">
      <div className="panel glass">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <p className="tiny" style={{ letterSpacing: '.12em', textTransform: 'uppercase' }}>
              {data.profile.exam} {data.profile.targetYear} · every module at a glance
            </p>
            <div className="big" style={{ marginTop: 6 }}>
              {remaining > 0 ? remaining : 0} days
            </div>
            <p className="muted">{data.profile.name || 'Aspirant'}, this is everything in your workspace.</p>
          </div>
          <button className="btn btn-sm" onClick={() => go('planner')}>
            Back to planner
          </button>
        </div>
      </div>

      <div className="grid-3">
        {cards.map((c) => (
          <div className="overview-card glass" key={c.key}>
            <div className="oc-head">
              <h4>
                <span style={{ opacity: 0.65, marginRight: 8 }}>{c.icon}</span>
                {c.title}
              </h4>
              <button className="oc-open" onClick={() => go(c.key)}>
                Open →
              </button>
            </div>
            <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-.03em', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {c.value}
            </div>
            <p className="tiny">{c.note}</p>
          </div>
        ))}
      </div>

      <div className="panel glass">
        <h4>Today in one line</h4>
        <p className="muted">
          {todays.length
            ? `${doneTasks} of ${todays.length} tasks done, ${minutesOfDay(data.sessions, today())} focused minutes, ${
                data.questions[today()] ?? 0
              } questions solved.`
            : 'No tasks planned yet — open the planner and put three honest things on today.'}
        </p>
      </div>
    </div>
  );
}
