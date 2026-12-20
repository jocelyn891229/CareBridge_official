// Supabase 連線與登入狀態
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key);

export const sb = configured
  ? createClient(url, key, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } })
  : null;

// 目前登入的人：{ user, profile, companion }
export const me = { user: null, profile: null, companion: null, ready: false };

export async function loadMe() {
  if (!sb) { me.ready = true; return me; }
  const { data: { session } } = await sb.auth.getSession();
  me.user = session?.user || null;
  me.profile = me.companion = null;
  if (me.user) {
    const [p, c] = await Promise.all([
      sb.from('profiles').select('*').eq('id', me.user.id).maybeSingle(),
      sb.from('companions').select('*').eq('id', me.user.id).maybeSingle(),
    ]);
    me.profile = p.data;
    me.companion = c.data;
  }
  me.ready = true;
  return me;
}

export const isAdmin = () => me.profile?.role === 'admin';

// 錯誤訊息翻成中文
export function errText(e) {
  const m = (e && (e.message || e.error_description)) || String(e || '');
  const map = [
    [/Invalid login credentials/i, 'Email 或密碼不正確'],
    [/Email not confirmed/i, '請先到信箱點擊驗證連結，完成 Email 驗證'],
    [/User already registered/i, '這個 Email 已經註冊過了，請直接登入'],
    [/Password should be at least/i, '密碼至少需要 8 個字元'],
    [/rate limit/i, '操作太頻繁，請稍後再試'],
    [/bookings_no_double/i, '這個時段剛剛被預約了，請選其他時段'],
    [/Failed to fetch/i, '網路連線失敗，請稍後再試'],
    [/bookings_patient_id_fkey/i, '這位就診人有預約紀錄，無法刪除'],
    [/same as the old/i, '新密碼不能和舊密碼相同'],
  ];
  for (const [re, t] of map) if (re.test(m)) return t;
  return m || '發生錯誤，請稍後再試';
}
