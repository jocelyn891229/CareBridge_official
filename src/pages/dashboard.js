// 會員中心：總覽、我的預約、就診人、帳戶設定；陪診師另有「接單管理」與「我的陪診師檔案」；單筆預約明細
import { PACKAGES, SLOTS, RECORD_FIELDS, HOSPITALS, DEPTS, LANGS, RATE_MIN, RATE_MAX } from '../config.js';
import { icon, avatar, nt, esc, parse, fd, fdLong, slotText, statusChip, today, stars, W, list } from '../ui.js';
import { sb, me, loadMe } from '../db.js';
import { clearStats } from '../api.js';
import { go, toast } from '../main.js';
import { patientForm, savePatient } from './book.js';

const ACTIVE = ['pending', 'accepted'];
let bkTab = 'upcoming', reqTab = 'pending', addPt = false, starPick = 0, editRecord = false;

function nav() {
  const n = [['overview', '總覽', 'home'], ['bookings', '我的預約', 'cal'], ['patients', '就診人', 'users']];
  if (me.companion) n.push(['requests', '接單管理', 'inbox'], ['myprofile', '我的陪診師檔案', 'cap']);
  n.push(['settings', '帳戶設定', 'gear']);
  return n;
}

const total = b => b.rate * b.hours;
const name = () => me.profile?.full_name || me.user?.email;

export async function render({ params: [tab], variant }) {
  const N = nav();
  const cur = variant === 'booking' ? (null) : (N.some(n => n[0] === tab) ? tab : 'overview');
  const pages = { overview, bookings, patients, requests, myprofile, settings };
  const body = variant === 'booking' ? await detail(+tab) : await pages[cur]();
  return '<div class="wrap dash"><aside class="dnav"><div class="dme">' + avatar({ display_name: name(), hue: me.companion?.hue ?? 150 }, 'lg') + '<div><b>' + esc(name()) + '</b><small class="mut">' + (me.companion ? '陪診師・' + ({ pending: '審核中', approved: '已上架', rejected: '未通過', paused: '暫停接單' })[me.companion.status] : '會員') + '</small></div></div>'
    + N.map(([k, l, i]) => '<a href="#/dashboard/' + k + '"' + (k === cur ? ' class="on"' : '') + '>' + icon(i) + l + '</a>').join('')
    + '<a class="btn primary block" href="#/companions">＋ 預約陪診</a>'
    + '<button class="linkbtn" data-act="logout">登出</button></aside><div class="dmain">' + body + '</div></div>';
}

// ---------- 資料 ----------
async function myBookings(role) {
  const col = role === 'companion' ? 'companion_id' : 'family_id';
  const { data, error } = await sb.from('bookings')
    .select('*, companions(display_name, department, school_year, hue), patients(name, birth_year, mobility, notes)')
    .eq(col, me.user.id).order('visit_date', { ascending: true });
  if (error) throw error;
  return data;
}

function row(b, role) {
  const d = parse(b.visit_date);
  const who = role === 'companion' ? '就診人 ' + esc(b.patients?.name || '—') : '陪診師 ' + esc(b.companions?.display_name || '—');
  return '<a class="brow" href="#/booking/' + b.id + '"><div class="bdate"><b>' + (d.getMonth() + 1) + '/' + d.getDate() + '</b><small>' + SLOTS[b.slot].label + '</small></div>'
    + (b.companions ? avatar(b.companions, 'sm') : '')
    + '<div class="bmid"><b>' + esc(b.hospital) + '・' + esc(b.department) + '</b><small class="mut">' + PACKAGES[b.package].name + '・' + who + '</small></div>'
    + statusChip(b.status) + '<span class="amt">' + nt(total(b)) + '</span></a>';
}

// ---------- 總覽 ----------
async function overview() {
  const all = await myBookings('family');
  const up = all.filter(b => ACTIVE.includes(b.status) && b.visit_date >= today());
  const toRate = all.filter(b => b.status === 'reported');
  const next = up[0];
  let compBox = '';
  if (me.companion) {
    const inc = await myBookings('companion');
    const pend = inc.filter(b => b.status === 'pending').length;
    const todo = inc.filter(b => b.status === 'accepted' && b.visit_date <= today()).length;
    compBox = '<div class="notice">' + icon('inbox') + '<span>' + (me.companion.status === 'approved'
      ? '<b>陪診師：</b>' + pend + ' 筆新預約待確認' + (todo ? '・' + todo + ' 筆需要填寫看診紀錄' : '')
      : me.companion.status === 'pending' ? '<b>你的陪診師申請審核中</b>，通過後會公開在列表上。' : '你的陪診師檔案目前未公開。') + '</span><a class="btn primary sm" href="#/dashboard/requests">接單管理</a></div>';
  }
  const days = next ? Math.round((parse(next.visit_date) - parse(today())) / 864e5) : 0;
  return '<h1 class="pagetitle">你好，' + esc(name()) + '</h1>' + compBox
    + '<div class="tiles"><div class="tile"><small>即將到來</small><b>' + up.length + '</b></div><div class="tile"><small>待評價</small><b>' + toRate.length + '</b></div><div class="tile"><small>已完成</small><b>' + all.filter(b => b.status === 'done').length + '</b></div></div>'
    + (toRate.length ? '<div class="notice">' + icon('doc') + '<span><b>' + toRate.length + ' 份看診紀錄已送達</b>，請查看並留下評價。</span><a class="btn primary sm" href="#/booking/' + toRate[0].id + '">去查看</a></div>' : '')
    + '<section class="card"><div class="sec-head sm"><h2>下一次陪診</h2><a class="more" href="#/dashboard/bookings">全部預約 →</a></div>'
    + (next ? '<div class="nextcard"><div class="countdown"><b>' + (days <= 0 ? '今天' : days + ' 天後') + '</b><small>' + fdLong(next.visit_date) + '</small><small>' + slotText(next.slot) + '</small></div><div><p><b>' + esc(next.hospital) + '・' + esc(next.department) + '</b></p><p class="mut">' + PACKAGES[next.package].name + '・就診人 ' + esc(next.patients?.name || '') + '</p>'
      + '<div class="who">' + avatar(next.companions, 'sm') + '<span>' + esc(next.companions.display_name) + '</span>' + statusChip(next.status) + '</div>'
      + '<a class="btn ghost sm" href="#/booking/' + next.id + '">查看明細</a></div></div>'
      : '<div class="empty sm"><p>目前沒有預約</p><a class="btn primary sm" href="#/companions">找陪診師</a></div>')
    + '</section>';
}

// ---------- 我的預約（家屬） ----------
async function bookings() {
  const all = await myBookings('family');
  const T = { upcoming: ['即將到來', b => ACTIVE.includes(b.status)], rate: ['待評價', b => b.status === 'reported'], past: ['已完成', b => b.status === 'done'], closed: ['已取消／婉拒', b => ['cancelled', 'declined'].includes(b.status)] };
  const rows = all.filter(T[bkTab][1]);
  if (bkTab !== 'upcoming') rows.reverse();
  return '<h1 class="pagetitle">我的預約</h1><div class="tabs">' + Object.entries(T).map(([k, [l, f]]) => '<button data-act="bkTab" data-v="' + k + '"' + (k === bkTab ? ' class="on"' : '') + '>' + l + '<span>' + all.filter(f).length + '</span></button>').join('') + '</div>'
    + '<div class="card flush">' + (rows.length ? rows.map(b => row(b, 'family')).join('') : '<div class="empty sm"><p>這裡沒有預約</p></div>') + '</div>';
}

// ---------- 接單管理（陪診師） ----------
async function requests() {
  if (!me.companion) return '<p>你還不是陪診師。</p>';
  const all = await myBookings('companion');
  const T = { pending: ['待確認', b => b.status === 'pending'], upcoming: ['已確認', b => b.status === 'accepted'], reported: ['已送紀錄', b => ['reported', 'done'].includes(b.status)], closed: ['已取消／婉拒', b => ['cancelled', 'declined'].includes(b.status)] };
  const rows = all.filter(T[reqTab][1]);
  return '<h1 class="pagetitle">接單管理</h1><div class="tabs">' + Object.entries(T).map(([k, [l, f]]) => '<button data-act="reqTab" data-v="' + k + '"' + (k === reqTab ? ' class="on"' : '') + '>' + l + '<span>' + all.filter(f).length + '</span></button>').join('') + '</div>'
    + '<div class="card flush">' + (rows.length ? rows.map(b => row(b, 'companion')).join('') : '<div class="empty sm"><p>這裡沒有預約</p></div>') + '</div>';
}

// ---------- 就診人 ----------
async function patients() {
  const { data, error } = await sb.from('patients').select('*').eq('owner_id', me.user.id).order('created_at');
  if (error) throw error;
  return '<h1 class="pagetitle">就診人</h1><p class="mut">預約時會把就診人資料提供給你選的陪診師。只有你和你預約的陪診師看得到。</p>'
    + '<div class="card flush">' + (data.length ? data.map(p => '<div class="brow"><div class="bmid"><b>' + esc(p.name) + '</b><small class="mut">' + (p.birth_year ? '西元 ' + p.birth_year + ' 年生・' : '') + esc(p.mobility) + (p.notes ? '・' + esc(p.notes) : '') + '</small></div><button class="btn ghost sm" data-act="delPt" data-id="' + p.id + '">刪除</button></div>').join('') : '<div class="empty sm"><p>還沒有就診人</p></div>') + '</div>'
    + (addPt ? '<div class="card">' + patientForm() + '</div>' : '<button class="btn primary" data-act="togglePt">＋ 新增就診人</button>');
}

// ---------- 我的陪診師檔案 ----------
async function myprofile() {
  const c = me.companion;
  if (!c) return '<p>你還不是陪診師。<a class="linkbtn" href="#/become">申請成為陪診師</a></p>';
  const checks = (n, opts, sel) => '<div class="checks">' + opts.map(o => '<label><input type="checkbox" name="' + n + '" value="' + esc(o) + '"' + (sel.includes(o) ? ' checked' : '') + '>' + esc(o) + '</label>').join('') + '</div>';
  const st = { pending: '審核中：通過後才會公開。你可以先把檔案填完整。', approved: '已上架：家屬可以在列表看到你並預約。', rejected: '未通過審核，請聯絡平台了解原因。', paused: '暫停接單中：不會出現在列表，已有的預約不受影響。' }[c.status];
  return '<h1 class="pagetitle">我的陪診師檔案</h1><div class="notice">' + icon('shield') + '<span>' + st + '</span>'
    + (c.status === 'approved' ? '<button class="btn ghost sm" data-act="pause" data-v="paused">暫停接單</button>' : c.status === 'paused' ? '<button class="btn primary sm" data-act="pause" data-v="approved">恢復接單</button>' : '')
    + '<a class="btn ghost sm" href="#/c/' + c.id + '">預覽公開頁面</a></div>'
    + '<form class="card applyform" data-submit="saveComp">' + companionFields(c, checks) + '<span class="fl">每週可接的時段</span>' + slotGrid(c)
    + '<button class="btn primary lg" type="submit">儲存</button></form>';
}

export function slotGrid(c) {
  return '<div class="slotgrid"><span></span>' + [1, 2, 3, 4, 5, 6, 0].map(d => '<b>週' + W[d] + '</b>').join('')
    + Object.entries(SLOTS).map(([s, info]) => '<span>' + info.label + '</span>' + [1, 2, 3, 4, 5, 6, 0].map(d => '<label><input type="checkbox" name="slot" value="' + d + ':' + s + '"' + ((c.slots?.[d] || []).includes(s) ? ' checked' : '') + '></label>').join('')).join('') + '</div>';
}

export function companionFields(c, checks) {
  return '<div class="fgrid2"><label class="fl">公開顯示名稱<input name="display_name" required maxlength="20" value="' + esc(c.display_name || '') + '"></label>'
    + '<label class="fl">時薪（NT$' + RATE_MIN + '–' + RATE_MAX + '）<input name="rate" type="number" required min="' + RATE_MIN + '" max="' + RATE_MAX + '" step="50" value="' + (c.rate || 850) + '"></label>'
    + '<label class="fl">學校<input name="school" required maxlength="40" value="' + esc(c.school || '') + '" placeholder="臺北醫學大學"></label>'
    + '<label class="fl">科系<input name="department" required maxlength="30" value="' + esc(c.department || '') + '" placeholder="醫學系"></label>'
    + '<label class="fl">年級<input name="school_year" maxlength="10" value="' + esc(c.school_year || '') + '" placeholder="四年級"></label>'
    + '<label class="fl">特色標籤（用頓號分隔）<input name="tags" maxlength="80" value="' + esc((c.tags || []).join('、')) + '" placeholder="有耐心、紀錄詳細"></label></div>'
    + '<label class="fl">一句話介紹<input name="headline" required maxlength="60" value="' + esc(c.headline || '') + '"></label>'
    + '<label class="fl">自我介紹<textarea name="bio" required rows="4" maxlength="800">' + esc(c.bio || '') + '</textarea></label>'
    + '<span class="fl">語言</span>' + checks('languages', LANGS, c.languages || [])
    + '<span class="fl">擅長科別</span>' + checks('specialties', DEPTS, c.specialties || [])
    + '<span class="fl">可服務醫院</span>' + checks('hospitals', HOSPITALS, c.hospitals || []);
}

export function readCompanionForm(form) {
  const f = new FormData(form);
  const slots = {};
  for (const v of f.getAll('slot')) { const [d, s] = v.split(':'); (slots[d] ||= []).push(s); }
  return {
    display_name: f.get('display_name').trim(), rate: +f.get('rate'), school: f.get('school').trim(),
    department: f.get('department').trim(), school_year: (f.get('school_year') || '').trim(), tags: list(f.get('tags')).slice(0, 6),
    headline: f.get('headline').trim(), bio: f.get('bio').trim(),
    languages: f.getAll('languages'), specialties: f.getAll('specialties'), hospitals: f.getAll('hospitals'),
    ...(f.has('slot') || form.querySelector('[name=slot]') ? { slots } : {}),
  };
}

// ---------- 帳戶設定 ----------
async function settings() {
  const p = me.profile || {};
  return '<h1 class="pagetitle">帳戶設定</h1>'
    + '<form class="card applyform" data-submit="saveProfile"><h2>基本資料</h2><div class="fgrid2">'
    + '<label class="fl">姓名<input name="full_name" required maxlength="40" value="' + esc(p.full_name || '') + '"></label>'
    + '<label class="fl">手機<input name="phone" type="tel" maxlength="20" value="' + esc(p.phone || '') + '"></label>'
    + '<label class="fl">Email<input value="' + esc(me.user.email) + '" disabled></label></div>'
    + '<button class="btn primary" type="submit">儲存</button></form>'
    + '<form class="card applyform" data-submit="changePw"><h2>變更密碼</h2><label class="fl">新密碼（至少 8 個字元）<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn ghost" type="submit">更新密碼</button></form>'
    + '<div class="card"><h2>刪除帳號</h2><p class="mut">刪除後，你的帳號、就診人、預約與看診紀錄都會永久刪除，無法復原。</p><button class="btn danger" data-act="deleteAccount">永久刪除我的帳號</button></div>';
}

// ---------- 單筆預約明細 ----------
async function detail(id) {
  const { data: b, error } = await sb.from('bookings')
    .select('*, companions(id, display_name, department, school_year, school, hue), patients(name, birth_year, mobility, notes), visit_records(*), reviews(*)')
    .eq('id', id).maybeSingle();
  if (error) throw error;
  if (!b) return '<div class="empty"><b>找不到這筆預約</b><a class="btn ghost" href="#/dashboard/bookings">回到我的預約</a></div>';
  const isComp = b.companion_id === me.user.id, isFam = b.family_id === me.user.id;
  const rec = Array.isArray(b.visit_records) ? b.visit_records[0] : b.visit_records;
  const rv = Array.isArray(b.reviews) ? b.reviews[0] : b.reviews;
  const c = b.companions, p = b.patients || {};
  const steps = [['pending', '送出預約'], ['accepted', '陪診師確認'], ['reported', '紀錄送達'], ['done', '評價完成']];
  const order = { pending: 0, accepted: 1, reported: 2, done: 3 };
  const closed = ['cancelled', 'declined'].includes(b.status);

  let actionsBox = '';
  if (isComp && b.status === 'pending') actionsBox = '<div class="two"><button class="btn primary" data-act="setStatus" data-id="' + b.id + '" data-v="accepted">接受預約</button><button class="btn ghost" data-act="setStatus" data-id="' + b.id + '" data-v="declined" data-confirm="確定要婉拒這筆預約嗎？">婉拒</button></div>';
  else if (isComp && b.status === 'accepted') actionsBox = '<div class="two"><button class="btn primary" data-act="editRec">填寫看診紀錄</button><button class="btn ghost" data-act="setStatus" data-id="' + b.id + '" data-v="cancelled" data-confirm="確定要取消這筆已確認的預約嗎？家屬會看到預約已取消。">取消預約</button></div>';
  else if (isFam && ACTIVE.includes(b.status)) actionsBox = '<button class="btn danger" data-act="setStatus" data-id="' + b.id + '" data-v="cancelled" data-confirm="確定要取消這筆預約嗎？">取消預約</button>';

  const recForm = isComp && (editRecord || (b.status === 'reported' && !rec)) && ['accepted', 'reported'].includes(b.status)
    ? '<form class="card record applyform" data-submit="saveRecord" data-id="' + b.id + '"><h2>看診紀錄</h2><p class="mut small">只轉述醫師說明，不加入自己的醫療判斷。送出後家屬會立刻看到。</p>'
      + RECORD_FIELDS.map(([k, l]) => '<label class="fl">' + l + '<textarea name="' + k + '" rows="2" maxlength="1000">' + esc(rec?.[k] || '') + '</textarea></label>').join('')
      + '<button class="btn primary lg" type="submit">送出看診紀錄</button></form>'
    : '';

  const recView = rec && !recForm ? '<section class="card record"><div class="sec-head sm"><h2>看診紀錄</h2>' + (isComp && b.status === 'reported' ? '<button class="btn ghost sm" data-act="editRec">修改</button>' : '') + '</div><dl class="kv">'
    + RECORD_FIELDS.filter(([k]) => rec[k]).map(([k, l]) => '<div><dt>' + l + '</dt><dd>' + esc(rec[k]) + '</dd></div>').join('') + '</dl><p class="mut small">陪診師轉述醫師說明，不代表醫療建議；如有疑問請以醫師為準。</p></section>' : '';

  const reviewBox = rv ? '<section class="card"><h2>評價</h2>' + stars(rv.rating) + (rv.body ? '<p>' + esc(rv.body) + '</p>' : '') + '</section>'
    : isFam && b.status === 'reported' ? '<form class="card applyform" data-submit="saveReview" data-id="' + b.id + '" data-cid="' + b.companion_id + '"><h2>評價這次陪診</h2><div class="starpick">' + [1, 2, 3, 4, 5].map(n => '<button type="button" data-act="star" data-v="' + n + '"' + (n <= starPick ? ' class="on"' : '') + '>★</button>').join('') + '</div><label class="fl">想對陪診師說的話（會公開顯示在陪診師頁面，不會顯示你的名字）<textarea name="body" rows="3" maxlength="500"></textarea></label><button class="btn primary" type="submit"' + (starPick ? '' : ' disabled') + '>送出評價</button></form>' : '';

  return '<div class="crumbs"><a href="#/dashboard/' + (isComp ? 'requests' : 'bookings') + '">' + (isComp ? '接單管理' : '我的預約') + '</a> › 預約 #' + b.id + '</div>'
    + '<div class="sec-head"><h1 class="pagetitle">' + esc(b.hospital) + '・' + esc(b.department) + '</h1>' + statusChip(b.status) + '</div>'
    + (closed ? '' : '<ol class="stepper">' + steps.map(([k, l]) => '<li class="' + (order[b.status] >= order[k] ? 'on' : '') + '">' + l + '</li>').join('') + '</ol>')
    + '<div class="dgrid"><section class="card"><h2>預約內容</h2><dl class="kv">'
    + '<div><dt>時間</dt><dd>' + fdLong(b.visit_date) + ' ' + slotText(b.slot) + '</dd></div>'
    + '<div><dt>方案</dt><dd>' + PACKAGES[b.package].name + '</dd></div>'
    + '<div><dt>預估費用</dt><dd>' + nt(total(b)) + '（' + nt(b.rate) + ' × ' + b.hours + ' 小時）</dd></div>'
    + '<div><dt>就診人</dt><dd>' + esc(p.name || '—') + (p.birth_year ? '（' + (new Date().getFullYear() - p.birth_year) + ' 歲）' : '') + (p.mobility ? '・' + esc(p.mobility) : '') + '</dd></div>'
    + (p.notes ? '<div><dt>注意事項</dt><dd>' + esc(p.notes) + '</dd></div>' : '')
    + (b.note ? '<div><dt>想問醫師</dt><dd>' + esc(b.note) + '</dd></div>' : '')
    + (isComp && ['accepted', 'reported'].includes(b.status) ? '<div><dt>家屬電話</dt><dd>' + esc(b.contact_phone) + '</dd></div>' : '')
    + '</dl>' + actionsBox + '</section>'
    + '<section class="card"><h2>' + (isComp ? '你的預約' : '陪診師') + '</h2><div class="sum-who">' + avatar(c) + '<div><b>' + esc(c.display_name) + '</b><small class="mut">' + esc(c.school) + '・' + esc(c.department) + ' ' + esc(c.school_year) + '</small></div></div>'
    + (isFam && b.status === 'pending' ? '<p class="mut small">等待陪診師確認中，確認後狀態會更新。</p>' : '')
    + (isFam && b.status === 'accepted' ? '<p class="mut small">陪診師會在看診前 15 分鐘到醫院一樓大廳等候，當天會打電話聯絡你。</p>' : '')
    + (b.status === 'declined' ? '<p class="mut small">陪診師這個時段無法服務，請改約其他時段或陪診師。</p>' : '')
    + '<a class="btn ghost sm" href="#/c/' + c.id + '">查看陪診師頁面</a></section></div>'
    + recForm + recView + reviewBox;
}

export const actions = {
  bkTab: d => { bkTab = d.v; },
  reqTab: d => { reqTab = d.v; },
  togglePt: () => { addPt = !addPt; },
  savePt: async () => { const p = await savePatient(); if (!p) return false; addPt = false; toast('已新增就診人'); },
  delPt: async d => {
    if (!confirm('確定要刪除這位就診人嗎？相關的預約紀錄也會一併刪除。')) return false;
    const { error } = await sb.from('patients').delete().eq('id', d.id);
    if (error) throw error;
    toast('已刪除');
  },
  setStatus: async d => {
    if (d.confirm && !confirm(d.confirm)) return false;
    const { error } = await sb.rpc('set_booking_status', { p_booking: +d.id, p_status: d.v });
    if (error) throw error;
    clearStats();
    toast({ accepted: '已接受預約', declined: '已婉拒', cancelled: '預約已取消' }[d.v]);
  },
  editRec: () => { editRecord = true; },
  saveRecord: async (d, form) => {
    const f = Object.fromEntries(new FormData(form));
    if (!f.doctor_summary?.trim()) { toast('請至少填寫「醫師主要判斷」'); return false; }
    const { error } = await sb.rpc('save_visit_record', { p_booking: +d.id, p: f });
    if (error) throw error;
    editRecord = false;
    toast('看診紀錄已送出');
  },
  star: d => { starPick = +d.v; },
  saveReview: async (d, form) => {
    if (!starPick) return false;
    const { error } = await sb.from('reviews').insert({ booking_id: +d.id, companion_id: d.cid, rating: starPick, body: new FormData(form).get('body').trim() });
    if (error) throw error;
    starPick = 0; clearStats();
    toast('謝謝你的評價');
  },
  saveProfile: async (d, form) => {
    const f = new FormData(form);
    const { error } = await sb.from('profiles').update({ full_name: f.get('full_name').trim(), phone: f.get('phone').trim() }).eq('id', me.user.id);
    if (error) throw error;
    await loadMe();
    toast('已儲存');
  },
  changePw: async (d, form) => {
    const { error } = await sb.auth.updateUser({ password: new FormData(form).get('password') });
    if (error) throw error;
    form.reset();
    toast('密碼已更新');
    return false;
  },
  deleteAccount: async () => {
    if (!confirm('確定要永久刪除帳號嗎？所有資料都會刪除，無法復原。')) return false;
    if (prompt('請輸入「刪除」兩個字確認') !== '刪除') return false;
    const { error } = await sb.rpc('delete_my_account');
    if (error) throw error;
    await sb.auth.signOut();
    await loadMe();
    toast('帳號已刪除');
    go('');
    return false;
  },
  saveComp: async (d, form) => {
    const v = readCompanionForm(form);
    const { error } = await sb.from('companions').update(v).eq('id', me.user.id);
    if (error) throw error;
    await loadMe(); clearStats();
    toast('已儲存');
  },
  pause: async d => {
    const { error } = await sb.from('companions').update({ status: d.v }).eq('id', me.user.id);
    if (error) throw error;
    await loadMe(); clearStats();
    toast(d.v === 'paused' ? '已暫停接單' : '已恢復接單');
  },
};
