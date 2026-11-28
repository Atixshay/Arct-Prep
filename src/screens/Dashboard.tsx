import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import type { ViewKey } from '../types';
import { daysLeft } from '../lib/util';
import { connectPresence, disconnectPresence } from '../lib/discord';
import Planner from './Planner';
import Timer from './Timer';
import Syllabus from './Syllabus';
import Mentor from './Mentor';
import SettingsScreen from './Settings';
import Groups from './Groups';
import Rooms from './Rooms';
import { Mocks, Mistakes, Questions, Targets } from './Trackers';
import Overview from './Overview';

interface NavItem {
  key: ViewKey;
  title: string;
  icon: string;
  group: string;
  primary?: boolean;
}

const NAV: NavItem[] = [
  { key: 'planner', title: 'Planner', icon: '▤', group: 'Workspace', primary: true },
  { key: 'timer', title: 'Pomodoro', icon: '◐', group: 'Workspace', primary: true },
  { key: 'targets', title: 'Targets', icon: '◎', group: 'Workspace' },
  { key: 'syllabus', title: 'Syllabus', icon: '▦', group: 'Study', primary: true },
  { key: 'mocks', title: 'Mock analytics', icon: '↗', group: 'Study' },
  { key: 'mistakes', title: 'Mistake log', icon: '✎', group: 'Study' },
  { key: 'questions', title: 'Daily questions', icon: '#', group: 'Study' },
  { key: 'groups', title: 'Learning groups', icon: '⇄', group: 'Community' },
  { key: 'rooms', title: 'Custom rooms', icon: '⌂', group: 'Community' },
  { key: 'mentor', title: 'AI mentor', icon: '✦', group: 'Intelligence', primary: true },
  { key: 'settings', title: 'Settings', icon: '⚙', group: 'Intelligence', primary: true },
];

const NAV_GROUPS = [...new Set(NAV.map((item) => item.group))];

export default function Dashboard() {
  const { data, signOut, user, signOutAccount } = useStore();
  const [view, setView] = useState<ViewKey>('planner');
  const [expanded, setExpanded] = useState(false);

  const remaining = daysLeft(data.profile.examDate);
  const initials = useMemo(
    () =>
      (data.profile.name || 'A')
        .split(' ')
        .map((word) => word[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
    [data.profile.name],
  );

  useEffect(() => {
    if (data.settings.discordRpc) {
      connectPresence(
        {
          details: `Aiming for ${data.profile.exam} ${data.profile.targetYear}`,
          state: 'Planning in X Prep',
          start: Date.now(),
        },
        data.settings.discordClientId,
      );
    } else {
      disconnectPresence();
    }
    return () => disconnectPresence();
  }, [data.settings.discordRpc, data.settings.discordClientId, data.profile.exam, data.profile.targetYear]);

  const go = (key: ViewKey) => {
    setView(key);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showEverything = () => {
    setExpanded(true);
    go('overview');
  };

  const railItem = (item: NavItem) => (
    <button
      key={item.key}
      className={`rail-link${view === item.key ? ' on' : ''}`}
      onClick={() => go(item.key)}
    >
      <span className="ri">{item.icon}</span>
      {item.title}
    </button>
  );

  const screen = () => {
    switch (view) {
      case 'planner':
        return <Planner />;
      case 'timer':
        return <Timer />;
      case 'syllabus':
        return <Syllabus />;
      case 'mentor':
        return <Mentor />;
      case 'groups':
        return <Groups />;
      case 'rooms':
        return <Rooms go={go} />;
      case 'mocks':
        return <Mocks />;
      case 'mistakes':
        return <Mistakes />;
      case 'questions':
        return <Questions />;
      case 'targets':
        return <Targets />;
      case 'settings':
        return <SettingsScreen goHome={signOut} />;
      default:
        return <Overview go={go} />;
    }
  };

  return (
    <div className="shell">
      <aside className="rail glass">
        <button className="logo" onClick={showEverything}>
          <span className="mark">
            <svg viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" stroke="#08080c" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
          </span>
          X Prep
        </button>

        {expanded ? (
          <>
            <button
              className={`rail-link${view === 'overview' ? ' on' : ''}`}
              onClick={() => go('overview')}
            >
              <span className="ri">◫</span>Everything
            </button>
            {NAV_GROUPS.map((group) => (
              <div key={group}>
                <h6>{group}</h6>
                {NAV.filter((item) => item.group === group).map(railItem)}
              </div>
            ))}
          </>
        ) : (
          <>
            <h6>Workspace</h6>
            {NAV.filter((item) => item.primary).map(railItem)}
          </>
        )}

        <div className="rail-foot">
          {expanded ? (
            <button className="btn btn-sm" onClick={() => setExpanded(false)}>
              ← Compact view
            </button>
          ) : (
            <button className="btn btn-sm btn-primary" onClick={showEverything}>
              Show everything
            </button>
          )}
          <button className="btn btn-sm btn-ghost" onClick={() => (user ? void signOutAccount() : signOut())}>
            Sign out
          </button>
          <p className="tiny" style={{ padding: '6px 4px 0' }}>
            {user ? user.email : 'Guest · this browser'}
          </p>
          <p className="tiny" style={{ padding: '2px 4px 0' }}>
            Developed by <span style={{ color: '#c9cdf0' }}>ARCT Developments</span>
          </p>
        </div>
      </aside>

      <main className="main">
        <div className="topbar glass">
          <h2>{view === 'overview' ? 'Everything in X Prep' : NAV.find((item) => item.key === view)?.title}</h2>
          <div className="row" style={{ gap: 8 }}>
            {data.settings.showCountdown && (
              <span className="countdown-chip" title={`${data.profile.exam} · ${data.profile.examDate}`}>
                <span className="tiny" style={{ letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  {data.profile.exam} {data.profile.targetYear}
                </span>
                <b>{remaining > 0 ? remaining : 0}</b>
                <span className="tiny">days left</span>
              </span>
            )}
            <button className="btn btn-sm" onClick={showEverything} title="See every module at once">
              Show everything
            </button>
            <button className="mark avatar" onClick={() => go('settings')} title="Open settings">
              <span>{initials}</span>
            </button>
          </div>
        </div>

        <div className="view">{screen()}</div>
      </main>
    </div>
  );
}
