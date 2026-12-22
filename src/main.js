// CareBridge 正式網站：路由、外框、事件處理
import './site.css';
import { sb, configured, me, loadMe, isAdmin, errText } from './db.js';
import { icon, avatar, esc, loading, errorBox } from './ui.js';
import * as home from './pages/home.js';
import * as list from './pages/list.js';
import * as profile from './pages/profile.js';
import * as book from './pages/book.js';
import * as dashboard from './pages/dashboard.js';
import * as become from './pages/become.js';
import * as auth from './pages/auth.js';
import * as admin from './pages/admin.js';
import * as legal from './pages/legal.js';

// 網址用 # 路由（GitHub Pages 不支援伺服器端路由）
// #/                    首頁
// #/companions?...      找陪診師
// #/c/<id>              陪診師個人頁
// #/book/<id>           預約
// #/login #/signup #/forgot #/reset   登入、註冊、忘記密碼、設定新密碼
// #/dashboard/<tab>     會員中心
// #/booking/<id>        單筆預約明細
// #/become              成為陪診師
// #/admin/<tab>         管理後台（只有管理員）
// #/privacy #/terms     隱私權政策、服務條款
const ROUTES = [
  [/^$/, home],
  [/^companions$/, list],
  [/^c\/([\w-]+)$/, profile],
  [/^book\/([\w-]+)$/, book, null, true],
  [/^(login|signup|forgot|reset)$/, auth],
  [/^dashboard(?:\/(\w+))?$/, dashboard, null, true],
  [/^booking\/(\d+)$/, dashboard, 'booking', true],
  [/^become$/, become],
  [/^admin(?:\/(\w+))?$/, admin, null, true],
  [/^(privacy|terms)$/, legal],
];

export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { path, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}
export function go(path, query) {
  const qs = query ? new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v != null)).toString() : '';
  const next = '#/' + path + (qs ? '?' + qs : '');
  if (location.hash === next) render(); else location.hash = next;
}

let toastMsg = '', toastTimer;
export function toast(m) {
  toastMsg = m;
  const t = document.getElementById('toast');
  if (t) { t.textContent = m; t.classList.add('show'); }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastMsg = ''; document.getElementById('toast')?.classList.remove('show'); }, 3200);
}

function header(path) {
  const on = p => path.startsWith(p) ? ' class="on"' : '';
  const name = me.companion?.display_name || me.profile?.full_name || me.user?.email || '';
  const user = me.user
    ? '<a class="me" href="#/dashboard/overview" title="會員中心">' + avatar({ display_name: name, hue: me.companion?.hue ?? 150 }, 'sm') + '<span class="me-name">' + esc(name) + '</span></a>'
      + (isAdmin() ? '<a class="btn ghost sm" href="#/admin">管理後台</a>' : '')
    : '<a class="btn ghost sm" href="#/login">登入</a><a class="btn primary sm" href="#/signup">免費註冊</a>';
  const links = '<a href="#/companions"' + on('companions') + '>找陪診師</a><a href="#/#services">服務方案</a><a href="#/#how">如何運作</a><a href="#/become"' + on('become') + '>成為陪診師</a>';
  const mobileUser = me.user
    ? '<a href="#/dashboard/overview">會員中心</a>' + (isAdmin() ? '<a href="#/admin">管理後台</a>' : '') + '<button class="linkbtn" data-act="logout">登出</button>'
    : '<a class="btn ghost block" href="#/login">登入</a><a class="btn primary block" href="#/signup">免費註冊</a>';
  return '<header class="topbar"><div class="wrap"><a class="brand" href="#/">Care<span>Bridge</span></a>'
    + '<nav class="mainnav">' + links + '</nav>'
    + '<div class="userbox">' + user + '</div>'
    + '<button class="menubtn" data-act="menu" aria-label="選單" aria-expanded="false"><i></i><i></i><i></i></button></div>'
    + '<nav class="mobilenav">' + links + '<div class="mobileuser">' + mobileUser + '</div></nav></header>';
}

function footer() {
  return '<footer class="foot"><div class="wrap fgrid4">'
    + '<div><a class="brand" href="#/">Care<span>Bridge</span></a><p class="mut">讓醫學院學生陪爸媽看診。<br>看完診當天，收到一份看得懂的看診紀錄。</p></div>'
    + '<div><b>家屬</b><a href="#/companions">找陪診師</a><a href="#/#services">服務方案與價格</a><a href="#/#faq">常見問題</a><a href="#/dashboard/overview">會員中心</a></div>'
    + '<div><b>陪診師</b><a href="#/become">成為陪診師</a><a href="#/become">加入流程</a></div>'
    + '<div><b>關於</b><a href="#/privacy">隱私權政策</a><a href="#/terms">服務條款</a></div>'
    + '</div><div class="wrap legal">© ' + new Date().getFullYear() + ' CareBridge。陪診師只轉述醫師說明、協助記錄，不提供醫療判斷；如有緊急狀況請撥打 119。</div></footer>';
}

const setupBanner = () => configured ? '' : '<div class="setup-banner">網站尚未連上資料庫（缺少 Supabase 設定），註冊與預約功能暫時無法使用。</div>';

let lastPath = null, renderSeq = 0;
export async function render() {
  const seq = ++renderSeq;
  document.body.classList.remove('menu-open');
  const { path, query } = parseHash();
  let page = home, params = [], variant, needLogin = false;
  for (const [re, mod, v, login] of ROUTES) {
    const m = path.match(re);
    if (m) { page = mod; params = m.slice(1); variant = v; needLogin = !!login; break; }
  }
  const app = document.getElementById('app');
  const paint = body => {
    app.innerHTML = header(path) + setupBanner() + '<main id="main">' + body + '</main>' + footer()
      + '<div id="toast" class="toast' + (toastMsg ? ' show' : '') + '" role="status">' + esc(toastMsg) + '</div>';
  };
  if (needLogin && !me.user) {
    go('login', { next: location.hash.replace(/^#\//, '') });
    return;
  }
  if (path !== lastPath) paint(loading());
  let body;
  try { body = await page.render({ params, query, variant }); }
  catch (e) { console.error(e); body = errorBox(errText(e)); }
  if (seq !== renderSeq) return; // 已經換到別頁
  paint(body);
  if (path !== lastPath) {
    const anchor = location.hash.match(/^#\/#(\w+)/);
    if (anchor) document.getElementById(anchor[1])?.scrollIntoView();
    else window.scrollTo(0, 0);
  }
  lastPath = path;
  page.afterRender?.();
}

// 全站動作：各頁面的 actions 合併在一起
const ACTIONS = {
  ...home.actions, ...list.actions, ...profile.actions, ...book.actions, ...dashboard.actions,
  ...become.actions, ...auth.actions, ...admin.actions,
  menu: (d, el) => {
    const open = document.body.classList.toggle('menu-open');
    el.setAttribute('aria-expanded', open);
    return false;
  },
  logout: async () => { await sb.auth.signOut(); await loadMe(); toast('已登出'); go(''); return false; },
};

let busy = false;
async function run(f, el, e) {
  if (busy) return;
  busy = true;
  const btn = el.tagName === 'FORM' ? el.querySelector('[type=submit]') : el;
  if (btn) btn.disabled = true;
  try {
    const keep = await f(el.dataset, el, e);
    if (keep !== false) await render();
  } catch (err) {
    console.error(err);
    toast(errText(err));
  } finally {
    busy = false;
    if (btn && btn.isConnected) btn.disabled = false;
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const f = ACTIONS[el.dataset.act];
  if (!f) return;
  e.preventDefault();
  run(f, el, e);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]');
  const f = el && ACTIONS[el.dataset.change];
  if (f) run(f, el, e);
});
document.addEventListener('submit', e => {
  const el = e.target.closest('form[data-submit]');
  const f = el && ACTIONS[el.dataset.submit];
  if (!f) return;
  e.preventDefault();
  run(f, el, e);
});
window.addEventListener('hashchange', render);

async function start() {
  document.getElementById('app').innerHTML = loading();
  await loadMe();
  // Email 驗證／重設密碼連結回來時，網址會帶 ?code=，交換完 session 後清掉
  if (location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash);
  sb?.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') { location.hash = '#/reset'; return; }
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
      setTimeout(async () => { await loadMe(); render(); }, 0);
    }
  });
  render();
}
start();
