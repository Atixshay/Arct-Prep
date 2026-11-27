import { useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { askGemini, buildContext } from '../lib/gemini';
import { daysLeft, minutesOfDay, today } from '../lib/util';

const PROMPTS = [
  'Build me a 7-day plan for my weakest subject.',
  'I scored low in my last mock. What should I fix first?',
  'Give me a 3-hour night routine for school + JEE prep.',
  'How do I stop silly mistakes in Physics?',
];

export default function Mentor() {
  const { data, update } = useStore();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [keyDraft, setKeyDraft] = useState('');
  const scroller = useRef<HTMLDivElement>(null);

  const key = data.settings.geminiKey.trim();
  const left = daysLeft(data.profile.examDate);
  const doneChapters = data.chapters.filter((chapter) => chapter.status >= 2).length;

  const summary = [
    `${left > 0 ? left : 0} days to ${data.profile.exam}`,
    `${doneChapters}/${data.chapters.length} chapters done`,
    `${minutesOfDay(data.sessions, today())} min focused today`,
    `${data.mocks.length} mocks · ${data.mistakes.length} mistakes logged`,
  ].join(' · ');

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setError('');
    setInput('');
    update((d) => {
      d.chat.push({ role: 'user', text: message });
    });
    setBusy(true);
    try {
      const history = [...data.chat, { role: 'user' as const, text: message }];
      const reply = await askGemini(key, history, buildContext(data));
      update((d) => {
        d.chat.push({ role: 'assistant', text: reply });
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong talking to Gemini.');
    } finally {
      setBusy(false);
      requestAnimationFrame(() => {
        scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
      });
    }
  };

  return (
    <div className="stack">
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="panel glass">
          <h4>Your tutor</h4>
          <p className="muted" style={{ marginBottom: 14 }}>
            {data.profile.name || 'Aspirant'} · {data.profile.exam} {data.profile.targetYear} ·{' '}
            {left > 0 ? `${left} days left` : 'exam date passed'}
          </p>
          <div className="row" style={{ gap: 8, marginBottom: 12 }}>
            <span className="tag" style={{ color: key ? '#b6ffd0' : '#ffd7a1' }}>
              {key ? 'Your Gemini key' : 'No key yet'}
            </span>
            <span className="tag">gemini-2.5-flash</span>
          </div>
          {!key && (
            <div className="stack" style={{ gap: 8 }}>
              <label className="field">
                Paste your Gemini API key
                <input
                  type="password"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="AIza…"
                />
              </label>
              <div className="row">
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    update((d) => {
                      d.settings.geminiKey = keyDraft.trim();
                    });
                    setKeyDraft('');
                  }}
                >
                  Save key
                </button>
                <a
                  className="btn btn-sm"
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                >
                  Get a free key ↗
                </a>
              </div>
              <p className="tiny">
                Your own key, stored only in this browser and sent straight to Google. Nothing is
                shared with anyone else using X Prep.
              </p>
            </div>
          )}
          {key && (
            <div className="row">
              <button
                className="btn btn-sm"
                onClick={() =>
                  update((d) => {
                    d.settings.geminiKey = '';
                  })
                }
              >
                Forget key
              </button>
              <button
                className="btn btn-sm"
                onClick={() =>
                  update((d) => {
                    d.chat = [];
                  })
                }
              >
                Clear chat
              </button>
            </div>
          )}
          <div className="divider" />
          <p className="tiny" style={{ letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: 8 }}>
            What the mentor can see
          </p>
          <p className="tiny" style={{ lineHeight: 1.7 }}>
            {summary}
          </p>
        </div>

        <div className="panel glass">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <h4 style={{ margin: 0 }}>Mentor chat</h4>
            <span className="tiny">{data.chat.length} messages</span>
          </div>

          <div className="chat" ref={scroller}>
            {!data.chat.length && (
              <div className="bubble ai">
                I’m your X Prep mentor. I can see your countdown, hours, mocks and untouched chapters.
                Ask me for a plan, a revision order, or help with a concept — I’ll keep it practical.
              </div>
            )}
            {data.chat.map((message, index) => (
              <div key={index} className={`bubble ${message.role === 'user' ? 'user' : 'ai'}`}>
                {message.text}
              </div>
            ))}
            {busy && <div className="bubble ai">Thinking…</div>}
            {error && (
              <div className="bubble ai" style={{ borderColor: 'rgba(255,120,120,.4)', color: '#ffc9c9' }}>
                {error}
              </div>
            )}
          </div>

          <div className="row" style={{ gap: 6, margin: '12px 0 10px' }}>
            {PROMPTS.map((prompt) => (
              <button
                key={prompt}
                className="chip"
                onClick={() => send(prompt)}
                disabled={busy}
                style={{ whiteSpace: 'normal', textAlign: 'left' }}
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="chat-input">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder={key ? 'Ask your mentor anything…' : 'Add a Gemini key to start chatting'}
            />
            <button className="btn btn-primary" onClick={() => send(input)} disabled={busy || !key}>
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
