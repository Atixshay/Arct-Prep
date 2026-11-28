import { useStore } from '../lib/store';
import { daysLeft, defaultExamDate } from '../lib/util';
import AuthModal from './AuthModal';
import { useState } from 'react';

const FEATURES: [string, string, string][] = [
  ['▦', 'Syllabus matrix per goal', 'Every JEE / NEET chapter is pre-loaded for your goal, with To Do → Doing → Done → Mastered states so backlogs show up instantly.'],
  ['◐', 'Pomodoro & flow timer', '25/5, 50/10 or 90/20 focus cycles with a live ring, session logging, streaks and a 30-day focus heatmap.'],
  ['▤', 'Planner + real calendar', 'Plan today, map the whole week, and drop tasks on a real month calendar with exam-day counts.'],
  ['✦', 'Your own AI tutor', 'Plug in your Gemini key and the mentor reads your dashboard — hours, mocks, untouched chapters — then gives a plan, not a lecture.'],
  ['↗', 'Mock analytics', 'Score trends across tests with average and best marks, so a bad week is data instead of a mood.'],
  ['✎', 'Mistake notebook', 'Log conceptual, calculational, silly and formula errors by chapter and see which ones keep repeating.'],
  ['⇄', 'Learning groups & rooms', 'Private groups with invite codes, plus silent, Pomodoro and doubt rooms. Supabase keys make them live.'],
  ['⌁', 'Discord rich presence', 'Show a custom “studying Physics · Pomodoro” status in the Discord app while you are in deep work.'],
  ['◈', 'Private by default', 'No ads, no reviews, no tracking. Work as a guest in your browser, or create an email account to sync across devices — export or delete everything anytime.'],
];

export default function Landing() {
  const { data, signIn } = useStore();
  const [authOpen, setAuthOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const guest = () => {
    const p = data.profile;
    signIn({
      ...p,
      name: p.name || 'Aspirant',
      signedIn: true,
      examDate: p.examDate || defaultExamDate(p.exam, p.targetYear),
    });
  };

  const target = data.profile;
  const remaining = daysLeft(target.examDate || defaultExamDate(target.exam, target.targetYear));
  const moreClass = `more-area${showAll ? ' open' : ''}`;

  const openSection = (id?: string) => {
    setShowAll(true);
    if (id) {
      setTimeout(
        () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        60,
      );
    }
  };

  return (
    <div className="landing">
      <nav className="site-nav glass">
        <button className="logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <span className="mark">
            <svg viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" stroke="#08080c" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </span>
          X Prep
        </button>
        <div className="nav-links">
          <a onClick={() => openSection('features')}>Features</a>
          <a onClick={() => openSection()}>Everything</a>
          <a onClick={() => openSection('start')}>Get started</a>
        </div>
        <div className="nav-actions">
          <button className="btn btn-sm" onClick={guest}>
            Guest mode
          </button>
                    <button className="btn btn-sm btn-primary" onClick={() => setAuthOpen(true)}>
            Sign in
          </button>
        </div>
      </nav>

      <div className="wrap">
        <header className="hero">
          <span className="pill glass">
            <span className="dot" /> 100% free · Zero ads · JEE, NEET++
          </span>
          <h1>Master the chaos.</h1>
          <p className="hero-sub">
            The distraction-free daily tracker for serious JEE and NEET aspirants. Plan tasks, track
            syllabus backlogs, run Pomodoro sessions and analyse mocks in one quiet workspace.
          </p>
          <div className="cta-row">
            <button className="btn btn-primary" onClick={() => setAuthOpen(true)}>
              Get started free
            </button>
            <button className="btn" onClick={guest}>
              Try guest mode
            </button>
          </div>

          <div>
            <span className="countdown-banner glass">
              <span className="tiny" style={{ letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                {target.exam} {target.targetYear}
              </span>
              <b>{remaining > 0 ? remaining : 0}</b>
              <span className="tiny">days remaining</span>
            </span>
          </div>

          <div style={{ marginTop: 18 }}>
            <button className="btn btn-sm" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show less ↑' : 'Show everything ↓'}
            </button>
          </div>

          <div className={moreClass}>
            <div className="hero-stats">
              <div>
                <b>0</b>ads, ever
              </div>
              <div>
                <b>1</b>workspace
              </div>
              <div>
                <b>∞</b>pomodoro sessions
              </div>
              <div>
                <b>100%</b>yours to delete
              </div>
            </div>

            <div className="preview-card glass">
              <div className="preview-inner">
                <div className="tiny">Focus timer</div>
                <div className="big">25:00</div>
                <div className="bar" style={{ marginTop: 14 }}>
                  <i style={{ width: '62%' }} />
                </div>
                <p className="tiny" style={{ marginTop: 10 }}>Pomodoro · Physics · 3 sessions today</p>
              </div>
              <div className="preview-inner">
                <div className="tiny">Today · {remaining} days left</div>
                <p style={{ marginTop: 10, fontSize: 13.5, lineHeight: 2 }}>
                  ✓ Rotational motion PYQs
                  <br />✓ Organic chemistry revision
                  <br />○ Integration practice set
                </p>
              </div>
            </div>
          </div>
        </header>

        <div className={`more-area${showAll ? ' open' : ''}`}>
          <section className="section" id="features">
            <div className="eyebrow">Why X Prep</div>
            <h2>Everything you need to stay consistent.</h2>
            <p className="sub">
              Purpose-built for competitive exam syllabi, daily problem practice and mock analysis. No
              bloat, no paywalls, no fake testimonials.
            </p>
            <div className="feature-grid">
              {FEATURES.map(([icon, title, body]) => (
                <article className="feature glass" key={title}>
                  <div className="ic">{icon}</div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="section" id="start">
            <div className="final-card glass">
              <div className="eyebrow">Reality check</div>
              <h2 style={{ marginTop: 10 }}>Ready to structure your prep?</h2>
              <p className="sub" style={{ margin: '0 auto 22px' }}>
                Set your goal, get your countdown, and put your head down. Zero ads, zero paywalls, your
                data stays yours.
              </p>
              <div className="cta-row">
                <button className="btn btn-primary" onClick={() => setAuthOpen(true)}>
                  Create my workspace
                </button>
                <button className="btn" onClick={guest}>
                  Continue as guest
                </button>
              </div>
            </div>
          </section>
        </div>

        <footer className="landing-foot">
          <span>© 2026 X Prep · built for aspirants, not advertisers</span>
          <span>
            Privacy · Terms ·{' '}
            <span className="credit">
              Developed by <b>ARCT Developments</b>
            </span>
          </span>
        </footer>
      </div>

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </div>
  );
}
