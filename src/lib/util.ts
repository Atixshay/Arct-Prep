const pad = (n: number) => String(n).padStart(2, '0');

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const today = () => isoDate(new Date());

export const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return isoDate(d);
};

const daysBetween = (from: string, to: string) => {
  const a = new Date(`${from}T00:00:00`).getTime();
  const b = new Date(`${to}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
};

export const daysLeft = (date: string) => daysBetween(today(), date);

export const prettyDate = (date: string, opts?: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', opts ?? { day: 'numeric', month: 'short' });

export const weekday = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' });

export const uid = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const clock = (totalSeconds: number) => {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

export const mmss = (totalSeconds: number) => {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

export const minutesOfDay = (sessions: { date: string; seconds: number }[], date: string) =>
  Math.round(sessions.filter((s) => s.date === date).reduce((a, s) => a + s.seconds, 0) / 60);

export const weekStart = (date: string, offsetWeeks = 0) => {
  const d = new Date(`${date}T00:00:00`);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow + offsetWeeks * 7);
  return isoDate(d);
};

export const weekDates = (start: string) =>
  Array.from({ length: 7 }, (_, i) => addDays(start, i));

export const monthGrid = (year: number, month: number) => {
  const first = new Date(year, month, 1);
  const startDow = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - startDow);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { date: isoDate(d), inMonth: d.getMonth() === month, day: d.getDate() };
  });
};

export const defaultExamDate = (exam: 'JEE' | 'NEET', year: number) =>
  exam === 'JEE' ? `${year}-01-24` : `${year}-05-03`;

export const streak = (sessions: { date: string }[]) => {
  const days = new Set(sessions.map((s) => s.date));
  let count = 0;
  let cursor = today();
  if (!days.has(cursor)) cursor = addDays(cursor, -1);
  while (days.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
};
