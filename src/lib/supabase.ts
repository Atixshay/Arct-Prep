import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Group, Room } from '../types';

const url = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').trim();
const anon = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '').trim();

const supabase: SupabaseClient | null =
  url && anon ? createClient(url, anon, { auth: { persistSession: false } }) : null;

export const isConfigured = Boolean(supabase);

const makeCode = () =>
  Math.random().toString(36).slice(2, 8).toUpperCase();

/** Fetch public study groups. Returns null when offline (local mode). */
export async function fetchGroups(): Promise<Group[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('xp_groups')
    .select('id, name, code, goal')
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    code: String(r.code),
    goal: Number(r.goal) || 120,
    remote: true,
  }));
}

export async function createGroup(name: string, goal: number, owner: string): Promise<Group> {
  const code = makeCode();
  if (!supabase) return { id: crypto.randomUUID(), name, code, goal, remote: false };

  const { data, error } = await supabase
    .from('xp_groups')
    .insert({ name, code, goal, owner })
    .select('id, name, code, goal')
    .single();
  if (error) throw new Error(error.message);
  return {
    id: String(data.id),
    name: String(data.name),
    code: String(data.code),
    goal: Number(data.goal) || goal,
    remote: true,
  };
}

export async function findGroup(code: string): Promise<Group | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('xp_groups')
    .select('id, name, code, goal')
    .eq('code', code.toUpperCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    id: String(data.id),
    name: String(data.name),
    code: String(data.code),
    goal: Number(data.goal) || 120,
    remote: true,
  };
}

export async function fetchRooms(): Promise<Room[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('xp_rooms')
    .select('id, name, type')
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    type: String(r.type),
    joined: false,
    remote: true,
  }));
}

export async function createRoom(name: string, type: string, owner: string): Promise<Room> {
  if (!supabase) {
    return { id: crypto.randomUUID(), name, type, joined: false, remote: false };
  }
  const { data, error } = await supabase
    .from('xp_rooms')
    .insert({ name, type, owner })
    .select('id, name, type')
    .single();
  if (error) throw new Error(error.message);
  return { id: String(data.id), name: String(data.name), type: String(data.type), joined: false, remote: true };
}
