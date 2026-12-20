// 讀取資料的共用函式
import { sb } from './db.js';
import { iso, addDays } from './ui.js';

let statsCache = null, statsAt = 0;
async function stats() {
  if (statsCache && Date.now() - statsAt < 60e3) return statsCache;
  const { data, error } = await sb.rpc('companion_stats');
  if (error) throw error;
  statsCache = Object.fromEntries((data || []).map(s => [s.companion_id, s]));
  statsAt = Date.now();
  return statsCache;
}
const withStats = (c, s) => ({ ...c, rating: s[c.id]?.rating || 0, reviews: Number(s[c.id]?.reviews || 0), done: Number(s[c.id]?.done || 0) });

// 已核准、公開的陪診師
export async function approvedCompanions() {
  if (!sb) return [];
  const [{ data, error }, s] = await Promise.all([sb.from('companions').select('*').eq('status', 'approved'), stats()]);
  if (error) throw error;
  return data.map(c => withStats(c, s));
}

export async function companion(id) {
  if (!sb) return null;
  const [{ data, error }, s] = await Promise.all([sb.from('companions').select('*').eq('id', id).maybeSingle(), stats()]);
  if (error) throw error;
  return data && withStats(data, s);
}

export async function reviewsOf(id) {
  const { data, error } = await sb.from('reviews').select('*').eq('companion_id', id).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// 未來 n 天已被預約的時段，回傳 Set('2026-12-21|am')
export async function busy(id, days = 28) {
  const from = iso(addDays(new Date(), 1)), to = iso(addDays(new Date(), days));
  const { data, error } = await sb.rpc('busy_slots', { p_companion: id, p_from: from, p_to: to });
  if (error) throw error;
  return new Set((data || []).map(b => b.visit_date + '|' + b.slot));
}

// 陪診師某天某時段是否可預約
export function isFree(c, date, slot, busySet) {
  const day = new Date(date + 'T00:00').getDay();
  return (c.slots?.[day] || []).includes(slot) && !busySet?.has(date + '|' + slot);
}

export function clearStats() { statsCache = null; }
