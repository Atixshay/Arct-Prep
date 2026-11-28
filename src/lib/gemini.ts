import type { AppData, ChatMessage } from '../types';
import { daysLeft, minutesOfDay, today } from './util';

// Newest first. Google retires models for new projects, so fall back down the list.
const MODELS = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-2.5-flash'];

export const buildContext = (data: AppData) => {
  const { profile, chapters, sessions, mocks, mistakes, tasks, questions } = data;
  const done = chapters.filter((chapter) => chapter.status >= 2).length;
  const left = daysLeft(profile.examDate);
  const mocksList = mocks
    .slice(-4)
    .map((mock) => `${mock.name} ${mock.score}/${mock.max}`)
    .join(', ');
  const weak = chapters
    .filter((chapter) => chapter.status === 0)
    .slice(0, 8)
    .map((chapter) => chapter.name)
    .join(', ');

  return [
    'You are the X Prep mentor: a direct, encouraging, no-fluff study mentor for Indian competitive exams.',
    'Be specific and practical. Use short paragraphs and bullet lists. Ask at most one question at a time.',
    'When a student asks for a plan, give a concrete time-boxed schedule that fits their remaining days and subjects.',
    `Student: ${profile.name || 'Aspirant'}. Goal: ${profile.exam}, target year ${profile.targetYear}, exam date ${profile.examDate} (${left} days left).`,
    `Focus today: ${minutesOfDay(sessions, today())} min across ${sessions.filter((session) => session.date === today()).length} session(s). Questions solved today: ${questions[today()] ?? 0}/${profile.questionTarget}.`,
    `Syllabus progress: ${done}/${chapters.length} chapters done. Untouched chapters include: ${weak || 'none'}.`,
    `Recent mocks: ${mocksList || 'none logged'}. Mistake log entries: ${mistakes.length}. Open tasks: ${tasks.filter((task) => !task.done).length}.`,
    'Never claim to know their personal data beyond the summary above.',
  ].join('\n');
};

export async function askGemini(
  key: string,
  history: ChatMessage[],
  context: string,
): Promise<string> {
  if (!key) throw new Error('Add your Gemini API key in Settings → AI mentor first.');

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: context }] },
    contents: history.map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.text }],
    })),
    generationConfig: { temperature: 0.75, maxOutputTokens: 1024 },
  });

  let lastError = 'no Gemini model was available';

  for (const model of MODELS) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body },
    );

    if (res.ok) {
      const json = await res.json();
      const text: string =
        json?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part.text ?? '')
          .join('') ?? '';
      return text.trim() || 'The mentor returned an empty reply. Try again.';
    }

    let detail = `${res.status}`;
    try {
      const err = await res.json();
      detail = err?.error?.message ?? detail;
    } catch {
      /* keep status */
    }
    lastError = detail;

    // Retired or renamed model → try the next one. Bad key, quota or a bad
    // request would fail the same way on every model, so stop there.
    const modelProblem =
      res.status === 404 ||
      /(no longer available|not found|not supported|does not exist|deprecated|invalid model)/i.test(detail);
    if (!modelProblem) throw new Error(`Gemini error: ${detail}`);
  }

  throw new Error(`Gemini error: ${lastError}`);
}
