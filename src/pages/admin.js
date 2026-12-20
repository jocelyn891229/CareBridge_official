// 管理後台：審核陪診師、查看所有預約（只有 role = admin 的帳號能看到資料，由資料庫規則保護）
import { icon, avatar, esc, nt, statusChip, fd } from '../ui.js';
import { sb, isAdmin } from '../db.js';
import { clearStats } from '../api.js';
import { PACKAGES, SLOTS } from '../config.js';
import { toast } from '../main.js';

const TABS = [['pending', '待審核'], ['approved', '已上架'], ['other', '暫停／未通過'], ['bookings', '所有預約']];

export async function render({ params: [tab] }) {
  if (!isAdmin()) return '<div class="wrap narrow sec"><div class="empty"><b>沒有權限</b><p>這個頁面只有管理員可以使用。</p></div></div>';
  const cur = TABS.some(t => t[0] === tab) ? tab : 'pending';
  const head = '<div class="wrap sec"><h1 class="pagetitle">管理後台</h1><div class="tabs">' + TABS.map(([k, l]) => '<a href="#/admin/' + k + '"' + (k === cur ? ' class="on"' : '') + '>' + l + '</a>').join('') + '</div>';
  if (cur === 'bookings') {
    const { data, error } = await sb.from('bookings').select('*, companions(display_name)').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return head + '<div class="card flush">' + (data.length ? '<table class="tbl"><tr><th>#</th><th>看診日</th><th>醫院・科別</th><th>陪診師</th><th>方案</th><th>金額</th><th>狀態</th></tr>'
      + data.map(b => '<tr><td><a class="linkbtn" href="#/booking/' + b.id + '">' + b.id + '</a></td><td>' + fd(b.visit_date) + ' ' + SLOTS[b.slot].label + '</td><td>' + esc(b.hospital) + '・' + esc(b.department) + '</td><td>' + esc(b.companions?.display_name) + '</td><td>' + PACKAGES[b.package].name + '</td><td>' + nt(b.rate * b.hours) + '</td><td>' + statusChip(b.status) + '</td></tr>').join('') + '</table>'
      : '<div class="empty sm"><p>還沒有預約</p></div>') + '</div></div>';
  }
  let q = sb.from('companions').select('*, companion_applications(*), profiles(full_name, phone)').order('created_at', { ascending: false });
  q = cur === 'other' ? q.in('status', ['paused', 'rejected']) : q.eq('status', cur);
  const { data, error } = await q;
  if (error) throw error;
  return head + (data.length ? data.map(card).join('') : '<div class="card"><div class="empty sm"><p>沒有資料</p></div></div>') + '</div>';
}

function card(c) {
  const a = (Array.isArray(c.companion_applications) ? c.companion_applications[0] : c.companion_applications) || {};
  return '<div class="card admincard"><div class="sum-who">' + avatar(c) + '<div><b>' + esc(c.display_name) + '</b>（' + esc(c.profiles?.full_name || '') + '）<small class="mut">' + esc(c.school) + '・' + esc(c.department) + ' ' + esc(c.school_year) + '・時薪 ' + nt(c.rate) + '</small></div></div>'
    + '<dl class="kv"><div><dt>學校信箱</dt><dd>' + esc(a.school_email || '—') + '</dd></div><div><dt>手機</dt><dd>' + esc(a.phone || c.profiles?.phone || '—') + '</dd></div><div><dt>學號</dt><dd>' + esc(a.student_id_note || '—') + '</dd></div>'
    + '<div><dt>申請動機</dt><dd>' + esc(a.motivation || '—') + '</dd></div><div><dt>一句話介紹</dt><dd>' + esc(c.headline) + '</dd></div><div><dt>自我介紹</dt><dd>' + esc(c.bio) + '</dd></div>'
    + '<div><dt>科別／醫院</dt><dd>' + esc(c.specialties.join('、')) + '／' + esc(c.hospitals.join('、')) + '</dd></div><div><dt>申請時間</dt><dd>' + c.created_at.slice(0, 16).replace('T', ' ') + '</dd></div></dl>'
    + '<div class="two">'
    + (c.status !== 'approved' ? '<button class="btn primary sm" data-act="review" data-id="' + c.id + '" data-v="approved">' + icon('check', 'xs') + '核准上架</button>' : '<button class="btn ghost sm" data-act="review" data-id="' + c.id + '" data-v="paused">下架（暫停）</button>')
    + (c.status === 'pending' ? '<button class="btn danger sm" data-act="review" data-id="' + c.id + '" data-v="rejected">不通過</button>' : '')
    + '<a class="btn ghost sm" href="#/c/' + c.id + '">預覽頁面</a></div></div>';
}

export const actions = {
  review: async d => {
    const label = { approved: '核准上架', paused: '下架', rejected: '不通過' }[d.v];
    if (!confirm('確定要「' + label + '」這位陪診師嗎？')) return false;
    const { error } = await sb.from('companions').update({ status: d.v }).eq('id', d.id);
    if (error) throw error;
    clearStats();
    toast('已' + label + '。記得以 Email 通知對方結果。');
  },
};
