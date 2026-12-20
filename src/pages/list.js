// 找陪診師：篩選列＋陪診師卡片列表（資料來自資料庫，只顯示已審核的陪診師）
import { HOSPITALS, DEPTS, LANGS, SLOTS, PACKAGES } from '../config.js';
import { icon, avatar, ratingLine, nt, esc, addDays, iso, W, fd, parse } from '../ui.js';
import { approvedCompanions, busy, isFree } from '../api.js';
import { go, parseHash } from '../main.js';

const PRICES = { lo: ['NT$800 以下', c => c.rate <= 800], mid: ['NT$800–900', c => c.rate > 800 && c.rate <= 900], hi: ['NT$900 以上', c => c.rate > 900] };
const SORTS = { rec: '推薦排序', rating: '評價最高', done: '陪診次數最多', low: '價格低到高', high: '價格高到低' };

function filterList(all, q, busyMap) {
  const list = all.filter(c =>
    (!q.hosp || c.hospitals.includes(q.hosp))
    && (!q.dept || c.specialties.includes(q.dept))
    && (!q.lang || c.languages.includes(q.lang))
    && (!q.price || PRICES[q.price]?.[1](c))
    && (!q.slot || Object.values(c.slots || {}).some(a => a.includes(q.slot)))
    && (!q.date || Object.keys(SLOTS).some(s => (!q.slot || q.slot === s) && isFree(c, q.date, s, busyMap[c.id])))
    && (!q.q || (c.display_name + c.department + c.school + c.tags.join() + c.specialties.join() + c.headline + c.languages.join()).includes(q.q)));
  const by = {
    rec: (a, b) => (b.rating * 10 + b.done) - (a.rating * 10 + a.done),
    rating: (a, b) => b.rating - a.rating || b.reviews - a.reviews,
    done: (a, b) => b.done - a.done,
    low: (a, b) => a.rate - b.rate,
    high: (a, b) => b.rate - a.rate,
  }[q.sort] || ((a, b) => (b.rating * 10 + b.done) - (a.rating * 10 + a.done));
  return list.sort(by);
}

const sel = (name, label, opts, val) => '<label class="fsel' + (val ? ' set' : '') + '"><span>' + label + '</span><select data-change="filter" data-k="' + name + '"><option value="">' + label + '：不限</option>' + opts.map(([v, l]) => '<option value="' + v + '"' + (v === val ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label>';

export async function render({ query: q }) {
  const all = await approvedCompanions();
  const busyMap = Object.fromEntries(await Promise.all(all.map(async c => [c.id, await busy(c.id, 30)])));
  const list = filterList(all, q, busyMap);
  const pkg = PACKAGES[q.pkg] ? q.pkg : 'h3';
  const active = ['hosp', 'dept', 'lang', 'price', 'slot', 'date', 'q'].filter(k => q[k]).length;
  return '<section class="listhead"><div class="wrap">'
    + '<h1>找陪診師</h1><p class="mut">所有陪診師都是通過平台人工審核的醫學院在學生。</p>'
    + '<div class="filters">'
    + '<form class="kw" data-submit="kw">' + icon('search') + '<input name="q" placeholder="搜尋姓名、科系、專長，例如：台語、輪椅" value="' + esc(q.q || '') + '"></form>'
    + sel('hosp', '醫院', HOSPITALS.map(h => [h, h]), q.hosp)
    + sel('dept', '科別專長', DEPTS.map(h => [h, h]), q.dept)
    + sel('lang', '語言', LANGS.map(h => [h, h]), q.lang)
    + sel('price', '時薪', Object.entries(PRICES).map(([k, v]) => [k, v[0]]), q.price)
    + sel('slot', '時段', Object.entries(SLOTS).map(([k, s]) => [k, s.label]), q.slot)
    + '<label class="fsel' + (q.date ? ' set' : '') + '"><span>日期</span><input type="date" data-change="filter" data-k="date" value="' + esc(q.date || '') + '"></label>'
    + (active ? '<button class="linkbtn" data-act="clearFilters">清除篩選</button>' : '')
    + '</div></div></section>'
    + '<section class="wrap results">'
    + (all.length
      ? '<div class="resbar"><span><b>' + list.length + '</b> 位陪診師符合條件' + (q.date ? '・' + fd(q.date) + ' 有空' : '') + '</span>'
        + '<label class="sortsel">價格顯示<select data-change="filter" data-k="pkg">' + Object.entries(PACKAGES).map(([k, p]) => '<option value="' + k + '"' + (k === pkg ? ' selected' : '') + '>' + p.name + '</option>').join('') + '</select></label>'
        + '<label class="sortsel">排序<select data-change="filter" data-k="sort">' + Object.entries(SORTS).map(([k, l]) => '<option value="' + k + '"' + (k === (q.sort || 'rec') ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label></div>'
        + (list.length ? list.map(c => card(c, pkg, q, busyMap[c.id])).join('') : '<div class="empty"><b>沒有符合條件的陪診師</b><p>試試放寬篩選條件。</p><button class="btn ghost" data-act="clearFilters">清除篩選</button></div>')
      : '<div class="empty"><b>陪診師陸續加入中</b><p>第一批陪診師正在審核中，開放預約時就會出現在這裡。</p><a class="btn primary" href="#/become">我是醫學生，想成為陪診師</a></div>')
    + '</section>';
}

function card(c, pkg, q, busySet) {
  const days = [...Array(7)].map((_, i) => iso(addDays(new Date(), i + 1)));
  const avail = '<div class="avail"><small class="mut">未來 7 天可約</small><div class="avail-grid">'
    + days.map(d => { const dt = parse(d); const free = Object.keys(SLOTS).filter(s => isFree(c, d, s, busySet)); return '<a class="ad' + (free.length ? ' on' : '') + '" href="#/c/' + c.id + '?date=' + d + '" title="' + fd(d) + (free.length ? '：' + free.map(s => SLOTS[s].label).join('、') : '：無') + '"><small>' + W[dt.getDay()] + '</small><b>' + (dt.getMonth() + 1) + '/' + dt.getDate() + '</b><i>' + (free.length || '–') + '</i></a>'; }).join('')
    + '</div></div>';
  return '<article class="ccard">'
    + '<a class="ccard-av" href="#/c/' + c.id + '">' + avatar(c, 'xl') + '</a>'
    + '<div class="ccard-main">'
    + '<div class="ccard-top"><a href="#/c/' + c.id + '" class="nm">' + esc(c.display_name) + '</a><span class="vf">' + icon('check', 'xs') + '已審核</span>' + ratingLine(c) + (c.done ? '<span class="mut">・陪診 ' + c.done + ' 次</span>' : '') + '</div>'
    + '<p class="school">' + icon('cap', 'xs') + esc(c.school) + '・' + esc(c.department) + ' ' + esc(c.school_year) + '</p>'
    + '<p class="meta">' + icon('globe', 'xs') + esc(c.languages.join('、')) + '<span class="sep"></span>' + icon('pin', 'xs') + esc(c.hospitals.join('、')) + '</p>'
    + '<p class="hl">' + esc(c.headline) + '</p>'
    + '<p class="bio clamp">' + esc(c.bio) + '</p>'
    + '<div class="tags">' + c.specialties.map(t => '<span class="t-dept">' + esc(t) + '</span>').join('') + c.tags.map(t => '<span>' + esc(t) + '</span>').join('') + '</div>'
    + '</div>'
    + '<div class="ccard-side">'
    + '<div class="pricebox"><small class="mut">' + PACKAGES[pkg].name + '</small><b>' + nt(c.rate * PACKAGES[pkg].hours) + '</b><small class="mut">時薪 ' + nt(c.rate) + '</small></div>'
    + avail
    + '<a class="btn primary block" href="#/book/' + c.id + '?pkg=' + pkg + (q.date ? '&date=' + q.date + (q.slot ? '&slot=' + q.slot : '') : '') + '">預約陪診</a>'
    + '<a class="btn ghost sm block" href="#/c/' + c.id + '">查看介紹</a>'
    + '</div></article>';
}

export const actions = {
  filter: (d, el) => { const { query } = parseHash(); query[d.k] = el.value; go('companions', query); return false; },
  kw: (d, form) => { const { query } = parseHash(); query.q = new FormData(form).get('q').trim(); go('companions', query); return false; },
  clearFilters: () => { const { query } = parseHash(); go('companions', { sort: query.sort, pkg: query.pkg }); return false; },
};
