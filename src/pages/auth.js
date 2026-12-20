// 登入、註冊、忘記密碼、設定新密碼
import { sb, me, loadMe, configured } from '../db.js';
import { esc, icon } from '../ui.js';
import { go, parseHash, toast } from '../main.js';

const siteUrl = () => location.origin + location.pathname; // 驗證信連回網站首頁
let sent = null; // 註冊或忘記密碼後顯示「請收信」

const shell = (title, body, foot = '') => '<section class="sec wrap authwrap"><div class="card authcard"><h1>' + title + '</h1>' + body + '</div>' + (foot ? '<p class="center mut">' + foot + '</p>' : '') + '</section>';

export function render({ params: [mode], query: q }) {
  if (!configured) return shell('暫時無法使用', '<p class="mut">網站尚未完成資料庫設定。</p>');
  if (me.user && mode !== 'reset') { go(q.next || 'dashboard/overview'); return ''; }
  const next = q.next ? '<input type="hidden" name="next" value="' + esc(q.next) + '">' : '';
  const nextQ = q.next ? '?next=' + encodeURIComponent(q.next) : '';

  if (sent && sent.mode === mode) {
    return shell('請到信箱收信', '<div class="done-msg">' + icon('doc', 'lg') + '<p>我們已寄一封信到 <b>' + esc(sent.email) + '</b>。</p><p class="mut">' + (mode === 'signup' ? '請點信中的連結完成 Email 驗證，之後就可以登入。' : '請點信中的連結設定新密碼。') + '</p><p class="mut small">沒收到？請檢查垃圾郵件匣，或幾分鐘後再試一次。</p></div>', '<a class="linkbtn" href="#/login">回到登入</a>');
  }

  if (mode === 'login') return shell('登入 CareBridge',
    '<form class="authform" data-submit="login">' + next
    + '<label class="fl">Email<input name="email" type="email" required autocomplete="email"></label>'
    + '<label class="fl">密碼<input name="password" type="password" required autocomplete="current-password"></label>'
    + '<button class="btn primary block lg" type="submit">登入</button>'
    + '<a class="linkbtn" href="#/forgot">忘記密碼？</a></form>',
    '還沒有帳號？<a class="linkbtn" href="#/signup' + nextQ + '">免費註冊</a>');

  if (mode === 'signup') return shell('註冊會員',
    '<p class="mut">家屬和陪診師都用這個表單註冊。陪診師註冊後，再到「成為陪診師」送出申請。</p>'
    + '<form class="authform" data-submit="signup">' + next
    + '<label class="fl">姓名<input name="name" required maxlength="40" autocomplete="name"></label>'
    + '<label class="fl">Email<input name="email" type="email" required autocomplete="email"></label>'
    + '<label class="fl">密碼（至少 8 個字元）<input name="password" type="password" required minlength="8" autocomplete="new-password"></label>'
    + '<label class="agree"><input type="checkbox" name="consent" required><span>我已閱讀並同意 <a href="#/terms" target="_blank">服務條款</a> 與 <a href="#/privacy" target="_blank">隱私權政策</a>，同意 CareBridge 依隱私權政策蒐集、處理及利用我的個人資料。</span></label>'
    + '<button class="btn primary block lg" type="submit">註冊</button></form>',
    '已經有帳號？<a class="linkbtn" href="#/login' + nextQ + '">登入</a>');

  if (mode === 'forgot') return shell('忘記密碼',
    '<form class="authform" data-submit="forgot"><p class="mut">輸入註冊時的 Email，我們會寄送重設密碼的連結。</p>'
    + '<label class="fl">Email<input name="email" type="email" required autocomplete="email"></label>'
    + '<button class="btn primary block lg" type="submit">寄送重設連結</button></form>',
    '<a class="linkbtn" href="#/login">回到登入</a>');

  // reset：從信中連結回來後設定新密碼
  if (!me.user) return shell('連結已失效', '<p class="mut">重設密碼的連結已過期或已使用過，請重新申請。</p><a class="btn primary" href="#/forgot">重新寄送</a>');
  return shell('設定新密碼',
    '<form class="authform" data-submit="resetPw"><label class="fl">新密碼（至少 8 個字元）<input name="password" type="password" required minlength="8" autocomplete="new-password"></label>'
    + '<button class="btn primary block lg" type="submit">儲存新密碼</button></form>');
}

export const actions = {
  login: async (d, form) => {
    const f = new FormData(form);
    const { error } = await sb.auth.signInWithPassword({ email: f.get('email').trim(), password: f.get('password') });
    if (error) throw error;
    await loadMe();
    toast('登入成功');
    go(f.get('next') || 'dashboard/overview');
    return false;
  },
  signup: async (d, form) => {
    const f = new FormData(form);
    const email = f.get('email').trim();
    const { data, error } = await sb.auth.signUp({
      email, password: f.get('password'),
      options: { emailRedirectTo: siteUrl(), data: { full_name: f.get('name').trim(), privacy_consent: f.get('consent') === 'on' } },
    });
    if (error) throw error;
    if (data.session) { await loadMe(); toast('註冊成功'); go(f.get('next') || 'dashboard/overview'); return false; }
    sent = { mode: 'signup', email };
  },
  forgot: async (d, form) => {
    const email = new FormData(form).get('email').trim();
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: siteUrl() });
    if (error) throw error;
    sent = { mode: 'forgot', email };
  },
  resetPw: async (d, form) => {
    const { error } = await sb.auth.updateUser({ password: new FormData(form).get('password') });
    if (error) throw error;
    toast('密碼已更新');
    go('dashboard/overview');
    return false;
  },
};
