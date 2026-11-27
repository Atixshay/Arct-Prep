import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { createRoom, fetchRooms, isConfigured } from '../lib/supabase';
import type { Room, ViewKey } from '../types';

const ROOM_TYPES = ['Silent focus', 'Pomodoro 25/5', 'Doubt discussion', 'Mock test', 'Late-night grind'];

export default function Rooms({ go }: { go: (v: ViewKey) => void }) {
  const { data, update } = useStore();
  const [name, setName] = useState('');
  const [type, setType] = useState(ROOM_TYPES[0]);
  const [notice, setNotice] = useState('');
  const [cloud, setCloud] = useState<Room[]>([]);
  const [busy, setBusy] = useState(false);

  const loadCloud = async () => {
    if (!isConfigured) return;
    try {
      setCloud((await fetchRooms()) ?? []);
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
    try {
      const room = await createRoom(name.trim(), type, data.profile.name || 'Aspirant');
      update((d) => {
        d.rooms.push(room);
      });
      setName('');
      setNotice(isConfigured ? 'Room created on Supabase.' : 'Room created on this device.');
      void loadCloud();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Could not create the room.');
    } finally {
      setBusy(false);
    }
  };

  const active = data.rooms.find((r) => r.joined);
  const cloudOthers = cloud.filter((room) => !data.rooms.some((joined) => joined.id === room.id));

  return (
    <div className="stack">
      <div className="panel glass">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <h4 style={{ margin: 0 }}>Custom rooms</h4>
          <span className="tag" style={{ color: isConfigured ? '#b6ffd0' : '#ffd7a1' }}>
            {isConfigured ? 'Supabase connected' : 'Local mode'}
          </span>
        </div>
        <div className="row">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Room name (e.g. 5AM Organic Chemistry)"
          />
          <select value={type} onChange={(e) => setType(e.target.value)} style={{ maxWidth: 190 }}>
            {ROOM_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <button className="btn btn-primary btn-sm" onClick={create} disabled={busy}>
            Create room
          </button>
        </div>
        {notice && <p className="tiny" style={{ marginTop: 10, color: '#cfd4ff' }}>{notice}</p>}
      </div>

      {active && (
        <div className="panel glass" style={{ borderColor: 'rgba(170,180,255,.45)' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div>
              <p className="tiny">You are in</p>
              <h3 style={{ fontSize: 22 }}>{active.name}</h3>
              <span className="tag" style={{ marginTop: 6, display: 'inline-block' }}>{active.type}</span>
            </div>
            <div className="row">
              <button className="btn btn-sm btn-primary" onClick={() => go('timer')}>
                Open timer
              </button>
              <button
                className="btn btn-sm"
                onClick={() =>
                  update((d) => {
                    const r = d.rooms.find((x) => x.id === active.id);
                    if (r) r.joined = false;
                  })
                }
              >
                Leave
              </button>
            </div>
          </div>
          <p className="tiny" style={{ marginTop: 12 }}>
            Everyone in a room studies to the same clock. Keep the tab open and stay off the feed.
          </p>
        </div>
      )}

      {data.rooms.length ? (
        <div className="grid-3">
          {data.rooms.map((r) => (
            <div className="panel glass" key={r.id}>
              <h4 style={{ marginBottom: 6 }}>{r.name}</h4>
              <span className="tag">{r.type}</span>
              <p className="tiny" style={{ margin: '10px 0' }}>
                1 member (you) · {r.remote ? 'cloud room' : 'local room'}
              </p>
              <div className="row">
                <button
                  className="btn btn-sm btn-primary"
                  onClick={() =>
                    update((d) => {
                      d.rooms.forEach((x) => {
                        x.joined = x.id === r.id;
                      });
                    })
                  }
                >
                  {r.joined ? 'Rejoin' : 'Join'}
                </button>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    update((d) => {
                      d.rooms = d.rooms.filter((x) => x.id !== r.id);
                    })
                  }
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">No rooms yet. Create a silent focus room and invite your group.</p>
      )}

      {isConfigured && (
        <div className="panel glass">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <h4 style={{ margin: 0 }}>Public rooms</h4>
            <button className="btn btn-sm" onClick={() => void loadCloud()}>
              Refresh
            </button>
          </div>
          {cloudOthers.length ? (
            cloudOthers.map((r) => (
              <div className="list-item" key={r.id}>
                <span className="t">{r.name}</span>
                <span className="tag">{r.type}</span>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    update((d) => {
                      d.rooms.push({ ...r, joined: true });
                    })
                  }
                >
                  Join
                </button>
              </div>
            ))
          ) : (
            <p className="empty">No public rooms yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
