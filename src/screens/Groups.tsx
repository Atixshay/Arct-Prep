import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { minutesOfDay, today } from '../lib/util';
import { createGroup, fetchGroups, findGroup, isConfigured } from '../lib/supabase';
import type { Group } from '../types';

export default function Groups() {
  const { data, update } = useStore();
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('120');
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [cloud, setCloud] = useState<Group[]>([]);

  const minutes = minutesOfDay(data.sessions, today());
  const owner = data.profile.name || 'Aspirant';

  const loadCloud = async () => {
    if (!isConfigured) return;
    try {
      const list = await fetchGroups();
      setCloud(list ?? []);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not reach Supabase.');
    }
  };

  useEffect(() => {
    void loadCloud();
  }, []);

  const create = async () => {
    if (!name.trim()) return;
    setBusy(true);
    setNotice('');
    try {
      const group = await createGroup(name.trim(), Number(goal) || 120, owner);
      update((d) => {
        d.groups.push(group);
      });
      setName('');
      void loadCloud();
      setNotice(isConfigured ? 'Group created on Supabase.' : 'Group created on this device (local mode).');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not create the group.');
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setCode('');
    if (!isConfigured) {
      setNotice('Cloud groups need Supabase keys in .env. Invite codes go live once connected.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const found = await findGroup(trimmed);
      if (!found) {
        setNotice('No group with that code.');
      } else if (data.groups.some((group) => group.code === found.code)) {
        setNotice('You are already in that group.');
      } else {
        update((d) => {
          d.groups.push(found);
        });
        setNotice(`Joined ${found.name}.`);
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not join that group.');
    } finally {
      setBusy(false);
    }
  };

  const copyInvite = async (group: Group) => {
    const text = `Join my X Prep study group “${group.name}” with code ${group.code}`;
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Invite copied.');
    } catch {
      setNotice(text);
    }
  };

  const cloudOthers = cloud.filter((group) => !data.groups.some((joined) => joined.code === group.code));

  return (
    <div className="stack">
      <div className="panel glass">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <h4 style={{ margin: 0 }}>Learning groups</h4>
          <span className={`tag`} style={{ color: isConfigured ? '#b6ffd0' : '#ffd7a1' }}>
            {isConfigured ? 'Supabase connected' : 'Local mode · add Supabase keys in .env'}
          </span>
        </div>
        <div className="row">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Group name (e.g. Class 12 Physics grind)"
          />
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            type="number"
            placeholder="Daily goal (min)"
            style={{ maxWidth: 150 }}
          />
          <button className="btn btn-primary btn-sm" onClick={create} disabled={busy}>
            Create group
          </button>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Have an invite code? Enter it"
            style={{ maxWidth: 260 }}
          />
          <button className="btn btn-sm" onClick={join} disabled={busy}>
            Join
          </button>
        </div>
        {notice && (
          <p className="tiny" style={{ marginTop: 10, color: '#cfd4ff' }}>
            {notice}
          </p>
        )}
      </div>

      {data.groups.length ? (
        <div className="grid-2">
          {data.groups.map((g) => {
            const pct = Math.min(100, Math.round((minutes / Math.max(g.goal, 1)) * 100));
            return (
              <div className="panel glass" key={g.id}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <h4 style={{ margin: 0 }}>{g.name}</h4>
                  <span className="tag">{g.remote ? 'cloud' : 'local'}</span>
                </div>
                <p className="muted" style={{ margin: '8px 0' }}>
                  Invite code <b style={{ color: '#fff', letterSpacing: '.16em' }}>{g.code}</b>
                </p>
                <p className="tiny" style={{ marginBottom: 10 }}>
                  Members: {owner} (you) · daily goal {g.goal}m · you {minutes}m today
                </p>
                <div className="bar">
                  <i style={{ width: `${pct}%` }} />
                </div>
                <div className="row" style={{ marginTop: 12 }}>
                  <button className="btn btn-sm" onClick={() => copyInvite(g)}>
                    Copy invite
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={() =>
                      update((d) => {
                        d.groups = d.groups.filter((x) => x.id !== g.id);
                      })
                    }
                  >
                    Leave
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="empty">No groups yet — create one and share its code with your people.</p>
      )}

      {isConfigured && (
        <div className="panel glass">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <h4 style={{ margin: 0 }}>Discover</h4>
            <button className="btn btn-sm" onClick={() => void loadCloud()}>
              Refresh
            </button>
          </div>
          {cloudOthers.length ? (
            cloudOthers.map((g) => (
              <div className="list-item" key={g.id}>
                <span className="t">{g.name}</span>
                <span className="tag">{g.goal}m goal</span>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    update((d) => {
                      d.groups.push(g);
                    })
                  }
                >
                  Join
                </button>
              </div>
            ))
          ) : (
            <p className="empty">No public groups to discover yet.</p>
          )}
        </div>
      )}

      <p className="tiny">
        Groups sync across devices once Supabase keys are in .env. Run{' '}
        <span className="kbd">supabase/schema.sql</span> in the SQL editor to create the tables.
      </p>
    </div>
  );
}
