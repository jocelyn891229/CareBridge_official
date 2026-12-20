// 首頁：搜尋、信任感、服務方案、陪診師、流程、FAQ（不放任何假人物、假評價或假數字）
import { HOSPITALS, DEPTS, PACKAGES, NOT_INCLUDED, SLOTS, RATE_MIN } from '../config.js';
import { icon, avatar, ratingLine, nt, esc, today } from '../ui.js';
import { approvedCompanions } from '../api.js';
import { go } from '../main.js';

export async function render() {
  let comps = [];
  try { comps = await approvedCompanions(); } catch { comps = []; }
  const featured = comps.sort((a, b) => (b.rating - a.rating) || (b.done - a.done)).slice(0, 4);
  const minRate = comps.length ? Math.min(...comps.map(c => c.rate)) : RATE_MIN;
  return ''
    + '<section class="hero"><div class="wrap hero-grid"><div>'
    + '<p class="eyebrow">CAREBRIDGE・醫學生陪診平台</p>'
    + '<h1>家人要看診，<em>卻抽不開身？</em></h1>'
    + '<p class="lead">CareBridge 由醫學相關背景的學生陪同家人就醫，協助家人順利完成看診，也讓無法到場的家屬清楚了解看診結果。</p>'
    + '<form class="searchbar" data-submit="homeSearch">'
    + '<label><span>醫院</span><select name="hosp"><option value="">全部醫院</option>' + HOSPITALS.map(h => '<option>' + h + '</option>').join('') + '</select></label>'
    + '<label><span>科別</span><select name="dept"><option value="">全部科別</option>' + DEPTS.map(h => '<option>' + h + '</option>').join('') + '</select></label>'
    + '<label><span>看診日期</span><input type="date" name="date" min="' + today() + '"></label>'
    + '<label><span>時段</span><select name="slot"><option value="">不限</option>' + Object.entries(SLOTS).map(([k, s]) => '<option value="' + k + '">' + s.label + '</option>').join('') + '</select></label>'
    + '<button class="btn primary lg" type="submit">' + icon('search') + '找陪診師</button></form>'
    + '<div class="hero-hosp"><small>服務醫院</small><div>' + HOSPITALS.slice(0, 6).map(h => '<span>' + h + '</span>').join('') + '</div></div>'
    + '</div><div class="hero-side"><div class="stack" aria-hidden="true">'
    + '<div class="gcard g-book"><small class="mut">預約確認</small><b>北醫附醫・心臟內科</b><span>週四 上午診 09:00・3 小時陪診</span><em class="chip jade">陪診師已確認</em></div>'
    + '<div class="gcard g-rec"><b>看診紀錄</b><small class="mut">每次陪診後當天送達</small><dl><dt>醫師判斷</dt><dd>醫師對這次看診的說明</dd><dt>用藥調整</dt><dd>哪些藥要加、減或改時間</dd><dt>下次回診</dt><dd>日期、時段與回診前準備</dd></dl></div>'
    + '<div class="gcard g-note"><small class="mut">陪診師</small><b>提前 15 分鐘到醫院大廳</b></div></div>'
    + '</div></div></section>'

    + '<section class="trustbar"><div class="wrap trust4">'
    + [['cap', '醫學生實名審核', '學校信箱與學生證人工核對'], ['shield', '平台審核才上架', '通過審核的陪診師才會公開'], ['doc', '標準化看診紀錄', '醫囑、用藥、回診一次看懂'], ['lock', '個資保護', '你的資料只有你和負責的陪診師看得到']]
      .map(([i, t, s]) => '<div>' + icon(i, 'lg') + '<b>' + t + '</b><small>' + s + '</small></div>').join('')
    + '</div></section>'

    + (featured.length
      ? '<section class="sec wrap" id="featured"><div class="sec-head"><h2>陪診師</h2><a class="more" href="#/companions">查看全部 ' + comps.length + ' 位 →</a></div><div class="grid4">' + featured.map(miniCard).join('') + '</div></section>'
      : '<section class="sec wrap" id="featured"><div class="empty"><b>陪診師陸續加入中</b><p>第一批陪診師正在審核中，開放預約時就會在這裡出現。</p><div class="two center-row"><a class="btn ghost" href="#/signup">先註冊會員</a><a class="btn primary" href="#/become">我是醫學生，想成為陪診師</a></div></div></section>')

    + '<section class="sec band" id="services"><div class="wrap"><div class="sec-head"><h2>服務方案</h2><p class="mut">依陪診師自訂時薪 × 時數計價。</p></div><div class="grid5">'
    + Object.entries(PACKAGES).map(([k, p]) => '<div class="pkg-card' + (p.hot ? ' hot' : '') + '">' + (p.hot ? '<span class="ribbon">最多人選</span>' : '') + '<h3>' + p.name + '</h3><p class="mut">' + p.desc + '</p><p class="price">' + nt(minRate * p.hours) + '<small> 起</small></p><ul class="ticks">' + p.inc.map(x => '<li>' + x + '</li>').join('') + '</ul><a class="btn ' + (p.hot ? 'primary' : 'ghost') + ' block" href="#/companions?pkg=' + k + '">找陪診師</a></div>').join('')
    + '</div><p class="notinc"><b>不包含：</b>' + NOT_INCLUDED.join('、') + '。</p></div></section>'

    + '<section class="sec wrap" id="how"><div class="sec-head"><h2>如何運作</h2></div><div class="steps">'
    + [['search', '挑選陪診師', '依醫院、科別、語言、時段篩選，看介紹與評價'], ['cal', '送出預約', '選好時段與方案，陪診師確認後通知你'], ['users', '醫院大廳會合', '陪診師提前 15 分鐘到，全程陪同到領完藥'], ['doc', '當天收到紀錄', '醫囑、用藥、回診日期整理好，登入就能看']]
      .map(([i, t, s], n) => '<div class="step"><span class="num">' + (n + 1) + '</span>' + icon(i, 'lg') + '<b>' + t + '</b><p class="mut">' + s + '</p></div>').join('')
    + '</div></section>'

    + '<section class="sec wrap narrow" id="faq"><div class="sec-head"><h2>常見問題</h2></div><div class="faq">'
    + [['有接送嗎？', '沒有。陪診師會在醫院一樓大廳與長輩會合，全程陪同到領完藥。'], ['陪診師是誰？', '醫學院在學生，包含醫學、護理、藥學、物治、營養等科系。經學校信箱與學生證人工審核通過，才會公開接受預約。'], ['陪診師會給醫療建議嗎？', '不會。陪診師只轉述醫師說明、協助記錄，不做醫療判斷。'], ['可以取消嗎？', '陪診師確認前、確認後都可以在會員中心取消預約。'], ['我的資料安全嗎？', '就診人資料只有你自己和你預約的陪診師看得到，詳細請見隱私權政策。你也可以隨時在帳戶設定刪除帳號。']].map(([q, a]) => '<details><summary>' + q + '</summary><p>' + a + '</p></details>').join('')
    + '</div></section>'

    + '<section class="cta"><div class="wrap cta-grid"><div><h2>你是醫學院學生嗎？</h2><p>用你的專業陪長輩看診，時間彈性、時薪自己定。</p></div><a class="btn light lg" href="#/become">成為陪診師</a></div></section>';
}

export function miniCard(c) {
  return '<a class="mini" href="#/c/' + c.id + '">' + avatar(c, 'lg') + '<b>' + esc(c.display_name) + ' <span class="vf">' + icon('check', 'xs') + '已審核</span></b><small class="mut">' + esc(c.school) + '・' + esc(c.department) + ' ' + esc(c.school_year) + '</small>' + ratingLine(c) + '<p class="hl">' + esc(c.headline) + '</p><div class="tags">' + c.specialties.slice(0, 2).map(t => '<span>' + esc(t) + '</span>').join('') + '</div><span class="from">' + nt(c.rate) + '<small>／小時</small></span></a>';
}

export const actions = {
  homeSearch: (d, form) => {
    const f = new FormData(form);
    go('companions', { hosp: f.get('hosp'), dept: f.get('dept'), date: f.get('date'), slot: f.get('slot') });
    return false;
  },
};
