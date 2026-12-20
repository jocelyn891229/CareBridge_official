// 預約：選方案、日期時段、就診人、就診資訊 → 送出預約申請（目前不做線上付款）
import { PACKAGES, SLOTS, HOSPITALS, DEPTS } from '../config.js';
import { icon, avatar, ratingLine, nt, esc, addDays, iso, parse, W, fd, slotText } from '../ui.js';
import { companion, busy, isFree, clearStats } from '../api.js';
import { sb, me } from '../db.js';
import { go, toast } from '../main.js';

let draft = null, ctx = null;

async function myPatients() {
  const { data, error } = await sb.from('patients').select('*').eq('owner_id', me.user.id).order('created_at');
  if (error) throw error;
  return data;
}

export async function render({ params: [id], query: q }) {
  const qs = id + JSON.stringify(q);
  if (!ctx || ctx.qs !== qs) {
    const c = await companion(id);
    if (!c || c.status !== 'approved') return '<section class="wrap sec"><div class="empty"><b>這位陪診師目前無法預約</b><a class="btn ghost" href="#/companions">回到列表</a></div></section>';
    const [busySet, patients] = await Promise.all([busy(c.id, 30), myPatients()]);
    ctx = { qs, c, busySet, patients };
    draft = {
      pkg: PACKAGES[q.pkg] ? q.pkg : 'h3', date: q.date || '', slot: q.slot || '',
      pt: patients[0]?.id || '', hosp: c.hospitals[0] || HOSPITALS[0], dept: c.specialties[0] || DEPTS[0],
      note: '', phone: me.profile?.phone || '', agree: false, addPt: !patients.length,
    };
  }
  const { c, busySet, patients } = ctx, d = draft, P = PACKAGES[d.pkg], sum = c.rate * P.hours;
  if (me.user.id === c.id) return '<section class="wrap sec"><div class="empty"><b>不能預約自己喔</b><a class="btn ghost" href="#/dashboard/overview">回會員中心</a></div></section>';
  const days = [...Array(28)].map((_, i) => iso(addDays(new Date(), i + 1)));
  const freeOn = date => Object.keys(SLOTS).filter(s => isFree(c, date, s, busySet));
  if (d.date && d.slot && !freeOn(d.date).includes(d.slot)) d.slot = '';
  const hospOpts = [...new Set([...c.hospitals, ...HOSPITALS])];

  const form = '<form class="bk-main" data-submit="confirmBook">'
    + '<section class="card"><h2><span class="n">1</span>服務方案</h2><div class="plans">'
    + Object.entries(PACKAGES).map(([k, p]) => '<button type="button" class="plan' + (k === d.pkg ? ' on' : '') + '" data-act="bk" data-f="pkg" data-v="' + k + '"><b>' + p.name + '</b><small class="mut">' + p.desc + '</small><span>' + nt(c.rate * p.hours) + '</span></button>').join('')
    + '</div></section>'
    + '<section class="card"><h2><span class="n">2</span>日期與時段</h2><div class="datestrip">'
    + days.map(x => { const dt = parse(x), f = freeOn(x); return '<button type="button" class="dchip' + (x === d.date ? ' on' : '') + (f.length ? '' : ' none') + '" data-act="bk" data-f="date" data-v="' + x + '"' + (f.length ? '' : ' disabled') + '><small>週' + W[dt.getDay()] + '</small><b>' + (dt.getMonth() + 1) + '/' + dt.getDate() + '</b><i>' + (f.length ? f.length + ' 時段' : '無') + '</i></button>'; }).join('')
    + '</div>' + (d.date ? '<div class="slotrow">' + Object.entries(SLOTS).map(([k, s]) => { const ok = freeOn(d.date).includes(k); return '<button type="button" class="slotbtn' + (k === d.slot ? ' on' : '') + '" data-act="bk" data-f="slot" data-v="' + k + '"' + (ok ? '' : ' disabled') + '><b>' + s.label + '</b><small>' + s.time + (ok ? '' : '・不可約') + '</small></button>'; }).join('') + '</div>' : '<p class="mut small">先選日期，再選時段。</p>')
    + '</section>'
    + '<section class="card"><h2><span class="n">3</span>就診資訊</h2>'
    + '<div class="fgrid2"><label class="fl">醫院<select data-change="bkSel" data-f="hosp">' + hospOpts.map(h => '<option' + (h === d.hosp ? ' selected' : '') + '>' + esc(h) + '</option>').join('') + '</select></label>'
    + '<label class="fl">科別<select data-change="bkSel" data-f="dept">' + DEPTS.map(h => '<option' + (h === d.dept ? ' selected' : '') + '>' + h + '</option>').join('') + '</select></label></div>'
    + '<span class="fl">就診人</span><div class="ptlist">' + patients.map(p => '<button type="button" class="pt' + (p.id === d.pt ? ' on' : '') + '" data-act="bk" data-f="pt" data-v="' + p.id + '"><b>' + esc(p.name) + '</b><small class="mut">' + (p.birth_year ? (new Date().getFullYear() - p.birth_year) + ' 歲・' : '') + esc(p.mobility) + '</small></button>').join('')
    + '<button type="button" class="pt add" data-act="bk" data-f="addPt" data-v="1">＋ 新增就診人</button></div>'
    + (d.addPt ? patientForm() : '')
    + '<label class="fl">聯絡電話（陪診師當天聯絡用）<input data-change="bkSel" data-f="phone" type="tel" required placeholder="0912-345-678" value="' + esc(d.phone) + '"></label>'
    + '<label class="fl">想請陪診師幫忙問醫師的問題<textarea data-change="bkSel" data-f="note" rows="3" placeholder="例：最近晚上常咳嗽，藥需要調整嗎？">' + esc(d.note) + '</textarea></label>'
    + '<label class="agree"><input type="checkbox" data-change="bkAgree"' + (d.agree ? ' checked' : '') + '><span>我已閱讀<a href="#/terms" target="_blank">服務條款</a>：陪診師不接送、不提供醫療判斷，也不代簽重大醫療同意書；並同意將就診人資料提供給這位陪診師作為陪診使用。</span></label>'
    + '</section></form>';

  const ready = d.date && d.slot && d.pt && d.agree && d.phone.trim();
  const pt = patients.find(p => p.id === d.pt);
  const summary = '<aside class="bk-side"><div class="card sticky"><h3>預約摘要</h3>'
    + '<div class="sum-who">' + avatar(c) + '<div><b>' + esc(c.display_name) + '</b><small class="mut">' + esc(c.department) + ' ' + esc(c.school_year) + '</small>' + ratingLine(c) + '</div></div>'
    + '<dl class="kv"><div><dt>方案</dt><dd>' + P.name + '</dd></div><div><dt>時間</dt><dd>' + (d.date ? fd(d.date) + (d.slot ? ' ' + slotText(d.slot) : '') : '<span class="mut">尚未選擇</span>') + '</dd></div><div><dt>地點</dt><dd>' + esc(d.hosp) + '・' + esc(d.dept) + '</dd></div><div><dt>就診人</dt><dd>' + esc(pt?.name || '—') + '</dd></div></dl>'
    + '<div class="bill"><div><span>' + nt(c.rate) + ' × ' + P.hours + ' 小時</span><span>' + nt(sum) + '</span></div><div class="tot"><span>預估費用</span><span>' + nt(sum) + '</span></div></div>'
    + '<p class="mut small">目前不需線上付款，送出後不會扣款。付款方式會在陪診師確認後另行通知。</p>'
    + '<button class="btn primary block lg" data-act="confirmBook"' + (ready ? '' : ' disabled') + '>送出預約申請</button>'
    + (ready ? '' : '<p class="mut small center">請選擇日期、時段、就診人，填寫電話並勾選同意</p>')
    + '</div></aside>';

  return '<div class="wrap crumbs"><a href="#/companions">找陪診師</a> › <a href="#/c/' + c.id + '">' + esc(c.display_name) + '</a> › 預約</div>'
    + '<div class="wrap"><h1 class="pagetitle">預約陪診</h1></div><div class="wrap bk">' + form + summary + '</div>';
}

export function patientForm() {
  return '<div class="addpt"><div class="fgrid2"><label class="fl">姓名<input id="np-name" maxlength="40" placeholder="就診人姓名"></label>'
    + '<label class="fl">出生年（西元）<input id="np-year" type="number" min="1900" max="' + new Date().getFullYear() + '" placeholder="1945"></label>'
    + '<label class="fl">行動能力<select id="np-mob"><option>可自行行走</option><option>使用助行器</option><option>使用輪椅（可自行移位）</option></select></label></div>'
    + '<label class="fl">陪診師需要知道的注意事項（選填）<input id="np-notes" maxlength="300" placeholder="例：聽力較差，需要大聲說話"></label>'
    + '<p class="mut small">請只填陪診需要的資訊。需移位、如廁協助或臥床的長輩，目前請改找長照或照服員服務。</p>'
    + '<button type="button" class="btn primary sm" data-act="savePt">儲存就診人</button></div>';
}

export async function savePatient() {
  const v = id => document.getElementById(id)?.value.trim() || '';
  const name = v('np-name');
  if (!name) { toast('請填寫就診人姓名'); return null; }
  const { data, error } = await sb.from('patients').insert({
    name, birth_year: v('np-year') ? +v('np-year') : null, mobility: v('np-mob'), notes: v('np-notes'),
  }).select().single();
  if (error) throw error;
  return data;
}

export const actions = {
  bk: d => {
    if (d.f === 'addPt') draft.addPt = !draft.addPt;
    else draft[d.f] = d.v;
    if (d.f === 'date') draft.slot = '';
  },
  bkSel: (d, el) => { draft[d.f] = el.value; return d.f === 'hosp' || d.f === 'dept' ? undefined : false; },
  bkAgree: (d, el) => { draft.agree = el.checked; },
  savePt: async () => {
    const p = await savePatient();
    if (!p) return false;
    ctx.patients.push(p); draft.pt = p.id; draft.addPt = false;
    toast('已新增就診人');
  },
  confirmBook: async () => {
    const d = draft, c = ctx.c;
    if (!(d.date && d.slot && d.pt && d.agree && d.phone.trim())) return false;
    const { data, error } = await sb.from('bookings').insert({
      companion_id: c.id, patient_id: d.pt, package: d.pkg, hospital: d.hosp, department: d.dept,
      visit_date: d.date, slot: d.slot, note: d.note.trim(), contact_phone: d.phone.trim(),
    }).select('id').single();
    if (error) { ctx = null; throw error; }
    if (!me.profile?.phone) await sb.from('profiles').update({ phone: d.phone.trim() }).eq('id', me.user.id);
    ctx = null; draft = null; clearStats();
    toast('預約已送出，等待陪診師確認');
    go('booking/' + data.id);
    return false;
  },
};
