import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { subjectsFor } from '../lib/syllabus';
import {
  addDays,
  minutesOfDay,
  monthGrid,
  prettyDate,
  today,
  uid,
  weekDates,
  weekStart,
  weekday,
} from '../lib/util';
import type { Task } from '../types';

type Tab = 'today' | 'week' | 'month';

const TABS: { key: Tab; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'Calendar' },
];

function TaskRow({ task, onToggle, onRemove }: { task: Task; onToggle: () => void; onRemove: () => void }) {
  return (
    <div className={`task-card${task.done ? ' is-done' : ''}`}>
      <button
        className="tick"
        onClick={onToggle}
        aria-pressed={task.done}
        aria-label={task.done ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12.6l4.4 4.4L19 7.4" />
        </svg>
      </button>
      <div className="task-body">
        <span className="task-title">{task.title}</span>
        <span className="task-sub">{task.subject}</span>
      </div>
      <button className="task-del" onClick={onRemove} aria-label={`Delete ${task.title}`}>
        ✕
      </button>
    </div>
  );
}

function TaskForm({
  date,
  subjects,
  placeholder,
  inline,
}: {
  date: string;
  subjects: string[];
  placeholder: string;
  inline?: boolean;
}) {
  const { update } = useStore();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(subjects[0]);

  const add = () => {
    const clean = title.trim();
    if (!clean) return;
    update((d) => {
      d.tasks.push({ id: uid(), title: clean, subject, date, done: false });
    });
    setTitle('');
  };

  const field = (
    <input
      value={title}
      onChange={(e) => setTitle(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && add()}
      placeholder={placeholder}
      aria-label="New task"
    />
  );
  const select = (
    <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
      {subjects.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );

  if (inline) {
    return (
      <div className="row" style={{ gap: 6 }}>
        {field}
        {select}
        <button className="btn btn-primary btn-sm" onClick={add} disabled={!title.trim()}>
          Add
        </button>
      </div>
    );
  }

  return (
    <div className="composer">
      <div className="composer-row">
        <span className="composer-plus" aria-hidden="true">
          +
        </span>
        {field}
        <button className="btn btn-primary btn-sm composer-add" onClick={add} disabled={!title.trim()}>
          Add task
        </button>
      </div>
      <div className="composer-subjects" role="group" aria-label="Task subject">
        <span className="tiny">Subject</span>
        {subjects.map((s) => (
          <button
            key={s}
            type="button"
            className={`subj-chip${subject === s ? ' on' : ''}`}
            aria-pressed={subject === s}
            onClick={() => setSubject(s)}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Planner() {
  const { data, update } = useStore();
  const subjects = [...subjectsFor(data.profile.exam), 'General'];
  const [tab, setTab] = useState<Tab>('today');
  const [weekOffset, setWeekOffset] = useState(0);
  const [weekDay, setWeekDay] = useState(today());
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth() };
  });
  const [selected, setSelected] = useState(today());

  const tasksFor = (date: string) => data.tasks.filter((task) => task.date === date);
  const todays = tasksFor(today());
  const pendingToday = todays.filter((task) => !task.done);
  const completedToday = todays.filter((task) => task.done);
  const doneToday = completedToday.length;
  const pct = todays.length ? Math.round((doneToday / todays.length) * 100) : 0;

  const weeks = useMemo(() => weekDates(weekStart(today(), weekOffset)), [weekOffset]);
  const cells = useMemo(() => monthGrid(cursor.y, cursor.m), [cursor]);

  const toggle = (id: string) =>
    update((d) => {
      const task = d.tasks.find((item) => item.id === id);
      if (task) task.done = !task.done;
    });

  const remove = (id: string) =>
    update((d) => {
      d.tasks = d.tasks.filter((task) => task.id !== id);
    });

  const shiftWeek = (delta: number) => {
    const next = weekOffset + delta;
    setWeekOffset(next);
    setWeekDay(weekStart(today(), next));
  };

  const shiftMonth = (delta: number) =>
    setCursor(({ y, m }) => {
      const date = new Date(y, m + delta, 1);
      return { y: date.getFullYear(), m: date.getMonth() };
    });

  const taskList = (date: string, empty: string) => {
    const list = tasksFor(date);
    if (!list.length) return <p className="empty">{empty}</p>;
    return list.map((task) => (
      <TaskRow key={task.id} task={task} onToggle={() => toggle(task.id)} onRemove={() => remove(task.id)} />
    ));
  };

  return (
    <div className="stack">
      <div className="panel glass">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row" style={{ gap: 6 }}>
            {TABS.map((item) => (
              <button
                key={item.key}
                className={`chip${tab === item.key ? ' on' : ''}`}
                onClick={() => setTab(item.key)}
                style={{ padding: '6px 13px' }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="tiny">
            {data.profile.exam} {data.profile.targetYear} · exam on {prettyDate(data.profile.examDate)}
          </p>
        </div>
      </div>

      {tab === 'today' && (
        <div className="grid-2 today-grid">
          <div className="panel glass today-main">
            <div className="today-head">
              <div>
                <p className="eyebrow">Today</p>
                <h3 className="today-date">
                  {prettyDate(today(), { weekday: 'long', day: 'numeric', month: 'long' })}
                </h3>
              </div>
              <div className="today-score" title={`${doneToday} of ${todays.length} tasks done`}>
                <b>{doneToday}</b>
                <span>/{todays.length}</span>
              </div>
            </div>

            <div className="bar today-bar">
              <i style={{ width: `${pct}%` }} />
            </div>

            <TaskForm
              key={data.profile.exam}
              date={today()}
              subjects={subjects}
              placeholder="Add a task for today…"
            />

            <div className="task-list">
              {pendingToday.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  onToggle={() => toggle(task.id)}
                  onRemove={() => remove(task.id)}
                />
              ))}

              {!todays.length && (
                <div className="task-empty">
                  Nothing planned yet. Add one small, specific task above — that is how the day starts.
                </div>
              )}

              {completedToday.length > 0 && (
                <details className="done-group" open>
                  <summary>
                    Completed <span>{completedToday.length}</span>
                  </summary>
                  {completedToday.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      onToggle={() => toggle(task.id)}
                      onRemove={() => remove(task.id)}
                    />
                  ))}
                </details>
              )}
            </div>
          </div>

          <div className="stack">
            <div className="panel glass ring-card">
              <div className="ring-wrap">
                <svg viewBox="0 0 120 120" className="ring" role="img" aria-label={`${pct}% of today's tasks done`}>
                  <defs>
                    <linearGradient id="plannerRing" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="100%" stopColor="#8b94ff" />
                    </linearGradient>
                  </defs>
                  <circle cx="60" cy="60" r="52" className="ring-track" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    className="ring-fill"
                    stroke="url(#plannerRing)"
                    style={{ strokeDashoffset: 327 - (327 * pct) / 100 }}
                  />
                </svg>
                <div className="ring-label">
                  <b>{pct}%</b>
                  <span>done</span>
                </div>
              </div>
              <p className="muted" style={{ textAlign: 'center' }}>
                {doneToday}/{todays.length} tasks · {minutesOfDay(data.sessions, today())} min focused
              </p>
              <p className="tiny" style={{ textAlign: 'center' }}>
                Small honest days beat imaginary 14-hour ones.
              </p>
            </div>

            <div className="panel glass">
              <h4>This week at a glance</h4>
              <div className="week-bars">
                {weekDates(weekStart(today())).map((date) => {
                  const list = tasksFor(date);
                  const done = list.filter((task) => task.done).length;
                  const dayPct = list.length ? Math.round((done / list.length) * 100) : 0;
                  return (
                    <div
                      key={date}
                      className={`week-bar${date === today() ? ' on' : ''}`}
                      title={`${prettyDate(date)} · ${done}/${list.length} tasks`}
                    >
                      <div className="week-bar-track">
                        <i style={{ height: `${dayPct}%` }} />
                      </div>
                      <span>{weekday(date).slice(0, 2)}</span>
                    </div>
                  );
                })}
              </div>
              <p className="tiny" style={{ marginTop: 8 }}>
                Mon → Sun · share of tasks completed
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'week' && (
        <>
          <div className="panel glass">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn-sm" onClick={() => shiftWeek(-1)}>
                  ← Prev
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    setWeekOffset(0);
                    setWeekDay(today());
                  }}
                >
                  This week
                </button>
                <button className="btn btn-sm" onClick={() => shiftWeek(1)}>
                  Next →
                </button>
                <span className="tiny" style={{ marginLeft: 6 }}>
                  {prettyDate(weeks[0])} – {prettyDate(weeks[6])}
                </span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <select
                  value={weekDay}
                  onChange={(e) => setWeekDay(e.target.value)}
                  style={{ width: 'auto' }}
                >
                  {weeks.map((date) => (
                    <option key={date} value={date}>
                      {weekday(date)} {new Date(`${date}T00:00:00`).getDate()}
                    </option>
                  ))}
                </select>
                <TaskForm
                  key={data.profile.exam}
                  date={weekDay}
                  subjects={subjects}
                  placeholder="Task for a day"
                  inline
                />
              </div>
            </div>
          </div>

          <div className="week-grid">
            {weeks.map((date) => {
              const list = tasksFor(date);
              return (
                <div className={`week-col${date === today() ? ' today' : ''}`} key={date}>
                  <h5>
                    <span>
                      {weekday(date)} <b>{new Date(`${date}T00:00:00`).getDate()}</b>
                    </span>
                    <span>{minutesOfDay(data.sessions, date)}m</span>
                  </h5>
                  {list.map((task) => (
                    <div
                      key={task.id}
                      className={`mini-task${task.done ? ' done' : ''}`}
                      onClick={() => toggle(task.id)}
                      title={`${task.subject} · click to toggle`}
                    >
                      <span>{task.done ? '✓' : '○'}</span>
                      <span>{task.title}</span>
                    </div>
                  ))}
                  {!list.length && <p className="tiny">—</p>}
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'month' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="panel glass">
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
              <button className="btn btn-sm" onClick={() => shiftMonth(-1)} aria-label="previous month">
                ←
              </button>
              <b style={{ fontSize: 15 }}>
                {new Date(cursor.y, cursor.m, 1).toLocaleDateString('en-IN', {
                  month: 'long',
                  year: 'numeric',
                })}
              </b>
              <button className="btn btn-sm" onClick={() => shiftMonth(1)} aria-label="next month">
                →
              </button>
            </div>
            <div className="cal-head">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="cal-grid">
              {cells.map((cell) => (
                <button
                  key={cell.date}
                  className={`cal-day${cell.inMonth ? '' : ' out'}${cell.date === today() ? ' today' : ''}${
                    cell.date === selected ? ' sel' : ''
                  }`}
                  onClick={() => setSelected(cell.date)}
                >
                  {cell.date === data.profile.examDate && <span className="n">●</span>}
                  <span>{cell.day}</span>
                  <span className="dots">
                    {tasksFor(cell.date)
                      .slice(0, 3)
                      .map((task) => (
                        <i key={task.id} style={{ opacity: task.done ? 0.4 : 1 }} />
                      ))}
                  </span>
                </button>
              ))}
            </div>
            <p className="tiny" style={{ marginTop: 10 }}>
              ● marks exam day. Click any date to plan it.
            </p>
          </div>

          <div className="panel glass">
            <h4>
              {selected === today()
                ? 'Today'
                : prettyDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}
            </h4>
            <TaskForm
              key={data.profile.exam}
              date={selected}
              subjects={subjects}
              placeholder="Add a task on this day"
            />
            <div className="divider" />
            {taskList(selected, 'Nothing planned for this day.')}
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn btn-sm" onClick={() => setSelected(addDays(selected, -1))}>
                ← Previous day
              </button>
              <button className="btn btn-sm" onClick={() => setSelected(today())}>
                Jump to today
              </button>
              <button className="btn btn-sm" onClick={() => setSelected(addDays(selected, 1))}>
                Next day →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
