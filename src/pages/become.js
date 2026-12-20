// 成為陪診師：招募說明＋申請表（需要先登入）
import { icon } from '../ui.js';
import { sb, me, loadMe } from '../db.js';
import { companionFields, readCompanionForm, slotGrid } from './dashboard.js';
import { hueOf } from '../ui.js';
import { toast } from '../main.js';

export function render() {
  const intro = '<section class="hero alt"><div class="wrap hero-grid"><div><p class="eyebrow">招募醫學院學生</p><h1>用你的專業，<br>陪長輩看診。</h1><p class="lead">時間自己排、時薪自己定。每次陪診都是真實的臨床觀察，也是一份有意義的打工。</p><a class="btn primary lg" href="#/become" data-act="jump" data-to="apply">立即申請</a></div></div></section>'
    + '<section class="sec wrap"><div class="sec-head"><h2>為什麼加入 CareBridge</h2></div><div class="grid4">'
    + [['clock', '時間彈性', '只在你設定的時段接單，配合課表與考試'], ['wallet', '時薪自己定', '在平台範圍內自訂時薪'], ['cap', '真實臨床經驗', '跟著長輩走過掛號、候診、檢查、領藥全流程'], ['shield', '可隨時暫停', '考試期間可以暫停接單，不影響評價']]
      .map(([i, t, s]) => '<div class="feat">' + icon(i, 'lg') + '<b>' + t + '</b><p class="mut">' + s + '</p></div>').join('')
    + '</div></section>'
    + '<section class="sec band"><div class="wrap"><div class="sec-head"><h2>加入流程</h2></div><div class="steps">'
    + [['註冊會員', '用常用的 Email 註冊並完成驗證'], ['填寫申請', '填寫學校信箱、科系與陪診師檔案'], ['身分審核', '平台人工核對學校信箱與學生證'], ['上架接單', '審核通過後公開在列表，開始接受預約']]
      .map(([t, s], n) => '<div class="step"><span class="num">' + (n + 1) + '</span><b>' + t + '</b><p class="mut">' + s + '</p></div>').join('')
    + '</div></div></section>'
    + '<section class="sec wrap narrow"><div class="sec-head"><h2>資格與守則</h2></div><div class="grid2">'
    + '<div class="card"><h3>申請資格</h3><ul class="ticks"><li>醫學、護理、藥學、物治、職治、營養等醫學相關科系在學生</li><li>年滿 20 歲</li><li>能以國語溝通（會台語、客語、英語加分）</li><li>每週至少能排 1 個時段</li></ul></div>'
    + '<div class="card"><h3>行為守則</h3><ul class="ticks no"><li>不提供醫療判斷或建議，只轉述醫師說明</li><li>不代簽重大醫療同意書</li><li>不做換藥、抽痰等侵入性照護</li><li>妥善保護就診人個資，不外流、不截圖分享</li></ul></div></div></section>';

  let box;
  if (!me.user) box = '<h2>申請成為陪診師</h2><p class="mut">請先註冊或登入會員，再回到這裡填寫申請。</p><div class="two"><a class="btn primary" href="#/signup?next=become">註冊會員</a><a class="btn ghost" href="#/login?next=become">登入</a></div>';
  else if (me.companion) box = '<div class="done-msg">' + icon('check', 'lg') + '<h2>' + ({ pending: '申請審核中', approved: '你已經是陪診師了', rejected: '申請未通過', paused: '你目前暫停接單' })[me.companion.status] + '</h2><p class="mut">' + (me.companion.status === 'pending' ? '我們會核對你的學校信箱與學生證，審核結果會以 Email 通知。' : '') + '</p><a class="btn primary" href="#/dashboard/myprofile">前往我的陪診師檔案</a></div>';
  else box = '<h2>申請成為陪診師</h2><form class="applyform" data-submit="apply">'
    + '<h3>審核用資料（不公開）</h3><div class="fgrid2">'
    + '<label class="fl">學校信箱<input required type="email" name="school_email" placeholder="b10xxxxxx@xxx.edu.tw"></label>'
    + '<label class="fl">手機<input required type="tel" name="phone" value="' + (me.profile?.phone || '') + '"></label></div>'
    + '<label class="fl">學號（審核用）<input name="student_id_note" maxlength="30"></label>'
    + '<label class="fl">為什麼想陪長輩看診？有沒有相關經驗？<textarea name="motivation" rows="3" maxlength="800"></textarea></label>'
    + '<p class="mut small">審核時平台會另外以 Email 請你提供學生證照片，請勿在這裡上傳證件。</p>'
    + '<h3>陪診師檔案（審核通過後公開）</h3>'
    + companionFields({}, (n, opts, sel) => '<div class="checks">' + opts.map(o => '<label><input type="checkbox" name="' + n + '" value="' + o + '"' + (sel.includes(o) ? ' checked' : '') + '>' + o + '</label>').join('') + '</div>')
    + '<span class="fl">每週可接的時段</span>' + slotGrid({})
    + '<label class="agree"><input type="checkbox" required><span>我確認以上資料屬實，並同意遵守陪診師行為守則與<a href="#/terms" target="_blank">服務條款</a>。</span></label>'
    + '<button class="btn primary lg" type="submit">送出申請</button></form>';
  return intro + '<section class="sec wrap narrow" id="apply"><div class="card">' + box + '</div></section>';
}

export const actions = {
  apply: async (d, form) => {
    const f = new FormData(form);
    const v = readCompanionForm(form);
    const { error: e2 } = await sb.from('companions').insert({ id: me.user.id, ...v, hue: hueOf(me.user.id) });
    if (e2) throw e2;
    const { error: e1 } = await sb.from('companion_applications').upsert({
      id: me.user.id, school_email: f.get('school_email').trim(), phone: f.get('phone').trim(),
      student_id_note: f.get('student_id_note').trim(), motivation: f.get('motivation').trim(),
    });
    if (e1) throw e1;
    await loadMe();
    toast('申請已送出');
    document.getElementById('apply')?.scrollIntoView();
  },
};
