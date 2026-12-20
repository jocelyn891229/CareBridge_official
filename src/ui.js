// 共用的小工具與 UI 片段
import { SLOTS } from './config.js';

export const W = '日一二三四五六';
export const pad = n => String(n).padStart(2, '0');
export const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
export const fd = s => { const d = parse(s); return (d.getMonth() + 1) + '/' + d.getDate() + '（' + W[d.getDay()] + '）'; };
export const fdLong = s => { const d = parse(s); return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日（週' + W[d.getDay()] + '）'; };
export const today = () => iso(new Date());
export const nt = n => 'NT$' + Math.round(n).toLocaleString('en-US');
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const slotText = s => SLOTS[s].label + ' ' + SLOTS[s].time;
export const list = s => String(s || '').split(/[、,，\s]+/).map(x => x.trim()).filter(Boolean);

export function avatar(c, size = '') {
  return '<div class="av ' + size + '" style="--h:' + (c.hue ?? 160) + '">' + esc((c.display_name || c.full_name || '?')[0]) + '</div>';
}
export function stars(n, cls = '') {
  const r = Math.round(n);
  return '<span class="stars ' + cls + '" aria-label="' + n + ' 顆星">' + '★'.repeat(r) + '<span class="off">' + '★'.repeat(5 - r) + '</span></span>';
}
export function ratingLine(c) {
  return c.reviews
    ? '<span class="rt"><b>★ ' + Number(c.rating).toFixed(1) + '</b> <span class="mut">(' + c.reviews + ')</span></span>'
    : '<span class="badge new">新加入</span>';
}

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7L20 8"/><path d="M20 3v5h-5"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.5-5 7-5s6.2 1.5 7 5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.4 2.2 4 5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/>',
};
export const icon = (n, cls = '') => '<svg class="i ' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>';

export const STATUS = {
  pending: ['待陪診師確認', 'amber'],
  accepted: ['已確認', 'jade'],
  declined: ['陪診師婉拒', 'muted'],
  reported: ['紀錄已送達・待評價', 'blue'],
  done: ['已完成', 'muted'],
  cancelled: ['已取消', 'muted'],
};
export const statusChip = s => '<span class="chip ' + STATUS[s][1] + '">' + STATUS[s][0] + '</span>';

export const loading = (t = '載入中…') => '<div class="wrap loadbox"><span class="spin"></span>' + t + '</div>';
export const errorBox = msg => '<div class="wrap narrow"><div class="empty"><b>無法載入</b><p>' + esc(msg) + '</p><a class="btn ghost" href="#/">回首頁</a></div></div>';

// 依使用者 id 算出固定的頭像顏色
export const hueOf = id => [...String(id)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);
