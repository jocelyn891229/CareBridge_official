// 陪診師個人頁：介紹、服務方案、可預約時段、評價、右側預約欄
import { PACKAGES, SLOTS, NOT_INCLUDED } from '../config.js';
import { icon, avatar, nt, esc, stars, addDays, iso, parse, W, fd } from '../ui.js';
import { companion, reviewsOf, busy, isFree } from '../api.js';
import { me } from '../db.js';
import { go, parseHash } from '../main.js';

export async function render({ params: [id], query: q }) {
  const c = await companion(id);
  if (!c) return '<section class="wrap sec"><div class="empty"><b>找不到這位陪診師</b><a class="btn ghost" href="#/companions">回到列表</a></div></section>';
  const [rv, busySet] = await Promise.all([reviewsOf(c.id), busy(c.id, 30)]);
  const pkg = PACKAGES[q.pkg] ? q.pkg : 'h3';
  const mine = me.user?.id === c.id;
  const notice = c.status !== 'approved' ? '<div class="notice">' + icon('shield') + '<span>這是你的陪診師頁面預覽，' + (c.status === 'pending' ? '審核通過後才會公開。' : c.status === 'paused' ? '目前已暫停接單，不會出現在列表中。' : '目前未公開。') + '</span></div>' : '';

  const main = '<div class="pf-main">' + notice
    + '<div class="pf-head card">' + avatar(c, 'xxl') + '<div><h1>' + esc(c.display_name) + ' <span class="vf">' + icon('check', 'xs') + '已審核</span></h1>'
    + '<p class="school">' + icon('cap', 'xs') + esc(c.school) + '・' + esc(c.department) + ' ' + esc(c.school_year) + '</p>'
    + '<p class="hl">' + esc(c.headline) + '</p>'
    + '<div class="pf-stats"><div><b>' + (c.reviews ? '★ ' + Number(c.rating).toFixed(1) : '—') + '</b><small>' + c.reviews + ' 則評價</small></div><div><b>' + c.done + '</b><small>完成陪診</small></div><div><b>' + nt(c.rate) + '</b><small>時薪</small></div></div>'
    + '</div></div>'
    + '<nav class="pf-tabs"><a href="#/c/' + c.id + '" data-act="jump" data-to="about">介紹</a><a href="#/c/' + c.id + '" data-act="jump" data-to="plans">服務方案</a><a href="#/c/' + c.id + '" data-act="jump" data-to="cal">可預約時段</a><a href="#/c/' + c.id + '" data-act="jump" data-to="reviews">評價（' + rv.length + '）</a></nav>'
    + '<section class="card" id="about"><h2>關於我</h2><p class="bio">' + esc(c.bio) + '</p>'
    + '<dl class="kv"><div><dt>擅長科別</dt><dd>' + esc(c.specialties.join('、') || '—') + '</dd></div><div><dt>常駐醫院</dt><dd>' + esc(c.hospitals.join('、') || '—') + '</dd></div><div><dt>語言</dt><dd>' + esc(c.languages.join('、') || '—') + '</dd></div>'
    + (c.tags.length ? '<div><dt>特色</dt><dd><div class="tags">' + c.tags.map(t => '<span>' + esc(t) + '</span>').join('') + '</div></dd></div>' : '') + '</dl>'
    + '<div class="verify"><span>' + icon('check', 'xs') + '學校信箱與學生證人工審核</span></div></section>'
    + '<section class="card" id="plans"><h2>服務方案</h2><div class="plans">'
    + Object.entries(PACKAGES).map(([k, p]) => '<a class="plan' + (k === pkg ? ' on' : '') + '" href="#/book/' + c.id + '?pkg=' + k + '"><b>' + p.name + '</b><small class="mut">' + p.desc + '</small><span>' + nt(c.rate * p.hours) + '</span></a>').join('')
    + '</div><p class="mut small">每項方案都不包含：' + NOT_INCLUDED.join('、') + '。</p></section>'
    + '<section class="card" id="cal"><h2>可預約時段</h2>' + calendar(c, q, busySet) + '</section>'
    + '<section class="card" id="reviews"><h2>家屬評價</h2>' + reviewsBlock(c, rv) + '</section>'
    + '</div>';

  const side = '<aside class="pf-side"><div class="card sticky">'
    + '<div class="sp-price"><small class="mut">時薪</small><b>' + nt(c.rate) + '</b></div>'
    + '<label class="fl">方案<select data-change="pfPkg">' + Object.entries(PACKAGES).map(([k, p]) => '<option value="' + k + '"' + (k === pkg ? ' selected' : '') + '>' + p.name + '・' + nt(c.rate * p.hours) + '</option>').join('') + '</select></label>'
    + (mine ? '<a class="btn ghost block" href="#/dashboard/myprofile">編輯我的檔案</a>'
      : '<a class="btn primary block lg" href="#/book/' + c.id + '?pkg=' + pkg + (q.date ? '&date=' + q.date : '') + '">預約陪診</a>')
    + '<ul class="assure"><li>' + icon('refresh', 'xs') + '送出後由陪診師確認，確認前可取消</li><li>' + icon('lock', 'xs') + '就診人資料只有這位陪診師看得到</li></ul>'
    + '</div></aside>';

  return '<div class="wrap crumbs"><a href="#/companions">找陪診師</a> › ' + esc(c.display_name) + '</div><div class="wrap pf">' + main + side + '</div>';
}

function calendar(c, q, busySet) {
  const w = Math.max(0, Math.min(3, +(q.w || 0)));
  const start = addDays(new Date(), 1 + w * 7);
  const days = [...Array(7)].map((_, i) => iso(addDays(start, i)));
  return '<div class="calnav"><button class="btn ghost sm" data-act="calWeek" data-w="' + (w - 1) + '"' + (w === 0 ? ' disabled' : '') + '>' + icon('left') + '上一週</button><b>' + fd(days[0]) + ' – ' + fd(days[6]) + '</b><button class="btn ghost sm" data-act="calWeek" data-w="' + (w + 1) + '"' + (w === 3 ? ' disabled' : '') + '>下一週' + icon('right') + '</button></div>'
    + '<div class="cal"><span></span>' + days.map(d => { const dt = parse(d); return '<span class="ch' + (d === q.date ? ' hi' : '') + '"><small>週' + W[dt.getDay()] + '</small><b>' + (dt.getMonth() + 1) + '/' + dt.getDate() + '</b></span>'; }).join('')
    + Object.entries(SLOTS).map(([s, info]) => '<span class="rh">' + info.label + '<small>' + info.time + '</small></span>' + days.map(d => isFree(c, d, s, busySet)
      ? '<a class="slot free" href="#/book/' + c.id + '?date=' + d + '&slot=' + s + '&pkg=' + (q.pkg || 'h3') + '">可預約</a>'
      : '<span class="slot">—</span>').join('')).join('')
    + '</div><p class="mut small">點選綠色時段直接預約。時間為看診開始時間，陪診師會提前 15 分鐘到醫院大廳。</p>';
}

function reviewsBlock(c, rv) {
  if (!rv.length) return '<p class="mut">還沒有評價。完成陪診後，家屬就能留下評價。</p>';
  const avg = rv.reduce((a, r) => a + r.rating, 0) / rv.length;
  const dist = [5, 4, 3, 2, 1].map(n => [n, rv.filter(r => r.rating === n).length]);
  return '<div class="rv-sum"><div class="big"><b>' + avg.toFixed(1) + '</b>' + stars(avg) + '<small class="mut">' + rv.length + ' 則評價</small></div><div class="bars">'
    + dist.map(([n, k]) => '<div><span>' + n + ' 星</span><i><em style="width:' + (k / rv.length * 100) + '%"></em></i><small>' + k + '</small></div>').join('') + '</div></div>'
    + rv.map(r => '<div class="rv"><div>' + stars(r.rating, 'sm') + ' <b>家屬</b><small class="mut">' + r.created_at.slice(0, 10) + '</small></div>' + (r.body ? '<p>' + esc(r.body) + '</p>' : '') + '</div>').join('');
}

export function afterRender() {
  const { path, query } = parseHash();
  if (path.startsWith('c/') && query.date && !query.w) document.getElementById('cal')?.scrollIntoView({ block: 'center' });
}

export const actions = {
  jump: d => { document.getElementById(d.to)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return false; },
  calWeek: d => { const { path, query } = parseHash(); query.w = d.w; go(path, query); return false; },
  pfPkg: (d, el) => { const { path, query } = parseHash(); query.pkg = el.value; go(path, query); return false; },
};
