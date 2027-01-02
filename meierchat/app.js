import { api, setToken, getToken, compressImage, setUnauthorizedHandler } from './api.js';
import { asset, PATH_BASE, SOCKET_URL, SOCKET_PATH, SW_URL, SW_SCOPE } from './env.js';
import { t, setLanguage, getLanguage, LANGUAGES } from './i18n.js';

/* ------------------------------- 基础 ------------------------------- */

let authRedirecting = false;

// 登录失效（例如发版后数据重置）统一回到登录页，避免一直提示“请先登录”
setUnauthorizedHandler(() => {
  if (authRedirecting) return;
  authRedirecting = true;
  // 不删除本地 token：服务器短暂异常或发版时不要把人踢下线，只有主动退出才清除
  sheetCloser?.();
  resetChat();
  authScreen();
  toast('登录已失效，请重新登录');
  setTimeout(() => {
    authRedirecting = false;
  }, 1500);
});

const root = document.getElementById('app');
const toastEl = document.getElementById('toast');
const sheetRoot = document.getElementById('sheet');
const sheetBox = sheetRoot.querySelector('.sheet');
const lightbox = document.getElementById('lightbox');

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
});
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

const THEME_KEY = 'twoofus.theme';

function getTheme() {
  const value = localStorage.getItem(THEME_KEY);
  return value === 'light' || value === 'dark' ? value : '';
}

function applyTheme(value) {
  const next = value === 'light' || value === 'dark' ? value : '';
  if (next) {
    localStorage.setItem(THEME_KEY, next);
    document.documentElement.dataset.theme = next;
  } else {
    localStorage.removeItem(THEME_KEY);
    delete document.documentElement.dataset.theme;
  }
}

function themeLabel() {
  const value = getTheme();
  return value === 'light' ? t('themeLight') : value === 'dark' ? t('themeDark') : t('themeSystem');
}

applyTheme(getTheme());

/* 手机键盘弹起时把画布压到可视区域，输入框底部正好贴着键盘上沿 */
function bindKeyboardViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const apply = () => {
    const keyboard = window.innerHeight - vv.height - vv.offsetTop;
    document.documentElement.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
    document.documentElement.style.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`);
    document.body.classList.toggle('kb-open', keyboard > 90);
  };
  vv.addEventListener('resize', apply);
  vv.addEventListener('scroll', apply);
  apply();
}

bindKeyboardViewport();

const notifySupported = () => 'Notification' in window;
const notifyGranted = () => notifySupported() && Notification.permission === 'granted';

function notifyStateText() {
  if (!notifySupported()) return t('unsupported');
  if (Notification.permission === 'granted') return t('enabled');
  if (Notification.permission === 'denied') return t('disabled');
  return t('notEnabled');
}

function setBadge(n) {
  try {
    if (n > 0) navigator.setAppBadge?.(n);
    else navigator.clearAppBadge?.();
  } catch {
    /* 角标不受支持时忽略 */
  }}

async function enableNotifications() {
  if (!notifySupported()) {
    toast('当前浏览器不支持系统通知');
    return;
  }
  if (Notification.permission === 'granted') {
    setBadge(0);
    toast('通知已开启，桌面角标已清除');
    return;
  }
  if (Notification.permission === 'denied') {
    toast('通知被系统拒绝了，请到手机设置里打开');
    return;
  }
  let res = 'denied';
  try {
    res = await Notification.requestPermission();
  } catch {
    /* iOS 非桌面模式会直接抛错 */
  }
  if (res === 'granted') {
    toast('通知已开启');
    return;
  }
  toast(isStandalone() ? '没有获得通知权限' : '未开启，iPhone 需先添加到桌面');
}

function notifyIncoming(msg) {
  if (!document.hidden || !notifyGranted() || isMine(msg) || msg.type === 'action') return;
  const body =
    msg.type === 'image'
      ? t('imagePreview')
      : msg.type === 'voice'
        ? t('voicePreview')
        : msg.type === 'post'
          ? t('postPreview')
          : msg.type === 'file'
            ? `${t('filePreview')} ${msg.file?.name || ''}`
            : msg.body || msg.content || '';
  const friend = friendOf(msg.coupleId);
  navigator.serviceWorker?.ready
    .then((reg) =>
      reg.showNotification(friend?.user?.nickname || '新消息', {
        body,
        tag: 'twoofus-msg',
        renotify: true,
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
      }),
    )
    .catch(() => {});
  const unread = state.friends.reduce((sum, f) => sum + (f.unread || 0), 0);
  setBadge(Math.max(1, unread));
}

/* --------------------------- 空间实时提醒 --------------------------- */

let spaceNews = false;
let spacePushHandler = null;

function markSpaceNews(value) {
  spaceNews = !!value;
  root.querySelectorAll('[data-space]').forEach((el) => el.classList.toggle('has-dot', spaceNews));
}

function notifySpace(type, post, actor) {
  if (!document.hidden || !notifyGranted()) return;
  const last = post.comments?.[post.comments.length - 1];
  const body =
    type === 'like' ? '赞了你的动态' : type === 'comment' ? `评论了你：${last?.text || ''}` : '';
  if (!body) return;
  navigator.serviceWorker?.ready
    .then((reg) =>
      reg.showNotification(actor?.nickname || '空间', {
        body,
        tag: 'twoofus-space',
        renotify: true,
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
      }),
    )
    .catch(() => {});
}

/** 聊天页收到空间互动：留红点 + 前台轻提示 + 后台系统通知 */
function handleSpacePush(payload) {
  const post = payload?.post;
  if (!post) return;
  if (state.view === 'space') {
    spacePushHandler?.(payload);
    return;
  }
  if (payload.ownerId !== state.me?.id) return;
  const mine = post.authorId === state.me?.id;
  const fromPartner = payload.actor && payload.actor.id !== state.me?.id;
  if (!mine || !fromPartner || (payload.type !== 'like' && payload.type !== 'comment')) return;
  markSpaceNews(true);
  if (document.hidden) notifySpace(payload.type, post, payload.actor);
  else toast(payload.type === 'like' ? `${payload.actor.nickname} 赞了你的动态` : `${payload.actor.nickname} 评论了你的动态`);
}

/* 网关不支持 WebSocket 时，用轻量事件接口轮询兜底 */

let spaceEventTs = 0;

function notifySpaceEvent(ev) {
  if (!document.hidden || !notifyGranted()) return;
  const body = ev.type === 'like' ? '赞了你的动态' : `评论了你：${ev.text || ''}`;
  navigator.serviceWorker?.ready
    .then((reg) =>
      reg.showNotification(ev.actorName || '空间', {
        body,
        tag: 'twoofus-space',
        renotify: true,
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
      }),
    )
    .catch(() => {});
}

async function pollSpaceEvents() {
  if (!spaceEventTs) spaceEventTs = Date.now();
  if (state.socket?.connected) return;
  try {
    const res = await api.spaceEvents(spaceEventTs);
    if (res.serverTime) spaceEventTs = Math.max(spaceEventTs, res.serverTime);
    for (const ev of res.items || []) {
      if (!ev?.type || ev.actorId === state.me?.id) continue;
      if (ev.type === 'new') {
        if (state.view !== 'space') markSpaceNews(true);
        continue;
      }
      if (ev.postAuthorId !== state.me?.id) continue;
      markSpaceNews(true);
      if (document.hidden) notifySpaceEvent(ev);
      else if (state.view !== 'space') {
        toast(
          ev.type === 'like'
            ? `${ev.actorName || '对方'} 赞了你的动态`
            : `${ev.actorName || '对方'} 评论了你：${ev.text || ''}`,
        );
      }
    }
  } catch {
    /* 网络抖动忽略，下一轮重试 */
  }
}

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'html') el.innerHTML = value;
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key in el) el[key] = value;
    else el.setAttribute(key, value);
  }
  for (const child of children.flat(9)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

const SVG = {
  plus: '<path d="M12 5.2v13.6M5.2 12h13.6"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  more: '<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>',
  menu: '<path d="M4 7.2h16M4 12h16M4 16.8h16"/>',
  chev: '<path d="M9 5.6l6.4 6.4L9 18.4"/>',
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.6 3.6-5.6 7.2-5.6s6.6 2 7.2 5.6"/>',
  userplus:
    '<circle cx="10" cy="8" r="3.4"/><path d="M3.6 20c.5-3.4 3.2-5.3 6.4-5.3 1.5 0 2.9.4 4 1.2"/><path d="M18.2 13.4v6M15.2 16.4h6"/>',
  id: '<rect x="3.4" y="5.8" width="17.2" height="12.4" rx="2.4"/><circle cx="9" cy="11.4" r="1.8"/><path d="M6.2 16.2c.4-1.4 1.5-2.2 2.8-2.2s2.4.8 2.8 2.2M14 11h3.2M14 14.4h3.2"/>',
  palette:
    '<path d="M12 3.4a8.6 8.6 0 1 0 0 17.2c1.4 0 2.2-.9 2.2-2 0-.7-.3-1.3-.7-1.8-.3-.4-.5-.8-.5-1.2 0-.9.7-1.6 1.6-1.6h.9a4.9 4.9 0 0 0 4.9-4.9c0-3.1-3.7-5.7-8.2-5.7z"/><circle cx="7.6" cy="10" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="7.6" r="1" fill="currentColor" stroke="none"/><circle cx="16.2" cy="10" r="1" fill="currentColor" stroke="none"/>',
  bell: '<path d="M18 9.6a6 6 0 1 0-12 0c0 4-1.4 5.2-1.4 5.2h14.8S18 13.6 18 9.6z"/><path d="M10 18.4a2.2 2.2 0 0 0 4 0"/>',
  download:
    '<path d="M12 4v10"/><path d="M8.2 10.4L12 14.2l3.8-3.8"/><path d="M4.8 16.6v1.8a1.8 1.8 0 0 0 1.8 1.8h10.8a1.8 1.8 0 0 0 1.8-1.8v-1.8"/>',
  logout:
    '<path d="M14.6 8.2V5.8A1.8 1.8 0 0 0 12.8 4H6.4a1.8 1.8 0 0 0-1.8 1.8v12.4A1.8 1.8 0 0 0 6.4 20h6.4a1.8 1.8 0 0 0 1.8-1.8v-2.4"/><path d="M9.6 12h10.2M16.4 8.6L19.8 12l-3.4 3.4"/>',
  calendar:
    '<rect x="4" y="5.6" width="16" height="14.4" rx="2.4"/><path d="M8 3.8v3.4M16 3.8v3.4M4 10.2h16"/>',
  key: '<circle cx="8.2" cy="12" r="4.2"/><path d="M12.4 12H21M18 12v3.2M15.4 12v2.4"/>',
  eye: '<path d="M2.2 12S5.8 5.8 12 5.8 21.8 12 21.8 12 18.2 18.2 12 18.2 2.2 12 2.2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:
    '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.6 9.6 0 0 1 12 6c6.2 0 9.8 6 9.8 6a17 17 0 0 1-3 3.6"/><path d="M6.4 6.5C3.9 8.2 2.2 12 2.2 12S5.8 18 12 18c1.5 0 2.8-.4 4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  smile:
    '<circle cx="12" cy="12" r="8.6"/><path d="M8.6 14.2c.8 1.2 2 1.9 3.4 1.9s2.6-.7 3.4-1.9"/><circle cx="9.4" cy="10" r=".9" fill="currentColor" stroke="none"/><circle cx="14.6" cy="10" r=".9" fill="currentColor" stroke="none"/>',
  image:
    '<rect x="3.6" y="4.8" width="16.8" height="14.4" rx="3.2"/><circle cx="8.8" cy="9.8" r="1.4"/><path d="M4.4 16.4l4.3-3.9 3.5 3 2.6-2.2 4.6 3.9"/>',
  doc: '<path d="M13.4 3.6H7.6A2 2 0 0 0 5.6 5.6v12.8a2 2 0 0 0 2 2h8.8a2 2 0 0 0 2-2V8.6z"/><path d="M13.2 3.8v4.6h4.6"/>',
  space:
    '<path d="M12 3.4l1.9 5.1 5.1 1.9-5.1 1.9L12 17.4l-1.9-5.1L5 10.4l5.1-1.9z"/><path d="M18.3 16.2l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  back: '<path d="M14.6 5.4L8 12l6.6 6.6"/>',
  comment:
    '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  heart:
    '<path d="M12 20.2l-1.1-1C6.3 15 3.7 12.6 3.7 9.5A4.5 4.5 0 0 1 8.2 5c1.5 0 3 .8 3.8 2 .8-1.2 2.3-2 3.8-2a4.5 4.5 0 0 1 4.5 4.5c0 3.1-2.6 5.5-7.2 9.7z"/>',
  video:
    '<rect x="2.8" y="6.2" width="12.6" height="11.6" rx="2.6"/><path d="M15.4 10.6l5.2-2.9v8.6l-5.2-2.9"/>',
  trash:
    '<path d="M4.6 7h14.8"/><path d="M9.6 7V4.9h4.8V7"/><path d="M6.5 7l.8 12.1h9.4L17.5 7"/><path d="M10.3 10.4v5.4M13.7 10.4v5.4"/>',
  close: '<path d="M6.4 6.4l11.2 11.2M17.6 6.4L6.4 17.6"/>',
  search: '<circle cx="11" cy="11" r="6.4"/><path d="M15.8 15.8L20.4 20.4"/>',
  repost:
    '<path d="M3.6 9.2a4.4 4.4 0 0 1 4.4-4.4h9.6"/><path d="M14.9 2.4l2.9 2.4-2.9 2.4"/><path d="M20.4 14.8a4.4 4.4 0 0 1-4.4 4.4H6.4"/><path d="M9.1 21.6l-2.9-2.4 2.9-2.4"/>',
  share:
    '<path d="M12 15.6V4.4"/><path d="M8.2 8.2L12 4.4l3.8 3.8"/><path d="M5 13.6v4.2A2.2 2.2 0 0 0 7.2 20h9.6a2.2 2.2 0 0 0 2.2-2.2v-4.2"/>',
  door: '<rect x="5" y="3.4" width="14" height="17.2" rx="2.4"/><path d="M14.6 12.2v.01"/>',
  lock: '<rect x="5" y="10.4" width="14" height="9.4" rx="2.4"/><path d="M8.2 10.4V7.8a3.8 3.8 0 0 1 7.6 0v2.6"/>',
  globe:
    '<circle cx="12" cy="12" r="8.6"/><path d="M3.6 12h16.8"/><path d="M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6s-1.2 6.2-3.6 8.6c-2.4-2.4-3.6-5.3-3.6-8.6S9.6 5.8 12 3.4z"/>',
  users:
    '<circle cx="9" cy="8.8" r="3.2"/><path d="M3.4 19.4c.5-3.1 2.8-4.9 5.6-4.9s5.1 1.8 5.6 4.9"/><path d="M15.4 5.8a3.1 3.1 0 0 1 0 6"/><path d="M17.2 14.8c1.9.5 3.1 2.1 3.5 4.4"/>',
  check: '<path d="M5 12.4l4.3 4.3L19 6.9"/>',
  mic: '<rect x="9" y="3.4" width="6" height="10" rx="3"/><path d="M5.8 11.6a6.2 6.2 0 0 0 12.4 0"/><path d="M12 17.8v2.6"/>',
  link: '<path d="M10.4 13.6l3.2-3.2"/><path d="M8.2 15.8l-1 1a3.5 3.5 0 0 1-5-5l1-1"/><path d="M15.8 8.2l1-1a3.5 3.5 0 0 1 5 5l-1 1"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5.4v13.2M16 5.4v13.2" stroke-width="2.6"/>',
  translate:
    '<path d="M3.6 5.4h7M7.1 3.6v1.8M4.8 5.4c.4 3.4 2.8 5.8 6 6.6M10.4 16.4l3.8-9 3.8 9M9.4 13.2h9.4"/>',
  keyboard:
    '<rect x="3" y="6.4" width="18" height="11.2" rx="2.4"/><path d="M6.8 10h.01M10.2 10h.01M13.6 10h.01M17 10h.01M8 13.6h8"/>',
  shield:
    '<path d="M12 3.2l7 2.9v5.4c0 4.3-2.9 7.5-7 9.3-4.1-1.8-7-5-7-9.3V6.1z"/><path d="M8.8 11.9l2.2 2.2 4.2-4.3"/>',
  flag:
    '<path d="M5.4 21V4.2"/><path d="M5.4 5h11.2l-1.7 3.6 1.7 3.6H5.4"/>',
  report:
    '<path d="M12 3.6L21 19.8H3z"/><path d="M12 9.4v4.4"/><circle cx="12" cy="16.8" r="0.9" fill="currentColor" stroke="none"/>',
  undo: '<path d="M4.4 9.2h10.2a5.2 5.2 0 1 1 0 10.4H9"/><path d="M8.2 5.2L4.2 9.2l4 4"/>',
  ban:
    '<circle cx="12" cy="12" r="8.6"/><path d="M6 6l12 12"/>',
  note:
    '<path d="M6 3.8h9.2L19 7.6v12.6H6z"/><path d="M9 9h6M9 12.4h6M9 15.8h4"/>',
  verified:
    '<circle cx="12" cy="12" r="10.6" fill="#1d9bf0" stroke="none"/><path d="M7.4 12.3l3.2 3.2 6.1-6.4" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  badge:
    '<circle cx="12" cy="12" r="8.6"/><path d="M8.4 12.2l2.4 2.4 4.8-4.9"/>',
};

function svg(name, size = 22, width = 1.9) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${SVG[name]}</svg>`;
}

/** 认证类型：机构（蓝）、个人（丁香紫）、创作者（琥珀橙） */
const VERIFY_TYPES = {
  org: { label: '机构认证', color: '#1d9bf0' },
  personal: { label: '个人认证', color: '#b583e8' },
  creator: { label: '创作者认证', color: '#f5a623' },
};

function verifyTypeInfo(type) {
  return VERIFY_TYPES[type] || VERIFY_TYPES.org;
}

/** 认证徽章：类型对应底色 + 白色对钩 */
function verifiedSvg(size = 14, type = '') {
  const color = verifyTypeInfo(type).color;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="none"><circle cx="12" cy="12" r="10.6" fill="${color}"/><path d="M7.4 12.3l3.2 3.2 6.1-6.4" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/** 认证类型的下拉框选项 */
function verifyTypeOptions() {
  return Object.entries(VERIFY_TYPES).map(([value, info]) =>
    h('option', { value, text: info.label }),
  );
}

let toastTimer = 0;
function toast(message) {
  toastEl.textContent = safeText(message, '操作失败，请稍后重试');
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

let sheetCloser = null;
let sheetTimer = 0;
let sheetOpenedAt = 0;
function openSheet(build) {
  clearTimeout(sheetTimer);
  closeMenu();
  sheetBox.replaceChildren();
  sheetOpenedAt = Date.now();
  const close = () => {
    sheetRoot.classList.remove('show');
    clearTimeout(sheetTimer);
    sheetTimer = setTimeout(() => {
      sheetRoot.hidden = true;
      sheetBox.replaceChildren();
    }, 280);
    sheetCloser = null;
  };
  sheetCloser = close;
  sheetBox.append(h('div', { class: 'sheet-grip' }), build(close));
  sheetRoot.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => sheetRoot.classList.add('show')));
  return close;
}

// 弹窗刚打开时的幽灵点击直接忽略，避免底部弹窗一闪就关（整屏一暗又亮）
const sheetMask = sheetRoot.querySelector('.sheet-mask');
let sheetMaskDownAt = 0;
sheetMask.addEventListener('pointerdown', () => {
  sheetMaskDownAt = Date.now();
});
sheetMask.addEventListener('click', () => {
  const now = Date.now();
  if (now - sheetOpenedAt < 800) return;
  if (now - sheetMaskDownAt > 700) return;
  sheetMaskDownAt = 0;
  sheetCloser?.();
});
lightbox.addEventListener('click', () => (lightbox.hidden = true));

/* 居中弹窗：从屏幕中间弹出，不做底部上滑 */
let dialogRootEl = null;
let dialogCloser = null;

function closeDialog() {
  dialogRootEl = null;
  dialogCloser = null;
  document.querySelectorAll('.modal-root').forEach((el) => el.remove());
}

function openDialog(build, opts = {}) {
  closeDialog();
  closeMenu();
  const openedAt = Date.now();
  const close = () => {
    closeDialog();
    opts.onClose?.();
  };
  const mask = h('div', { class: 'modal-mask' });
  let maskDownAt = 0;
  mask.addEventListener('pointerdown', () => {
    maskDownAt = Date.now();
  });
  mask.addEventListener('click', () => {
    const now = Date.now();
    if (now - openedAt < 600) return;
    if (now - maskDownAt > 700) return;
    close();
  });
  const cardClass = opts.className ? `modal-card ${opts.className}` : 'modal-card';
  const root = h('div', { class: 'modal-root' }, mask, h('div', { class: cardClass }, build(close)));
  document.body.append(root);
  dialogRootEl = root;
  dialogCloser = opts.onClose || null;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('show')));
  return close;
}

/** 统一居中模态框：标题 + 关闭按钮 + 可滚动内容区 */
function openModal({ title, body, className = '', headExtra = null, onClose = null }) {
  return openDialog(
    (close) =>
      h(
        'div',
        { class: `modal-panel ${className}`.trim() },
        h(
          'div',
          { class: 'modal-head' },
          h('h3', { class: 'modal-title', text: title }),
          headExtra,
          h('button', {
            class: 'modal-x',
            type: 'button',
            'aria-label': '关闭',
            html: svg('close', 15, 2.2),
            onclick: () => close(),
          }),
        ),
        h('div', { class: 'modal-body' }, body),
      ),
    { className: 'modal-panel-card', onClose },
  );
}

/** 确认弹窗同样使用居中模态框 */
function confirmSheet(text, confirmText = '确定') {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
      closeDialog();
    };
    openModal({
      title: '请确认',
      onClose: () => {
        if (!settled) {
          settled = true;
          resolve(false);
        }
      },
      body: h(
        'div',
        {},
        h('p', { class: 'modal-text', text }),
        h(
          'div',
          { class: 'modal-actions' },
          h('button', { class: 'modal-btn', type: 'button', onclick: () => finish(false) }, '取消'),
          h('button', { class: 'modal-btn solid', type: 'button', onclick: () => finish(true) }, confirmText),
        ),
      ),
    });
  });
}

/* ------------------------------- 状态 ------------------------------- */

const state = {
  me: null,
  friends: [],
  groups: [],
  following: [],
  remarks: {},
  friendRequests: { incoming: [], outgoing: [] },
  friendRequestCount: 0,
  active: null,
  partner: null,
  couple: null,
  coupleId: '',
  group: null,
  groupId: '',
  messages: [],
  ids: new Set(),
  lastTs: 0,
  online: false,
  typing: false,
  partnerRead: 0,
  myReadAt: 0,
  socket: null,
  timer: 0,
  view: null,
  ban: null,
};

const isMine = (m) => m.senderId === state.me?.id;

const isAdmin = () => state.me?.role === 'admin' || state.me?.role === 'superadmin';
const isSuperAdmin = () => state.me?.role === 'superadmin';

/** 剩余封禁时长文案 */
function banRemaining(ban) {
  const ms = Number(ban?.remaining) || 0;
  const day = Math.floor(ms / 86400000);
  const hour = Math.floor((ms % 86400000) / 3600000);
  const minute = Math.floor((ms % 3600000) / 60000);
  if (day > 0) return `${day} 天 ${hour} 小时`;
  if (hour > 0) return `${hour} 小时 ${minute} 分`;
  return `${Math.max(1, minute)} 分钟`;
}

function formatDateTime(ts) {
  const value = Number(ts);
  if (!value || !Number.isFinite(value)) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 统一空值处理：隐藏 null / undefined / NaN / 对象，而不是渲染成文本 */
function safeText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return fallback;
  const text = String(value).trim();
  if (!text || text === 'null' || text === 'undefined' || text === 'NaN' || text === '[object Object]') {
    return fallback;
  }
  return text;
}

function optionalText(value) {
  return safeText(value) || null;
}

/** 被封禁用户进入 Meier 时刻时的拦截弹窗 */
function banDialog(ban = state.ban) {
  if (!ban) return;
  openDialog((close) =>
    h(
      'div',
      { class: 'ban-dialog' },
      h('h2', { class: 'ban-title', text: t('banTitle') }),
      h(
        'p',
        { class: 'ban-text' },
        ban.permanent
          ? t('banPermanent')
          : t('banLimited', {
              end: formatDateTime(ban.endAt),
              remain: banRemaining(ban),
            }),
      ),
      h(
        'div',
        { class: 'ban-meta' },
        h('p', {}, h('b', { text: t('banReason') }), `：${ban.reason || '—'}`),
        h('p', {}, h('b', { text: t('banStart') }), `：${formatDateTime(ban.startAt)}`),
        h('p', {}, h('b', { text: t('banEnd') }), `：${ban.permanent ? t('banPermanentLabel') : formatDateTime(ban.endAt)}`),
        h('p', { class: 'ban-notice-hint', text: t('banNoticeHint') }),
      ),
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { class: 'modal-btn solid', type: 'button', onclick: () => close() }, t('gotIt')),
      ),
    ),
  );
}

/** 受限操作被后端拦截时，弹出封禁说明（实际弹窗由 meier:ban 事件统一触发） */
function handleBanError(error) {
  if (error?.code === 'banned' && error.ban) {
    state.ban = error.ban;
    return true;
  }
  return false;
}

window.addEventListener('meier:ban', (event) => {
  if (!event.detail) return;
  state.ban = event.detail;
  banDialog(event.detail);
});

function friendOf(coupleId) {
  return state.friends.find((f) => f.coupleId === coupleId) || null;
}

function groupOf(groupId) {
  return state.groups.find((g) => g.id === groupId) || null;
}

function dayLabel(ts) {
  const d = new Date(ts);
  const today = new Date();
  const y = new Date(Date.now() - 86400000);
  const key = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  if (key(d) === key(today)) return t('today');
  if (key(d) === key(y)) return t('yesterday');
  return new Intl.DateTimeFormat(intlLocale(), {
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' }),
  }).format(d);
}

function intlLocale() {
  const lang = getLanguage();
  return lang === 'zh' ? 'zh-CN' : lang;
}

function daysTogether(startDate) {
  if (!startDate) return 0;
  const [y, m, d] = startDate.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(1, Math.floor((today - start) / 86400000) + 1);
}

/** 好友备注：本地缓存当前用户给每个好友设置的备注 */
const remarkOf = (id) => (id && state.remarks ? state.remarks[id] || '' : '');

function applySession(data) {
  state.me = data.user;
  if (data.remarks) state.remarks = data.remarks;
  if (Array.isArray(data.friends)) state.friends = data.friends;
  if (Array.isArray(data.groups)) state.groups = data.groups;
  if (Array.isArray(data.following)) state.following = data.following;
  if (data.friendRequests) state.friendRequests = data.friendRequests;
  if (typeof data.friendRequestCount === 'number') state.friendRequestCount = data.friendRequestCount;
  if ('ban' in data) state.ban = data.ban || null;
  // 同步当前聊天对象的最新资料
  if (state.active) {
    const fresh = friendOf(state.active.coupleId);
    if (fresh) {
      state.active = fresh;
      state.partner = fresh.user;
      state.couple = { id: fresh.coupleId, startDate: fresh.startDate };
    }
  }
  if (state.group) {
    const fresh = groupOf(state.group.id);
    if (fresh) state.group = fresh;
  }
  startAutoBackup();
}

function resetMessages() {
  state.messages = [];
  state.ids = new Set();
  state.lastTs = 0;
  state.partnerRead = 0;
  state.myReadAt = 0;
  state.typing = false;
  state.online = false;
  spaceEventTs = 0;
}

function resetChat() {
  stopVoiceSession?.();
  stopVoiceSession = null;
  resetMessages();
  state.active = null;
  state.partner = null;
  state.couple = null;
  state.coupleId = '';
  state.group = null;
  state.groupId = '';
  stopSync();
  stopFriendsWatch();
  state.socket?.disconnect();
  state.socket = null;
}

/* ------------------------------- 认证 ------------------------------- */

const INVITE_KEY = 'meier.invite';

function savedInvite() {
  return localStorage.getItem(INVITE_KEY) || '';
}

/** 统一清洗邀请码：大写、去符号、最多保留最后 32 位 */
function cleanInvite(value) {
  const raw = String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return raw.length > 32 ? raw.slice(-32) : raw;
}

function formatCode(raw) {
  return raw.match(/.{1,4}/g)?.join('-') || '';
}

/** 邀请码弹窗：验证通过后写入本地，注册时自动带上 */
function inviteSheet(onDone) {
  const input = h('input', {
    class: 'field invite-input',
    type: 'text',
    placeholder: '粘贴 32 位邀请码',
    maxlength: 64,
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: false,
  });
  input.value = formatCode(cleanInvite(savedInvite()));
  const tip = h('p', { class: 'hint', text: 'Meier Chat 目前需要邀请码才能注册' });
  const count = h('p', { class: 'invite-count' });
  const btn = h('button', { class: 'primary', type: 'button', text: '验证邀请码', disabled: true });

  const refresh = () => {
    const raw = cleanInvite(input.value);
    input.value = formatCode(raw);
    count.textContent = `已输入 ${raw.length}/32 位`;
    btn.disabled = raw.length !== 32;
    return raw;
  };

  input.addEventListener('input', () => {
    refresh();
    tip.textContent = 'Meier Chat 目前需要邀请码才能注册';
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) submit();
  });

  async function submit() {
    const code = cleanInvite(input.value);
    if (code.length !== 32) {
      tip.textContent = `邀请码需要 32 位，当前只有 ${code.length} 位`;
      return;
    }
    btn.disabled = true;
    btn.textContent = '验证中';
    try {
      const data = await api.checkInvite(code);
      if (!data.valid) throw new Error(data.error || '邀请码无效');
      const display = data.display || formatCode(code);
      localStorage.setItem(INVITE_KEY, display);
      toast('邀请码已验证');
      sheetCloser?.();
      onDone?.(display);
    } catch (e) {
      tip.textContent = safeText(e?.message, '邀请码验证失败');
      btn.disabled = false;
      btn.textContent = '验证邀请码';
    }
  }

  btn.addEventListener('click', submit);
  openSheet(() =>
    h(
      'div',
      {},
      h('h3', { text: '输入邀请码' }),
      tip,
      input,
      count,
      h('div', { class: 'row-btns' }, btn),
    ),
  );
  refresh();
  setTimeout(() => input.focus(), 200);
}

/** 注册成功后的个性化弹窗：填昵称、换头像，最后进入 Meier Chat */
function personalizeSheet(user) {
  let avatar = '';
  const nickname = h('input', {
    class: 'field',
    type: 'text',
    placeholder: ' ',
    maxlength: 16,
  });
  const avatarSlot = h(
    'span',
    { class: 'x-avatar-big' },
    h('span', { class: 'x-avatar-empty', html: svg('image', 26, 1.6) }),
  );
  const picker = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const avatarBtn = h(
    'button',
    { class: 'x-avatar-pick', type: 'button', 'aria-label': '选择头像' },
    avatarSlot,
    h('span', { class: 'x-avatar-badge', html: svg('image', 14, 2) }),
  );
  const enter = h('button', { class: 'x-submit', type: 'button', text: t('enterMeier'), disabled: true });

  avatarBtn.addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    try {
      enter.disabled = true;
      enter.textContent = '正在上传头像';
      const dataUrl = await compressImage(file, 420, 0.86);
      const uploaded = await api.upload(dataUrl);
      avatar = uploaded.url;
      avatarSlot.replaceChildren(avatarEl(avatar, 96));
      enter.disabled = false;
    } catch (e) {
      toast(e.message);
    } finally {
      enter.textContent = t('enterMeier');
      enter.disabled = !avatar;
    }
  });

  const closeModal = () => {
    wrap.classList.remove('show');
    setTimeout(() => wrap.remove(), 220);
  };

  const save = async () => {
    if (!avatar) {
      toast('先选一张头像吧');
      return;
    }
    enter.disabled = true;
    enter.textContent = '正在保存';
    try {
      const patch = { avatar };
      const name = nickname.value.trim();
      if (name) patch.nickname = name;
      applySession(await api.updateMe(patch));
      closeModal();
      toast(t('welcomeMeier'));
    } catch (e) {
      toast(e.message);
      enter.disabled = false;
      enter.textContent = t('enterMeier');
    }
  };

  enter.addEventListener('click', save);
  nickname.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) save();
  });

  const wrap = h(
    'div',
    { class: 'modal-root' },
    h('div', { class: 'modal-mask' }),
    h(
      'div',
      { class: 'modal-card' },
      h('h2', { class: 'x-modal-title', text: t('personalizeTitle') }),
      h('div', { class: 'x-prefs-avatar' }, avatarBtn, picker),
      h('p', { class: 'x-avatar-hint', text: t('clickAvatar') }),
      h('div', { class: 'x-field' }, nickname, h('span', { class: 'x-label', text: t('nickname') })),
      enter,
    ),
  );
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  setTimeout(() => nickname.focus(), 320);
}

/** 品牌 logo 直接使用设计原文件，图形不做任何改动；深色模式由 CSS 反色 */
function meierLogo() {
  return h('img', {
    class: 'meier-logo-img',
    src: asset('icons/meier-logo.svg'),
    alt: '',
    draggable: false,
  });
}

function authScreen(startMode = 'login') {
  state.view = 'auth';
  resetChat();
  let mode = startMode === 'register' ? 'register' : 'login';

  const account = h('input', {
    class: 'field',
    type: 'text',
    placeholder: ' ',
    maxlength: 20,
    autocomplete: 'username',
    autocapitalize: 'none',
    autocorrect: 'off',
  });
  const password = h('input', {
    class: 'field',
    type: 'password',
    placeholder: ' ',
    maxlength: 64,
    autocomplete: 'current-password',
  });
  let pwVisible = false;
  const pwToggle = h('button', {
    class: 'pw-toggle',
    type: 'button',
    'aria-label': '显示密码',
    html: svg('eye', 18, 1.7),
  });
  // 按住眼睛时不抢走输入框焦点，这样眼睛不会刚点就消失
  pwToggle.addEventListener('pointerdown', (e) => e.preventDefault());
  pwToggle.addEventListener('click', () => {
    pwVisible = !pwVisible;
    password.type = pwVisible ? 'text' : 'password';
    pwToggle.innerHTML = svg(pwVisible ? 'eyeoff' : 'eye', 18, 1.7);
    pwToggle.setAttribute('aria-label', pwVisible ? '隐藏密码' : '显示密码');
    password.focus();
  });
  const err = h('p', { class: 'error' });
  const btn = h('button', { class: 'x-submit', type: 'button', text: '登录', disabled: true });
  const kickerEl = h('span', { class: 'x-auth-kicker' });
  const titleEl = h(
    'h1',
    { class: 'x-auth-title' },
    kickerEl,
    h('span', { class: 'x-auth-brand', text: 'Meier Chat' }),
  );
  const subEl = h('p', { class: 'x-auth-sub' });
  const switchBtn = h('button', { class: 'x-switch', type: 'button', text: t('haveAccount') });
  const registerLink = h('button', { class: 'x-register-link', type: 'button', text: t('registerNow') });
  const loginFoot = h(
    'p',
    { class: 'x-auth-foot' },
    h('span', { text: t('noAccount') }),
    registerLink,
  );
  const fab = h('button', {
    class: 'invite-fab',
    type: 'button',
    'aria-label': '输入邀请码',
    html: svg('key', 15, 1.7),
    onclick: () => inviteSheet(() => authScreen('register')),
  });

  const sync = () => {
    titleEl.textContent = '';
    kickerEl.textContent = mode === 'login' ? t('loginTo') : t('register');
    titleEl.append(kickerEl, h('span', { class: 'x-auth-brand', text: 'Meier Chat' }));
    subEl.textContent = mode === 'login' ? t('loginSub') : t('registerSub');
    btn.textContent = mode === 'login' ? t('login') : t('registerEnter');
    switchBtn.hidden = mode === 'login';
    loginFoot.hidden = mode === 'register';
    fab.hidden = mode !== 'register';
    fab.classList.toggle('attention', mode === 'register' && !savedInvite());
    password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    err.textContent = '';
    btn.disabled =
      !account.value.trim() ||
      password.value.length < (mode === 'register' ? 6 : 1) ||
      (mode === 'register' && !savedInvite());
  };

  switchBtn.addEventListener('click', () => {
    mode = 'login';
    sync();
  });

  registerLink.addEventListener('click', () => {
    mode = 'register';
    sync();
    setTimeout(() => account.focus(), 80);
  });

  for (const field of [account, password]) {
    field.addEventListener('input', sync);
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) submit();
    });
  }

  const submit = async () => {
    const acc = account.value.trim();
    const pwd = password.value;
    if (!acc || pwd.length < (mode === 'register' ? 6 : 1)) return;
    if (mode === 'register' && !savedInvite()) {
      inviteSheet(() => authScreen('register'));
      return;
    }
    btn.disabled = true;
    btn.textContent = '稍等';
    try {
      const data =
        mode === 'login'
          ? await api.login(acc, pwd)
          : await api.register(acc, pwd, '', savedInvite());
      setToken(data.token);
      applySession(data);
      if (new URLSearchParams(location.search).get('post')) spaceScreen();
      else friendsScreen();
      if (mode === 'register') personalizeSheet(data.user);
    } catch (e) {
      err.textContent = '';
      if (mode === 'register' && /邀请码/.test(e.message)) {
        localStorage.removeItem(INVITE_KEY);
        inviteSheet(() => authScreen('register'));
      }
      sync();
      // sync() 会清空提示，所以错误信息要在它之后写入
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
    }
  };

  btn.addEventListener('click', submit);

  root.replaceChildren(
    h(
      'div',
      { class: 'screen auth-screen' },
      h('span', { class: 'auth-deco', 'aria-hidden': 'true' }, meierLogo()),
      h(
        'div',
        { class: 'x-auth' },
        titleEl,
        subEl,
        h(
          'div',
          { class: 'x-form' },
          h('div', { class: 'x-field' }, account, h('span', { class: 'x-label', text: t('accountLabel') })),
          h(
            'div',
            { class: 'x-field pw-field' },
            password,
            h('span', { class: 'x-label', text: t('passwordLabel') }),
            pwToggle,
          ),
          btn,
          err,
        ),
        switchBtn,
        loginFoot,
      ),
      fab,
    ),
  );
  sync();
  setTimeout(() => account.focus(), 160);
}

/* ------------------------------ 好友列表 ------------------------------ */

let friendsTimer = 0;
let friendsListEl = null;

function stopFriendsWatch() {
  clearInterval(friendsTimer);
  friendsTimer = 0;
}

function startFriendsWatch() {
  stopFriendsWatch();
  friendsTimer = setInterval(async () => {
    if (state.view !== 'friends' && state.view !== 'chat') return;
    try {
      const [friendsRes, groupsRes] = await Promise.all([
        api.friends(),
        api.groups(),
      ]);
      const list = friendsRes.friends || [];
      const before = new Map(state.friends.map((f) => [f.coupleId, f.unread || 0]));
      state.friends = list;
      state.groups = groupsRes.groups || [];
      for (const friend of list) {
        const prev = before.get(friend.coupleId) || 0;
        if ((friend.unread || 0) > prev && friend.coupleId !== state.coupleId) {
          notifyFriendMessage(friend);
        }
      }
      if (state.view === 'friends') renderFriends();
    } catch {
      /* 网络抖动，下次再试 */
    }
  }, 3000);
}

/** 其他好友的新消息：后台系统通知 */
function notifyFriendMessage(friend) {
  if (!document.hidden || !notifyGranted()) return;
  navigator.serviceWorker?.ready
    .then((reg) =>
      reg.showNotification(friend.user?.nickname || '新消息', {
        body: messagePreview(friend),
        tag: 'twoofus-msg',
        renotify: true,
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
      }),
    )
    .catch(() => {});
  setBadge(Math.max(1, state.friends.reduce((sum, f) => sum + (f.unread || 0), 0)));
}

function messagePreview(friend) {
  const last = friend.lastMessage;
  if (!last) return t('noChats');
  if (last.recalled) return t('msgRecalled');
  const prefix = last.senderId === state.me?.id ? `${t('me')}: ` : '';
  if (last.type === 'image') return `${prefix}${t('imagePreview')}`;
  if (last.type === 'voice') return `${prefix}${t('voicePreview')}`;
  if (last.type === 'post') return `${prefix}${t('postPreview')}`;
  if (last.type === 'file') {
    let name = '';
    try {
      name = JSON.parse(last.content)?.name || '';
    } catch {
      name = '';
    }
    return `${prefix}${t('filePreview')} ${name}`;
  }
  return `${prefix}${last.content || ''}`;
}

function friendRow(friend) {
  const last = friend.lastMessage;
  return h(
    'button',
    { class: 'friend', type: 'button', onclick: () => openChat(friend) },
    avatarEl(friend.user?.avatar, 44),
    h(
      'div',
      { class: 'friend-main' },
      h(
        'div',
        { class: 'friend-top' },
        h('span', { class: 'friend-name-line' }, h('b', { class: 'friend-name', text: remarkOf(friend.user?.id) || friend.user?.nickname || '好友' }), friend.user?.verified ? verifiedBadge(13, friend.user?.verifyType) : null),
        h('span', { class: 'friend-time', text: last ? shortTime(last.createdAt) : '' }),
      ),
      h('p', { class: 'friend-preview', text: messagePreview(friend) }),
    ),
    friend.unread ? h('span', { class: 'badge', text: friend.unread > 99 ? '99+' : String(friend.unread) }) : null,
  );
}

function groupPreview(group) {
  const last = group.lastMessage;
  if (!last) return group.memberCount ? `${group.memberCount} ${t('memberCountSuffix')}` : t('groupsSection');
  if (last.recalled) return t('msgRecalled');
  const sender = (group.members || []).find((u) => u.id === last.senderId);
  const prefix = last.senderId === state.me?.id ? `${t('me')}: ` : sender?.nickname ? `${sender.nickname}: ` : '';
  if (last.type === 'image') return `${prefix}${t('imagePreview')}`;
  if (last.type === 'voice') return `${prefix}${t('voicePreview')}`;
  if (last.type === 'post') return `${prefix}${t('postPreview')}`;
  if (last.type === 'file') {
    let name = '';
    try {
      name = JSON.parse(last.content)?.name || '';
    } catch {
      name = '';
    }
    return `${prefix}${t('filePreview')} ${name}`;
  }
  if (last.type === 'sticker') return `${prefix}${t('stickerPreview')}`;
  return `${prefix}${last.content || ''}`;
}

function groupRow(group) {
  const last = group.lastMessage;
  const ts = last?.createdAt || group.createdAt;
  return h(
    'button',
    { class: 'friend', type: 'button', onclick: () => openGroupChat(group) },
    avatarEl(group.avatar, 44),
    h(
      'div',
      { class: 'friend-main' },
      h(
        'div',
        { class: 'friend-top' },
        h('b', { class: 'friend-name', text: group.name || '群聊' }),
        h('span', { class: 'friend-time', text: ts ? shortTime(ts) : '' }),
      ),
      h('p', { class: 'friend-preview', text: groupPreview(group) }),
    ),
    group.unread ? h('span', { class: 'badge', text: group.unread > 99 ? '99+' : String(group.unread) }) : null,
  );
}

function renderFriends() {
  if (!friendsListEl) return;
  if (!state.groups.length && !state.friends.length) {
    friendsListEl.replaceChildren(
      h(
        'div',
        { class: 'empty-friends' },
        h('p', { class: 'space-empty-title', text: t('welcomeTitle') }),
        h('p', { class: 'space-empty-sub', text: t('welcomeSub') }),
      ),
    );
    return;
  }
  friendsListEl.replaceChildren(...state.groups.map(groupRow), ...state.friends.map(friendRow));
}

async function copyMyId() {
  const id = state.me?.publicId || '';
  try {
    await navigator.clipboard.writeText(id);
    toast('ID 已复制');
  } catch {
    toast(id);
  }
}

/* ---------------------------- 系统公告 ---------------------------- */

const ANNOUNCE_SEEN_KEY = 'meier.announcementSeen';
let systemInfo = null;

/** 读取系统配置（公告内容等），缓存一次，避免每个页面都请求 */
async function systemInfoOnce(refresh = false) {
  if (systemInfo && !refresh) return systemInfo;
  try {
    systemInfo = await api.system();
  } catch {
    systemInfo = null;
  }
  return systemInfo;
}

function announcementSeenToken() {
  try {
    return localStorage.getItem(ANNOUNCE_SEEN_KEY) || '';
  } catch {
    return '';
  }
}

function markAnnouncementSeen(token) {
  try {
    localStorage.setItem(ANNOUNCE_SEEN_KEY, token);
  } catch {
    /* 隐私模式忽略 */
  }
}

/** 公告详情：黑白简洁弹窗，内容多时可以滚动 */
function announcementDetail(text) {
  openModal({
    title: '公告详情',
    className: 'announce-modal',
    body: h(
      'div',
      { class: 'announce-body' },
      h('p', { class: 'announce-text', text }),
      h(
        'div',
        { class: 'modal-actions' },
        h('button', {
          class: 'modal-btn solid',
          type: 'button',
          text: '关闭',
          onclick: () => closeDialog(),
        }),
      ),
    ),
  });
}

/* ---------------------------- 更新记录 ---------------------------- */

const CHANGELOG = [
  {
    version: 'v110',
    items: ['深色模式下引用跳转的高亮更亮更明显'],
  },
  {
    version: 'v109',
    items: [
      '单击引用文字：手机端也能定位原消息并整行高亮闪烁',
      '点引用不再被误判成双击引用',
    ],
  },
  {
    version: 'v108',
    items: [
      '新增繁體中文，语言列表把中文、日文、韩文排到最后',
      '语言切换只在汉堡菜单里，主页不再放切换按钮',
      '接入云端语音识别：长按没有转写文字的语音会自动识别',
    ],
  },
  {
    version: 'v107',
    items: [
      '语音不再限制时长，想录多久录多久',
      '长按语音气泡可以展开转写的文字',
      '按住说话时右侧的叉号按钮去掉，上滑即可取消',
    ],
  },
  {
    version: 'v106',
    items: [
      '点引用内容可以跳到被引用的原消息，并在原消息上闪几下高亮',
      '语音改回长按说话：按住录制、松开发送、上滑或移出取消',
    ],
  },
  {
    version: 'v105',
    items: [
      '引用格式改成「被引用者：说的话」',
      '修复手机端语音偶尔点了没声音：播放实例不再被重建、优先录制通用性更好的 mp4 音频，播放失败会明确提示',
    ],
  },
  {
    version: 'v104',
    items: [
      '引用的原话并入同一个气泡：引用人在上面，被引用的话用“”包起来',
    ],
  },
  {
    version: 'v103',
    items: [
      '修复语音发送时提示「文件格式不支持」：录音自带的 codecs 参数导致上传被拒',
    ],
  },
  {
    version: 'v102',
    items: [
      '引用的原话改成气泡上方的灰色小字，不再显示成一个独立气泡',
      '点表情按钮自动收起键盘并变成键盘按钮，点键盘按钮键盘重新弹出',
      '手机端输入框底部与键盘顶部对齐，中间不再留白',
      '语音改为点击开始录音、再点一下结束发送，首次进入语音时提前申请麦克风权限',
    ],
  },
  {
    version: 'v101',
    items: [
      '修复管理端大量浅色按钮文字看不见（授予认证、取消认证、驳回、解禁、撤销等）',
      '接口不再返回 null 字段，聊天消息也去掉了空字段',
      '好友列表头像不再带认证角标，只在昵称后面显示',
      '群聊里同一人连续发消息时只显示第一条的头像和昵称',
      '申请认证时不再提示各类型对应的颜色',
    ],
  },
  {
    version: 'v100',
    items: [
      '认证分三类：机构认证（蓝）、个人认证（丁香紫）、创作者认证（琥珀橙），认证后徽章显示对应颜色和白对钩',
      '申请认证时可下拉选择认证类型，管理员审核时也能改类型',
      '聊天里双击消息气泡即可引用，引用内容会显示在对方收到的消息上方',
    ],
  },
  {
    version: 'v99',
    items: [
      '系统公告不再出现在首页，只放在汉堡菜单的「系统公告」里，想看再点',
      '有新公告时菜单里显示「新」，点开即视为已读',
    ],
  },
  {
    version: 'v98',
    items: [
      '设置页固定新增「更新记录」',
      '公告曾改为首页顶部轻横幅，v99 起收起进菜单',
    ],
  },
  {
    version: 'v97',
    items: [
      '修复管理端搜索框被按钮挤成一条缝',
      '修复长弹窗（敏感词、用户管理等）无法滚动、按钮被裁切',
      '最高管理员可在「系统设置与统计」里编辑系统公告',
    ],
  },
  {
    version: 'v96',
    items: ['管理端搜索支持昵称、@名称、用户 ID 模糊匹配，一次列出候选用户'],
  },
  {
    version: 'v95',
    items: [
      '「账号与密码」合并到菜单同一组，修改账号不再需要原密码',
      '举报原因更新为 8 类，去掉补充说明输入框',
      '识别登录设备：不主动退出就一直保持登录',
    ],
  },
];

function changelogDialog() {
  openModal({
    title: '更新记录',
    className: 'changelog-modal',
    body: h(
      'div',
      { class: 'changelog' },
      ...CHANGELOG.map((entry) =>
        h(
          'section',
          { class: 'changelog-item' },
          h('p', { class: 'changelog-version', text: entry.version }),
          h(
            'ul',
            { class: 'changelog-list' },
            ...entry.items.map((line) => h('li', { text: line })),
          ),
        ),
      ),
    ),
  });
}

function friendsScreen() {
  state.view = 'friends';
  state.active = null;
  state.partner = null;
  state.couple = null;
  state.coupleId = '';
  state.group = null;
  state.groupId = '';
  resetMessages();
  stopSync();
  stopSpace();
  state.socket?.disconnect();
  state.socket = null;
  markSpaceNews(false);

  const list = h('div', { class: 'friends' });
  friendsListEl = list;

  const header = h(
    'header',
    { class: 'bar' },
    h('span', {
      class: 'title brand-title brand-logo',
      'aria-label': 'Meier Chat',
    }, meierLogo()),
    h(
      'div',
      { class: 'bar-actions' },
      h('button', {
        class: 'icon-btn',
        type: 'button',
        'aria-label': t('createGroup'),
        html: svg('users', 21, 1.7),
        onclick: () => createGroupModal(),
      }),
      h('button', {
        class: `icon-btn${spaceNews ? ' has-dot' : ''}`,
        type: 'button',
        'data-space': '1',
        'aria-label': '空间',
        html: svg('space', 21, 1.6),
        onclick: () => spaceScreen(),
      }),
      h('button', {
        class: 'icon-btn',
        type: 'button',
        'aria-label': t('menu'),
        html: svg('menu', 22, 1.9),
        onclick: () => settingsSheet(),
      }),
    ),
  );

  root.replaceChildren(
    h('div', { class: 'screen' }, header, h('div', { class: 'friends-scroll' }, list)),
  );
  renderFriends();
  startFriendsWatch();
  loadSocketLib().then((ok) => {
    if (ok && state.view === 'friends' && !state.socket) connectSocket();
  });
  api
    .friends()
    .then((data) => {
      state.friends = data.friends || [];
      renderFriends();
    })
    .catch(() => {});
  api
    .groups()
    .then((data) => {
      state.groups = data.groups || [];
      renderFriends();
    })
    .catch(() => {});
}

function addFriendSheet() {
  const input = h('input', {
    class: 'field',
    type: 'text',
    placeholder: '',
    maxlength: 20,
    autocapitalize: 'characters',
    autocorrect: 'off',
  });
  const err = h('p', { class: 'error' });
  const results = h('div', { class: 'search-results' });
  let closeRef = () => {};
  let debounce = 0;
  let seq = 0;

  const renderResults = (users) => {
    results.replaceChildren(
      ...users.map((user) =>
        h(
          'div',
          { class: 'search-row' },
          avatarEl(user.avatar, 40),
          h(
            'div',
            { class: 'search-main' },
            h('b', { text: user.nickname }),
            h('span', { class: 'search-id', text: `ID ${safeText(user.publicId, '暂无')}` }),
          ),
          h('button', {
            class: 'mini',
            type: 'button',
            text: user.friend ? t('alreadyFriend') : t('addFriendAction'),
            disabled: user.friend,
            onclick: async (e) => {
              const btn = e.currentTarget;
              btn.disabled = true;
              try {
                const data = await api.addFriend(user.publicId);
                if (data.request) {
                  const exists = (state.friendRequests.outgoing || []).find(
                    (row) => row.id === data.request.id,
                  );
                  if (!exists) {
                    state.friendRequests.outgoing = [
                      data.request,
                      ...(state.friendRequests.outgoing || []),
                    ];
                  }
                }
                btn.textContent = t('requestSentShort');
                toast(data.message || t('requestSent'));
              } catch (err) {
                btn.disabled = false;
                toast(err.message);
              }
            },
          }),
        ),
      ),
    );
  };

  const search = async () => {
    const q = input.value.trim();
    err.textContent = '';
    if (!q) {
      results.replaceChildren();
      return;
    }
    const current = ++seq;
    try {
      const data = await api.searchUsers(q);
      if (current !== seq) return;
      const users = data.users || [];
      if (!users.length) {
        err.textContent = '没有找到这个 ID';
        results.replaceChildren();
        return;
      }
      renderResults(users);
    } catch (e) {
      if (current === seq) err.textContent = safeText(e?.message, '操作失败，请稍后重试');
    }
  };

  input.addEventListener('input', () => {
    input.value = input.value.replace(/\s/g, '');
    clearTimeout(debounce);
    debounce = setTimeout(search, 320);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      clearTimeout(debounce);
      search();
    }
  });

  openDialog((close) => {
    closeRef = close;
    return h(
      'div',
      {},
      h('h3', { text: '添加新朋友' }),
      h(
        'div',
        { class: 'friend-row' },
        h('span', { class: 'friend-row-label', text: '我的 ID' }),
        h('button', {
          class: 'friend-box',
          type: 'button',
          text: state.me?.publicId || '',
          onclick: copyMyId,
        }),
      ),
      h(
        'div',
        { class: 'friend-row' },
        h('span', { class: 'friend-row-label', text: '好友 ID' }),
        input,
      ),
      err,
      results,
    );
  });
  setTimeout(() => input.focus(), 200);
}

function openChat(friend) {
  if (!friend) return;
  resetMessages();
  state.group = null;
  state.groupId = '';
  state.active = friend;
  state.partner = friend.user;
  state.couple = { id: friend.coupleId, startDate: friend.startDate };
  state.coupleId = friend.coupleId;
  friend.unread = 0;
  markSpaceNews(false);
  chatScreen();
}

function openGroupChat(group) {
  if (!group) return;
  resetMessages();
  state.group = group;
  state.groupId = group.id;
  state.active = null;
  state.partner = null;
  state.couple = null;
  state.coupleId = '';
  group.unread = 0;
  markSpaceNews(false);
  chatScreen();
  api.readGroup(group.id, Date.now()).catch(() => {});
}

function logout() {
  setToken('');
  resetChat();
  authScreen();
}

/* ------------------------------- 聊天 ------------------------------- */

let chatRefs = null;
let jumpFlashTimer = 0;
let jumpClearTimer = 0;
let stopVoiceSession = null;

/* 聊天引用：双击消息引用后再发送，引用内容随消息一起带到对方 */

let chatQuote = null;
let quotePicker = null;
let paintChatQuote = () => {};

function quoteSummary(msg) {
  if (msg.type === 'image') return '[图片]';
  if (msg.type === 'voice') return '[语音]';
  if (msg.type === 'post') return '[动态]';
  if (msg.type === 'sticker') return msg.content || '[大表情]';
  if (msg.type === 'file') {
    try {
      const meta = JSON.parse(msg.content) || {};
      return `[文件] ${meta.name || ''}`.trim();
    } catch {
      return '[文件]';
    }
  }
  return String(msg.content || '').slice(0, 60);
}

function quoteSenderName(msg) {
  if (msg.senderId === state.me?.id) return '我';
  if (state.group) {
    const sender = (state.group.members || []).find((u) => u.id === msg.senderId);
    return sender?.nickname || '成员';
  }
  return remarkOf(state.partner?.id) || state.partner?.nickname || '好友';
}

function buildQuote(msg) {
  return {
    id: msg.id,
    senderId: msg.senderId,
    senderName: quoteSenderName(msg),
    type: msg.type,
    content: quoteSummary(msg),
  };
}

/** 双击（触屏为双重点按）消息气泡即引用该消息 */
function attachQuoteGesture(row, msg) {
  if (!msg || msg.recalled || msg.type === 'action' || msg.type === 'system') return;
  row.addEventListener('dblclick', (event) => {
    event.preventDefault();
    quotePicker?.(msg);
  });
  let lastTap = 0;
  let lastX = 0;
  let lastY = 0;
  row.addEventListener('pointerup', (event) => {
    if (event.pointerType === 'mouse') return;
    // 点引用是要跳到原消息，不能算作双击引用的第一下
    if (event.target.closest?.('.bubble-quote')) return;
    const at = Date.now();
    const near = Math.abs(event.clientX - lastX) < 28 && Math.abs(event.clientY - lastY) < 28;
    if (at - lastTap < 340 && near) {
      lastTap = 0;
      quotePicker?.(msg);
    } else {
      lastTap = at;
      lastX = event.clientX;
      lastY = event.clientY;
    }
  });
}

/** 引用点一下就跳到原消息，并让原消息闪几下 */
function jumpToMessage(id) {
  if (!id) return;
  const list = chatRefs?.list;
  const target = list ? [...list.querySelectorAll('[data-msg-id]')].find((el) => el.dataset.msgId === id) : null;
  if (!target) {
    toast('原消息不在当前聊天记录里');
    return;
  }
  const flash = () => {
    target.classList.remove('flash');
    // 强制重排后再加类名，连续点击也能重新闪
    void target.offsetWidth;
    target.classList.add('flash');
  };
  target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  flash();
  // 手机上平滑滚动需要时间，滚到位后再补闪一次，保证一定看得到
  clearTimeout(jumpFlashTimer);
  jumpFlashTimer = setTimeout(flash, 420);
  clearTimeout(jumpClearTimer);
  jumpClearTimer = setTimeout(() => target.classList.remove('flash'), 2600);
}

/** 气泡内的引用：被引用者：说的话，点击可定位原消息 */
function quoteBubbleEl(quote) {
  return h(
    'div',
    {
      class: 'bubble-quote',
      role: 'button',
      tabindex: '0',
      onclick: (event) => {
        event.stopPropagation();
        jumpToMessage(quote.id);
      },
    },
    h('b', { text: `${quote.senderName || '消息'}：` }),
    h('span', { text: quote.content || '' }),
  );
}

const EMOJI = [
  '😀', '😄', '😁', '😆', '😊', '😉', '😍', '🥰',
  '😘', '😋', '😜', '🤪', '😝', '🥳', '😏', '😒',
  '😔', '😞', '😢', '😭', '😤', '😡', '🤯', '😴',
  '🤗', '🤔', '🙃', '😅', '😇', '🥲', '🤭', '🫠',
  '👍', '👏', '🙏', '🤝', '💪', '✌️', '👌', '🤙',
  '👋', '🫶', '❤️', '💛', '💙', '💜', '🖤', '🤍',
  '💕', '💞', '💔', '✨', '🌙', '☀️', '🌈', '🔥',
  '💯', '🎉', '🎁', '🍰', '☕', '🍜', '🐻', '🐱',
];

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取文件失败'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function chatScreen() {
  stopVoiceSession?.();
  stopVoiceSession = null;
  state.view = 'chat';
  stopSpace();
  const group = state.group;

  const name = h('span', {
    class: 'name',
    text: group
      ? group.name
      : remarkOf(state.partner?.id) || state.partner?.nickname || '好友',
  });
  const status = h('span', { class: 'status' });
  const list = h('div', { class: 'list' });
  const input = h('input', { type: 'text', placeholder: t('messagePlaceholder'), autocomplete: 'off', enterkeyhint: 'send' });
  const sendBtn = h('button', { class: 'send', type: 'submit', disabled: true, html: svg('send', 17, 2.2) });
  const imagePicker = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const filePicker = h('input', { type: 'file', hidden: true });
  const emojiBtn = h('button', { class: 'tool', type: 'button', 'aria-label': '表情', html: svg('smile', 23, 1.7) });
  const emojiPanel = h('div', { class: 'emoji-panel', hidden: true });
  const emojiGrid = h('div', { class: 'emoji-grid' });
  const tabText = h('button', { class: 'tab on', type: 'button', text: '表情' });
  const tabSticker = h('button', { class: 'tab', type: 'button', text: '大表情' });
  let emojiMode = 'text';

  const paintEmoji = (mode) => {
    emojiMode = mode;
    tabText.classList.toggle('on', mode === 'text');
    tabSticker.classList.toggle('on', mode === 'sticker');
    emojiGrid.replaceChildren(
      ...EMOJI.map((emoji) =>
        h(
          'button',
          {
            class: mode === 'sticker' ? 'emoji big' : 'emoji',
            type: 'button',
            text: emoji,
            onclick: () => (mode === 'text' ? insertEmoji(emoji) : sendSticker(emoji)),
          },
        ),
      ),
    );
  };

  tabText.addEventListener('click', () => paintEmoji('text'));
  tabSticker.addEventListener('click', () => paintEmoji('sticker'));
  emojiPanel.append(h('div', { class: 'emoji-tabs' }, tabText, tabSticker), emojiGrid);
  paintEmoji('text');

  const plusBtn = h(
    'button',
    {
      class: 'tool',
      type: 'button',
      'aria-label': '发送图片或文件',
      html: svg('plus', 22, 1.8),
      onclick: () => attachSheet(imagePicker, filePicker),
    },
  );

  const micBtn = h('button', {
    class: 'tool',
    type: 'button',
    'aria-label': t('voice'),
    title: t('voice'),
    html: svg('mic', 22, 1.7),
    onclick: () => enterVoice(),
  });

  /* ------------------------------ 语音录制 ------------------------------ */

  let recording = false;
  let pressActive = false;
  let cancelled = false;
  let pendingSend = false;
  let recorder = null;
  let mediaStream = null;
  let chunks = [];
  let startedAt = 0;
  let voiceTick = 0;
  let startY = 0;
  let pendingDuration = 0;
  let micWarmed = false;
  let recognizer = null;
  let transcript = '';
  let speechOff = false;

  const voiceTime = h('span', { class: 'voice-time', text: '0.0s' });
  const voiceTip = h('span', { class: 'voice-tip', text: t('slideUpCancel') });
  const voiceStatus = h(
    'div',
    { class: 'voice-status', hidden: true },
    h('span', { class: 'voice-dot' }),
    voiceTime,
    h('span', { class: 'voice-sep' }),
    voiceTip,
  );
  const voiceLabel = h('span', { class: 'voice-hold-label', text: t('holdToTalk') });
  const voiceWave = h(
    'span',
    { class: 'voice-wave' },
    ...[0, 1, 2, 3, 4, 5, 6].map(() => h('i')),
  );
  const voiceHold = h('button', { class: 'voice-hold', type: 'button' }, voiceLabel, voiceWave);
  const voiceBack = h('button', {
    class: 'voice-back',
    type: 'button',
    'aria-label': t('messagePlaceholder'),
    html: svg('keyboard', 22, 1.7),
    onclick: () => exitVoice(),
  });
  const voiceBar = h(
    'div',
    { class: 'voice-bar', hidden: true },
    voiceStatus,
    h('div', { class: 'voice-row' }, voiceBack, voiceHold),
  );

  const paintVoice = () => {
    const secs = recording ? (Date.now() - startedAt) / 1000 : 0;
    voiceTime.textContent = `${secs.toFixed(1)}s`;
    voiceStatus.hidden = !recording;
    voiceBar.classList.toggle('recording', recording);
    voiceBar.classList.toggle('cancel', recording && cancelled);
    voiceLabel.textContent = recording
      ? cancelled
        ? t('slideUpCancel')
        : t('releaseToSend')
      : t('holdToTalk');
    voiceTip.textContent =
      recording && !cancelled
        ? `${t('slideUpCancel')} · ${t('releaseToSend')}`
        : t('slideUpCancel');
  };

  const resetVoice = () => {
    stopTranscript();
    clearInterval(voiceTick);
    voiceTick = 0;
    recording = false;
    cancelled = false;
    chunks = [];
    if (mediaStream) {
      for (const track of mediaStream.getTracks()) track.stop();
      mediaStream = null;
    }
    recorder = null;
    paintVoice();
  };

  /** 录音文件扩展名跟着真实编码走，避免 iOS 的 m4a 被当成 webm */
  const voiceExt = (mime = '') => {
    if (/mp4|aac|m4a/i.test(mime)) return 'm4a';
    if (/ogg/i.test(mime)) return 'ogg';
    if (/mpeg|mp3/i.test(mime)) return 'mp3';
    if (/wav/i.test(mime)) return 'wav';
    return 'webm';
  };

  const uploadVoice = async (blob, duration, text) => {
    try {
      // MediaRecorder 的 type 常带 ;codecs=opus，上传前先剥掉参数，否则会被判为不支持的格式
      const mime = (blob.type || 'audio/webm').split(';')[0] || 'audio/webm';
      const clean = new Blob([blob], { type: mime });
      const dataUrl = await readAsDataUrl(clean);
      const uploaded = await api.uploadFile(`voice.${voiceExt(mime)}`, dataUrl);
      const msg = await sendChatMessage(
        'voice',
        JSON.stringify({
          url: uploaded.url,
          duration: Math.max(1, Math.round(duration)),
          mime: uploaded.mime || mime,
          size: blob.size || uploaded.size || 0,
          ...(text ? { text } : {}),
        }),
      );
      appendMessages([msg]);
    } catch (e) {
      toast(e.message || t('errUploadAudio'));
    }
  };

  /** 优先 mp4/aac：iOS 和桌面浏览器都能播，webm 只在支持时才用 */
  const pickAudioMime = () =>
    [
      'audio/mp4;codecs=mp4a.40.2',
      'audio/mp4',
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/ogg',
    ].find((type) => window.MediaRecorder?.isTypeSupported?.(type)) || '';

  /** 录音时同步做语音转写，长按气泡就能看文字；设备不支持时静默跳过 */
  const startTranscript = () => {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec || speechOff) return;
    try {
      const rec = new Rec();
      const lang = { zh: 'zh-CN', en: 'en-US', ja: 'ja-JP', ko: 'ko-KR', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', ru: 'ru-RU', pt: 'pt-BR', ar: 'ar-SA' }[getLanguage()] || navigator.language || 'zh-CN';
      rec.lang = lang;
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (event) => {
        let text = '';
        for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript;
        transcript = text.trim();
      };
      rec.onerror = () => {
        // 麦克风被录音占用等情况下放弃转写，但不影响录音本身
        speechOff = true;
      };
      rec.onend = () => {
        // continuous 识别会自动断，录音还在就续上
        if (recording && recognizer === rec) {
          try {
            rec.start();
          } catch {
            /* 忽略 */
          }
        }
      };
      transcript = '';
      recognizer = rec;
      rec.start();
    } catch {
      speechOff = true;
    }
  };

  const stopTranscript = () => {
    const rec = recognizer;
    recognizer = null;
    if (rec) {
      try {
        rec.onend = null;
        rec.stop();
      } catch {
        /* 忽略 */
      }
    }
    return transcript.trim();
  };

  const startRecording = async () => {
    if (recording) return;
    if (typeof window.MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      toast(t('voiceUnavailable'));
      return;
    }
    cancelled = false;
    try {
      if (!mediaStream || !mediaStream.getTracks().some((track) => track.readyState === 'live')) {
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
    } catch (err) {
      toast(
        err?.name === 'NotAllowedError' || err?.name === 'SecurityError'
          ? t('voicePermission')
          : t('voiceUnavailable'),
      );
      return;
    }
    // 授权弹窗期间已经松手：这次不算录音
    if (!pressActive) return;
    const mime = pickAudioMime();
    try {
      recorder = mime
        ? new MediaRecorder(mediaStream, { mimeType: mime })
        : new MediaRecorder(mediaStream);
    } catch {
      try {
        recorder = new MediaRecorder(mediaStream);
      } catch {
        toast(t('voiceUnavailable'));
        resetVoice();
        return;
      }
    }
    chunks = [];
    recorder.ondataavailable = (event) => {
      if (event.data?.size) chunks.push(event.data);
    };
    recorder.onerror = () => {
      toast(t('voiceFailed'));
      resetVoice();
    };
    recorder.onstop = () => {
      const send = pendingSend && !cancelled;
      const duration = pendingDuration;
      const type = recorder?.mimeType || chunks[0]?.type || 'audio/webm';
      const blob = new Blob(chunks, { type });
      const text = stopTranscript();
      resetVoice();
      if (!send) return;
      if (duration < 0.6) {
        toast(t('voiceTooShort'));
        return;
      }
      uploadVoice(blob, duration, text);
    };
    startedAt = Date.now();
    recording = true;
    try {
      recorder.start(1000);
    } catch {
      toast(t('voiceFailed'));
      resetVoice();
      return;
    }
    clearInterval(voiceTick);
    // 不限制时长，用户说多久录多久
    voiceTick = setInterval(paintVoice, 150);
    paintVoice();
    // 等录音的音频会话稳定后再开转写，减少抢占麦克风
    setTimeout(() => {
      if (recording) startTranscript();
    }, 500);
  };

  const stopRecording = (send) => {
    pendingSend = !!send;
    if (!recording || !recorder) {
      resetVoice();
      return;
    }
    pendingDuration = (Date.now() - startedAt) / 1000;
    recording = false;
    clearInterval(voiceTick);
    voiceTick = 0;
    try {
      recorder.stop();
    } catch {
      resetVoice();
    }
  };

  /* 长按说话：按住开始录音，松开发送，上滑或移出按钮取消 */
  const onPressMove = (event) => {
    if (!pressActive) return;
    const rect = voiceHold.getBoundingClientRect();
    const slideUp = startY - event.clientY > 56;
    const outside =
      event.clientX < rect.left - 24 ||
      event.clientX > rect.right + 24 ||
      event.clientY > rect.bottom + 80;
    if (slideUp || outside) cancelled = true;
    if (recording) paintVoice();
  };

  const endPress = (forceCancel = false) => {
    if (!pressActive) return;
    document.removeEventListener('pointermove', onPressMove);
    document.removeEventListener('pointerup', onPressUp);
    document.removeEventListener('pointercancel', onPressCancel);
    pressActive = false;
    if (forceCancel) cancelled = true;
    stopRecording(!cancelled);
  };

  function onPressUp() {
    endPress(false);
  }
  function onPressCancel() {
    endPress(true);
  }

  voiceHold.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    if (recording || pressActive) return;
    pressActive = true;
    cancelled = false;
    startY = event.clientY;
    document.addEventListener('pointermove', onPressMove);
    document.addEventListener('pointerup', onPressUp);
    document.addEventListener('pointercancel', onPressCancel);
    startRecording();
  });

  /** 进入语音模式时先要一次麦克风权限，并把这条流留给录音复用 */
  const warmMic = () => {
    if (micWarmed) return;
    micWarmed = true;
    if (!navigator.mediaDevices?.getUserMedia) return;
    if (mediaStream && mediaStream.getTracks().some((track) => track.readyState === 'live')) return;
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        // 复用同一条流：部分安卓机重复申请麦克风会拿到静音轨道
        mediaStream = stream;
        for (const track of stream.getTracks()) {
          track.addEventListener('ended', () => {
            if (mediaStream === stream) mediaStream = null;
          });
        }
      })
      .catch(() => {});
  };

  function enterVoice() {
    closeEmoji(false);
    form.hidden = true;
    voiceBar.hidden = false;
    input.blur();
    paintVoice();
    warmMic();
  }

  function exitVoice() {
    stopRecording(false);
    form.hidden = false;
    voiceBar.hidden = true;
    paintVoice();
  }

  const form = h('form', { class: 'composer' }, plusBtn, input, micBtn, emojiBtn, sendBtn);

  /* 引用条：双击消息后出现在输入框上方，可取消 */
  const quoteMain = h('div', { class: 'quote-bar-main' });
  const quoteBar = h(
    'div',
    { class: 'quote-bar', hidden: true },
    quoteMain,
    h('button', {
      class: 'quote-bar-close',
      type: 'button',
      'aria-label': '取消引用',
      html: svg('close', 14, 2.4),
      onclick: () => {
        chatQuote = null;
        paintChatQuote();
      },
    }),
  );
  chatQuote = null;
  paintChatQuote = () => {
    quoteBar.hidden = !chatQuote;
    quoteMain.replaceChildren(
      ...(chatQuote
        ? [h('b', { text: `${chatQuote.senderName}：` }), h('span', { text: chatQuote.content })]
        : []),
    );
  };
  quotePicker = (msg) => {
    chatQuote = buildQuote(msg);
    paintChatQuote();
  };

  const header = h(
    'header',
    { class: 'bar' },
    h('button', {
      class: 'icon-btn',
      type: 'button',
      'aria-label': '返回好友列表',
      html: svg('back', 22, 1.9),
      onclick: friendsScreen,
    }),
    group
      ? h(
          'button',
          { class: 'chat-head', type: 'button', onclick: () => groupMenu(group) },
          avatarEl(group.avatar, 36),
          h('div', { class: 'who' }, name, status),
        )
      : h('div', { class: 'who' }, name, status),
    h(
      'div',
      { class: 'bar-actions' },
      h('button', { class: 'icon-btn', 'aria-label': '更多', html: svg('more', 22, 2), onclick: settingsSheet }),
    ),
  );

  root.replaceChildren(h('div', { class: 'screen' }, header, list, quoteBar, form, emojiPanel, voiceBar));
  chatRefs = { list, input, sendBtn, status, name, emojiPanel, emojiBtn };

  function insertEmoji(emoji) {
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    input.value = input.value.slice(0, start) + emoji + input.value.slice(end);
    const pos = start + emoji.length;
    // 表情面板打开时不唤起键盘，直接插到光标位置
    if (emojiPanel.hidden) input.focus();
    input.setSelectionRange(pos, pos);
    sendBtn.disabled = !input.value.trim();
  }

  input.addEventListener('input', () => {
    sendBtn.disabled = !input.value.trim();
    emitTyping(!!input.value.trim());
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      submitText();
    }
  });

  /** 表情面板打开时按钮变成键盘图标，关闭时恢复表情图标 */
  const paintEmojiBtn = () => {
    const open = !emojiPanel.hidden;
    emojiBtn.classList.toggle('on', open);
    emojiBtn.innerHTML = open ? svg('keyboard', 22, 1.7) : svg('smile', 23, 1.7);
    emojiBtn.setAttribute('aria-label', open ? '键盘' : '表情');
  };

  const openEmoji = () => {
    emojiPanel.hidden = false;
    paintEmojiBtn();
    // 先收起系统键盘，面板才能完整露出
    input.blur();
    if (!input.value) emitTyping(false);
    requestAnimationFrame(toBottom);
  };

  const closeEmoji = (focusInput = false) => {
    if (emojiPanel.hidden) return;
    emojiPanel.hidden = true;
    paintEmojiBtn();
    if (focusInput) input.focus();
    requestAnimationFrame(toBottom);
  };

  emojiBtn.addEventListener('click', () => {
    if (emojiPanel.hidden) openEmoji();
    else closeEmoji(true);
  });

  // 直接点输入框时收起表情面板，把键盘让出来
  input.addEventListener('focus', () => closeEmoji(false));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submitText();
  });

  imagePicker.addEventListener('change', async () => {
    const picked = imagePicker.files?.[0];
    imagePicker.value = '';
    if (!picked) return;
    try {
      toast('正在上传');
      const dataUrl = await compressImage(picked, 1400, 0.82);
      const res = await api.upload(dataUrl);
      const msg = await sendChatMessage('image', res.url);
      appendMessages([msg]);
    } catch (e) {
      toast(e.message);
    }
  });

  filePicker.addEventListener('change', async () => {
    const picked = filePicker.files?.[0];
    filePicker.value = '';
    if (!picked) return;
    await sendFile(picked);
  });

  renderStatus();
  renderMessages();
  startSync();
  startFriendsWatch();

  // 键盘弹起 / 收起时保持最新的消息可见
  const onViewportResize = () => {
    if (nearBottom()) requestAnimationFrame(toBottom);
  };
  window.visualViewport?.addEventListener('resize', onViewportResize);

  stopVoiceSession = () => {
    if (recording) stopRecording(false);
    else resetVoice();
    window.visualViewport?.removeEventListener('resize', onViewportResize);
  };
}

/** 空间：仿 X 的动态流，支持图片、视频、点赞、评论，实时同步 */
let spaceTimer = 0;
let spaceSocket = null;

function stopSpace() {
  clearInterval(spaceTimer);
  spaceTimer = 0;
  spacePushHandler = null;
  spaceSocket?.disconnect();
  spaceSocket = null;
}

function shortTime(ts) {
  const value = Number(ts);
  if (!value || !Number.isFinite(value)) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const today = new Date();
  const time = new Intl.DateTimeFormat(intlLocale(), {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  if (date.toDateString() === today.toDateString()) return time;
  const day = new Intl.DateTimeFormat(intlLocale(), { month: 'short', day: 'numeric' }).format(date);
  return `${day} ${time}`;
}

function feedTime(ts) {
  const value = Number(ts);
  if (!value || !Number.isFinite(value)) return '—';
  const diff = Date.now() - value;
  if (diff < 60000) return t('justNow');
  if (diff < 3600000) return `${Math.max(1, Math.floor(diff / 60000))}m`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
  return shortTime(ts);
}

/** 粗略判断正文语种，用于决定是否展示翻译入口 */
function guessLang(text) {
  const value = String(text || '');
  if (!value.trim()) return '';
  if (/[\u0600-\u06ff]/.test(value)) return 'ar';
  if (/[\u3040-\u30ff]/.test(value)) return 'ja';
  if (/[\uac00-\ud7af]/.test(value)) return 'ko';
  if (/[\u4e00-\u9fff]/.test(value)) return 'zh';
  if (/[\u0400-\u04ff]/.test(value)) return 'ru';
  if (/\b(le|la|les|des|une|est|vous|nous|pour|avec)\b/i.test(value)) return 'fr';
  if (/\b(der|die|das|und|ist|nicht|mit|für|ein)\b/i.test(value)) return 'de';
  if (/\b(el|los|las|una|que|por|para|con|es)\b/i.test(value)) return 'es';
  if (/\b(o|os|as|uma|não|para|com|você)\b/i.test(value)) return 'pt';
  return 'en';
}

const shouldTranslate = (text) => {
  const lang = guessLang(text);
  return !!lang && lang !== getLanguage();
};

function isImageAvatar(value) {
  return typeof value === 'string' && (value.startsWith('/uploads/') || /^https?:\/\//.test(value));
}

function avatarEl(value, size = 40, verified = false, verifyType = '') {
  return h(
    'div',
    { class: `avatar a${size}${verified ? ' is-verified' : ''}` },
    isImageAvatar(value) ? h('img', { src: asset(value), alt: '', loading: 'lazy' }) : value || '🐻',
    verified
      ? h('span', {
          class: 'avatar-verified',
          'aria-label': verifyTypeInfo(verifyType).label,
          html: verifiedSvg(Math.max(10, Math.round(size * 0.26)), verifyType),
        })
      : null,
  );
}

/** 昵称旁的认证徽章，颜色随认证类型变化 */
function verifiedBadge(size = 14, type = '') {
  return h('span', {
    class: 'verified-badge',
    'aria-label': verifyTypeInfo(type).label,
    html: verifiedSvg(size, type),
  });
}

/** Meier 时刻体系里的展示名：优先使用 Meier 时刻昵称，未设置时回落到账号昵称 */
function meierName(user) {
  return user?.meierNickname || user?.nickname || t('user');
}

function showImage(url) {
  lightbox.querySelector('img').src = url;
  lightbox.hidden = false;
}

/** 文件扩展名标签 */
function fileExt(name) {
  const ext = String(name || '').split('.').pop().slice(0, 4).toUpperCase();
  return /^[A-Z0-9]{1,4}$/.test(ext) ? ext : 'FILE';
}

/** 动态里的文件附件：简洁卡片，不做厚重容器 */
function postFileCard(file) {
  return h(
    'a',
    {
      class: 'post-file',
      href: asset(file.url || ''),
      target: '_blank',
      rel: 'noreferrer',
      onclick: (e) => e.stopPropagation(),
    },
    h('span', { class: 'post-file-ext', text: fileExt(file.name) }),
    h(
      'span',
      { class: 'post-file-main' },
      h('b', { text: file.name || '文件' }),
      h('span', { text: Number(file.size) ? formatSize(Number(file.size)) : '附件' }),
    ),
    h('span', { class: 'post-file-dl', html: svg('download', 17, 1.7) }),
  );
}

/** 图片、视频、文件统一媒体区：宽度跟随正文 */
function mediaGridEl(media) {
  const rows = Array.isArray(media) ? media : [];
  const images = rows.filter((m) => m.type === 'image' || m.type === 'video');
  const files = rows.filter((m) => m.type === 'file');
  return h(
    'div',
    { class: 'post-media' },
    images.length
      ? h(
          'div',
          { class: `media-grid n${Math.min(images.length, 4)}` },
          ...images.map((m) =>
            m.type === 'video'
              ? h(
                  'div',
                  { class: 'media-cell' },
                  h('video', { src: asset(m.url), controls: true, playsinline: true, preload: 'metadata' }),
                )
              : h(
                  'button',
                  { class: 'media-cell', type: 'button', onclick: () => showImage(asset(m.url)) },
                  h('img', { src: asset(m.url), alt: '', loading: 'lazy' }),
                ),
          ),
        )
      : null,
    files.length
      ? h('div', { class: 'post-files' }, ...files.map(postFileCard))
      : null,
  );
}

/* --------------------------- 语音 / 分享消息 --------------------------- */

function voiceDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

let voicePlayer = null;
let voiceTickTimer = 0;

/** 语音 Audio 实例缓存：列表重渲染时复用同一个对象，避免播到一半被销毁而没声音 */
const voiceAudios = new Map();

function voiceAudioFor(url) {
  const cached = voiceAudios.get(url);
  if (cached) return cached;
  const audio = new Audio(url);
  audio.preload = 'auto';
  voiceAudios.set(url, audio);
  if (voiceAudios.size > 40) {
    for (const [key, item] of voiceAudios) {
      if (item === voicePlayer) continue;
      item.pause();
      voiceAudios.delete(key);
      break;
    }
  }
  return audio;
}

/** 语音气泡：播放按钮 + 进度 + 剩余时长 */
function voiceBubble(msg) {
  let meta = {};
  try {
    meta = JSON.parse(msg.content) || {};
  } catch {
    meta = {};
  }
  const total = Math.max(1, Math.round(Number(meta.duration) || 0));
  const audio = voiceAudioFor(asset(meta.url || ''));
  const btn = h('button', {
    class: 'voice-play',
    type: 'button',
    'aria-label': t('play'),
    html: svg('play', 14, 2),
  });
  const fill = h('span', { class: 'voice-progress-fill' });
  const time = h('span', { class: 'voice-duration', text: voiceDuration(total) });
  const spoken = String(meta.text || '').trim();
  const wrap = h(
    'div',
    { class: 'voice-bubble' },
    btn,
    h('span', { class: 'voice-progress' }, fill),
    time,
  );
  // 长按气泡：有转写文字就展开/收起，没有就去云端识别一次
  const textEl = h('div', { class: 'voice-text', hidden: true, text: spoken });
  wrap.append(textEl);
  let asking = false;
  const toggleText = async () => {
    if (textEl.textContent) {
      textEl.hidden = !textEl.hidden;
      return;
    }
    if (asking) return;
    asking = true;
    toast(t('asrLoading'));
    try {
      const res = await api.asr(meta.url || '');
      const text = String(res?.text || '').trim();
      textEl.textContent = text;
      textEl.hidden = false;
      if (!text) toast(t('asrEmpty'));
    } catch (e) {
      toast(e?.message || t('asrFailed'));
    } finally {
      asking = false;
    }
  };
  let pressTimer = 0;
  let pressX = 0;
  let pressY = 0;
  const clearPress = () => {
    clearTimeout(pressTimer);
    pressTimer = 0;
  };
  wrap.addEventListener('pointerdown', (event) => {
    if (event.target.closest('.voice-play')) return;
    pressX = event.clientX;
    pressY = event.clientY;
    clearPress();
    pressTimer = setTimeout(() => {
      pressTimer = 0;
      toggleText();
    }, 480);
  });
  wrap.addEventListener('pointermove', (event) => {
    if (!pressTimer) return;
    if (Math.abs(event.clientX - pressX) > 10 || Math.abs(event.clientY - pressY) > 10) clearPress();
  });
  wrap.addEventListener('pointerup', clearPress);
  wrap.addEventListener('pointercancel', clearPress);
  wrap.addEventListener('contextmenu', (event) => event.preventDefault());
  const paint = () => {
    const length = audio.duration && Number.isFinite(audio.duration) ? audio.duration : total;
    fill.style.width = `${Math.min(100, (audio.currentTime / (length || 1)) * 100)}%`;
    time.textContent = voiceDuration(Math.max(0, length - audio.currentTime));
  };
  let wantPlay = false;
  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (voicePlayer && voicePlayer !== audio) voicePlayer.pause();
    voicePlayer = audio;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    wantPlay = true;
    // 还没加载过就先 load，播不动时再给一次明确的提示
    if (audio.error || audio.readyState === 0) audio.load();
    const playing = audio.play();
    if (playing?.catch) playing.catch(() => toast(t('voicePlayFailed')));
  });
  audio.onplay = () => {
    wantPlay = false;
    btn.innerHTML = svg('pause', 14, 2);
    clearInterval(voiceTickTimer);
    voiceTickTimer = setInterval(paint, 160);
  };
  audio.onpause = () => {
    btn.innerHTML = svg('play', 14, 2);
    clearInterval(voiceTickTimer);
    voiceTickTimer = 0;
    paint();
  };
  audio.onended = () => {
    btn.innerHTML = svg('play', 14, 2);
    clearInterval(voiceTickTimer);
    voiceTickTimer = 0;
    audio.currentTime = 0;
    fill.style.width = '0%';
    time.textContent = voiceDuration(total);
  };
  audio.onerror = () => {
    btn.innerHTML = svg('play', 14, 2);
    clearInterval(voiceTickTimer);
    voiceTickTimer = 0;
    if (wantPlay) {
      wantPlay = false;
      toast(t('voicePlayFailed'));
    }
  };
  return wrap;
}

const sharedPostCache = new Map();

function goToPost(postId) {
  const url = new URL(location.href);
  url.searchParams.set('post', postId);
  history.replaceState(null, '', url.toString());
  spaceScreen();
}

/** 分享到聊天的动态：接收方按自己的权限重新拉取，无权限不展示内容 */
function sharedPostBubble(msg) {
  let meta = {};
  try {
    meta = JSON.parse(msg.content) || {};
  } catch {
    meta = {};
  }
  const postId = String(meta.postId || '');
  const wrap = h(
    'div',
    { class: 'shared-post-bubble' },
    h('span', { class: 'shared-post-label', text: t('sharedPost') }),
    h('p', { class: 'shared-post-loading', text: t('loading') }),
  );
  if (!postId) {
    wrap.replaceChildren(
      h('span', { class: 'shared-post-label', text: t('sharedPost') }),
      h('p', { class: 'shared-post-error', text: t('postUnavailable') }),
    );
    return wrap;
  }
  const render = (post) => {
    wrap.replaceChildren(
      h('span', { class: 'shared-post-label', text: t('sharedPost') }),
      h(
        'div',
        { class: 'shared-post-head' },
        avatarEl(post.author?.avatar, 28),
        h('b', { text: meierName(post.author) }),
        h('span', { class: 'shared-post-handle', text: `@${post.author?.handle || ''}` }),
      ),
      post.text
        ? h('p', { class: 'shared-post-text', text: post.text.slice(0, 140) })
        : h('p', { class: 'shared-post-text', text: post.media?.length ? t('imagePreview') : '' }),
      h('button', {
        class: 'shared-post-open',
        type: 'button',
        text: t('sharedPostOpen'),
        onclick: (event) => {
          event.stopPropagation();
          goToPost(postId);
        },
      }),
    );
  };
  const cached = sharedPostCache.get(postId);
  if (cached) {
    render(cached);
    return wrap;
  }
  api
    .post(postId)
    .then((post) => {
      sharedPostCache.set(postId, post);
      render(post);
    })
    .catch((error) => {
      wrap.replaceChildren(
        h('span', { class: 'shared-post-label', text: t('sharedPost') }),
        h('p', {
          class: 'shared-post-error',
          text: error?.status === 403 ? t('noPermissionPost') : t('postUnavailable'),
        }),
      );
    });
  return wrap;
}



const VISIBILITY_META = {
  public: { labelKey: 'visPublic', nameKey: 'visPublic', icon: 'globe', descKey: 'visPublicDesc' },
  friends: { labelKey: 'visFriends', nameKey: 'visFriends', icon: 'users', descKey: 'visFriendsDesc' },
  private: { labelKey: 'visPrivate', nameKey: 'visPrivate', icon: 'lock', descKey: 'visPrivateDesc' },
};

const visibilityOf = (post) =>
  VISIBILITY_META[post?.visibility] ? post.visibility : 'public';

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 空间页独立 socket：和聊天页互不影响，断开后由轮询兜底 */
function connectSpaceSocket(handler) {
  spacePushHandler = handler;
  loadSocketLib().then((ok) => {
    if (!ok || state.view !== 'space') return;
    try {
      const socket = window.io(SOCKET_URL, { path: SOCKET_PATH, auth: { token: getToken() } });
      spaceSocket = socket;
      socket.on('space:update', (payload) => spacePushHandler?.(payload));
    } catch {
      /* 连接失败时继续轮询 */
    }
  });
}

function spaceScreen(owner, opts = {}) {
  const fromChat = state.view === 'chat';
  state.view = 'space';
  stopSync();
  stopSpace();
  state.socket?.disconnect();
  state.socket = null;
  markSpaceNews(false);

  const me = state.me;
  let mode = opts.reposts
    ? 'reposts'
    : owner && owner.id !== me?.id
      ? 'profile'
      : opts.profile
        ? 'profile'
        : 'feed';
  let profileUser = mode === 'profile' ? owner || me : null;
  let profileStats = null;

  const posts = new Map();
  const expanded = new Set();
  const inlineDrafts = new Map();
  let detailId = null;
  let detailOpen = false;
  let detailBusy = false;
  let detailTimer = 0;
  let replyTarget = null;
  let draftVisibility = 'public';
  let draftQuote = null;
  let draftMedia = [];
  let uploading = false;
  let firstLoad = true;
  let feedHasMore = false;
  let feedTopId = '';
  let loadingMore = false;
  let pulling = false;
  let pullStart = 0;
  const loadStartedAt = Date.now();

  /* ------------------------- 动态翻译 ------------------------- */
  const translations = new Map();
  const repaint = () => (detailOpen ? paintDetail() : renderList());
  const translationText = (post) => String(post.repostOf?.text || post.text || '').trim();

  const runTranslate = async (post) => {
    const text = translationText(post).slice(0, 1000);
    if (!text) return;
    translations.set(post.id, { loading: true });
    repaint();
    try {
      const data = await api.translate(text, getLanguage());
      translations.set(post.id, {
        translated: data.translated,
        target: data.target,
        source: data.source,
        provider: data.provider,
        version: data.version,
        translatedAt: data.translatedAt,
        visible: true,
      });
    } catch (e) {
      translations.set(post.id, { error: e.message || t('translateFailed') });
    }
    repaint();
  };

  const translateAction = (post) => {
    if (!shouldTranslate(translationText(post))) return null;
    const row = translations.get(post.id);
    const on = !!row?.translated || !!row?.loading;
    return h(
      'button',
      {
        class: `act${on ? ' on' : ''}`,
        type: 'button',
        'aria-label': t('translate'),
        title: t('translate'),
        onclick: async (e) => {
          e.stopPropagation();
          if (row?.translated) {
            translations.set(post.id, { ...row, visible: row.visible === false });
            repaint();
            return;
          }
          await runTranslate(post);
        },
      },
      h('span', { class: 'act-icon', html: svg('translate', 20, 1.7) }),
    );
  };

  const translationBlock = (post) => {
    const row = translations.get(post.id);
    if (!row) return null;
    if (row.error && !row.translated) {
      return h(
        'div',
        { class: 'translate-block' },
        h('span', { class: 'translate-error', text: row.error }),
        h('button', {
          class: 'translate-btn',
          type: 'button',
          text: t('retry'),
          onclick: (e) => {
            e.stopPropagation();
            runTranslate(post);
          },
        }),
      );
    }
    if (row.loading && !row.translated) {
      return h(
        'div',
        { class: 'translate-block' },
        h('span', { class: 'translate-loading', html: svg('translate', 14, 1.7) }),
        h('span', { text: t('loading') }),
      );
    }
    if (!row.translated || row.visible === false) return null;
    return h(
      'div',
      { class: 'translate-block' },
      h('span', { class: 'translate-tag', text: t('translationLabel') }),
      h('p', { class: 'translate-text', text: row.translated }),
      h('button', {
        class: 'translate-btn',
        type: 'button',
        text: t('showOriginal'),
        onclick: (e) => {
          e.stopPropagation();
          translations.set(post.id, { ...row, visible: false });
          repaint();
        },
      }),
    );
  };

  // 每个已关注用户最新一条动态的时间，和用户已查看的时间做对比，决定头像是否显示新动态提醒
  const seenKey = `meier.seenPosts.${me?.id || ''}`;
  let seenPosts = {};
  try {
    seenPosts = JSON.parse(localStorage.getItem(seenKey) || '{}') || {};
  } catch {
    seenPosts = {};
  }
  const latestPosts = new Map();
  let notifUnread = 0;

  const saveSeen = () => {
    try {
      localStorage.setItem(seenKey, JSON.stringify(seenPosts));
    } catch {
      /* 隐私模式下可能写不进去 */
    }
  };

  const hasNews = (user) => {
    if (!user || user.id === me?.id) return false;
    return (latestPosts.get(user.id) || 0) > (seenPosts[user.id] || 0);
  };

  const markSeen = (userId) => {
    if (!userId) return;
    const latest = latestPosts.get(userId) || 0;
    seenPosts[userId] = Math.max(seenPosts[userId] || 0, latest || Date.now());
    saveSeen();
  };

  const syncLatest = (rows) => {
    for (const post of rows || []) {
      const ts = post?.createdAt || 0;
      if (ts > (latestPosts.get(post.authorId) || 0)) latestPosts.set(post.authorId, ts);
    }
  };

  /** 空间里只展示头像，更换头像统一放在首页菜单的个人卡片里 */
  const avatarControl = (value, size, verified = false, verifyType = '') =>
    h('span', { class: 'avatar-slot' }, avatarEl(value, size, verified, verifyType));

  const listScroll = h('div', { class: 'space-scroll' });
  /** 骨架屏与真实 X 卡片同结构：头像列 + 头部 + 正文 + 媒体 + 操作栏 */
  const skeletonCard = (withMedia = true) =>
    h(
      'div',
      { class: 'post-card skel-card', 'aria-hidden': 'true' },
      h('div', { class: 'pc-avatar' }, h('span', { class: 'skel skel-avatar' })),
      h(
        'div',
        { class: 'pc-main' },
        h(
          'div',
          { class: 'pc-head' },
          h('span', { class: 'skel skel-name' }),
          h('span', { class: 'skel skel-handle' }),
          h('span', { class: 'skel skel-time' }),
        ),
        h('span', { class: 'skel skel-line w90' }),
        h('span', { class: 'skel skel-line w70' }),
        withMedia ? h('span', { class: 'skel skel-photo' }) : null,
        h(
          'div',
          { class: 'pc-actions skel-actions' },
          ...[0, 1, 2, 3].map(() => h('span', { class: 'skel skel-act' })),
        ),
      ),
    );
  const feed = h(
    'div',
    { class: 'space-feed' },
    h('div', { class: 'space-skeleton' }, ...[0, 1, 2].map((i) => skeletonCard(i === 0))),
  );
  const listView = h('div', { class: 'space-view' });
  const detailBody = h('div', { class: 'detail' });
  const detailScroll = h('div', { class: 'space-scroll' });
  const detailView = h('div', { class: 'space-view', hidden: true });

  const backBtn = h('button', { class: 'icon-btn', 'aria-label': '返回', html: svg('back', 22, 1.9) });
  const titleEl = h('span', { class: 'name', text: t('space') });
  const barSub = h('span', { class: 'bar-sub', hidden: true });
  const titleWrap = h('div', { class: 'bar-titles' }, titleEl, barSub);
  const bellDot = h('span', { class: 'bell-dot', hidden: true });
  const bellBtn = h(
    'button',
    { class: 'icon-btn bell-btn', type: 'button', 'aria-label': '通知' },
    h('span', { class: 'bell-ico', html: svg('bell', 21, 1.7) }),
    bellDot,
  );
  const searchBtn = h('button', {
    class: 'icon-btn',
    type: 'button',
    'aria-label': '搜索',
    html: svg('search', 21, 1.9),
    onclick: () => openSearch(),
  });
  let reviewPending = 0;
  const reviewDot = h('span', { class: 'icon-badge', hidden: true });
  const reviewBtn = isAdmin()
    ? h(
        'button',
        {
          class: 'icon-btn review-icon',
          type: 'button',
          'aria-label': '举报审核',
          title: '举报审核',
          html: svg('shield', 21, 1.8),
          onclick: () => adminReviewDialog((pending) => {
            reviewPending = pending;
            paintReviewBadge();
          }),
        },
        reviewDot,
      )
    : null;
  const paintReviewBadge = () => {
    if (!reviewDot) return;
    reviewDot.hidden = reviewPending <= 0;
    reviewDot.textContent = reviewPending > 99 ? '99+' : String(reviewPending);
  };
  const refreshReviewCount = async () => {
    if (!isAdmin()) return;
    try {
      const data = await api.adminReports('');
      reviewPending = Number(data.pending) || 0;
      paintReviewBadge();
    } catch {
      /* 网络抖动忽略 */
    }
  };
  const header = h(
    'header',
    { class: 'bar' },
    backBtn,
    titleWrap,
    h('div', { class: 'bar-actions' }, reviewBtn, searchBtn, bellBtn),
  );

  // 搜索栏：展开后横向铺满整个顶栏，替换原来的标题
  const searchInput = h('input', {
    class: 'search-input',
    type: 'search',
    placeholder: t('searchPlaceholder'),
    autocomplete: 'off',
    enterkeyhint: 'search',
  });
  const searchClear = h('button', {
    class: 'search-clear',
    type: 'button',
    'aria-label': '清空',
    hidden: true,
    html: svg('close', 12, 2.4),
  });
  const searchBackBtn = h('button', {
    class: 'icon-btn',
    type: 'button',
    'aria-label': '返回',
    html: svg('back', 22, 1.9),
    onclick: () => closeSearch(),
  });
  const searchCancelBtn = h('button', {
    class: 'search-cancel',
    type: 'button',
    text: '取消',
    onclick: () => closeSearch(),
  });
  const searchBar = h(
    'header',
    { class: 'bar search-bar', hidden: true },
    searchBackBtn,
    h(
      'div',
      { class: 'search-field' },
      h('span', { class: 'search-ico', html: svg('search', 18, 2) }),
      searchInput,
      searchClear,
    ),
    searchCancelBtn,
  );
  const searchResults = h('div', { class: 'search-page' });
  const searchScroll = h('div', { class: 'space-scroll' }, searchResults);
  const searchView = h('div', { class: 'space-view search-view', hidden: true }, searchScroll);
  let searchOpen = false;
  let searchSeq = 0;

  // 顶部横向头像列表：第一位固定是「我」，后面依次是已关注的人
  const switcher = h('div', { class: 'space-switcher' });
  const profileCard = h('div', { class: 'mp-card', hidden: true });
  let switcherSig = '';

  const paintSwitcher = (force = false) => {
    const rows = [
      { user: me, mine: true },
      ...(state.following || []).map((user) => ({ user, mine: false })),
    ];
    const sig = [
      mode,
      profileUser?.id || '',
      rows.map(({ user, mine }) => `${user?.id || ''}:${!mine && hasNews(user) ? 1 : 0}`).join(','),
    ].join('|');
    if (!force && sig === switcherSig) return;
    switcherSig = sig;
    switcher.replaceChildren(
      ...rows.map(({ user, mine }) => {
        const on = mine
          ? mode === 'feed' || profileUser?.id === me?.id
          : mode === 'profile' && profileUser?.id === user.id;
        const news = !mine && hasNews(user);
        return h(
          'button',
          {
            class: `space-chip${on ? ' on' : ''}${news ? ' has-news' : ''}`,
            type: 'button',
            onclick: () => {
              if (mine) showProfile(me);
              else showProfile(user);
            },
          },
          avatarEl(user?.avatar, 44, !!user?.verified, user?.verifyType),
          h(
            'span',
            { class: 'space-chip-name' },
            mine ? t('me') : meierName(user),
            !mine && user?.verified ? verifiedBadge(11, user?.verifyType) : null,
          ),
        );
      }),
    );
  };

  const statItem = (value, label) =>
    h(
      'div',
      { class: 'mp-stat' },
      h('b', { text: value === null || value === undefined ? '—' : String(value) }),
      h('span', { text: label }),
    );

  const paintProfile = () => {
    if (mode !== 'profile' || !profileUser) {
      profileCard.hidden = true;
      return;
    }
    profileCard.hidden = false;
    const isMe = profileUser.id === me?.id;
    const followed = (state.following || []).some((u) => u.id === profileUser.id);
    const stats = profileStats || {};
    // 自己的主页不再放「改昵称 / 改 @名称」入口，统一收到侧边汉堡菜单里
    const profileAction = isMe
      ? null
      : h('button', {
          class: `follow-btn${followed ? ' on' : ''}`,
          type: 'button',
          text: followed ? t('following') : t('follow'),
          onclick: async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            try {
              if (followed) await api.unfollow(profileUser.id);
              else await api.follow(profileUser.id);
              applyFollowing(profileUser, !followed);
              paintProfile();
              load(true);
            } catch (err) {
              toast(err.message);
            } finally {
              btn.disabled = false;
            }
          },
        });
    // 注意：null 传给 replaceChildren 会变成字面量 "null"，这里先过滤
    const profileRows = [
      h(
        'div',
        { class: 'mp-top' },
        isImageAvatar(profileUser.avatar)
          ? h(
              'button',
              {
                class: 'avatar-link',
                type: 'button',
                'aria-label': '查看大图',
                onclick: () => showImage(profileUser.avatar),
              },
              avatarEl(profileUser.avatar, 44),
            )
          : avatarEl(profileUser.avatar, 44),
        h(
          'div',
          { class: 'mp-id' },
          h('b', { class: 'mp-name', text: meierName(profileUser) }),
          h('span', {
            class: 'mp-handle',
            text: `@${profileUser.handle || profileUser.publicId || ''}`,
          }),
          profileUser.verified
            ? h(
                'span',
                { class: 'mp-verify' },
                h('span', {
                  class: 'mp-verify-ico',
                  html: verifiedSvg(16, profileUser.verifyType),
                }),
                profileUser.verificationText
                  ? h('span', { class: 'mp-verify-text', text: profileUser.verificationText })
                  : null,
              )
            : null,
        ),
        profileAction,
      ),
      h(
        'div',
        { class: 'mp-stats' },
        statItem(stats.posts, '动态'),
        statItem(stats.following, '关注'),
        statItem(stats.followers, '粉丝'),
      ),
      isMe && !profileUser.verified
        ? h('button', {
            class: 'mini plain mp-verify-apply',
            type: 'button',
            text: '申请官方认证',
            onclick: () => verificationApplyDialog(),
          })
        : null,
      isAdmin() && !isMe
        ? h(
            'div',
            { class: 'mp-admin' },
            h('button', {
              class: 'mini plain',
              type: 'button',
              text: '封禁用户',
              onclick: () => banUserDialog(profileUser),
            }),
          )
        : null,
    ];
    profileCard.replaceChildren(...profileRows.filter(Boolean));
  };

  const textarea = h('textarea', {
    class: 'post-input',
    rows: 1,
    maxlength: 500,
    placeholder: '通过Meier时刻看见世界',
  });
  const publishBtn = h('button', { class: 'publish', type: 'button', text: t('publish'), disabled: true });
  const preview = h('div', { class: 'composer-preview', hidden: true });
  const imagePicker = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  const filePicker = h('input', { type: 'file', hidden: true });

  const visibilityBtn = h(
    'button',
    { class: 'tool visibility-tool', type: 'button', 'aria-label': '设置可见范围' },
    h('span', { class: 'vis-ico', html: svg('globe', 20, 1.7) }),
  );
  const syncVisibilityBtn = () => {
    const meta = VISIBILITY_META[draftVisibility];
    visibilityBtn.querySelector('.vis-ico').innerHTML = svg(meta.icon, 20, 1.7);
    visibilityBtn.title = t(meta.labelKey);
    visibilityBtn.setAttribute('aria-label', t(meta.labelKey));
  };
  syncVisibilityBtn();

  /** 三种可见范围选择：统一居中模态框，点击后立即生效 */
  const pickVisibility = (current, onPick) => {
    let selected = current;
    const options = Object.entries(VISIBILITY_META).map(([value, meta]) => {
      const check = h('span', {
        class: 'vis-option-check',
        hidden: value !== selected,
        html: svg('check', 16, 2.2),
      });
      const row = h(
        'button',
        {
          class: `vis-option${value === selected ? ' on' : ''}`,
          type: 'button',
        },
        h('span', { class: 'vis-option-ico', html: svg(meta.icon, 21, 1.7) }),
        h(
          'span',
          { class: 'vis-option-main' },
          h('b', { text: t(meta.nameKey) }),
          h('span', { text: t(meta.descKey) }),
        ),
        check,
      );
      row.addEventListener('click', () => {
        if (selected === value) return;
        selected = value;
        for (const el of options) {
          const on = el.dataset.value === value;
          el.classList.toggle('on', on);
          el.querySelector('.vis-option-check').hidden = !on;
        }
        onPick(value);
      });
      row.dataset.value = value;
      return row;
    });
    openModal({
      title: t('whoCanSee'),
      className: 'vis-modal',
      body: h('div', { class: 'vis-options' }, ...options),
    });
  };

  /** 引用预览：发帖页顶部显示被引用的原帖 */
  const quoteBox = h('div', { class: 'composer-quote', hidden: true });

  const paintQuote = () => {
    if (!draftQuote) {
      quoteBox.hidden = true;
      quoteBox.replaceChildren();
      return;
    }
    quoteBox.hidden = false;
    quoteBox.replaceChildren(
      h(
        'div',
        { class: 'cq-head' },
        h('span', { class: 'cq-name', text: meierName(draftQuote.author) }),
        h('button', {
          class: 'cq-close',
          type: 'button',
          'aria-label': '取消引用',
          html: svg('close', 16, 2),
          onclick: () => {
            draftQuote = null;
            paintQuote();
            syncPublish();
          },
        }),
      ),
      h('p', { class: 'cq-text', text: draftQuote.text || '（图片动态）' }),
    );
  };

  /** 「谁可以看」内联面板：只在发帖页里展开，不弹到别的页面 */
  const visInline = h('div', { class: 'vis-inline', hidden: true });

  const paintVisInline = () => {
    visInline.replaceChildren(
      ...Object.entries(VISIBILITY_META).map(([value, meta]) => {
        const on = value === draftVisibility;
        return h(
          'button',
          {
            class: `vis-inline-row${on ? ' on' : ''}`,
            type: 'button',
            onclick: () => {
              draftVisibility = value;
              syncVisibilityBtn();
              paintVisInline();
              visInline.hidden = true;
            },
          },
          h('span', { class: 'vis-option-ico', html: svg(meta.icon, 20, 1.7) }),
          h(
            'span',
            { class: 'vis-option-main' },
            h('b', { text: t(meta.nameKey) }),
            h('span', { text: t(meta.descKey) }),
          ),
          on ? h('span', { class: 'vis-option-check', html: svg('check', 16, 2.2) }) : null,
        );
      }),
    );
  };

  visibilityBtn.addEventListener('click', () => {
    paintVisInline();
    visInline.hidden = !visInline.hidden;
  });

  /** 全屏发帖页主体：媒体按钮在上、输入框在下，不展示头像 */
  const composer = h(
    'div',
    { class: 'composer-page' },
    h(
      'div',
      { class: 'composer-media-bar' },
      h('button', {
        class: 'tool',
        type: 'button',
        'aria-label': '加图片',
        html: svg('image', 20, 1.7),
        onclick: () => imagePicker.click(),
      }),
      h('button', {
        class: 'tool',
        type: 'button',
        'aria-label': '加视频或文件',
        html: svg('video', 20, 1.7),
        onclick: () => filePicker.click(),
      }),
      visibilityBtn,
    ),
    visInline,
    quoteBox,
    textarea,
    preview,
    imagePicker,
    filePicker,
  );

  /* ------------------------- 评论输入（含 @提及） ------------------------- */

  const replyContext = h('div', { class: 'reply-context', hidden: true });
  const replyContextText = h('span', { class: 'reply-context-text' });
  const replyContextClose = h('button', {
    class: 'reply-context-x',
    type: 'button',
    'aria-label': '取消回复',
    html: svg('close', 12, 2.2),
    onclick: () => cancelReplyTarget(),
  });
  replyContext.append(replyContextText, replyContextClose);

  const replyEditor = h('div', {
    class: 'reply-input reply-editor',
    contenteditable: 'true',
    role: 'textbox',
    'aria-label': t('replyPlaceholder'),
    'data-placeholder': t('replyPlaceholder'),
    spellcheck: 'false',
  });
  const replyBtn = h('button', { class: 'reply-send', type: 'button', text: t('reply'), disabled: true });
  const mentionPop = h('div', { class: 'mention-pop', hidden: true });
  const replyBar = h(
    'div',
    { class: 'reply-bar' },
    replyContext,
    h('div', { class: 'reply-row' }, avatarEl(state.me?.avatar, 32), replyEditor, replyBtn),
    mentionPop,
  );

  const editorText = () => {
    let out = '';
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) out += child.textContent;
        else if (child.nodeType === Node.ELEMENT_NODE) {
          if (child.dataset?.mention) out += `@${child.dataset.handle || ''}`;
          else if (child.tagName === 'BR') out += '\n';
          else out += child.textContent;
        }
      }
    };
    walk(replyEditor);
    return out;
  };

  const editorMentions = () => {
    const out = [];
    replyEditor.querySelectorAll('[data-mention]').forEach((el) => {
      const id = el.dataset.id;
      const handle = el.dataset.handle;
      if (id && handle && !out.some((m) => m.id === id)) out.push({ id, handle });
    });
    return out;
  };

  const syncReplyBtn = () => {
    replyBtn.disabled = !editorText().trim();
  };

  const paintReplyContext = () => {
    replyContext.hidden = !replyTarget;
    if (replyTarget) {
      replyContextText.textContent = `${t('replyTo')} ${meierName(replyTarget.author)} @${
        replyTarget.author?.handle || ''
      }`;
    }
  };

  function cancelReplyTarget() {
    replyTarget = null;
    paintReplyContext();
  }

  function startReply(comment) {
    replyTarget = comment;
    paintReplyContext();
    replyEditor.focus();
  }

  let mentionQuery = '';
  let mentionRangeInfo = null;
  let mentionTimer = 0;
  let mentionSeq = 0;

  const closeMentionPop = () => {
    mentionPop.hidden = true;
    mentionPop.replaceChildren();
    mentionQuery = '';
  };

  const mentionCandidates = () => {
    const rows = [...(state.following || []), ...(state.friends || []).map((f) => f.user)];
    const seen = new Set();
    return rows.filter((user) => {
      if (!user?.id || user.id === me?.id || seen.has(user.id)) return false;
      seen.add(user.id);
      return true;
    });
  };

  const renderMentionList = (users) => {
    if (!users.length) {
      closeMentionPop();
      return;
    }
    mentionPop.replaceChildren(
      ...users.slice(0, 6).map((user) =>
        h(
          'button',
          {
            class: 'mention-item',
            type: 'button',
            onmousedown: (e) => e.preventDefault(),
            onclick: () => insertMention(user),
          },
          avatarEl(user.avatar, 28),
          h(
            'span',
            { class: 'mention-info' },
            h('b', { text: meierName(user) }),
            h('span', { text: `@${user.handle || user.publicId || ''}` }),
          ),
        ),
      ),
    );
    mentionPop.hidden = false;
  };

  const lookupMentions = async (query) => {
    if (!query) {
      renderMentionList(mentionCandidates());
      return;
    }
    const seq = ++mentionSeq;
    try {
      const data = await api.search(query);
      if (seq !== mentionSeq) return;
      renderMentionList((data.users || []).filter((user) => user.id !== me?.id));
    } catch {
      if (seq === mentionSeq) closeMentionPop();
    }
  };

  const findMentionQuery = () => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    if (!range.collapsed) return null;
    const node = range.startContainer;
    if (node.nodeType !== Node.TEXT_NODE || !replyEditor.contains(node)) return null;
    const before = node.textContent.slice(0, range.startOffset);
    const match = /@([A-Za-z0-9_\u4e00-\u9fa5]{0,20})$/.exec(before);
    if (!match) return null;
    return { node, start: range.startOffset - match[0].length, end: range.startOffset, query: match[1] };
  };

  function insertMention(user) {
    if (!mentionRangeInfo) return;
    const handle = user.handle || user.publicId || String(user.nickname || 'me').replace(/\s+/g, '_');
    const { node, start, end } = mentionRangeInfo;
    const length = Math.max(0, Math.min(end - start, node.textContent.length - start));
    if (length) node.deleteData(start, length);
    const range = document.createRange();
    range.setStart(node, Math.min(start, node.textContent.length));
    range.collapse(true);
    const chip = h('span', {
      class: 'mention-chip',
      contenteditable: 'false',
      'data-mention': '1',
      'data-id': user.id,
      'data-handle': handle,
      text: `@${handle}`,
    });
    const space = document.createTextNode('\u00a0');
    range.insertNode(chip);
    range.setStartAfter(chip);
    range.insertNode(space);
    range.setStartAfter(space);
    range.collapse(true);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    mentionRangeInfo = null;
    closeMentionPop();
    syncReplyBtn();
    replyEditor.focus();
  }

  replyEditor.addEventListener('input', () => {
    syncReplyBtn();
    const info = findMentionQuery();
    mentionRangeInfo = info;
    clearTimeout(mentionTimer);
    if (!info) {
      closeMentionPop();
      return;
    }
    mentionQuery = info.query;
    mentionTimer = setTimeout(() => lookupMentions(mentionQuery), info.query ? 160 : 0);
  });

  replyEditor.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData?.getData('text') || '').replace(/\n+/g, ' ');
    if (text) document.execCommand('insertText', false, text);
  });

  replyEditor.addEventListener('blur', () => {
    // 延迟收起，保证点击候选用户时事件先触发
    setTimeout(() => {
      if (!mentionPop.contains(document.activeElement)) closeMentionPop();
    }, 150);
  });

  /** 全屏发帖页：右下角悬浮加号唤起，左上角取消、右上角发布 */
  let composerScreen = null;

  const closeComposer = () => {
    if (!composerScreen) return;
    composerScreen.remove();
    composerScreen = null;
    composer.remove();
    draftQuote = null;
    paintQuote();
  };

  const openComposer = (quote = null) => {
    if (composerScreen) return;
    draftQuote = quote || null;
    textarea.value = '';
    draftMedia = [];
    paintPreview();
    paintQuote();
    syncPublish();
    composerScreen = h(
      'div',
      { class: 'composer-screen' },
      h(
        'header',
        { class: 'composer-bar' },
        h('button', {
          class: 'composer-cancel',
          type: 'button',
          text: '取消',
          onclick: () => closeComposer(),
        }),
        publishBtn,
      ),
      h('div', { class: 'composer-body' }, composer),
    );
    document.body.append(composerScreen);
    autoGrow();
    // 手机上直接唤起键盘
    setTimeout(() => textarea.focus({ preventScroll: true }), 180);
  };

  listScroll.append(switcher, profileCard, feed);
  const newPostsPill = h('button', {
    class: 'new-posts-pill',
    type: 'button',
    hidden: true,
    text: '有新动态',
    onclick: () => {
      newPostsPill.hidden = true;
      listScroll.scrollTo({ top: 0, behavior: 'smooth' });
      load(true);
    },
  });
  /** 右下角悬浮加号：浅色模式白球黑加号 */
  const composerFab = h('button', {
    class: 'composer-fab',
    type: 'button',
    'aria-label': '发动态',
    html: svg('plus', 24, 2),
    onclick: () => openComposer(),
  });
  listView.append(newPostsPill, listScroll, composerFab);
  detailScroll.append(detailBody);
  detailView.append(detailScroll, replyBar);
  searchResults.append(
    h('div', { class: 'search-idle' }, h('p', { class: 'search-idle-text', text: t('searchHint') })),
  );

  const isEditing = () => {
    const el = document.activeElement;
    return !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') && root.contains(el);
  };

  const syncPublish = () => {
    const busy = uploading || draftMedia.some((m) => m.status === 'uploading');
    publishBtn.disabled =
      busy ||
      draftMedia.some((m) => m.status === 'error') ||
      (!textarea.value.trim() && !draftMedia.length && !draftQuote);
    publishBtn.textContent = busy ? '发布中' : '发布';
  };

  const autoGrow = () => {
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
    syncPublish();
  };

  const paintPreview = () => {
    preview.hidden = !draftMedia.length;
    const images = draftMedia.map((m, i) => ({ m, i })).filter(({ m }) => m.type !== 'file');
    const files = draftMedia.map((m, i) => ({ m, i })).filter(({ m }) => m.type === 'file');
    const parts = [];
    if (images.length) {
      parts.push(
        h(
          'div',
          { class: `media-grid preview n${Math.min(images.length, 4)}` },
          ...images.map(({ m, i }) =>
            h(
              'div',
              { class: 'media-cell' },
              m.type === 'video'
                ? h('video', { src: asset(m.url), muted: true, playsinline: true, preload: 'metadata' })
                : h('img', { src: asset(m.url), alt: '' }),
              h('button', {
                class: 'media-x',
                type: 'button',
                'aria-label': '移除',
                html: svg('close', 12, 2.6),
                onclick: () => {
                  draftMedia.splice(i, 1);
                  paintPreview();
                  syncPublish();
                },
              }),
            ),
          ),
        ),
      );
    }
    if (files.length) {
      parts.push(
        h(
          'div',
          { class: 'draft-files' },
          ...files.map(({ m, i }) =>
            h(
              'div',
              { class: `draft-file${m.status === 'error' ? ' error' : ''}` },
              h('span', { class: 'draft-file-ext', text: fileExt(m.name) }),
              h(
                'span',
                { class: 'draft-file-main' },
                h('b', { text: m.name || '文件' }),
                h('span', {
                  text:
                    m.status === 'uploading'
                      ? '上传中…'
                      : m.status === 'error'
                        ? '上传失败'
                        : formatSize(Number(m.size) || 0),
                }),
              ),
              h('button', {
                class: 'draft-file-x',
                type: 'button',
                'aria-label': '移除文件',
                html: svg('close', 12, 2.4),
                onclick: () => {
                  draftMedia.splice(i, 1);
                  paintPreview();
                  syncPublish();
                },
              }),
            ),
          ),
        ),
      );
    }
    preview.replaceChildren(...parts);
  };

  const mediaBlock = (post) => (post.media?.length ? mediaGridEl(post.media) : null);

  const actLike = async (post, btn, countEl) => {
    const wasLiked = !btn.classList.contains('on');
    const prevCount = post.likeCount;
    post.liked = wasLiked;
    post.likeCount = Math.max(0, prevCount + (wasLiked ? 1 : -1));
    btn.classList.toggle('on', post.liked);
    countEl.textContent = post.likeCount ? String(post.likeCount) : '';
    btn.classList.add('pop');
    setTimeout(() => btn.classList.remove('pop'), 360);
    try {
      const updated = await api.likePost(post.id);
      post.liked = updated.liked;
      post.likeCount = updated.likeCount;
      posts.set(post.id, post);
      btn.classList.toggle('on', post.liked);
      countEl.textContent = post.likeCount ? String(post.likeCount) : '';
      if (detailId === post.id) {
        const stats = detailBody.querySelector('.detail-stats');
        if (stats) {
          stats.replaceChildren(
            h('b', { text: String(post.comments.length) }),
            ' ',
            t('commentsCount'),
            ' · ',
            h('b', { text: String(post.likeCount) }),
            ' 次赞',
          );
        }
      }
    } catch (e) {
      post.liked = !wasLiked;
      post.likeCount = prevCount;
      btn.classList.toggle('on', post.liked);
      countEl.textContent = prevCount ? String(prevCount) : '';
      toast(e.message);
    }
  };

  const removePost = async (post) => {
    const sure = await confirmSheet(t('deletePostConfirm'), t('delete'));
    if (!sure) return;
    try {
      await api.removePost(post.id);
      // 立即从界面移除，避免等待重新渲染时还看到已删除的卡片
      document
        .querySelectorAll(`.post-card[data-post="${post.id}"]`)
        .forEach((el) => el.remove());
      posts.delete(post.id);
      // 主页同步：动态数减一，作者主页立即更新
      if (profileStats && profileUser?.id === post.authorId) {
        profileStats = { ...profileStats, posts: Math.max(0, Number(profileStats.posts || 0) - 1) };
      }
      for (const [id, row] of [...posts.entries()]) {
        if (row.repostOf?.postId === post.id) posts.delete(id);
      }
      expanded.delete(post.id);
      inlineDrafts.delete(post.id);
      if (detailOpen && detailId === post.id) closeDetail(true);
      else renderList();
      toast('已删除');
    } catch (e) {
      toast(e.message);
    }
  };

  const deleteComment = async (post, comment) => {
    const sure = await confirmSheet(t('deleteCommentConfirm'), t('delete'));
    if (!sure) return;
    try {
      const updated = await api.removeComment(post.id, comment.id);
      posts.set(updated.id, updated);
      if (replyTarget && (replyTarget.id === comment.id || updated.removed?.includes(replyTarget.id))) {
        cancelReplyTarget();
      }
      if (detailOpen) paintDetail();
      else renderList();
      toast('已删除');
    } catch (e) {
      toast(e.message);
    }
  };

  const openProfile = (user) => {
    if (!user?.id) return;
    if (searchOpen) closeSearch();
    showProfile(user.id === me?.id ? me : user);
  };

  /** 评论正文：@名称渲染成可点击的高亮标签 */
  const commentTextEl = (comment) => {
    const text = String(comment.text || '');
    const mentions = (comment.mentions || []).filter((m) => m?.handle);
    if (!mentions.length) return h('p', { class: 'comment-text', text });
    const handles = [...mentions].sort((a, b) => b.handle.length - a.handle.length);
    const pattern = new RegExp(`@(?:${handles.map((m) => escapeRegExp(m.handle)).join('|')})`, 'gi');
    const parts = [];
    let last = 0;
    let match;
    while ((match = pattern.exec(text))) {
      if (!match[0]) break;
      if (match.index > last) parts.push(text.slice(last, match.index));
      const handle = match[0].slice(1).toLowerCase();
      const user = mentions.find((m) => String(m.handle).toLowerCase() === handle);
      parts.push(
        h('button', {
          class: 'mention',
          type: 'button',
          text: `@${user?.handle || match[0].slice(1)}`,
          onclick: (e) => {
            e.stopPropagation();
            openProfile(user);
          },
        }),
      );
      last = match.index + match[0].length;
    }
    if (!parts.length) return h('p', { class: 'comment-text', text });
    if (last < text.length) parts.push(text.slice(last));
    return h('p', { class: 'comment-text' }, ...parts);
  };

  const commentRow = (post, comment, depth = 0) => {
    const canDelete =
      typeof comment.canDelete === 'boolean'
        ? comment.canDelete
        : comment.authorId === me?.id || post.authorId === me?.id;
    const children = post.comments.filter((c) => c.parentId === comment.id);
    return h(
      'div',
      { class: `comment${depth ? ' sub' : ''}`, 'data-comment': comment.id },
      h(
        'button',
        {
          class: 'avatar-link',
          type: 'button',
          'aria-label': '查看主页',
          onclick: (e) => {
            e.stopPropagation();
            openProfile(comment.author);
          },
        },
        avatarControl(comment.author?.avatar, 44, !!comment.author?.verified, comment.author?.verifyType),
      ),
      h(
        'div',
        { class: 'comment-body' },
        comment.replyTo
          ? h('p', {
              class: 'comment-replyto',
              text: `回复 ${comment.replyTo.nickname || '对方'} @${comment.replyTo.handle || ''}`,
            })
          : null,
        h(
          'div',
          { class: 'comment-head' },
          h('b', { text: meierName(comment.author) }),
          comment.author?.verified ? verifiedBadge(12, comment.author?.verifyType) : null,
          comment.author?.handle
            ? h('button', {
                class: 'comment-handle',
                type: 'button',
                text: `@${comment.author.handle}`,
                onclick: (e) => {
                  e.stopPropagation();
                  openProfile(comment.author);
                },
              })
            : null,
          h('span', { class: 'comment-time', text: feedTime(comment.createdAt) }),
          h('button', {
            class: 'comment-reply',
            type: 'button',
            text: t('reply'),
            onclick: (e) => {
              e.stopPropagation();
              startReply(comment);
            },
          }),
          canDelete
            ? h('button', {
                class: 'comment-del',
                type: 'button',
                'aria-label': '删除评论',
                title: '删除评论',
                html: svg('trash', 16, 1.7),
                onclick: (e) => {
                  e.stopPropagation();
                  deleteComment(post, comment);
                },
              })
            : null,
        ),
        commentTextEl(comment),
        children.length
          ? h(
              'div',
              { class: 'comment-children' },
              ...children.map((child) => commentRow(post, child, depth + 1)),
            )
          : null,
      ),
    );
  };

  const commentsBlock = (post) => {
    const wrap = h('div', { class: 'comments' });
    wrap.append(
      h('div', {
        class: 'comments-head',
        text: post.comments.length
          ? `${post.comments.length} ${t('commentsCount')}`
          : t('noMessages'),
      }),
    );
    const ids = new Set(post.comments.map((c) => c.id));
    for (const comment of post.comments) {
      // 父评论已被删除的旧数据按顶层显示，避免出现孤立回复
      if (comment.parentId && ids.has(comment.parentId)) continue;
      wrap.append(commentRow(post, comment));
    }
    return wrap;
  };

  /** 列表内联回复：不跳页面，直接在帖子下面展开 */
  const inlineReplies = (post) => {
    const wrap = h('div', { class: 'inline-replies' });
    const ids = new Set(post.comments.map((c) => c.id));
    for (const comment of post.comments) {
      if (comment.parentId && ids.has(comment.parentId)) continue;
      const canDelete =
        typeof comment.canDelete === 'boolean'
          ? comment.canDelete
          : comment.authorId === me?.id || post.authorId === me?.id;
      wrap.append(
        h(
          'div',
          { class: 'comment inline' },
          h(
            'button',
            {
              class: 'avatar-link',
              type: 'button',
              'aria-label': '查看主页',
              onclick: (e) => {
                e.stopPropagation();
                openProfile(comment.author);
              },
            },
            avatarControl(comment.author?.avatar, 44, !!comment.author?.verified, comment.author?.verifyType),
          ),
          h(
            'div',
            { class: 'comment-body' },
            comment.replyTo
              ? h('p', {
                  class: 'comment-replyto',
                  text: `回复 ${comment.replyTo.nickname || '对方'} @${comment.replyTo.handle || ''}`,
                })
              : null,
            h(
              'div',
              { class: 'comment-head' },
              h('b', { text: meierName(comment.author) }),
              comment.author?.verified ? verifiedBadge(12, comment.author?.verifyType) : null,
              comment.author?.handle
                ? h('button', {
                    class: 'comment-handle',
                    type: 'button',
                    text: `@${comment.author.handle}`,
                    onclick: (e) => {
                      e.stopPropagation();
                      openProfile(comment.author);
                    },
                  })
                : null,
              h('span', { class: 'comment-time', text: feedTime(comment.createdAt) }),
              h('button', {
                class: 'comment-reply',
                type: 'button',
                text: t('reply'),
                onclick: (e) => {
                  e.stopPropagation();
                  openDetail(post.id);
                  startReply(comment);
                },
              }),
              canDelete
                ? h('button', {
                    class: 'comment-del',
                    type: 'button',
                    'aria-label': '删除评论',
                    title: '删除评论',
                    html: svg('trash', 15, 1.7),
                    onclick: (e) => {
                      e.stopPropagation();
                      deleteComment(post, comment);
                    },
                  })
                : null,
            ),
            commentTextEl(comment),
            post.comments.filter((c) => c.parentId === comment.id).length
              ? h(
                  'div',
                  { class: 'comment-children' },
                  ...post.comments
                    .filter((c) => c.parentId === comment.id)
                    .map((child) => commentRow(post, child, 1)),
                )
              : null,
          ),
        ),
      );
    }

    const input = h('input', {
      class: 'reply-input',
      type: 'text',
      maxlength: 300,
      placeholder: t('replyPlaceholder'),
      'data-reply': post.id,
      value: inlineDrafts.get(post.id) || '',
    });
    const send = h('button', { class: 'reply-send', type: 'button', text: t('reply') });
    input.addEventListener('input', () => {
      inlineDrafts.set(post.id, input.value);
    });
    const submit = async () => {
      const text = input.value.trim();
      if (!text) {
        input.focus();
        return;
      }
      send.disabled = true;
      try {
        const updated = await api.addComment(post.id, text);
        inlineDrafts.set(post.id, '');
        posts.set(updated.id, updated);
        expanded.add(post.id);
        renderList();
        toast('已回复');
      } catch (e) {
        send.disabled = false;
        toast(e.message);
      }
    };
    send.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        submit();
      }
    });
    wrap.append(h('div', { class: 'inline-reply' }, avatarEl(state.me?.avatar, 28), input, send));
    return wrap;
  };

  /** 已发布动态的可见范围：只展示当前状态图标，不提供修改入口 */
  const visibilityChip = (post) => {
    const meta = VISIBILITY_META[visibilityOf(post)];
    const label = t(meta.labelKey);
    return h(
      'span',
      { class: 'act vis-act static', title: label, 'aria-label': label },
      h('span', { class: 'act-icon', html: svg(meta.icon, 20, 1.7) }),
    );
  };

  /** 详情页昵称右侧的关注按钮：信息流里不出现 */
  const detailFollowBtn = (author) => {
    if (!author?.id || author.id === me?.id) return null;
    const followed = (state.following || []).some((u) => u.id === author.id);
    return h('button', {
      class: `follow-btn detail-follow${followed ? ' on' : ''}`,
      type: 'button',
      text: followed ? t('following') : t('follow'),
      onclick: async (e) => {
        e.stopPropagation();
        const btn = e.currentTarget;
        const current = (state.following || []).some((u) => u.id === author.id);
        btn.disabled = true;
        try {
          if (current) await api.unfollow(author.id);
          else await api.follow(author.id);
          applyFollowing(author, !current);
          const next = !current;
          btn.classList.toggle('on', next);
          btn.textContent = next ? t('following') : t('follow');
        } catch (err) {
          toast(err.message || '操作失败');
        } finally {
          btn.disabled = false;
        }
      },
    });
  };

  const detailPost = (post) => {
    const mine = post.authorId === me?.id;
    const likeCount = h('span', { class: 'count', text: post.likeCount ? String(post.likeCount) : '' });
    const likeBtn = h(
      'button',
      { class: `act like${post.liked ? ' on' : ''}`, type: 'button', 'aria-label': '点赞' },
      h('span', { class: 'act-icon', html: svg('heart', 20, 1.7) }),
      likeCount,
    );
    likeBtn.addEventListener('click', () => actLike(post, likeBtn, likeCount));

    const commentBtn = h(
      'button',
      {
        class: 'act',
        type: 'button',
        'aria-label': '评论',
        onclick: () => replyEditor.focus(),
      },
      h('span', { class: 'act-icon', html: svg('comment', 20, 1.7) }),
      h('span', { class: 'count', text: post.comments.length ? String(post.comments.length) : '' }),
    );

    const repostCount = h('span', {
      class: 'count',
      text: post.repostCount ? String(post.repostCount) : '',
    });
    const repostBtn = h(
      'button',
      {
        class: `act${post.reposted ? ' on' : ''}`,
        type: 'button',
        'aria-label': '引用',
        onclick: () => {
          if (post.reposted) toggleRepost(post, repostBtn, repostCount);
          else openComposer(post);
        },
      },
      h('span', { class: 'act-icon', html: svg('repost', 20, 1.7) }),
      repostCount,
    );

    const shareBtn = h(
      'button',
      {
        class: 'act',
        type: 'button',
        'aria-label': '分享',
        onclick: () => sharePost(post),
      },
      h('span', { class: 'act-icon', html: svg('share', 20, 1.7) }),
    );

    return h(
      'div',
      { class: 'detail-post' },
      h(
        'div',
        { class: 'detail-top' },
        h(
          'button',
          {
            class: 'avatar-link',
            type: 'button',
            'aria-label': '查看主页',
            onclick: (e) => {
              e.stopPropagation();
              openProfile(post.author);
            },
          },
          avatarControl(post.author?.avatar, 44),
        ),
        h(
          'div',
          { class: 'detail-who' },
          h(
            'div',
            { class: 'detail-line' },
            h('b', { class: 'detail-name', text: meierName(post.author) }),
            post.author?.verified ? verifiedBadge(15, post.author?.verifyType) : null,
            mine ? h('span', { class: 'me-tag', text: '我' }) : null,
            detailFollowBtn(post.author),
          ),
          h(
            'div',
            { class: 'detail-line detail-line-sub' },
            post.author?.handle
              ? h('span', { class: 'detail-handle', text: `@${post.author.handle}` })
              : null,
            h('span', { class: 'detail-sub', text: shortTime(post.createdAt) }),
          ),
        ),
      ),
      post.repostMissing ? h('p', { class: 'detail-text', text: t('postUnavailable') }) : null,
      post.text ? h('p', { class: 'detail-text', text: post.text }) : null,
      !post.repostOf ? mediaBlock(post) : null,
      post.repostOf
        ? h(
            'div',
            { class: 'repost-body' },
            h('span', { class: 'rb-avatar' }, avatarControl(post.repostOf.author?.avatar, 20)),
            h(
              'div',
              { class: 'rb-main' },
              h(
                'div',
                { class: 'repost-head' },
                h('b', { text: meierName(post.repostOf.author) }),
                post.repostOf.author?.handle
                  ? h('span', { text: `@${post.repostOf.author.handle}` })
                  : null,
                h('span', { text: shortTime(post.repostOf.createdAt) }),
              ),
              post.repostOf.text ? h('p', { class: 'post-text', text: post.repostOf.text }) : null,
              post.repostOf.media?.length ? mediaBlock(post.repostOf) : null,
              h('div', {
                class: 'repost-stats',
                text: `${post.repostOf.commentCount || 0} 评论 · ${post.repostOf.likeCount || 0} 赞 · ${post.repostOf.repostCount || 0} 转发`,
              }),
            ),
          )
        : null,
      translationBlock(post),
      h(
        'div',
        { class: 'detail-stats' },
        h('b', { text: String(post.comments.length) }),
        ` ${t('commentsCount')} · `,
        h('b', { text: String(post.likeCount) }),
        ` ${t('likesCount')} · `,
        h('b', { text: String(post.repostCount || 0) }),
        ` ${t('repostsCount')}`,
      ),
      h(
        'div',
        { class: 'detail-actions' },
        commentBtn,
        likeBtn,
        repostBtn,
        shareBtn,
        translateAction(post),
        mine
          ? h('button', {
              class: 'act del',
              type: 'button',
              'aria-label': '删除',
              html: svg('trash', 20, 1.7),
              onclick: () => removePost(post),
            })
          : null,
      ),
      reviewNotice(post),
      isAdmin()
        ? h(
            'div',
            { class: 'detail-admin' },
            post.reviewStatus === 'normal'
              ? h('button', {
                  class: 'mini plain',
                  type: 'button',
                  text: '小眼睛下架',
                  onclick: () =>
                    hidePostConfirm(post, () => {
                      closeDetail();
                      load(true);
                    }),
                })
              : post.reviewStatus === 'hidden_by_admin'
                ? h('button', {
                    class: 'mini plain',
                    type: 'button',
                    text: '恢复显示',
                    onclick: async () => {
                      try {
                        await api.adminRestorePost(post.id);
                        toast('已恢复显示');
                        closeDetail();
                        load(true);
                      } catch (e) {
                        toast(e.message);
                      }
                    },
                  })
                : null,
            h('button', {
              class: 'mini plain',
              type: 'button',
              text: '封禁发布者',
              onclick: () => banUserDialog(post.author, { postId: post.id }),
            }),
          )
        : null,
    );
  };

  const applyFollowing = (user, following) => {
    const brief = {
      id: user.id,
      publicId: user.publicId || '',
      handle: user.handle || '',
      nickname: user.nickname,
      avatar: user.avatar,
    };
    if (following) {
      if (!(state.following || []).some((u) => u.id === brief.id)) {
        state.following = [...(state.following || []), brief];
      }
    } else {
      state.following = (state.following || []).filter((u) => u.id !== brief.id);
    }
    for (const p of posts.values()) {
      if (p.authorId === brief.id) p.author = { ...p.author, following };
    }
    paintSwitcher();
  };

  const shareUrlFor = (post) => {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('post', post.id);
    return url.toString();
  };

  /** 分享面板：分享给好友 / 系统分享 / 复制链接 */
  const sharePost = (post) => {
    const targetId = post.repostOf?.postId || post.id;
    const item = (icon, label, desc, onclick) =>
      h(
        'button',
        { class: 'share-item', type: 'button', onclick },
        h('span', { class: 'share-item-ico', html: svg(icon, 20, 1.7) }),
        h(
          'span',
          { class: 'share-item-main' },
          h('b', { text: label }),
          desc ? h('span', { text: desc }) : null,
        ),
        h('span', { class: 'x-item-chev', html: svg('chev', 14, 2) }),
      );

    openModal({
      title: t('share'),
      className: 'share-modal',
      body: h(
        'div',
        { class: 'share-panel' },
        item('userplus', t('shareToFriend'), t('shareSelectHint'), () => {
          closeDialog();
          shareToFriends(targetId);
        }),
        item('share', t('systemShare'), null, () => systemShare(post)),
        item('link', t('copyLink'), null, async () => {
          try {
            await navigator.clipboard.writeText(shareUrlFor(post));
            toast(t('linkCopied'));
          } catch {
            toast(shareUrlFor(post));
          }
        }),
      ),
    });
  };

  /** 分享给好友：多选好友，直接发送为私聊消息（接收方仍按原动态权限校验） */
  const shareToFriends = (targetId) => {
    const selected = new Set();
    const friends = (state.friends || []).filter((f) => f.user);
    const list = h('div', { class: 'share-friends group-members' });
    const send = h('button', {
      class: 'x-submit',
      type: 'button',
      text: t('send'),
      disabled: true,
    });
    if (!friends.length) {
      list.append(h('p', { class: 'follow-empty', text: t('shareNoFriends') }));
    }
    for (const friend of friends) {
      const user = friend.user;
      const row = h(
        'button',
        { class: 'group-member-row', type: 'button' },
        avatarEl(user.avatar, 40),
        h(
          'span',
          { class: 'gm-info' },
          h('b', { text: user.nickname || t('user') }),
          h('span', { text: `@${user.handle || user.publicId || ''}` }),
        ),
        h('span', { class: 'gm-check', html: svg('check', 15, 2.2) }),
      );
      row.addEventListener('click', () => {
        if (selected.has(friend.coupleId)) {
          selected.delete(friend.coupleId);
          row.classList.remove('on');
        } else {
          selected.add(friend.coupleId);
          row.classList.add('on');
        }
        send.disabled = !selected.size;
      });
      list.append(row);
    }
    send.addEventListener('click', async () => {
      if (!selected.size) return;
      send.disabled = true;
      let sent = 0;
      try {
        for (const coupleId of selected) {
          await api.sendMessage(coupleId, 'post', JSON.stringify({ postId: targetId }));
          sent++;
        }
        closeDialog();
        toast(t('shareSent'));
      } catch (e) {
        if (sent) closeDialog();
        toast(e.message || t('sendFailed'));
        send.disabled = !selected.size;
      }
    });
    openModal({
      title: t('shareToFriend'),
      body: h(
        'div',
        { class: 'group-form' },
        list,
        h('p', { class: 'hint', text: t('shareSelectHint') }),
        friends.length ? send : null,
      ),
    });
  };

  /** 系统分享面板；不支持时明确提示，不自动降级成复制链接 */
  const systemShare = async (post) => {
    const source = String(post.text || post.repostOf?.text || '').trim();
    const media = post.media?.length || post.repostOf?.media?.length;
    const summary = source
      ? source.slice(0, 70)
      : media
        ? t('imagePreview')
        : t('postPreview');
    if (!navigator.share) {
      toast(t('shareUnsupported'));
      return;
    }
    try {
      await navigator.share({
        title: `${meierName(post.author)} · Meier`,
        text: summary,
        url: shareUrlFor(post),
      });
    } catch (e) {
      if (e?.name === 'AbortError') return;
      toast(t('shareUnsupported'));
    }
  };

  const repostBusy = new Set();

  /** 转发 / 取消转发：自己的动态不能转发 */
  const toggleRepost = async (post, btn, countEl) => {
    const targetId = post.repostOf?.postId || post.id;
    if (repostBusy.has(targetId)) return;
    repostBusy.add(targetId);
    if (btn) btn.disabled = true;
    const wasReposted = !!post.reposted;
    try {
      if (wasReposted) {
        const res = await api.unrepost(targetId);
        for (const row of posts.values()) {
          if ((row.repostOf?.postId || row.id) === targetId) {
            row.reposted = false;
            row.repostCount = Number(res.repostCount) || 0;
          }
        }
        if (mode === 'reposts') {
          for (const [id, row] of [...posts.entries()]) {
            if (row.repostOf?.postId === targetId) posts.delete(id);
          }
        }
        if (detailOpen && detailId && !posts.has(detailId)) closeDetail();
        toast('已取消转发');
      } else {
        const created = await api.repost(targetId);
        for (const row of posts.values()) {
          if ((row.repostOf?.postId || row.id) === targetId) {
            row.reposted = true;
            row.repostCount = (row.repostCount || 0) + 1;
          }
        }
        if (mode === 'feed') posts.set(created.id, created);
        toast('已转发');
      }
      if (detailOpen) paintDetail();
      else renderList();
    } catch (e) {
      toast(e.message);
    } finally {
      repostBusy.delete(targetId);
      if (btn) btn.disabled = false;
    }
  };

  const openAuthor = (author) => {
    if (!author?.id || author.id === me?.id) return;
    if (searchOpen) closeSearch();
    showProfile(author);
  };

  /** 自己动态被下架 / 删除时的状态说明 */
  const reviewNotice = (post) => {
    if (!post?.mine || !post.reviewStatus || post.reviewStatus === 'normal') return null;
    const reason = REPORT_REASON_KEYS.find(([key]) => key === post.reviewReason)?.[1] || '';
    return h(
      'div',
      { class: 'review-notice' },
      h('b', { text: `当前状态：${REVIEW_STATUS_LABEL[post.reviewStatus] || post.reviewStatus}` }),
      reason ? h('span', { text: `违规原因：${reason}` }) : null,
      post.reviewedAt ? h('span', { text: `审核时间：${formatDateTime(post.reviewedAt)}` }) : null,
      post.reviewStatus === 'hidden_by_admin'
        ? h('span', { text: '该动态仅你自己可见，可修改后重新发布。' })
        : null,
    );
  };

  /** 正文：超过固定行数后折叠，只展开正文区域高度 */
  const postBody = (post) => {
    const full = String(post.text || '');
    if (!full) return null;
    const openKey = `text:${post.id}`;
    const clampable = full.length > 110 || full.split('\n').length > 5;
    const isOpen = expanded.has(openKey);
    const textEl = h('p', {
      class: `post-text${clampable && !isOpen ? ' clamp' : ''}`,
      text: full,
    });
    const toggle = clampable
      ? h('button', {
          class: 'expand-btn',
          type: 'button',
          text: isOpen ? '收起' : '展开全文',
          onclick: (e) => {
            e.stopPropagation();
            if (expanded.has(openKey)) expanded.delete(openKey);
            else expanded.add(openKey);
            renderList();
          },
        })
      : null;
    return h('div', { class: 'post-body' }, textEl, toggle);
  };

  const postCard = (post) => {
    const mine = post.authorId === me?.id;
    const likeCount = h('span', { class: 'count', text: post.likeCount ? String(post.likeCount) : '' });
    const likeBtn = h(
      'button',
      { class: `act like${post.liked ? ' on' : ''}`, type: 'button', 'aria-label': '点赞' },
      h('span', { class: 'act-icon', html: svg('heart', 20, 1.7) }),
      likeCount,
    );
    likeBtn.addEventListener('click', () => actLike(post, likeBtn, likeCount));

    const commentBtn = h(
      'button',
      {
        class: `act${expanded.has(post.id) ? ' on' : ''}`,
        type: 'button',
        'aria-label': '评论',
        onclick: (e) => {
          e.stopPropagation();
          toggleReplies(post.id);
        },
      },
      h('span', { class: 'act-icon', html: svg('comment', 20, 1.7) }),
      h('span', { class: 'count', text: post.comments.length ? String(post.comments.length) : '' }),
    );

    const repostCount = h('span', {
      class: 'count',
      text: post.repostCount ? String(post.repostCount) : '',
    });
    const repostBtn = h(
      'button',
      {
        class: `act${post.reposted ? ' on' : ''}`,
        type: 'button',
        'aria-label': '引用',
        onclick: (e) => {
          e.stopPropagation();
          if (post.reposted) toggleRepost(post, repostBtn, repostCount);
          else openComposer(post);
        },
      },
      h('span', { class: 'act-icon', html: svg('repost', 20, 1.7) }),
      repostCount,
    );

    const shareBtn = h(
      'button',
      {
        class: 'act',
        type: 'button',
        'aria-label': '分享',
        onclick: (e) => {
          e.stopPropagation();
          sharePost(post);
        },
      },
      h('span', { class: 'act-icon', html: svg('share', 20, 1.7) }),
    );

    const reportBtn = post.canReport
      ? h(
          'button',
          {
            class: 'act report',
            type: 'button',
            'aria-label': '举报',
            onclick: (e) => {
              e.stopPropagation();
              reportDialog(post);
            },
          },
          h('span', { class: 'act-icon', html: svg('report', 20, 1.7) }),
        )
      : null;

    const original = post.repostOf;
    const authorHandle = post.author?.handle || post.author?.publicId || '';
    const originalHandle = original?.author?.handle || original?.author?.publicId || '';

    const person = h(
      'button',
      {
        class: 'pc-person',
        type: 'button',
        onclick: (e) => {
          e.stopPropagation();
          openAuthor(post.author);
        },
      },
      h(
        'span',
        { class: 'pc-name-line' },
        h('b', { class: 'pc-name', text: meierName(post.author) }),
        mine ? h('span', { class: 'me-tag', text: '我' }) : null,
        authorHandle ? h('span', { class: 'pc-handle', text: `@${authorHandle}` }) : null,
        h('span', { class: 'pc-time', text: `· ${feedTime(post.createdAt)}` }),
      ),
    );

    return h(
      'article',
      { class: 'post-card', 'data-post': post.id },
      h(
        'button',
        {
          class: 'pc-avatar',
          type: 'button',
          'aria-label': '查看主页',
          onclick: (e) => {
            e.stopPropagation();
            openProfile(post.author);
          },
        },
        avatarControl(post.author?.avatar, 40),
      ),
      h(
        'div',
        {
          class: 'pc-main',
          onclick: (e) => {
            if (e.target.closest('button, input, textarea, video, label, a, .inline-replies')) return;
            if (detailBusy) return;
            const card = e.currentTarget.closest('.post-card');
            if (card) {
              card.classList.add('pressed');
              setTimeout(() => card.classList.remove('pressed'), 160);
            }
            setTimeout(() => openDetail(post.id), 90);
          },
        },
        h(
          'div',
          { class: 'pc-head' },
          person,
        ),
        original
          ? h(
              'div',
              { class: 'repost-label', text: t('repostedBy', { name: meierName(original.author) }) },
            )
          : null,
        original && post.text ? postBody(post) : null,
        original
          ? h(
              'div',
              { class: 'repost-body' },
              h('span', { class: 'rb-avatar' }, avatarControl(original.author?.avatar, 20)),
              h(
                'div',
                { class: 'rb-main' },
                h(
                  'div',
                  { class: 'repost-head' },
                  h('b', { text: meierName(original.author) }),
                  originalHandle ? h('span', { text: `@${originalHandle}` }) : null,
                  h('span', { text: feedTime(original.createdAt) }),
                ),
                original.text ? h('p', { class: 'post-text', text: original.text }) : null,
                original.media?.length ? mediaGridEl(original.media) : null,
                h('div', {
                  class: 'repost-stats',
                  text: `${original.commentCount || 0} 评论 · ${original.likeCount || 0} 赞 · ${original.repostCount || 0} 转发`,
                }),
              ),
            )
          : null,
        !original ? postBody(post) : null,
        !original ? mediaBlock(post) : null,
        translationBlock(post),
        h(
          'div',
          { class: 'pc-actions' },
          commentBtn,
          likeBtn,
          repostBtn,
          shareBtn,
          reportBtn,
          translateAction(post),
          mine
            ? h('button', {
                class: 'act del',
                type: 'button',
                'aria-label': '删除',
                html: svg('trash', 20, 1.7),
                onclick: (e) => {
                  e.stopPropagation();
                  removePost(post);
                },
              })
            : null,
        ),
        reviewNotice(post),
        expanded.has(post.id) ? inlineReplies(post) : null,
      ),
    );
  };

  /** 折叠正文实际溢出时才显示「展开全文」 */
  const syncExpandButtons = (scope = feed) => {
    scope.querySelectorAll('.post-text.clamp').forEach((el) => {
      const btn = el.parentElement?.querySelector('.expand-btn');
      if (!btn) return;
      btn.hidden = el.scrollHeight <= el.clientHeight + 2;
    });
  };

  function toggleReplies(id) {
    const post = posts.get(id);
    if (!post) return;
    if (expanded.has(id)) expanded.delete(id);
    else expanded.add(id);
    renderList();
    // 第一条评论时直接调起输入法；已有评论时只展开列表，等用户点回复框再聚焦
    if (expanded.has(id) && !post.comments.length) {
      const input = feed.querySelector(`[data-reply="${id}"]`);
      if (input) input.focus({ preventScroll: true });
    }
  }

  /** 加载更多：默认公开信息流分页 */
  const loadMore = async (btn) => {
    if (loadingMore || !feedHasMore) return;
    loadingMore = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('loading');
    }
    try {
      const oldest = [...posts.values()].reduce(
        (min, post) => Math.min(min, post.createdAt || Date.now()),
        Date.now(),
      );
      const res = await api.feed(oldest);
      const rows = res.posts || [];
      for (const post of rows) posts.set(post.id, post);
      feedHasMore = rows.length >= 50;
      renderList();
    } catch (e) {
      toast(e.message || '加载失败，请重试');
      if (btn) {
        btn.disabled = false;
        btn.textContent = '加载更多';
      }
    } finally {
      loadingMore = false;
    }
  };

  const renderList = () => {
    const rows = [...posts.values()].sort((a, b) => b.createdAt - a.createdAt);
    paintProfile();
    if (!rows.length) {
      if (mode === 'reposts') {
        feed.replaceChildren(
          h(
            'div',
            { class: 'space-empty' },
            h('p', { class: 'space-empty-title', text: t('noReposts') }),
          ),
        );
      } else if (mode === 'profile' && profileUser?.id !== me?.id) {
        feed.replaceChildren(
          h(
            'div',
            { class: 'space-empty' },
            h('p', {
              class: 'space-empty-title',
              text: t('noPostsBy', { name: meierName(profileUser) }),
            }),
          ),
        );
      } else {
        feed.replaceChildren(
          h(
            'div',
            { class: 'space-empty' },
            h('p', { class: 'space-empty-title', text: t('emptyFeed') }),
            h('p', { class: 'space-empty-sub', text: t('emptyFeedSub') }),
          ),
        );
      }
      return;
    }
    const listItems = rows.map(postCard);
    if (mode === 'feed' && feedHasMore) {
      listItems.push(
        h('button', {
          class: 'load-more',
          type: 'button',
          text: '加载更多',
          onclick: (e) => loadMore(e.currentTarget),
        }),
      );
    }
    feed.replaceChildren(...listItems.filter(Boolean));
    requestAnimationFrame(() => syncExpandButtons());
  };

  const paintDetail = () => {
    const post = posts.get(detailId);
    if (!post) {
      detailBody.replaceChildren(
        h('div', { class: 'space-empty' }, h('p', { class: 'space-empty-title', text: '动态不见了' })),
      );
      return;
    }
    detailBody.replaceChildren(detailPost(post), commentsBlock(post));
  };

  const paintTitle = () => {
    titleEl.textContent = mode === 'reposts' ? t('reposts') : t('space');
    const other = mode === 'profile' && profileUser && profileUser.id !== me?.id;
    barSub.hidden = !other;
    if (other) {
      barSub.textContent = `${meierName(profileUser)} · @${profileUser.handle || profileUser.publicId || ''}`;
    }
  };

  const detailSkeleton = () =>
    h('div', { class: 'detail-skeleton' }, ...[0, 1].map(() => skeletonCard(false)));

  const detailMessage = (message) => {
    detailOpen = true;
    detailId = null;
    detailBusy = false;
    listView.hidden = true;
    detailView.hidden = false;
    replyBar.hidden = true;
    clearTimeout(detailTimer);
    detailView.classList.add('enter');
    detailView.classList.remove('leave');
    detailBody.replaceChildren(
      h('div', { class: 'detail-blocked' }, h('p', { class: 'space-empty-title', text: message })),
    );
    detailTimer = setTimeout(() => detailView.classList.remove('enter'), 300);
  };

  function openDetail(id, commentId) {
    if (detailBusy) return;
    detailBusy = true;
    detailId = id;
    detailOpen = true;
    const opened = posts.get(id);
    if (opened?.author?.id) markSeen(opened.author.id);
    listView.hidden = true;
    detailView.hidden = false;
    detailView.classList.remove('leave');
    detailView.classList.add('enter');
    replyBar.hidden = false;
    paintTitle();
    paintDetail();
    detailScroll.scrollTop = 0;
    paintReplyContext();
    clearTimeout(detailTimer);
    detailTimer = setTimeout(() => {
      detailView.classList.remove('enter');
      detailBusy = false;
    }, 300);
    if (commentId) {
      requestAnimationFrame(() => {
        const target = detailBody.querySelector(`[data-comment="${commentId}"]`);
        if (target) {
          target.classList.add('flash');
          target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
    }
  }

  async function openPostById(postId, commentId) {
    const cached = posts.get(postId);
    if (cached) {
      openDetail(cached.id, commentId);
      return;
    }
    if (detailBusy) return;
    detailOpen = true;
    detailId = null;
    listView.hidden = true;
    detailView.hidden = false;
    detailView.classList.remove('leave');
    detailView.classList.add('enter');
    replyBar.hidden = true;
    detailBody.replaceChildren(detailSkeleton());
    clearTimeout(detailTimer);
    detailTimer = setTimeout(() => detailView.classList.remove('enter'), 300);
    try {
      const post = await api.post(postId);
      posts.set(post.id, post);
      openDetail(post.id, commentId);
    } catch (e) {
      detailMessage(e.status === 403 ? t('noPermissionPost') : e.message || t('postUnavailable'));
    }
  }

  const clearDeepLink = () => {
    try {
      const url = new URL(location.href);
      if (!url.searchParams.has('post')) return;
      url.searchParams.delete('post');
      history.replaceState(null, '', url.toString());
    } catch {
      /* 忽略：地址栏不可写时不影响页面 */
    }
  };

  function closeDetail(immediate = false) {
    if (!detailOpen) return;
    clearDeepLink();
    cancelReplyTarget();
    replyEditor.replaceChildren();
    syncReplyBtn();
    closeMentionPop();
    const finish = () => {
      detailOpen = false;
      detailId = null;
      detailView.hidden = true;
      detailView.classList.remove('leave', 'enter');
      listView.hidden = false;
      replyBar.hidden = false;
      detailBusy = false;
      paintTitle();
      renderList();
    };
    if (immediate) {
      clearTimeout(detailTimer);
      finish();
      return;
    }
    detailBusy = true;
    detailView.classList.remove('enter');
    detailView.classList.add('leave');
    clearTimeout(detailTimer);
    detailTimer = setTimeout(finish, 240);
  }

  /** 离开详情页去别的视图时，直接收起，不播返回动画 */
  function resetDetail() {
    clearTimeout(detailTimer);
    clearDeepLink();
    detailOpen = false;
    detailId = null;
    detailBusy = false;
    detailView.hidden = true;
    detailView.classList.remove('leave', 'enter');
    replyBar.hidden = false;
    cancelReplyTarget();
    replyEditor.replaceChildren();
    syncReplyBtn();
    closeMentionPop();
  }

  backBtn.addEventListener('click', () => {
    if (searchOpen) closeSearch();
    else if (detailOpen) {
      // 从聊天分享点进来的动态，退出时直接回聊天，不停在 Meier 时刻主页
      if (fromChat) {
        resetDetail();
        chatScreen();
      } else {
        closeDetail();
      }
    }
    else if (mode === 'reposts') friendsScreen();
    else if (mode === 'profile') showFeed();
    else if (fromChat) chatScreen();
    else friendsScreen();
  });

  const sendReply = async () => {
    const text = editorText().trim().slice(0, 300);
    if (!text || !detailId) return;
    replyBtn.disabled = true;
    try {
      const updated = await api.addComment(detailId, text, {
        parentId: replyTarget?.id || '',
        mentions: editorMentions().map((m) => m.id),
      });
      posts.set(updated.id, updated);
      replyEditor.replaceChildren();
      cancelReplyTarget();
      syncReplyBtn();
      paintDetail();
      toast('已回复');
    } catch (e) {
      replyBtn.disabled = false;
      toast(e.message);
    }
  };

  replyEditor.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMentionPop();
      return;
    }
    if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) {
      e.preventDefault();
      sendReply();
    }
  });
  replyBtn.addEventListener('click', sendReply);

  const paintMode = () => {
    composerFab.hidden = mode !== 'feed';
    switcher.hidden = mode === 'reposts';
    paintTitle();
    paintSwitcher();
    paintProfile();
  };

  const paintSkeleton = () => {
    feed.replaceChildren(h('div', { class: 'space-skeleton' }, ...[0, 1, 2].map((i) => skeletonCard(i === 0))));
    listScroll.scrollTop = 0;
  };

  function showFeed() {
    if (mode === 'feed' && !detailOpen) return;
    mode = 'feed';
    profileUser = null;
    profileStats = null;
    resetDetail();
    listView.hidden = false;
    posts.clear();
    expanded.clear();
    firstLoad = false;
    paintMode();
    paintSkeleton();
    load(true);
  }

  function showProfile(user) {
    if (!user) return;
    if (mode === 'profile' && profileUser?.id === user.id && !detailOpen) return;
    mode = 'profile';
    profileUser = user;
    profileStats = null;
    resetDetail();
    listView.hidden = false;
    posts.clear();
    expanded.clear();
    firstLoad = false;
    markSeen(user.id);
    paintMode();
    paintSkeleton();
    load(true);
  }

  const load = async (force = false) => {
    if (!force && isEditing()) return;
    const key = mode === 'profile' ? `profile:${profileUser?.id || ''}` : mode;
    const sameMode = () => (mode === 'profile' ? `profile:${profileUser?.id || ''}` : mode) === key;
    try {
      let res;
      if (mode === 'reposts') res = await api.reposts();
      else if (mode === 'feed') res = await api.feed();
      else res = await api.space(profileUser?.publicId || profileUser?.id || '');
      if (state.view !== 'space' || !sameMode()) return;
      const hadPosts = posts.size > 0;
      const nextTop = res.posts?.[0]?.id || '';
      posts.clear();
      feedHasMore = mode === 'feed' && (res.posts || []).length >= 50;
      for (const post of res.posts || []) posts.set(post.id, post);
      if (
        mode === 'feed' &&
        hadPosts &&
        nextTop &&
        nextTop !== feedTopId &&
        listScroll.scrollTop > 80
      ) {
        newPostsPill.hidden = false;
      }
      feedTopId = nextTop;
      for (const id of [...expanded]) {
        const postId = String(id).startsWith('text:') ? String(id).slice(5) : id;
        if (!posts.has(postId)) expanded.delete(id);
      }
      if (mode === 'profile' && res.owner) {
        profileUser = { ...profileUser, ...res.owner };
      }
      if (res.stats) profileStats = res.stats;
      else if (mode !== 'profile') profileStats = null;
      if (mode === 'feed') {
        syncLatest(res.posts);
        paintSwitcher();
      } else if (profileUser?.id === me?.id) {
        syncLatest(res.posts);
      }
      if (firstLoad) {
        firstLoad = false;
        // 骨架屏至少展示 420ms，避免数据太快时闪一下
        const remain = 420 - (Date.now() - loadStartedAt);
        if (remain > 0) await new Promise((resolve) => setTimeout(resolve, remain));
        if (state.view !== 'space') return;
      }
      if (detailId && !posts.has(detailId)) closeDetail();
      else if (detailId) paintDetail();
      else renderList();
    } catch (e) {
      if (force) toast(e.message);
      if (mode === 'feed' && !posts.size) {
        feed.replaceChildren(
          h(
            'div',
            { class: 'space-empty' },
            h('p', { class: 'space-empty-title', text: safeText(e?.message, '加载失败') }),
            h('button', {
              class: 'x-submit',
              type: 'button',
              text: t('retry'),
              onclick: () => load(true),
            }),
          ),
        );
      }
    }
  };

  const submit = async () => {
    const text = textarea.value.trim();
    if (!text && !draftMedia.length && !draftQuote) return;
    publishBtn.disabled = true;
    try {
      const created = draftQuote
        ? await api.repost(draftQuote.repostOf?.postId || draftQuote.id, text)
        : await api.addPost(text, draftMedia, draftVisibility);
      posts.set(created.id, created);
      textarea.value = '';
      draftMedia = [];
      draftQuote = null;
      paintQuote();
      draftVisibility = 'public';
      syncVisibilityBtn();
      paintPreview();
      autoGrow();
      renderList();
      listScroll.scrollTo({ top: 0, behavior: 'smooth' });
      closeComposer();
      toast('已发布');
    } catch (e) {
      toast(e.message);
    } finally {
      syncPublish();
    }
  };

  textarea.addEventListener('input', autoGrow);
  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  });
  publishBtn.addEventListener('click', submit);

  imagePicker.addEventListener('change', async () => {
    const files = [...(imagePicker.files || [])];
    imagePicker.value = '';
    if (!files.length) return;
    if (draftMedia.length + files.length > 4) return toast('最多 4 个附件');
    uploading = true;
    syncPublish();
    try {
      for (const file of files) {
        toast('正在上传');
        const dataUrl = await compressImage(file, 1400, 0.82);
        const uploaded = await api.upload(dataUrl);
        draftMedia.push({ type: 'image', url: uploaded.url });
        paintPreview();
      }
      toast('上传完成');
    } catch (e) {
      toast(e.message);
    } finally {
      uploading = false;
      syncPublish();
    }
  });

  filePicker.addEventListener('change', async () => {
    const picked = filePicker.files?.[0];
    filePicker.value = '';
    if (!picked) return;
    if (picked.size > 8 * 1024 * 1024) return toast('文件不能超过 8MB');
    if (draftMedia.length >= 4) return toast('最多 4 个附件');
    const entry = {
      type: 'file',
      name: picked.name,
      size: picked.size,
      mime: picked.type || '',
      url: '',
      status: 'uploading',
    };
    draftMedia.push(entry);
    uploading = true;
    paintPreview();
    syncPublish();
    try {
      const dataUrl = await readAsDataUrl(picked);
      const uploaded = await api.uploadFile(picked.name, dataUrl);
      entry.url = uploaded.url;
      entry.name = uploaded.name || picked.name;
      entry.size = uploaded.size || picked.size;
      entry.mime = uploaded.mime || picked.type || '';
      entry.status = 'done';
    } catch (e) {
      entry.status = 'error';
      toast(e.message);
    } finally {
      uploading = false;
      paintPreview();
      syncPublish();
    }
  });

  /* ------------------------------ 通知 ------------------------------ */

  const ringBell = () => {
    bellBtn.classList.remove('ring');
    void bellBtn.offsetWidth;
    bellBtn.classList.add('ring');
    setTimeout(() => bellBtn.classList.remove('ring'), 1000);
  };

  const paintBadge = () => {
    bellDot.hidden = notifUnread <= 0;
  };

  const refreshNotifications = async (initial = false) => {
    try {
      const data = await api.notifications();
      if (state.view !== 'space') return;
      const unread = Number(data.unread) || 0;
      if (!initial && unread > notifUnread) ringBell();
      notifUnread = unread;
      paintBadge();
    } catch {
      /* 网络抖动忽略，下次轮询重试 */
    }
  };

  const noticeTypeText = {
    follow: 'notifFollow',
    comment: 'notifComment',
    reply: 'notifReply',
    mention: 'notifMention',
    like: 'notifLike',
    repost: 'notifRepost',
  };

  const notificationsSheet = async () => {
    let data;
    try {
      data = await api.notifications();
    } catch (e) {
      toast(e.message);
      return;
    }
    const items = (data.items || []).map((item) => ({ ...item, read: !!item.read }));
    const list = h('div', { class: 'notice-list' });
    const readAll = h('button', { class: 'notices-readall', type: 'button', text: t('readAll') });

    const paintItems = () => {
      if (!items.length) {
        list.replaceChildren(
          h(
            'div',
            { class: 'space-empty' },
            h('p', { class: 'space-empty-title', text: t('notificationsEmpty') }),
          ),
        );
        readAll.disabled = true;
        return;
      }
      readAll.disabled = !items.some((item) => !item.read);
      list.replaceChildren(
        ...items.map((item) => {
          const open = () => {
            markAllRead();
            done();
            if (item.type === 'report_result' || item.type === 'report_checking') {
              reportResultDialog(item.reportId || item.meta?.reportId);
            } else if (item.type === 'account_banned') {
              if (item.meta) banDialog(item.meta);
            } else if (item.type === 'account_unbanned') {
              toast('您的账号封禁已解除');
            } else if (item.type === 'post_hidden' || item.type === 'post_restored') {
              if (state.view === 'space' && showProfile) showProfile(me);
              else spaceScreen(me, { profile: true });
            } else if (item.type === 'follow') {
              if (state.view === 'space') showProfile(item.actor);
              else spaceScreen(item.actor);
            } else if (item.postId) {
              openPostById(item.postId, item.commentId);
            }
          };
          if (item.system) {
            return h(
              'button',
              { class: `notice system${item.read ? '' : ' unread'}`, type: 'button', onclick: open },
              h('span', { class: 'notice-system-ico', html: svg('shield', 20, 1.8) }),
              h(
                'div',
                { class: 'notice-main' },
                h('p', { class: 'notice-text' }, h('b', { text: item.title || '系统通知' })),
                h('p', { class: 'notice-body', text: item.body || '' }),
                optionalText(item.meta?.postSummary)
                  ? h('p', { class: 'notice-meta', text: `动态摘要：${safeText(item.meta.postSummary)}` })
                  : null,
                item.meta?.reason ? h('p', { class: 'notice-meta', text: `违规原因：${item.meta.reason}` }) : null,
                item.meta?.status
                  ? h('p', { class: 'notice-meta', text: `审核状态：${REVIEW_STATUS_LABEL[item.meta.status] || item.meta.status}` })
                  : null,
                item.meta?.reviewedAt
                  ? h('p', { class: 'notice-meta', text: `审核时间：${formatDateTime(item.meta.reviewedAt)}` })
                  : null,
                item.meta?.hiddenAt
                  ? h('p', { class: 'notice-meta', text: `下架时间：${formatDateTime(item.meta.hiddenAt)}` })
                  : null,
                h('span', { class: 'notice-time', text: feedTime(item.createdAt) }),
              ),
              item.read ? null : h('span', { class: 'notice-dot', 'aria-label': '未读' }),
            );
          }
          return h(
            'button',
            { class: `notice${item.read ? '' : ' unread'}`, type: 'button', onclick: open },
            avatarEl(item.actor?.avatar, 44, !!item.actor?.verified, item.actor?.verifyType),
            h(
              'div',
              { class: 'notice-main' },
              h(
                'p',
                { class: 'notice-text' },
                h('b', { text: meierName(item.actor) }),
                item.actor?.verified ? verifiedBadge(13, item.actor?.verifyType) : null,
                item.actor?.handle ? h('span', { class: 'notice-handle', text: ` @${item.actor.handle}` }) : null,
                h('span', { text: ` ${t(noticeTypeText[item.type] || 'notifComment')}` }),
              ),
              item.text ? h('p', { class: 'notice-quote', text: item.text }) : null,
              h('span', { class: 'notice-time', text: feedTime(item.createdAt) }),
            ),
            item.read ? null : h('span', { class: 'notice-dot', 'aria-label': '未读' }),
          );
        }),
      );
    };

    const markAllRead = () => {
      items.forEach((row) => {
        row.read = true;
      });
      notifUnread = 0;
      paintBadge();
      bellBtn.classList.remove('ring');
      paintItems();
      api.readNotifications().catch(() => {});
    };

    readAll.addEventListener('click', markAllRead);
    paintItems();

    const done = openDialog((close) =>
      h(
        'div',
        { class: 'notices' },
        h(
          'div',
          { class: 'notices-head' },
          h('h3', { text: '通知' }),
          readAll,
        ),
        list,
      ),
    );

    // 打开面板即停止摇晃，但保留未读红点，直到点「全部已读」或打开某条通知
    bellBtn.classList.remove('ring');
  };

  bellBtn.addEventListener('click', () => notificationsSheet());

  /* ------------------------------ 顶部搜索 ------------------------------ */

  const searchIdle = () => {
    searchResults.replaceChildren(
      h(
        'div',
        { class: 'search-idle' },
        h('p', { class: 'search-idle-text', text: t('searchHint') }),
      ),
    );
  };

  const searchLoading = () => {
    searchResults.replaceChildren(
      h(
        'div',
        { class: 'search-loading' },
        h('span', { class: 'search-spinner' }),
        h('span', { text: t('searchLoading') }),
      ),
    );
  };

  const searchEmpty = () => {
    searchResults.replaceChildren(
      h(
        'div',
        { class: 'space-empty' },
        h('p', { class: 'space-empty-title', text: t('noResultTitle') }),
        h('p', { class: 'space-empty-sub', text: t('noResultSub') }),
      ),
    );
  };

  const bindSearchFollow = (btn, user) => {
    let following =
      typeof user.following === 'boolean'
        ? user.following
        : (state.following || []).some((u) => u.id === user.id);
    const paint = () => {
      btn.classList.toggle('on', following);
      btn.textContent = following ? t('following') : t('follow');
    };
    paint();
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      btn.disabled = true;
      try {
        if (following) await api.unfollow(user.id);
        else await api.follow(user.id);
        following = !following;
        applyFollowing(user, following);
        paint();
      } catch (err) {
        toast(err.message);
      } finally {
        btn.disabled = false;
      }
    });
  };

  const renderSearch = (data) => {
    const users = data.users || [];
    const rows = data.posts || [];
    if (!users.length && !rows.length) {
      searchEmpty();
      return;
    }
    const parts = [];
    if (users.length) {
      parts.push(h('p', { class: 'search-section-title', text: t('usersSection') }));
      parts.push(
        h(
          'div',
          { class: 'search-users' },
          ...users.map((user) => {
            const isSelf = user.id === me?.id;
            const follow = isSelf
              ? null
              : h('button', { class: 'follow-btn', type: 'button', text: t('follow') });
            if (follow) bindSearchFollow(follow, user);
            return h(
              'button',
              {
                class: 'search-user',
                type: 'button',
                onclick: () => {
                  closeSearch();
                  showProfile(user);
                },
              },
              avatarEl(user.avatar, 44, !!user.verified, user.verifyType),
              h(
                'span',
                { class: 'search-user-info' },
                h('span', { class: 'search-name-line' }, h('b', { text: meierName(user) }), user.verified ? verifiedBadge(13, user.verifyType) : null),
                h('span', {
                  class: 'search-user-handle',
                  text: `@${user.handle || user.publicId || ''}`,
                }),
              ),
              follow,
            );
          }),
        ),
      );
    }
    if (rows.length) {
      parts.push(h('p', { class: 'search-section-title', text: t('postsSection') }));
      for (const post of rows) {
        posts.set(post.id, post);
        parts.push(postCard(post));
      }
    }
    searchResults.replaceChildren(...parts);
    requestAnimationFrame(() => syncExpandButtons(searchResults));
  };

  const runSearch = async () => {
    const q = searchInput.value.trim();
    searchClear.hidden = !q;
    if (!q) {
      searchIdle();
      return;
    }
    const seq = ++searchSeq;
    searchLoading();
    try {
      const data = await api.search(q);
      if (seq !== searchSeq || !searchOpen) return;
      renderSearch(data);
    } catch (e) {
      if (seq !== searchSeq) return;
      searchResults.replaceChildren(
        h(
          'div',
          { class: 'space-empty' },
          h('p', { class: 'space-empty-title', text: safeText(e?.message, '搜索失败') }),
        ),
      );
    }
  };

  let searchTimer = 0;

  function openSearch() {
    if (searchOpen) return;
    searchOpen = true;
    resetDetail();
    header.hidden = true;
    searchBar.hidden = false;
    listView.hidden = true;
    detailView.hidden = true;
    searchView.hidden = false;
    searchInput.value = '';
    searchClear.hidden = true;
    searchIdle();
    requestAnimationFrame(() => searchInput.focus());
  }

  function closeSearch() {
    if (!searchOpen) return;
    searchOpen = false;
    clearTimeout(searchTimer);
    searchSeq++;
    header.hidden = false;
    searchBar.hidden = true;
    searchView.hidden = true;
    detailView.hidden = true;
    listView.hidden = false;
    searchInput.value = '';
    searchClear.hidden = true;
    searchInput.blur();
  }

  searchInput.addEventListener('input', () => {
    searchClear.hidden = !searchInput.value.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(runSearch, 300);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(searchTimer);
      runSearch();
    }
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.hidden = true;
    searchSeq++;
    searchIdle();
    searchInput.focus();
  });

  // 搜索结果里点帖子卡片：先收起搜索栏，再进入帖子详情
  searchResults.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('button, input, textarea, video, label, .inline-replies')) return;
      const card = e.target.closest('.post-card');
      const id = card?.dataset.post;
      if (!id) return;
      closeSearch();
      openDetail(id);
    },
    true,
  );

  // 下拉刷新：信息流滚动到顶部后继续下拉触发刷新
  listScroll.addEventListener(
    'touchstart',
    (e) => {
      if (mode !== 'feed' || listScroll.scrollTop > 0 || e.touches.length !== 1) return;
      pulling = true;
      pullStart = e.touches[0].clientY;
    },
    { passive: true },
  );
  listScroll.addEventListener(
    'touchmove',
    (e) => {
      if (!pulling) return;
      if (e.touches[0].clientY - pullStart > 78) {
        pulling = false;
        load(true);
        toast('已刷新');
      }
    },
    { passive: true },
  );
  listScroll.addEventListener('touchend', () => {
    pulling = false;
  });

  root.replaceChildren(h('div', { class: 'screen' }, header, searchBar, listView, detailView, searchView));

  paintMode();
  autoGrow();
  refreshReviewCount();
  // 进入 Meier 时刻时从后端刷新封禁状态，避免提前解禁后仍显示旧弹窗
  api
    .me()
    .then((data) => {
      if ('ban' in data) state.ban = data.ban || null;
      if (state.ban) setTimeout(() => banDialog(state.ban), 120);
    })
    .catch(() => {
      if (state.ban) setTimeout(() => banDialog(state.ban), 120);
    });
  api
    .follows()
    .then((data) => {
      state.following = data.following || [];
      paintSwitcher(true);
    })
    .catch(() => {});
  refreshNotifications(true);
  load(true);

  // 分享链接：?post=<id> 直接打开对应帖子详情
  const deepPostId = new URLSearchParams(location.search).get('post');
  if (deepPostId) setTimeout(() => openPostById(deepPostId), 80);

  connectSpaceSocket((payload) => {
    const post = payload?.post;
    if (!post) return;
    const related =
      mode === 'profile'
        ? payload.ownerId === profileUser?.id
        : posts.has(post.id) || post.authorId === me?.id || (mode === 'feed' && !!post.author?.following);
    if (!related) return;
    if (post.authorId !== me?.id) {
      syncLatest([post]);
      if (mode === 'profile' && profileUser?.id === post.authorId) markSeen(post.authorId);
      else paintSwitcher();
    }
    if (payload.type === 'delete') {
      posts.delete(post.id);
      if (detailId === post.id) {
        closeDetail();
        toast('动态已被删除');
        return;
      }
      if (!isEditing()) renderList();
      return;
    }
    posts.set(post.id, post);
    if (isEditing()) return;
    if (detailId) paintDetail();
    else renderList();
    if (document.hidden) {
      const mine = post.authorId === state.me?.id;
      const fromPartner = payload.actor && payload.actor.id !== state.me?.id;
      if (mine && fromPartner && (payload.type === 'like' || payload.type === 'comment')) {
        notifySpace(payload.type, post, payload.actor);
      }
    }
  });

  spaceTimer = setInterval(() => {
    load(false);
    refreshNotifications();
    refreshReviewCount();
    if (mode === 'profile' && profileUser?.id === me?.id) pollSpaceEvents();
  }, 4000);
}

/** 底部选择面板：图片 / 文件 */
function attachSheet(imagePicker, filePicker) {
  openSheet((close) =>
    h(
      'div',
      {},
      h(
        'div',
        { class: 'attach' },
        h(
          'button',
          {
            class: 'attach-item',
            onclick: () => {
              close();
              setTimeout(() => imagePicker.click(), 160);
            },
          },
          h('span', { class: 'attach-icon', html: svg('image', 25, 1.6) }),
          h('span', { text: '图片' }),
        ),
        h(
          'button',
          {
            class: 'attach-item',
            onclick: () => {
              close();
              setTimeout(() => filePicker.click(), 160);
            },
          },
          h('span', { class: 'attach-icon', html: svg('doc', 25, 1.6) }),
          h('span', { text: '文件' }),
        ),
      ),
      h('p', { class: 'hint', style: { textAlign: 'center', margin: '18px 0 12px' }, text: '文件最大 8MB' }),
    ),
  );
}

async function sendSticker(emoji) {
  try {
    const msg = await sendChatMessage('sticker', emoji);
    appendMessages([msg]);
  } catch (e) {
    toast(e.message);
  }
}

async function sendFile(file) {
  if (file.size > 8 * 1024 * 1024) return toast('文件不能超过 8MB');
  try {
    toast('正在上传');
    const dataUrl = await readAsDataUrl(file);
    const res = await api.uploadFile(file.name, dataUrl);
    const content = JSON.stringify({ url: res.url, name: res.name || file.name, size: res.size || file.size });
    const msg = await sendChatMessage('file', content);
    appendMessages([msg]);
  } catch (e) {
    toast(e.message);
  }
}

/** 群聊与一对一聊天共用发送入口 */
function sendChatMessage(type, content, quote) {
  if (state.groupId) return api.sendGroupMessage(state.groupId, type, content, quote);
  return api.sendMessage(state.coupleId, type, content, quote);
}

async function submitText() {
  const text = chatRefs.input.value.trim();
  if (!text) return;
  const quote = chatQuote;
  chatRefs.input.value = '';
  chatRefs.sendBtn.disabled = true;
  emitTyping(false);
  try {
    const msg = await sendChatMessage('text', text, quote);
    chatQuote = null;
    paintChatQuote();
    appendMessages([msg]);
  } catch (e) {
    chatRefs.input.value = text;
    chatRefs.sendBtn.disabled = false;
    toast(e.message);
  }
}

function renderStatus() {
  if (!chatRefs) return;
  if (state.group) {
    chatRefs.status.textContent = `${state.group.memberCount || state.group.members?.length || 0} ${t('memberCountSuffix')}`;
    return;
  }
  if (state.typing) {
    chatRefs.status.textContent = t('typing');
    return;
  }
  chatRefs.status.textContent = state.online ? t('online') : t('offline');
}

function nearBottom() {
  const el = chatRefs?.list;
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight < 140;
}

function toBottom() {
  if (chatRefs) chatRefs.list.scrollTop = chatRefs.list.scrollHeight;
}

/** 群主 / 协管可以撤回他人消息（协管不能撤回群主和其他协管） */
function canRecallMessage(msg) {
  if (!msg || msg.recalled) return false;
  if (isMine(msg)) return true;
  if (!state.group || !msg.groupId) return false;
  const group = state.group;
  if (group.ownerId === state.me?.id) return true;
  if (!(group.adminIds || []).includes(state.me?.id)) return false;
  return msg.senderId !== group.ownerId && !(group.adminIds || []).includes(msg.senderId);
}

function recallBubble(msg) {
  const byOwner = msg.recalledByRole === 'owner' || msg.recalledByRole === 'admin';
  return h('div', {
    class: `bubble recalled${byOwner ? ' by-owner' : ''}`,
    text: byOwner ? t('recalledByOwner') : t('msgRecalled'),
  });
}

async function recallChatMessage(msg) {
  try {
    const updated = await api.recallMessage(msg.id);
    const index = state.messages.findIndex((row) => row.id === msg.id);
    if (index >= 0) state.messages[index] = updated;
    if (state.view === 'chat') renderMessages();
    toast(t('recalledToast'));
  } catch (e) {
    if (handleBanError(e)) return;
    toast(e.message);
  }
}

/** 给消息气泡加左滑撤回（自己的消息）和长按撤回（群主 / 协管） */
function attachRecallGesture(row, msg, bubble) {
  if (!canRecallMessage(msg)) return bubble;
  bubble.classList.add('swipeable');
  const action = h('button', {
    class: 'recall-action',
    type: 'button',
    text: t('recall'),
    onclick: (e) => {
      e.stopPropagation();
      recallChatMessage(msg);
    },
  });
  const wrap = h('div', { class: 'swipe-wrap' }, action, bubble);
  let startX = 0;
  let startY = 0;
  let dx = 0;
  let active = false;
  let open = false;
  let longPress = 0;

  const reset = () => {
    bubble.style.transform = '';
    wrap.classList.remove('open');
    open = false;
    dx = 0;
  };
  bubble.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    startX = e.clientX;
    startY = e.clientY;
    dx = 0;
    active = true;
    clearTimeout(longPress);
    if (!isMine(msg)) {
      longPress = setTimeout(() => {
        if (!active) return;
        active = false;
        recallChatMessage(msg);
      }, 650);
    }
  });
  bubble.addEventListener('pointermove', (e) => {
    if (!active) return;
    dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dy) > Math.abs(dx) + 8) {
      active = false;
      reset();
      return;
    }
    if (!isMine(msg)) return;
    if (dx < 0) {
      e.preventDefault();
      bubble.style.transform = `translateX(${Math.max(-76, dx)}px)`;
    }
  });
  const finish = () => {
    clearTimeout(longPress);
    if (!active) return;
    active = false;
    if (!isMine(msg)) return;
    if (dx < -36) {
      bubble.style.transform = 'translateX(-72px)';
      wrap.classList.add('open');
      open = true;
    } else {
      reset();
    }
  };
  bubble.addEventListener('pointerup', finish);
  bubble.addEventListener('pointercancel', () => {
    clearTimeout(longPress);
    active = false;
    reset();
  });
  bubble.addEventListener('click', (e) => {
    if (!open) return;
    e.stopPropagation();
    reset();
  });
  return wrap;
}

function messageRow(msg, prev) {
  if (msg.type === 'action' || msg.type === 'system') {
    return h('div', { class: 'row sys' }, h('div', { class: 'bubble', text: msg.content }));
  }

  const mine = isMine(msg);
  const gap = !prev || prev.senderId !== msg.senderId || msg.type === 'action';
  const row = h('div', { class: `row${mine ? ' out' : ''}${gap ? ' gap' : ''}` });

  // 群聊里同一人连续发消息时，只在第一条显示头像和昵称
  const showSender = !!state.group && !mine && gap;
  if (showSender) {
    const sender = (state.group.members || []).find((u) => u.id === msg.senderId);
    row.append(
      h(
        'div',
        { class: 'g-sender' },
        avatarEl(sender?.avatar, 20, !!sender?.verified, sender?.verifyType),
        h('span', { text: sender?.nickname || '成员' }),
        (state.group.adminIds || []).includes(msg.senderId)
          ? h('span', { class: 'g-role-tag', text: '协管' })
          : null,
      ),
    );
  } else if (state.group && !mine) {
    row.classList.add('cont');
  }

  if (msg.recalled) {
    row.append(recallBubble(msg));
    return row;
  }

  let bubble = null;
  if (msg.type === 'sticker') {
    bubble = h('div', { class: 'sticker', text: msg.content });
  } else if (msg.type === 'file') {
    let meta = {};
    try {
      meta = JSON.parse(msg.content) || {};
    } catch {
      meta = {};
    }
    const ext = (meta.name || '').split('.').pop().slice(0, 4).toUpperCase();
    bubble = h(
      'a',
      { class: 'file-card', href: asset(meta.url || ''), target: '_blank', rel: 'noreferrer' },
      h('span', { class: 'file-ext', text: /^[A-Z0-9]{1,4}$/.test(ext) ? ext : 'FILE' }),
      h(
        'span',
        { class: 'file-meta' },
        h('span', { class: 'file-name', text: meta.name || '文件' }),
        h('span', { class: 'file-size', text: formatSize(Number(meta.size) || 0) }),
      ),
    );
  } else if (msg.type === 'voice') {
    bubble = voiceBubble(msg);
  } else if (msg.type === 'post') {
    bubble = sharedPostBubble(msg);
  } else if (msg.type === 'image') {
    const img = h('img', { src: asset(msg.content), alt: '', loading: 'lazy' });
    img.addEventListener('click', () => {
      lightbox.querySelector('img').src = asset(msg.content);
      lightbox.hidden = false;
    });
    bubble = h('div', { class: 'bubble has-img' }, img);
  } else {
    bubble = h('div', { class: 'bubble', text: msg.content });
  }
  if (msg.quote) {
    // 文字气泡：引用放在同一个气泡里、正文上方；其他类型仍贴在气泡上面
    const inside = bubble.classList.contains('bubble') && !bubble.classList.contains('has-img');
    if (inside) bubble.prepend(quoteBubbleEl(msg.quote));
    else row.append(quoteBubbleEl(msg.quote));
  }
  row.dataset.msgId = msg.id;
  row.append(attachRecallGesture(row, msg, bubble));
  attachQuoteGesture(row, msg);
  return row;
}

function renderMessages() {
  if (!chatRefs) return;
  const { list } = chatRefs;
  list.replaceChildren();

  if (!state.messages.length) {
    list.append(h('div', { class: 'empty', text: t('noMessages') }));
    return;
  }

  let lastDay = '';
  let prev = null;
  for (const msg of state.messages) {
    const day = dayLabel(msg.createdAt);
    if (day !== lastDay) {
      list.append(h('div', { class: 'divider', text: day }));
      lastDay = day;
      prev = null;
    }
    list.append(messageRow(msg, prev));
    prev = msg;
  }
  renderReceipt();
  toBottom();
}

function renderReceipt() {
  if (!chatRefs || state.groupId) return;
  chatRefs.list.querySelectorAll('.state').forEach((n) => n.remove());
  const mine = [...state.messages].reverse().find((m) => isMine(m) && m.type !== 'action');
  if (!mine) return;
  const seen = state.partnerRead >= mine.createdAt;
  const outs = chatRefs.list.querySelectorAll('.row.out');
  const row = outs[outs.length - 1];
  if (!row) return;
  row.append(h('div', { class: 'state', text: seen ? '已读' : '' }));
}

function appendMessages(incoming) {
  const fresh = incoming.filter((m) => m && !state.ids.has(m.id));
  if (!fresh.length) return;
  const stick = nearBottom();
  let lastDay = state.messages.length ? dayLabel(state.messages[state.messages.length - 1].createdAt) : '';
  let prev = state.messages[state.messages.length - 1] || null;

  if (!state.messages.length) chatRefs.list.replaceChildren();
  for (const msg of fresh) {
    state.ids.add(msg.id);
    state.messages.push(msg);
    state.lastTs = Math.max(state.lastTs, msg.createdAt);

    const day = dayLabel(msg.createdAt);
    if (day !== lastDay) {
      chatRefs.list.append(h('div', { class: 'divider', text: day }));
      lastDay = day;
      prev = null;
    }
    chatRefs.list.append(messageRow(msg, prev));
    prev = msg;
    notifyIncoming(msg);
  }
  renderReceipt();
  if (stick) toBottom();
  markRead();
}

async function pull() {
  if (state.groupId) {
    try {
      const data = await api.groupMessages(state.groupId, state.lastTs);
      if (state.view === 'chat' && data?.messages) applySync({ messages: data.messages });
    } catch {
      /* 网络抖动忽略，下一次轮询重试 */
    }
    return;
  }
  if (!state.coupleId) return;
  try {
    const data = await api.sync(state.coupleId, state.lastTs);
    if (state.view === 'chat') applySync(data);
  } catch {
    /* 网络抖动忽略，下一次轮询重试 */
  }
  pollSpaceEvents();
}

function applySync(data) {
  if (data.online !== undefined) {
    state.online = !!data.online;
    renderStatus();
  }
  if (data.partnerLastRead) {
    state.partnerRead = Math.max(state.partnerRead, data.partnerLastRead);
  }
  appendMessages(data.messages || []);
  renderReceipt();
}

function markRead() {
  const lastPartner = [...state.messages].reverse().find((m) => !isMine(m) && m.type !== 'action');
  if (!lastPartner || document.hidden) return;
  if (lastPartner.createdAt <= state.myReadAt) return;
  state.myReadAt = lastPartner.createdAt;
  if (state.groupId) api.readGroup(state.groupId, lastPartner.createdAt).catch(() => {});
  else api.read(state.coupleId, lastPartner.createdAt).catch(() => {});
}

function startSync() {
  stopSync();
  loadSocketLib().then((ok) => {
    if (ok && state.view === 'chat' && !state.socket) connectSocket();
  });
  state.timer = setInterval(pull, 3000);
  pull();
  document.addEventListener('visibilitychange', onVisible);
}

function stopSync() {
  clearInterval(state.timer);
  state.timer = 0;
  document.removeEventListener('visibilitychange', onVisible);
}

function onVisible() {
  if (!document.hidden && state.view === 'chat') {
    setBadge(0);
    pull();
  }
}

function emitTyping(typing) {
  if (state.groupId) return;
  state.socket?.emit('typing', { coupleId: state.coupleId, typing });
}

/** 同域部署时加载 Socket.IO 客户端；静态托管或网关不支持时静默退回轮询 */
function loadSocketLib() {
  if (typeof window.io === 'function') return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = `${PATH_BASE}/socket.io/socket.io.js`;
    script.onload = () => resolve(typeof window.io === 'function');
    script.onerror = () => resolve(false);
    document.head.append(script);
  });
}

function connectSocket() {
  if (typeof window.io !== 'function') return;
  try {
    const socket = window.io(SOCKET_URL, { path: SOCKET_PATH, auth: { token: getToken() } });
    state.socket = socket;
    socket.on('role:update', ({ role } = {}) => {
      if (!state.me || !role) return;
      state.me.role = role;
      toast('账号权限已更新');
    });
    socket.on('profile:update', () => {
      if (state.me) {
        api.me().then((data) => applySession(data)).catch(() => {});
      }
    });
    socket.on('message', (msg) => {
      if (msg.groupId) {
        if (state.view === 'chat' && msg.groupId === state.groupId) {
          appendMessages([msg]);
          return;
        }
        const group = groupOf(msg.groupId);
        if (!group) {
          api
            .groups()
            .then((data) => {
              state.groups = data.groups || [];
              if (state.view === 'friends') renderFriends();
            })
            .catch(() => {});
          return;
        }
        group.lastMessage = {
          type: msg.type,
          content: msg.content,
          senderId: msg.senderId,
          createdAt: msg.createdAt,
        };
        if (!isMine(msg)) group.unread = (group.unread || 0) + 1;
        if (state.view === 'friends') renderFriends();
        if (!document.hidden && !isMine(msg) && state.view !== 'space') {
          toast(`${group.name}：${groupPreview(group).replace(/^我：/, '')}`);
        }
        return;
      }
      if (state.view === 'chat' && msg.coupleId === state.coupleId) {
        appendMessages([msg]);
        return;
      }
      if (isMine(msg) || msg.type === 'action') return;
      // 其他好友发来的消息：更新列表预览 + 未读提醒
      const friend = friendOf(msg.coupleId);
      if (!friend) return;
      friend.lastMessage = {
        type: msg.type,
        content: msg.content,
        senderId: msg.senderId,
        createdAt: msg.createdAt,
      };
      friend.unread = (friend.unread || 0) + 1;
      if (state.view === 'friends') renderFriends();
      notifyIncoming(msg);
      if (!document.hidden && state.view !== 'space') {
        toast(`${friend.user?.nickname || '好友'}：${messagePreview(friend).replace(/^我：/, '')}`);
      }
    });
    socket.on('message:recall', (msg) => {
      if (!msg?.id) return;
      const index = state.messages.findIndex((row) => row.id === msg.id);
      if (index >= 0) {
        state.messages[index] = msg;
        if (
          state.view === 'chat' &&
          ((msg.groupId && msg.groupId === state.groupId) ||
            (msg.coupleId && msg.coupleId === state.coupleId))
        ) {
          renderMessages();
        }
      }
      if (msg.coupleId) {
        const friend = friendOf(msg.coupleId);
        if (friend?.lastMessage) {
          friend.lastMessage = { ...friend.lastMessage, recalled: true, content: '' };
        }
      }
      if (msg.groupId) {
        const group = groupOf(msg.groupId);
        if (group?.lastMessage) {
          group.lastMessage = { ...group.lastMessage, recalled: true, content: '' };
        }
      }
      if (state.view === 'friends') renderFriends();
    });
    socket.on('read', ({ coupleId, ts }) => {
      if (coupleId && coupleId !== state.coupleId) return;
      state.partnerRead = Math.max(state.partnerRead, Number(ts) || 0);
      renderReceipt();
    });
    socket.on('presence', ({ coupleId, online }) => {
      if (coupleId && coupleId !== state.coupleId) return;
      state.online = !!online;
      renderStatus();
    });
    socket.on('typing', ({ coupleId, typing }) => {
      if (coupleId && coupleId !== state.coupleId) return;
      state.typing = !!typing;
      renderStatus();
    });
    socket.on('friend:removed', ({ coupleId }) => {
      state.friends = state.friends.filter((f) => f.coupleId !== coupleId);
      if (state.view === 'chat' && coupleId === state.coupleId) {
        toast('对方已删除好友');
        friendsScreen();
      } else {
        renderFriends();
      }
    });
    socket.on('friend:new', (friend) => {
      if (!friend?.coupleId) return;
      state.friends = [friend, ...state.friends.filter((f) => f.coupleId !== friend.coupleId)];
      renderFriends();
    });
    socket.on('friend:request', (request) => {
      if (!request?.id) return;
      state.friendRequests.incoming = [
        request,
        ...(state.friendRequests.incoming || []).filter((row) => row.id !== request.id),
      ];
      state.friendRequestCount = (state.friendRequests.incoming || []).filter(
        (row) => row.status === 'pending',
      ).length;
      toast(`${request.from?.nickname || t('user')} · ${t('friendRequests')}`);
      if (state.view === 'friends') renderFriends();
    });
    socket.on('friend:request:update', (request) => {
      if (!request?.id) return;
      const merge = (rows) =>
        rows.map((row) => (row.id === request.id ? { ...row, ...request } : row));
      state.friendRequests.incoming = merge(state.friendRequests.incoming || []);
      state.friendRequests.outgoing = merge(state.friendRequests.outgoing || []);
      state.friendRequestCount = (state.friendRequests.incoming || []).filter(
        (row) => row.status === 'pending',
      ).length;
      if (state.view === 'friends') renderFriends();
    });
    socket.on('group:new', (group) => {
      if (!group?.id) return;
      state.groups = [group, ...state.groups.filter((g) => g.id !== group.id)];
      if (state.view === 'friends') renderFriends();
    });
    socket.on('group:update', (group) => {
      if (!group?.id) return;
      state.groups = state.groups.map((g) => (g.id === group.id ? group : g));
      if (state.groupId === group.id) {
        state.group = group;
        if (chatRefs?.name) chatRefs.name.textContent = group.name;
        renderStatus();
      }
      if (state.view === 'friends') renderFriends();
    });
    socket.on('group:removed', ({ groupId }) => {
      state.groups = state.groups.filter((g) => g.id !== groupId);
      if (state.groupId === groupId) {
        toast('你已不在该群聊');
        friendsScreen();
      } else if (state.view === 'friends') {
        renderFriends();
      }
    });
    socket.on('space:update', handleSpacePush);
  } catch {
    /* 连接失败就继续用轮询 */
  }
}

/* ------------------------------- 设置 ------------------------------- */

let menuRootEl = null;
let menuSuppressClickUntil = 0;

function closeMenu() {
  menuRootEl = null;
  // 彻底清掉所有菜单浮层，避免残留的透明遮罩挡住整个界面
  document.querySelectorAll('.menu-root').forEach((el) => el.remove());
}

// 关闭菜单的那次手势会补发一个 click，直接吞掉，避免穿透到底下的按钮把菜单又打开
document.addEventListener(
  'click',
  (event) => {
    if (!menuSuppressClickUntil) return;
    if (Date.now() > menuSuppressClickUntil) {
      menuSuppressClickUntil = 0;
      return;
    }
    menuSuppressClickUntil = 0;
    event.stopPropagation();
    event.preventDefault();
  },
  true,
);

// 只要开始新的点击手势，就取消上一个手势的 click 拦截，避免误吞用户的下一次点击
document.addEventListener(
  'pointerdown',
  () => {
    menuSuppressClickUntil = 0;
  },
  true,
);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeMenu();
    const cb = dialogCloser;
    closeDialog();
    cb?.();
  }
});

// 切到后台或离开页面时收起菜单，避免回来时留下一个看不见的遮罩
document.addEventListener('visibilitychange', () => {
  if (document.hidden) closeMenu();
});
window.addEventListener('pagehide', closeMenu);

/** 从汉堡按钮弹出的弹性菜单 */
function openMenu(build) {
  closeMenu();
  const openedAt = Date.now();
  const close = () => closeMenu();
  const mask = h('div', { class: 'menu-mask' });
  // 在 pointerdown 阶段关闭：不依赖 click 合成，装到桌面后也能稳定关掉
  mask.addEventListener('pointerdown', (event) => {
    if (Date.now() - openedAt < 150) return;
    event.preventDefault();
    menuSuppressClickUntil = Date.now() + 300;
    closeMenu();
  });
  const el = h(
    'div',
    { class: 'menu-root' },
    mask,
    h(
      'div',
      { class: 'menu-card' },
      h(
        'div',
        { class: 'menu-top' },
        h('b', { text: '菜单' }),
        h('button', {
          class: 'menu-close',
          type: 'button',
          'aria-label': '关闭菜单',
          html: svg('close', 20, 2),
          onclick: () => closeMenu(),
        }),
      ),
      build(close),
    ),
  );
  document.body.append(el);
  menuRootEl = el;
  // 同步加上 show：rAF 在某些 PWA 环境会被节流，避免出现透明却挡住整屏的浮层
  void el.offsetWidth;
  el.classList.add('show');
  return close;
}

/* --------------------------- 关注列表弹窗 --------------------------- */

function followsDialog() {
  const list = h('div', { class: 'follow-list' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  openModal({ title: t('follows'), body: list });

  api
    .follows()
    .then((data) => {
      let rows = data.following || [];
      state.following = rows;
      const paint = () => {
        if (!rows.length) {
          list.replaceChildren(h('p', { class: 'follow-empty', text: t('noFollows') }));
          return;
        }
        list.replaceChildren(
          ...rows.map((user) =>
            h(
              'div',
              { class: 'follow-row' },
              h(
                'button',
                {
                  class: 'follow-person',
                  type: 'button',
                  onclick: () => {
                    closeDialog();
                    spaceScreen(user);
                  },
                },
                avatarEl(user.avatar, 40, !!user.verified, user.verifyType),
                h(
                  'span',
                  { class: 'follow-info' },
                  h('span', { class: 'search-name-line' }, h('b', { text: meierName(user) }), user.verified ? verifiedBadge(13, user.verifyType) : null),
                  h('span', { class: 'follow-handle', text: `@${user.handle || user.publicId || ''}` }),
                ),
              ),
              h('button', {
                class: 'follow-remove',
                type: 'button',
                text: t('unfollow'),
                onclick: async (e) => {
                  const btn = e.currentTarget;
                  btn.disabled = true;
                  try {
                    await api.unfollow(user.id);
                    rows = rows.filter((u) => u.id !== user.id);
                    state.following = (state.following || []).filter((u) => u.id !== user.id);
                    paint();
                    toast(t('saved'));
                  } catch (err) {
                    btn.disabled = false;
                    toast(err.message);
                  }
                },
              }),
            ),
          ),
        );
      };
      paint();
    })
    .catch((e) => {
      list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    });
}

/* --------------------------- 转发记录弹窗 --------------------------- */

function repostsDialog() {
  const list = h('div', { class: 'repost-list' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  openModal({ title: t('reposts'), body: list });

  api
    .reposts()
    .then((data) => {
      const rows = data.posts || [];
      if (!rows.length) {
        list.replaceChildren(h('p', { class: 'follow-empty', text: t('noReposts') }));
        return;
      }
      list.replaceChildren(
        ...rows.map((post) => {
          const source = post.repostOf || post;
          const author = source.author || post.author;
          const handle = author?.handle || author?.publicId || '';
          return h(
            'article',
            { class: 'post-card repost-item' },
            h('div', { class: 'pc-avatar' }, avatarEl(author?.avatar, 40, !!author?.verified)),
            h(
              'div',
              { class: 'pc-main' },
              h(
                'div',
                { class: 'pc-head' },
                h(
                  'span',
                  { class: 'pc-name-line' },
                  h('b', { class: 'pc-name', text: author?.nickname || '对方' }),
                  author?.verified ? verifiedBadge(13, author?.verifyType) : null,
                  handle ? h('span', { class: 'pc-handle', text: `@${handle}` }) : null,
                  h('span', { class: 'pc-time', text: `· ${feedTime(source.createdAt || post.createdAt)}` }),
                ),
              ),
              source.text ? h('p', { class: 'post-text', text: source.text }) : null,
              source.media?.length ? mediaGridEl(source.media) : null,
              h('p', { class: 'repost-meta', text: `转发于 ${feedTime(post.createdAt)}` }),
            ),
          );
        }),
      );
    })
    .catch((e) => {
      list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    });
}

/* --------------------------- 好友申请 --------------------------- */

function requestStatusText(status) {
  if (status === 'accepted') return t('requestAccepted');
  if (status === 'rejected') return t('requestRejected');
  if (status === 'cancelled') return t('requestCancelled');
  return t('requestPending');
}

function friendRequestsDialog() {
  let box = 'incoming';
  const list = h('div', { class: 'fr-list' });
  const incomingBtn = h('button', { class: 'fr-tab on', type: 'button', text: t('incoming') });
  const outgoingBtn = h('button', { class: 'fr-tab', type: 'button', text: t('outgoing') });
  let seq = 0;

  const paintTabs = () => {
    incomingBtn.classList.toggle('on', box === 'incoming');
    outgoingBtn.classList.toggle('on', box === 'outgoing');
  };

  const paint = async () => {
    const current = ++seq;
    paintTabs();
    list.replaceChildren(h('p', { class: 'modal-loading', text: t('loading') }));
    try {
      const data = await api.friendRequests(box);
      if (current !== seq) return;
      const rows = data.items || [];
      if (box === 'incoming') {
        state.friendRequests.incoming = rows;
        state.friendRequestCount = rows.filter((r) => r.status === 'pending').length;
      } else {
        state.friendRequests.outgoing = rows;
      }
      if (!rows.length) {
        list.replaceChildren(h('p', { class: 'follow-empty', text: t('noRequests') }));
        return;
      }
      list.replaceChildren(
        ...rows.map((item) => {
          const user = item.incoming ? item.from : item.to;
          const actions = [];
          if (item.status === 'pending') {
            if (item.incoming) {
              actions.push(
                h('button', {
                  class: 'mini',
                  type: 'button',
                  text: t('accept'),
                  onclick: async (e) => {
                    e.currentTarget.disabled = true;
                    try {
                      const res = await api.acceptFriendRequest(item.id);
                      applySession(res);
                      toast(t('requestAccepted'));
                      if (state.view === 'friends') renderFriends();
                      paint();
                    } catch (err) {
                      toast(err.message);
                      paint();
                    }
                  },
                }),
                h('button', {
                  class: 'mini plain',
                  type: 'button',
                  text: t('reject'),
                  onclick: async (e) => {
                    e.currentTarget.disabled = true;
                    try {
                      await api.rejectFriendRequest(item.id);
                      toast(t('requestRejected'));
                      paint();
                    } catch (err) {
                      toast(err.message);
                      paint();
                    }
                  },
                }),
              );
            } else {
              actions.push(
                h('button', {
                  class: 'mini plain',
                  type: 'button',
                  text: t('cancelRequest'),
                  onclick: async (e) => {
                    e.currentTarget.disabled = true;
                    try {
                      await api.cancelFriendRequest(item.id);
                      toast(t('requestCancelled'));
                      paint();
                    } catch (err) {
                      toast(err.message);
                      paint();
                    }
                  },
                }),
              );
            }
          }
          return h(
            'div',
            { class: 'fr-row' },
            avatarEl(user?.avatar, 44),
            h(
              'div',
              { class: 'fr-main' },
              h('b', { text: user?.nickname || t('user') }),
              h('span', { class: 'fr-handle', text: `@${user?.handle || user?.publicId || ''}` }),
              h('span', { class: 'fr-meta', text: `${requestStatusText(item.status)} · ${feedTime(item.createdAt)}` }),
            ),
            h('div', { class: 'fr-actions' }, ...actions),
          );
        }),
      );
    } catch (e) {
      if (current === seq) {
        list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, t('loadFailed')) }));
      }
    }
  };

  incomingBtn.addEventListener('click', () => {
    box = 'incoming';
    paint();
  });
  outgoingBtn.addEventListener('click', () => {
    box = 'outgoing';
    paint();
  });

  openModal({
    title: t('friendRequests'),
    body: h('div', {}, h('div', { class: 'fr-tabs' }, incomingBtn, outgoingBtn), list),
  });
  paint();
}

/* ------------------------ Meier 时刻昵称 ------------------------ */

function editMeierNicknameSheet(onDone) {
  const input = h('input', {
    class: 'field',
    type: 'text',
    maxlength: 16,
    autocomplete: 'off',
    value: state.me?.meierNickname || '',
    placeholder: t('meierNickname'),
  });
  const hint = h('p', { class: 'handle-hint', text: t('meierNicknameHint') });
  const err = h('p', { class: 'error' });
  const save = h('button', { class: 'x-submit', type: 'button', text: t('save') });

  input.addEventListener('input', () => {
    err.textContent = '';
    save.disabled = !input.value.trim();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      save.click();
    }
  });

  save.addEventListener('click', async () => {
    const nickname = input.value.trim();
    if (!nickname) {
      err.textContent = t('meierNickname');
      return;
    }
    save.disabled = true;
    try {
      const data = await api.setMeierNickname(nickname);
      applySession(data);
      closeDialog();
      toast(t('saved'));
      onDone?.(nickname);
    } catch (e) {
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      save.disabled = false;
    }
  });

  openModal({
    title: t('meierNickname'),
    body: h('div', { class: 'nickname-form' }, input, hint, err, save),
  });
  setTimeout(() => input.focus(), 180);
}

/* --------------------------- 管理员 / 举报 --------------------------- */

const REPORT_REASON_KEYS = [
  ['porn', '露骨色情内容'],
  ['violence', '暴力、惊悚或有害内容'],
  ['harassment', '骚扰、诋毁与人身攻击'],
  ['fraud', '不实信息或欺诈'],
  ['copyright', '侵犯知识产权、盗用素材'],
  ['minor', '伤害未成年人的内容'],
  ['racism', '种族歧视'],
  ['other', '其他'],
];

const BAN_REASON_KEYS = [
  ['spam', '发布违规内容'],
  ['minor', '涉未成年违规内容'],
  ['racism', '种族歧视'],
  ['harassment', '骚扰、辱骂或人身攻击'],
  ['fraud', '虚假信息或诈骗'],
  ['copyright', '侵权或盗用内容'],
  ['repeat', '重复违规'],
  ['other', '其他原因'],
];

const BAN_DURATION_LABEL = {
  '1h': '1 小时',
  '1d': '1 天',
  '7d': '7 天',
  '30d': '30 天',
  '1y': '1 年',
  custom: '自定义时间',
  permanent: '永久封禁',
};

const REVIEW_STATUS_LABEL = {
  normal: '正常显示',
  pending_review: '等待审核',
  hidden_by_admin: '管理员下架',
  deleted_by_user: '用户自行删除',
  deleted_by_admin: '管理员删除',
};

const REPORT_STATUS_LABEL = {
  pending: '待审核',
  checking: '进一步核查',
  removed: '已下架',
  processed: '已处理',
  rejected: '已驳回',
  deleted: '已删除',
};

/** 举报弹窗：多选原因 + 补充说明 + 二次确认 */
function reportDialog(post) {
  const selected = new Set();
  const rows = REPORT_REASON_KEYS.map(([key, label]) => {
    const check = h('span', { class: 'report-check', html: svg('check', 13, 2.4) });
    const row = h(
      'button',
      { class: 'report-reason', type: 'button' },
      h('span', { class: 'report-reason-label', text: label }),
      check,
    );
    row.addEventListener('click', () => {
      if (selected.has(key)) selected.delete(key);
      else selected.add(key);
      row.classList.toggle('on', selected.has(key));
    });
    return row;
  });
  const err = h('p', { class: 'error' });
  const submit = h('button', { class: 'x-submit', type: 'button', text: '提交举报', disabled: true });
  for (const row of rows) {
    row.addEventListener('click', () => {
      submit.disabled = selected.size === 0;
    });
  }
  submit.addEventListener('click', () => {
    if (!selected.size) return;
    const labels = REPORT_REASON_KEYS.filter(([key]) => selected.has(key)).map(([, label]) => label);
    openModal({
      title: '确认提交举报？',
      body: h(
        'div',
        { class: 'report-confirm' },
        h('p', { class: 'modal-text', text: '确认举报以下内容？提交后将进入审核队列。' }),
        h('p', { class: 'report-confirm-reasons', text: labels.join('、') }),
        h(
          'div',
          { class: 'modal-actions' },
          h('button', {
            class: 'modal-btn',
            type: 'button',
            onclick: () => closeModal(),
          }, t('cancel')),
          h('button', {
            class: 'modal-btn solid',
            type: 'button',
            onclick: async (e) => {
              const btn = e.currentTarget;
              btn.disabled = true;
              try {
                const data = await api.reportPost(post.id, [...selected], '');
                closeDialog();
                toast(data.message || '举报已提交，我们会尽快审核。');
              } catch (error) {
                if (handleBanError(error)) return;
                err.textContent = error.message;
                btn.disabled = false;
              }
            },
          }, '确认提交'),
        ),
      ),
    });
  });
  openModal({
    title: '举报 Meier 时刻',
    className: 'report-modal',
    body: h(
      'div',
      { class: 'report-form' },
      h('p', { class: 'hint', text: '请选择举报原因（可多选）' }),
      h('div', { class: 'report-reasons' }, ...rows),
      err,
      h('div', { class: 'report-actions' }, submit),
    ),
  });
}

/** 下架 / 删除原因弹窗：标题与说明可定制 */
function moderationReasonDialog({ title, intro, confirmText, onConfirm }) {
  let reason = 'porn';
  const note = h('textarea', {
    class: 'field',
    rows: 2,
    maxlength: 300,
    placeholder: '审核备注（选填）',
  });
  const err = h('p', { class: 'error' });
  const select = h(
    'select',
    { class: 'field' },
    ...REPORT_REASON_KEYS.map(([key, label]) => h('option', { value: key, text: label })),
  );
  select.value = reason;
  select.addEventListener('change', () => {
    reason = select.value;
  });
  const confirm = h('button', { class: 'modal-btn solid', type: 'button', text: confirmText });
  confirm.addEventListener('click', async () => {
    confirm.disabled = true;
    try {
      await onConfirm(reason, note.value.trim());
    } catch (e) {
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      confirm.disabled = false;
    }
  });
  openModal({
    title,
    body: h(
      'div',
      { class: 'moderation-form' },
      intro ? h('p', { class: 'modal-text', text: intro }) : null,
      h('p', { class: 'hint', text: '违规原因' }),
      select,
      note,
      err,
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { class: 'modal-btn', type: 'button', onclick: () => closeDialog() }, t('cancel')),
        confirm,
      ),
    ),
  });
}

/** 管理员：确认此帖子不符合规范（小眼睛二次确认） */
function hidePostConfirm(post, onDone) {
  moderationReasonDialog({
    title: '确认此帖子不符合规范？',
    intro:
      '下架后，该动态将从所有普通用户的信息流、搜索结果、用户主页、分享链接和通知中消失。原作者仍可在自己的 Meier 时刻中查看下架状态。管理员不能修改原帖内容。',
    confirmText: '确认下架',
    onConfirm: async (reason, note) => {
      await api.adminHidePost(post.id, reason, note);
      closeDialog();
      toast('已下架该动态');
      onDone?.();
    },
  });
}

/** 审核队列：顶栏盾牌图标打开的居中弹窗 */
function adminReviewDialog(onChanged) {
  let status = 'pending';
  const list = h('div', { class: 'review-list' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  const tabs = [
    ['pending', '待审核'],
    ['checking', '进一步核查'],
    ['processed', '已处理'],
    ['removed', '已下架'],
    ['rejected', '已驳回'],
    ['all', '全部'],
  ].map(([key, label]) =>
    h('button', {
      class: `review-tab${key === status ? ' on' : ''}`,
      type: 'button',
      'data-status': key,
      text: label,
      onclick: (e) => {
        status = key;
        for (const tab of list.parentElement.querySelectorAll('.review-tab')) {
          tab.classList.toggle('on', tab.dataset.status === key);
        }
        void e;
        paint();
      },
    }),
  );

  const paint = async () => {
    list.replaceChildren(h('p', { class: 'modal-loading', text: '加载中…' }));
    try {
      const data = await api.adminReports(status === 'all' ? '' : status);
      const rows = data.items || [];
      onChanged?.(data.pending || 0);
      if (!rows.length) {
        list.replaceChildren(h('p', { class: 'follow-empty', text: '当前分类没有举报' }));
        return;
      }
      list.replaceChildren(
        ...rows.map((item) => {
          const post = item.post;
          const author = post?.author;
          return h(
            'button',
            {
              class: 'review-row',
              type: 'button',
              onclick: () => openReviewDetail(item, paint),
            },
            avatarEl(author?.avatar, 40, !!author?.verified, author?.verifyType),
            h(
              'div',
              { class: 'review-row-main' },
              h(
                'div',
                { class: 'review-row-head' },
                h('b', { text: meierName(author) }),
                h('span', { class: 'review-handle', text: `@${author?.handle || ''}` }),
                h('span', { class: 'review-time', text: formatDateTime(item.latestAt) }),
              ),
              h('p', {
                class: 'review-summary',
                text: post?.text ? String(post.text).slice(0, 90) : '（无正文，含媒体附件）',
              }),
              h(
                'div',
                { class: 'review-meta' },
                h('span', { class: 'review-badge', text: REPORT_STATUS_LABEL[item.status] || item.status }),
                h('span', { text: `${item.reportCount} 人举报` }),
                h('span', { text: (item.reports[0]?.reasonLabels || []).slice(0, 2).join('、') }),
              ),
            ),
          );
        }),
      );
    } catch (e) {
      list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    }
  };

  paint();
  openModal({
    title: '举报审核',
    className: 'review-modal',
    body: h('div', { class: 'review-body' }, h('div', { class: 'review-tabs' }, ...tabs), list),
  });
}

/** 单条举报详情：动态原文 + 全部举报信息 + 审核操作 */
function openReviewDetail(item, refresh) {
  const post = item.post;
  const author = post?.author;
  const actions = [];
  const after = () => {
    closeDialog();
    refresh?.();
  };
  if (post) {
    if (post.reviewStatus === 'hidden_by_admin') {
      actions.push(
        h('button', {
          class: 'mini',
          type: 'button',
          text: '恢复显示',
          onclick: async (e) => {
            e.currentTarget.disabled = true;
            try {
              await api.adminRestorePost(post.id);
              toast('已恢复显示');
              after();
            } catch (err) {
              toast(err.message);
              e.currentTarget.disabled = false;
            }
          },
        }),
      );
    }
    if (post.reviewStatus === 'normal') {
      actions.push(
        h('button', {
          class: 'mini',
          type: 'button',
          text: '小眼睛下架',
          onclick: () => hidePostConfirm(post, () => {
            closeDialog();
            refresh?.();
          }),
        }),
        h('button', {
          class: 'mini plain',
          type: 'button',
          text: '驳回举报',
          onclick: async () => {
            const ok = await confirmSheet('驳回后动态保持正常显示，确定驳回全部举报？', '驳回举报');
            if (!ok) return;
            try {
              await api.adminReview(post.id, 'reject', 'other', '');
              toast('已驳回举报');
              after();
            } catch (e) {
              toast(e.message);
            }
          },
        }),
        h('button', {
          class: 'mini plain',
          type: 'button',
          text: '进一步核查',
          onclick: async () => {
            try {
              await api.adminReview(post.id, 'checking', 'other', '');
              toast('已标记为进一步核查');
              after();
            } catch (e) {
              toast(e.message);
            }
          },
        }),
        h('button', {
          class: 'mini danger',
          type: 'button',
          text: '删除动态',
          onclick: () =>
            moderationReasonDialog({
              title: '删除这条动态？',
              intro: '删除后动态将从所有列表和分享链接中消失，原始内容仍会保留用于审计。',
              confirmText: '确认删除',
              onConfirm: async (reason, note) => {
                await api.adminDeletePost(post.id, `${REPORT_REASON_KEYS.find(([k]) => k === reason)?.[1] || reason}${note ? `：${note}` : ''}`);
                closeDialog();
                toast('已删除动态');
                refresh?.();
              },
            }),
        }),
      );
    }
    actions.push(
      h('button', {
        class: 'mini plain',
        type: 'button',
        text: '封禁发布者',
        onclick: () => banUserDialog(author, { postId: post.id, reportId: item.reports[0]?.id }),
      }),
      h('button', {
        class: 'mini plain',
        type: 'button',
        text: '暂不处理',
        onclick: () => closeDialog(),
      }),
    );
  }

  openModal({
    title: '举报详情',
    className: 'review-detail-modal',
    body: h(
      'div',
      { class: 'review-detail' },
      post
        ? h(
            'div',
            { class: 'review-post' },
            h(
              'div',
              { class: 'review-post-head' },
              avatarEl(author?.avatar, 40, !!author?.verified, author?.verifyType),
              h(
                'div',
                { class: 'review-post-who' },
                h('b', { text: meierName(author) }),
                h('span', { text: `@${author?.handle || ''} · ${formatDateTime(post.createdAt)}` }),
              ),
            ),
            post.text ? h('p', { class: 'post-text', text: post.text }) : null,
            post.media?.length ? mediaGridEl(post.media) : null,
            h('p', {
              class: 'review-post-status',
              text: `当前状态：${REVIEW_STATUS_LABEL[post.reviewStatus] || post.reviewStatus}`,
            }),
          )
        : h('p', { class: 'follow-empty', text: '动态已不存在' }),
      h('p', { class: 'x-section-title', text: `举报记录（${item.reports.length}）` }),
      h(
        'div',
        { class: 'review-reports' },
        ...item.reports.map((report) =>
          h(
            'div',
            { class: 'review-report' },
            h(
              'div',
              { class: 'review-report-head' },
              avatarEl(report.reporter?.avatar, 28, !!report.reporter?.verified, report.reporter?.verifyType),
              h('b', { text: meierName(report.reporter) }),
              h('span', { text: formatDateTime(report.createdAt) }),
              h('span', { class: 'review-badge', text: REPORT_STATUS_LABEL[report.status] || report.status }),
            ),
            h('p', { class: 'review-report-reasons', text: report.reasonLabels.join('、') }),
            report.detail ? h('p', { class: 'review-report-detail', text: report.detail }) : null,
            (report.notes || []).map((note) =>
              optionalText(note.text)
                ? h('p', { class: 'review-report-detail', text: `补充：${safeText(note.text)}` })
                : null,
            ),
            report.reviewNote
              ? h('p', { class: 'review-report-note', text: `审核备注：${report.reviewNote}` })
              : null,
          ),
        ),
      ),
      h('div', { class: 'review-actions' }, ...actions),
    ),
  });
}

/** 封禁用户：时长、原因、自定义时间 */
function banUserDialog(user, context = {}) {
  if (!user?.id) return;
  let duration = '1d';
  let reason = 'spam';
  const durationSelect = h(
    'select',
    { class: 'field' },
    ...Object.entries(BAN_DURATION_LABEL).map(([key, label]) =>
      h('option', { value: key, text: label }),
    ),
  );
  durationSelect.value = duration;
  const startInput = h('input', { class: 'field', type: 'datetime-local', hidden: true });
  const endInput = h('input', { class: 'field', type: 'datetime-local', hidden: true });
  const custom = h(
    'div',
    { class: 'ban-custom', hidden: true },
    h('p', { class: 'hint', text: '自定义封禁开始时间' }),
    startInput,
    h('p', { class: 'hint', text: '自定义封禁结束时间' }),
    endInput,
  );
  durationSelect.addEventListener('change', () => {
    duration = durationSelect.value;
    const isCustom = duration === 'custom';
    custom.hidden = !isCustom;
    if (isCustom && !startInput.value) {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      startInput.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      const e = new Date(Date.now() + 86400000);
      endInput.value = `${e.getFullYear()}-${pad(e.getMonth() + 1)}-${pad(e.getDate())}T${pad(e.getHours())}:${pad(e.getMinutes())}`;
    }
  });
  const reasonSelect = h(
    'select',
    { class: 'field' },
    ...BAN_REASON_KEYS.map(([key, label]) => h('option', { value: key, text: label })),
  );
  reasonSelect.value = reason;
  reasonSelect.addEventListener('change', () => {
    reason = reasonSelect.value;
  });
  const err = h('p', { class: 'error' });
  const btn = h('button', { class: 'modal-btn solid', type: 'button', text: '确认封禁' });
  btn.addEventListener('click', async () => {
    const payload = {
      userId: user.id,
      duration,
      reason,
      reportId: context.reportId || '',
      postId: context.postId || '',
    };
    if (duration === 'custom') {
      payload.startAt = startInput.value ? new Date(startInput.value).getTime() : Date.now();
      payload.endAt = endInput.value ? new Date(endInput.value).getTime() : 0;
      if (!payload.endAt || payload.endAt <= payload.startAt) {
        err.textContent = '结束时间需要晚于开始时间';
        return;
      }
    }
    btn.disabled = true;
    try {
      await api.adminBan(payload);
      closeDialog();
      toast('已封禁该用户');
    } catch (e) {
      if (handleBanError(e)) return;
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      btn.disabled = false;
    }
  });
  openModal({
    title: `封禁 @${user.handle || user.nickname || ''}`,
    body: h(
      'div',
      { class: 'ban-form' },
      avatarEl(user.avatar, 48, !!user.verified, user.verifyType),
      h('p', { class: 'hint', text: '封禁时长' }),
      durationSelect,
      custom,
      h('p', { class: 'hint', text: '封禁原因' }),
      reasonSelect,
      err,
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { class: 'modal-btn', type: 'button', onclick: () => closeDialog() }, t('cancel')),
        btn,
      ),
    ),
  });
}

/** 封禁管理：查询用户、查看记录、解除封禁 */
function adminBansDialog() {
  const list = h('div', { class: 'ban-list' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  const searchInput = h('input', {
    class: 'field',
    type: 'text',
    placeholder: '输入昵称、@名称或用户 ID',
    autocomplete: 'off',
  });
  const found = h('div', { class: 'ban-found' });
  const searchBtn = h('button', { class: 'x-submit', type: 'button', text: '查询用户' });
  const runSearch = async () => {
    const q = searchInput.value.trim().replace(/^@+/, '');
    if (!q) {
      toast('请输入昵称、@名称或用户 ID');
      return;
    }
    searchBtn.disabled = true;
    found.replaceChildren(h('p', { class: 'modal-loading', text: '查询中…' }));
    try {
      const data = await api.adminVerifySearch(q);
      // 后端会返回模糊匹配到的候选列表，精确命中时只有一条
      const items = data.items?.length ? data.items : data.user ? [data.user] : [];
      if (!items.length) {
        found.replaceChildren(h('p', { class: 'follow-empty', text: '没有找到该用户' }));
        return;
      }
      found.replaceChildren(
        ...items.map((item) =>
          h(
            'div',
            { class: 'ban-found-row' },
            avatarEl(item.avatar, 40, !!item.verified, item.verifyType),
            h(
              'span',
              { class: 'ban-found-info' },
              h('b', { text: meierName(item) }),
              h('span', { text: `@${item.handle || item.publicId || ''} · ID ${item.id}` }),
            ),
            item.ban
              ? h('span', { class: 'review-badge', text: '封禁中' })
              : h('button', {
                  class: 'mini',
                  type: 'button',
                  text: '封禁',
                  onclick: () => banUserDialog(item),
                }),
          ),
        ),
      );
    } catch (e) {
      found.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    } finally {
      searchBtn.disabled = false;
    }
  };
  searchBtn.addEventListener('click', runSearch);
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') runSearch();
  });

  const paint = async () => {
    try {
      const data = await api.adminBans('');
      const rows = data.items || [];
      if (!rows.length) {
        list.replaceChildren(h('p', { class: 'follow-empty', text: '还没有封禁记录' }));
        return;
      }
      list.replaceChildren(
        ...rows.map((ban) => {
          const active = ban.status === 'active';
          return h(
            'div',
            { class: `ban-row${active ? ' active' : ''}` },
            avatarEl(ban.user?.avatar, 40, !!ban.user?.verified, ban.user?.verifyType),
            h(
              'div',
              { class: 'ban-row-main' },
              h(
                'div',
                { class: 'ban-row-head' },
                h('b', { text: meierName(ban.user) }),
                h('span', { text: `@${ban.user?.handle || ''}` }),
                h('span', { class: 'review-badge', text: active ? '封禁中' : ban.status === 'lifted' ? '已解禁' : '已到期' }),
              ),
              h('p', { text: `原因：${ban.reasonLabel || ban.reason}` }),
              h('p', {
                text: `开始：${formatDateTime(ban.startAt)} · ${
                  ban.permanent ? '永久封禁' : `结束：${formatDateTime(ban.endAt)}`
                }${active && ban.permanent ? '' : active ? ` · 剩余 ${banRemaining(ban)}` : ''}`,
              }),
              ban.reportId || ban.postId
                ? h('p', {
                    class: 'ban-linked',
                    text: `关联举报：${ban.reportId || '—'} · 关联动态：${ban.postId || '—'}`,
                  })
                : null,
            ),
            active
              ? h(
                  'div',
                  { class: 'ban-row-actions' },
                  h('button', {
                    class: 'mini plain',
                    type: 'button',
                    text: '修改时长',
                    onclick: () => banDurationDialog(ban, paint),
                  }),
                  h('button', {
                    class: 'mini plain',
                    type: 'button',
                    text: '解除封禁',
                    onclick: () => liftBanDialog(ban, paint),
                  }),
                )
              : null,
          );
        }),
      );
    } catch (e) {
      list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    }
  };

  paint();
  openModal({
    title: '封禁管理',
    className: 'ban-modal',
    body: h(
      'div',
      { class: 'ban-page' },
      h('div', { class: 'ban-search' }, searchInput, searchBtn),
      found,
      h('p', { class: 'x-section-title', text: '封禁记录' }),
      list,
    ),
  });
}

/** 修改已有封禁记录的时长 */
function banDurationDialog(ban, refresh) {
  let duration = '7d';
  const select = h(
    'select',
    { class: 'field' },
    ...Object.entries(BAN_DURATION_LABEL).map(([key, label]) => h('option', { value: key, text: label })),
  );
  select.value = duration;
  const endInput = h('input', { class: 'field', type: 'datetime-local', hidden: true });
  const err = h('p', { class: 'error' });
  select.addEventListener('change', () => {
    duration = select.value;
    endInput.hidden = duration !== 'custom';
    if (duration === 'custom' && !endInput.value) {
      const d = new Date(Date.now() + 86400000);
      const pad = (n) => String(n).padStart(2, '0');
      endInput.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
  });
  const btn = h('button', { class: 'modal-btn solid', type: 'button', text: '保存' });
  btn.addEventListener('click', async () => {
    const payload = { duration };
    if (duration === 'custom') {
      payload.endAt = endInput.value ? new Date(endInput.value).getTime() : 0;
      if (!payload.endAt) {
        err.textContent = '请选择结束时间';
        return;
      }
    }
    btn.disabled = true;
    try {
      await api.adminChangeBan(ban.id, payload);
      closeDialog();
      toast('封禁时长已更新');
      refresh?.();
    } catch (e) {
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      btn.disabled = false;
    }
  });
  openModal({
    title: '修改封禁时长',
    body: h(
      'div',
      { class: 'ban-form' },
      h('p', { class: 'modal-text', text: `@${ban.user?.handle || ''} 当前封禁：${ban.permanent ? '永久' : formatDateTime(ban.endAt)}` }),
      select,
      endInput,
      err,
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { class: 'modal-btn', type: 'button', onclick: () => closeDialog() }, t('cancel')),
        btn,
      ),
    ),
  });
}

function liftBanDialog(ban, refresh) {
  const reason = h('input', { class: 'field', type: 'text', placeholder: '解禁原因' });
  const err = h('p', { class: 'error' });
  const btn = h('button', { class: 'modal-btn solid', type: 'button', text: '确认解禁' });
  btn.addEventListener('click', async () => {
    if (!reason.value.trim()) {
      err.textContent = '请填写解禁原因';
      return;
    }
    btn.disabled = true;
    try {
      await api.adminLiftBan(ban.id, reason.value.trim());
      closeDialog();
      toast('已解除封禁');
      refresh?.();
    } catch (e) {
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      btn.disabled = false;
    }
  });
  openModal({
    title: '解除封禁',
    body: h(
      'div',
      { class: 'ban-form' },
      h('p', { class: 'modal-text', text: `确认解除 @${ban.user?.handle || ''} 的封禁？` }),
      h('p', {
        class: 'hint',
        text: `原封禁原因：${ban.reasonLabel || ban.reason} · 原封禁结束：${
          ban.permanent ? '永久' : formatDateTime(ban.endAt)
        } · 记录 ${ban.id}`,
      }),
      reason,
      err,
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { class: 'modal-btn', type: 'button', onclick: () => closeDialog() }, t('cancel')),
        btn,
      ),
    ),
  });
}

/** 内容管理：全部动态，支持下架、恢复、删除 */
function adminContentDialog() {
  let status = '';
  const list = h('div', { class: 'content-list' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  const tabs = [
    ['', '全部'],
    ['normal', '正常'],
    ['hidden_by_admin', '已下架'],
    ['deleted_by_admin', '管理员删除'],
    ['deleted_by_user', '用户删除'],
  ].map(([key, label]) =>
    h('button', {
      class: `review-tab${key === status ? ' on' : ''}`,
      type: 'button',
      'data-status': key,
      text: label,
      onclick: () => {
        status = key;
        for (const tab of list.parentElement.querySelectorAll('.review-tab')) {
          tab.classList.toggle('on', tab.dataset.status === key);
        }
        paint();
      },
    }),
  );

  const paint = async () => {
    list.replaceChildren(h('p', { class: 'modal-loading', text: '加载中…' }));
    try {
      const data = await api.adminPosts(status);
      const rows = data.items || [];
      if (!rows.length) {
        list.replaceChildren(h('p', { class: 'follow-empty', text: '没有动态' }));
        return;
      }
      list.replaceChildren(
        ...rows.map((post) =>
          h(
            'div',
            { class: 'content-row' },
            avatarEl(post.author?.avatar, 40, !!post.author?.verified, post.author?.verifyType),
            h(
              'div',
              { class: 'content-main' },
              h(
                'div',
                { class: 'content-head' },
                h('b', { text: meierName(post.author) }),
                h('span', { text: `@${post.author?.handle || ''}` }),
                h('span', { class: 'review-badge', text: REVIEW_STATUS_LABEL[post.reviewStatus] || post.reviewStatus }),
              ),
              h('p', {
                class: 'content-text',
                text: post.text ? String(post.text).slice(0, 120) : '（无正文）',
              }),
              h('p', { class: 'content-meta', text: formatDateTime(post.createdAt) }),
              h(
                'div',
                { class: 'content-actions' },
                post.reviewStatus === 'normal'
                  ? h('button', {
                      class: 'icon-act',
                      type: 'button',
                      'aria-label': '下架',
                      title: '下架',
                      html: svg('eyeoff', 18, 1.7),
                      onclick: async (event) => {
                        const btn = event.currentTarget;
                        btn.disabled = true;
                        try {
                          await api.adminHidePost(post.id, 'other', '');
                          toast('已下架该动态');
                          paint();
                        } catch (e) {
                          toast(e.message);
                          btn.disabled = false;
                        }
                      },
                    })
                  : post.reviewStatus === 'hidden_by_admin'
                    ? h('button', {
                        class: 'mini',
                        type: 'button',
                        text: '恢复显示',
                        onclick: async () => {
                          try {
                            await api.adminRestorePost(post.id);
                            toast('已恢复显示');
                            paint();
                          } catch (e) {
                            toast(e.message);
                          }
                        },
                      })
                    : null,
                h('button', {
                  class: 'mini danger',
                  type: 'button',
                  text: '删除',
                  onclick: () =>
                    moderationReasonDialog({
                      title: '删除这条动态？',
                      intro: '删除后动态将从所有普通用户可见的列表中消失，原始内容仍保留用于审计。',
                      confirmText: '确认删除',
                      onConfirm: async (reason, note) => {
                        await api.adminDeletePost(
                          post.id,
                          `${REPORT_REASON_KEYS.find(([k]) => k === reason)?.[1] || reason}${note ? `：${note}` : ''}`,
                        );
                        closeDialog();
                        toast('已删除动态');
                        paint();
                      },
                    }),
                }),
              ),
            ),
          ),
        ),
      );
    } catch (e) {
      list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    }
  };

  paint();
  openModal({
    title: 'Meier 时刻管理',
    className: 'content-modal',
    body: h('div', { class: 'content-body' }, h('div', { class: 'review-tabs' }, ...tabs), list),
  });
}

/** 官方认证：按 @名称 查询并授予 / 取消认证，认证类型决定徽章颜色 */
function adminVerifyDialog() {
  const input = h('input', {
    class: 'field',
    type: 'text',
    placeholder: '输入昵称、@名称或用户 ID',
    autocomplete: 'off',
  });
  const searchBtn = h('button', { class: 'x-submit', type: 'button', text: '查询用户' });
  const body = h('div', { class: 'verify-body' });

  const renderUser = (user) => {
    let verified = !!user.verified;
    const handleKey = user.handle || user.publicId || '';
    const typeSelect = h('select', { class: 'field' }, ...verifyTypeOptions());
    typeSelect.value = VERIFY_TYPES[user.verifyType] ? user.verifyType : 'org';
    const text = h('input', {
      class: 'field',
      type: 'text',
      maxlength: 80,
      value: user.verificationText || '',
      placeholder: '认证内容，例如：官方账号 / 机构名称',
    });
    const reason = h('input', {
      class: 'field',
      type: 'text',
      maxlength: 200,
      placeholder: '认证原因（用于记录）',
    });
    const err = h('p', { class: 'error' });
    const stateEl = h('p', {
      class: 'verify-state',
      text: verified ? '当前：已认证' : '当前：未认证',
    });
    const save = h('button', {
      class: 'x-submit',
      type: 'button',
      text: verified ? '取消认证' : '授予认证',
    });
    const updateBtn = h('button', {
      class: 'x-submit',
      type: 'button',
      text: '保存认证内容',
      hidden: !verified,
    });
    const badge = h('span', { class: 'verified-badge', html: verifiedSvg(16, typeSelect.value) });
    const paint = () => {
      stateEl.textContent = verified
        ? `当前：已认证（${verifyTypeInfo(typeSelect.value).label}）`
        : '当前：未认证';
      save.textContent = verified ? '取消认证' : '授予认证';
      save.classList.toggle('danger', verified);
      updateBtn.hidden = !verified;
      badge.hidden = !verified;
      badge.innerHTML = verifiedSvg(16, typeSelect.value);
    };
    typeSelect.addEventListener('change', paint);
    updateBtn.addEventListener('click', async () => {
      updateBtn.disabled = true;
      try {
        const data = await api.adminVerify({
          handle: handleKey,
          verified: true,
          verifyType: typeSelect.value,
          text: text.value.trim(),
          reason: reason.value.trim(),
        });
        user.verified = !!data.user.verified;
        user.verificationText = data.user.verificationText;
        user.verifyType = data.user.verifyType;
        toast('认证内容已更新');
      } catch (e) {
        err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      } finally {
        updateBtn.disabled = false;
      }
    });
    save.addEventListener('click', async () => {
      const next = !verified;
      if (!next) text.value = '';
      if (next && !text.value.trim() && !reason.value.trim()) {
        err.textContent = '请填写认证内容或认证原因';
        return;
      }
      save.disabled = true;
      try {
        const data = await api.adminVerify({
          handle: handleKey,
          verified: next,
          verifyType: typeSelect.value,
          text: text.value.trim(),
          reason: reason.value.trim(),
        });
        verified = !!data.user.verified;
        paint();
        toast(verified ? '已授予官方认证' : '已取消官方认证');
      } catch (e) {
        err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      } finally {
        save.disabled = false;
      }
    });
    paint();
    body.replaceChildren(
      h(
        'div',
        { class: 'verify-user' },
        avatarEl(user.avatar, 48, !!user.verified, user.verifyType),
        h(
          'span',
          { class: 'verify-who' },
          h('b', { text: meierName(user) }),
          h('span', { text: `@${user.handle || user.publicId}` }),
        ),
        badge,
      ),
      stateEl,
      h('p', { class: 'hint', text: '认证类型：机构（蓝）、个人（丁香紫）、创作者（琥珀橙）' }),
      typeSelect,
      text,
      reason,
      err,
      updateBtn,
      save,
    );
  };

  /** 候选列表：模糊搜索命中多个用户时先让管理员选人 */
  const renderCandidates = (items) => {
    body.replaceChildren(
      h('p', { class: 'hint', text: `找到 ${items.length} 个用户，点击选择要操作的账号` }),
      ...items.map((item) =>
        h(
          'button',
          { class: 'review-row', type: 'button', onclick: () => renderUser(item) },
          avatarEl(item.avatar, 40, !!item.verified, item.verifyType),
          h(
            'span',
            { class: 'review-row-main' },
            h(
              'span',
              { class: 'review-row-head' },
              h('b', { text: meierName(item) }),
              h('span', { text: `@${item.handle || item.publicId || ''}` }),
              item.verified ? verifiedBadge(13, item.verifyType) : null,
            ),
            h('span', { class: 'content-sub', text: `用户 ID：${item.id}` }),
          ),
        ),
      ),
    );
  };

  const runSearch = async () => {
    const q = input.value.trim().replace(/^@+/, '');
    if (!q) {
      toast('请输入昵称、@名称或用户 ID');
      return;
    }
    searchBtn.disabled = true;
    body.replaceChildren(h('p', { class: 'modal-loading', text: '查询中…' }));
    try {
      const data = await api.adminVerifySearch(q);
      const items = data.items?.length ? data.items : data.user ? [data.user] : [];
      if (!items.length) {
        body.replaceChildren(h('p', { class: 'follow-empty', text: '没有找到该用户' }));
        return;
      }
      if (items.length === 1) renderUser(items[0]);
      else renderCandidates(items);
    } catch (e) {
      body.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    } finally {
      searchBtn.disabled = false;
    }
  };
  searchBtn.addEventListener('click', runSearch);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') runSearch();
  });

  openModal({
    title: '官方认证',
    body: h(
      'div',
      { class: 'verify-page' },
      verificationRequestsBlock(),
      h('div', { class: 'ban-search' }, input, searchBtn),
      body,
    ),
  });
}

/** 认证申请审核：通过 / 驳回 / 要求补充材料 */
function verificationReviewDialog(row, action) {
  const note = h('textarea', {
    class: 'report-detail',
    rows: 3,
    maxlength: 300,
    placeholder: action === 'approve' ? '审核说明（选填）' : '审核说明',
  });
  const err = h('p', { class: 'error' });
  const typeSelect = h('select', { class: 'field' }, ...verifyTypeOptions());
  typeSelect.value = VERIFY_TYPES[row.verifyType] ? row.verifyType : 'org';
  const btn = h('button', {
    class: 'modal-btn solid',
    type: 'button',
    text: action === 'approve' ? '确认通过' : action === 'reject' ? '确认驳回' : '发送补充要求',
  });
  btn.addEventListener('click', async () => {
    if (action !== 'approve' && !note.value.trim()) {
      err.textContent = '请填写审核说明';
      return;
    }
    btn.disabled = true;
    try {
      await api.adminReviewVerification(row.id, {
        action,
        text: row.text,
        verifyType: typeSelect.value,
        note: note.value.trim(),
      });
      closeDialog();
      toast(action === 'approve' ? '已通过认证' : action === 'reject' ? '已驳回认证申请' : '已要求补充材料');
      adminVerifyDialog();
    } catch (e) {
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      btn.disabled = false;
    }
  });
  openModal({
    title: '审核认证申请',
    body: h(
      'div',
      { class: 'moderation-form' },
      h('p', { class: 'modal-text', text: `@${row.user?.handle || ''}：${safeText(row.text, '未填写认证内容')}` }),
      action === 'approve' ? h('p', { class: 'hint', text: '认证类型决定徽章颜色' }) : null,
      action === 'approve' ? typeSelect : null,
      note,
      err,
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { class: 'modal-btn', type: 'button', onclick: () => closeDialog() }, t('cancel')),
        btn,
      ),
    ),
  });
}

/** 认证申请列表（管理员认证页顶部） */
function verificationRequestsBlock() {
  const list = h('div', { class: 'review-list' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  const paint = async () => {
    try {
      const data = await api.adminVerificationRequests('');
      const rows = data.items || [];
      if (!rows.length) {
        list.replaceChildren(h('p', { class: 'follow-empty', text: '暂无认证申请' }));
        return;
      }
      list.replaceChildren(
        ...rows.map((row) =>
          h(
            'div',
            { class: 'review-row' },
            avatarEl(row.user?.avatar, 40, !!row.user?.verified, row.user?.verifyType),
            h(
              'span',
              { class: 'review-row-main' },
              h(
                'span',
                { class: 'review-row-head' },
                h('b', { text: meierName(row.user) }),
                h('span', { text: `@${row.user?.handle || ''}` }),
                h('span', { class: 'review-badge', text: row.status === 'pending' ? '待审核' : row.status === 'approved' ? '已通过' : row.status === 'need_more' ? '待补充' : '已驳回' }),
              ),
              h('span', { class: 'content-text', text: `认证内容：${safeText(row.text, '未填写')}` }),
              row.note ? h('span', { class: 'content-sub', text: `申请说明：${safeText(row.note)}` }) : null,
              row.materials?.length
                ? h(
                    'span',
                    { class: 'verify-materials' },
                    ...row.materials.map((url) =>
                      h('img', { src: asset(url), alt: '', loading: 'lazy', onclick: () => showImage(url) }),
                    ),
                  )
                : null,
              h('span', { class: 'content-sub', text: `提交时间：${formatDateTime(row.createdAt)}` }),
              row.reviewNote ? h('span', { class: 'content-sub', text: `审核说明：${safeText(row.reviewNote)}` }) : null,
              row.status === 'pending' || row.status === 'need_more'
                ? h(
                    'span',
                    { class: 'row-actions' },
                    h('button', { class: 'mini', type: 'button', text: '通过', onclick: () => verificationReviewDialog(row, 'approve') }),
                    h('button', { class: 'mini plain', type: 'button', text: '驳回', onclick: () => verificationReviewDialog(row, 'reject') }),
                    h('button', { class: 'mini plain', type: 'button', text: '补充材料', onclick: () => verificationReviewDialog(row, 'need_more') }),
                  )
                : null,
            ),
          ),
        ),
      );
    } catch (e) {
      list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    }
  };
  paint();
  return h(
    'div',
    { class: 'verify-requests' },
    h('p', { class: 'x-section-title', text: '认证申请' }),
    list,
    h('p', { class: 'x-section-title', text: '按 @名称 查询用户' }),
  );
}

/** 最高管理员：用户搜索与资料管理 */
function adminUsersDialog() {
  const input = h('input', {
    class: 'field',
    type: 'text',
    placeholder: '搜索账号、昵称、@名称或用户 ID',
    autocomplete: 'off',
  });
  const searchBtn = h('button', { class: 'x-submit', type: 'button', text: '搜索' });
  const list = h('div', { class: 'review-list' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  const paint = async (q = input.value.trim()) => {
    try {
      const data = await api.adminUsers(q);
      const rows = data.items || [];
      if (!rows.length) {
        list.replaceChildren(h('p', { class: 'follow-empty', text: '没有找到用户' }));
        return;
      }
      list.replaceChildren(
        ...rows.map((user) =>
          h(
            'div',
            { class: 'review-row' },
            avatarEl(user.avatar, 40, !!user.verified, user.verifyType),
            h(
              'span',
              { class: 'review-row-main' },
              h(
                'span',
                { class: 'review-row-head' },
                h('b', { text: meierName(user) }),
                h('span', { text: `@${user.handle || user.publicId || ''}` }),
                h('span', { class: 'review-badge', text: user.role === 'superadmin' ? '最高管理员' : user.role === 'admin' ? '管理员' : '用户' }),
                user.verified ? verifiedBadge(13, user.verifyType) : null,
              ),
              h('span', { class: 'content-sub', text: `用户 ID：${user.id}` }),
              user.account ? h('span', { class: 'content-sub', text: `登录账号：${user.account}` }) : null,
              user.ban ? h('span', { class: 'content-sub', text: `封禁中：${safeText(user.ban.reason)}` }) : null,
              h(
                'span',
                { class: 'row-actions' },
                h('button', { class: 'mini', type: 'button', text: '修改资料', onclick: () => adminEditUserDialog(user, () => paint()) }),
                user.role === 'superadmin'
                  ? null
                  : h('button', {
                      class: 'mini plain',
                      type: 'button',
                      text: user.verified ? '取消认证' : '授予认证',
                      onclick: async (e) => {
                        e.currentTarget.disabled = true;
                        try {
                          await api.adminUpdateUser(user.id, {
                            verified: !user.verified,
                            verificationText: user.verificationText || '',
                            reason: '用户管理调整认证状态',
                          });
                          toast(user.verified ? '已取消官方认证' : '已授予官方认证');
                          paint();
                        } catch (err) {
                          toast(err.message);
                          e.currentTarget.disabled = false;
                        }
                      },
                    }),
                user.ban
                  ? h('button', { class: 'mini plain', type: 'button', text: '解禁', onclick: () => liftBanDialog({ ...user.ban, user }, paint) })
                  : h('button', { class: 'mini danger', type: 'button', text: '封禁', onclick: () => banUserDialog(user) }),
              ),
            ),
          ),
        ),
      );
    } catch (e) {
      list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    }
  };
  searchBtn.addEventListener('click', () => paint());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') paint();
  });
  openModal({
    title: '用户管理',
    className: 'content-modal',
    body: h('div', { class: 'content-body' }, h('div', { class: 'ban-search' }, input, searchBtn), list),
  });
  paint(safeText(input.value));
}

function adminEditUserDialog(user, onDone) {
  const nickname = h('input', { class: 'field', type: 'text', maxlength: 16, value: safeText(user.nickname) });
  const handle = h('input', { class: 'field', type: 'text', maxlength: 20, value: safeText(user.handle) });
  const verified = h('select', { class: 'field' }, h('option', { value: '0', text: '未认证' }), h('option', { value: '1', text: '已认证' }));
  verified.value = user.verified ? '1' : '0';
  const verifyType = h('select', { class: 'field' }, ...verifyTypeOptions());
  verifyType.value = VERIFY_TYPES[user.verifyType] ? user.verifyType : 'org';
  const verifyText = h('input', {
    class: 'field',
    type: 'text',
    maxlength: 80,
    value: safeText(user.verificationText),
    placeholder: '认证内容（授予认证时填写）',
  });
  const reason = h('input', {
    class: 'field',
    type: 'text',
    maxlength: 200,
    placeholder: '修改原因（强制修改 @名称时必填）',
  });
  const err = h('p', { class: 'error' });
  const btn = h('button', { class: 'modal-btn solid', type: 'button', text: '保存' });
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await api.adminUpdateUser(user.id, {
        nickname: nickname.value.trim(),
        handle: handle.value.trim(),
        verified: verified.value === '1',
        verifyType: verifyType.value,
        verificationText: verifyText.value.trim(),
        reason: reason.value.trim(),
      });
      closeDialog();
      toast('用户资料已更新');
      onDone?.();
    } catch (e) {
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      btn.disabled = false;
    }
  });
  openModal({
    title: '修改用户资料',
    body: h(
      'div',
      { class: 'moderation-form' },
      h('p', { class: 'hint', text: `@${safeText(user.handle)}` }),
      nickname,
      handle,
      h('p', {
        class: 'hint',
        text: '最高管理员可强制设置任意 @名称：不受敏感词、保留词、品牌名称和名称占用限制，但会写入审计日志。',
      }),
      verified,
      verifyType,
      verifyText,
      reason,
      err,
      h(
        'div',
        { class: 'modal-actions' },
        h('button', { class: 'modal-btn', type: 'button', onclick: () => closeDialog() }, t('cancel')),
        btn,
      ),
    ),
  });
}

/** 最高管理员：敏感词、保留词、白名单与审核规则 */
async function adminModerationDialog() {
  const loading = h('p', { class: 'modal-loading', text: '加载中…' });
  const body = h('div', { class: 'moderation-form' }, loading);
  openModal({ title: '敏感词与审核规则', body });
  try {
    const { moderation } = await api.adminModeration();
    const makeArea = (value, placeholder) =>
      h('textarea', { class: 'report-detail', rows: 4, placeholder, value: (value || []).join('\n') });
    const sensitive = makeArea(moderation.sensitiveWords, '敏感词，每行一个');
    const reserved = makeArea(moderation.reservedWords, '保留词，每行一个');
    const whitelist = makeArea(moderation.whitelist, '白名单，每行一个');
    const rules = h('textarea', {
      class: 'report-detail',
      rows: 4,
      maxlength: 2000,
      placeholder: '审核规则说明',
      value: moderation.rules || '',
    });
    const err = h('p', { class: 'error' });
    const save = h('button', { class: 'modal-btn solid', type: 'button', text: '保存配置' });
    save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        await api.adminSaveModeration({
          sensitiveWords: sensitive.value.split('\n'),
          reservedWords: reserved.value.split('\n'),
          whitelist: whitelist.value.split('\n'),
          rules: rules.value,
        });
        closeDialog();
        toast('审核配置已保存');
      } catch (e) {
        err.textContent = safeText(e?.message, '操作失败，请稍后重试');
        save.disabled = false;
      }
    });
    body.replaceChildren(
      h('p', { class: 'x-section-title', text: '敏感词' }),
      sensitive,
      h('p', { class: 'x-section-title', text: '保留词' }),
      reserved,
      h('p', { class: 'x-section-title', text: '白名单' }),
      whitelist,
      h('p', { class: 'x-section-title', text: '审核规则' }),
      rules,
      err,
      h('div', { class: 'modal-actions' }, save),
    );
  } catch (e) {
    body.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
  }
}

/** 最高管理员：系统公告、版本与数据统计 */
async function adminSystemDialog() {
  const body = h('div', { class: 'moderation-form' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  openModal({ title: '系统设置与统计', body });
  try {
    const [statsData, systemData] = await Promise.all([api.adminStats(), api.adminSystem()]);
    const stats = statsData || {};
    const announcement = h('textarea', {
      class: 'report-detail',
      rows: 4,
      maxlength: 500,
      placeholder: '系统公告（留空则不展示）',
      value: safeText(systemData?.system?.announcement),
    });
    const version = h('input', {
      class: 'field',
      type: 'text',
      maxlength: 24,
      value: safeText(systemData?.system?.version),
      placeholder: '版本号',
    });
    const err = h('p', { class: 'error' });
    const save = h('button', { class: 'modal-btn solid', type: 'button', text: '保存系统配置' });
    save.addEventListener('click', async () => {
      save.disabled = true;
      try {
        await api.adminSaveSystem({
          announcement: announcement.value,
          version: version.value,
        });
        systemInfo = null;
        closeDialog();
        toast('系统配置已保存');
      } catch (e) {
        err.textContent = safeText(e?.message, '操作失败，请稍后重试');
        save.disabled = false;
      }
    });
    const statRow = (label, value) =>
      h('div', { class: 'stat-cell' }, h('b', { text: String(value ?? 0) }), h('span', { text: label }));
    body.replaceChildren(
      h(
        'div',
        { class: 'stat-grid' },
        statRow('用户', stats.users),
        statRow('动态', stats.posts),
        statRow('举报', stats.reports),
        statRow('待审核', stats.pendingReports),
        statRow('封禁中', stats.bans),
        statRow('认证用户', stats.verified),
      ),
      h('p', { class: 'x-section-title', text: '系统公告' }),
      announcement,
      h('p', {
        class: 'hint',
        text: '公告只放在汉堡菜单的「系统公告」里，不打扰信息流；修改内容后菜单里会重新显示「新」。',
      }),
      h('p', { class: 'x-section-title', text: '版本配置' }),
      version,
      err,
      h('div', { class: 'modal-actions' }, save),
    );
  } catch (e) {
    body.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
  }
}

/* ------------------------------ 数据备份与恢复 ------------------------------ */

const BACKUP_KEY = 'twoofus.backup';
const BACKUP_AT_KEY = 'twoofus.backupAt';

function saveLocalBackup(snapshot) {
  try {
    const payload = JSON.stringify({ at: Date.now(), state: snapshot });
    if (payload.length > 4_000_000) return false;
    localStorage.setItem(BACKUP_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

function readLocalBackup() {
  try {
    const raw = JSON.parse(localStorage.getItem(BACKUP_KEY) || 'null');
    return raw?.state && Array.isArray(raw.state.users) ? raw : null;
  } catch {
    return null;
  }
}

/** 最高管理员：定期把整套数据备份到本机，实例被回收后可一键恢复 */
function startAutoBackup() {
  if (state.me?.role !== 'superadmin') return;
  const last = Number(localStorage.getItem(BACKUP_AT_KEY) || 0);
  if (Date.now() - last < 5 * 60 * 1000) return;
  localStorage.setItem(BACKUP_AT_KEY, String(Date.now()));
  api
    .adminExport()
    .then((data) => {
      if (data?.state) saveLocalBackup(data.state);
    })
    .catch(() => {});
}

async function adminBackupDialog() {
  const body = h('div', { class: 'moderation-form' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  openModal({ title: '数据备份与恢复', body });
  const local = readLocalBackup();
  const info = h('p', {
    class: 'hint',
    text: local
      ? `本机备份：${formatDateTime(local.at)} · ${local.state.users.length} 个账号`
      : '本机还没有备份',
  });
  const err = h('p', { class: 'error' });

  const download = h('button', { class: 'modal-btn', type: 'button', text: '下载备份文件' });
  download.addEventListener('click', async () => {
    download.disabled = true;
    try {
      const data = await api.adminExport();
      saveLocalBackup(data.state);
      const blob = new Blob([JSON.stringify({ at: Date.now(), state: data.state })], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: `meierchat-backup-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast('备份已下载，并同时保存在本机');
    } catch (e) {
      err.textContent = safeText(e?.message, '备份失败，请稍后重试');
    }
    download.disabled = false;
  });

  const keep = h('button', { class: 'modal-btn', type: 'button', text: '备份到本机' });
  keep.addEventListener('click', async () => {
    keep.disabled = true;
    try {
      const data = await api.adminExport();
      const ok = saveLocalBackup(data.state);
      if (ok) {
        info.textContent = `本机备份：${formatDateTime(Date.now())} · ${data.state.users.length} 个账号`;
        toast('已备份到本机');
      } else {
        err.textContent = '数据太大，请改用「下载备份文件」';
      }
    } catch (e) {
      err.textContent = safeText(e?.message, '备份失败，请稍后重试');
    }
    keep.disabled = false;
  });

  const restore = h('button', { class: 'modal-btn solid', type: 'button', text: '用本机备份恢复' });
  restore.addEventListener('click', async () => {
    const backup = readLocalBackup();
    if (!backup) {
      err.textContent = '本机还没有备份';
      return;
    }
    if (!window.confirm(`用 ${formatDateTime(backup.at)} 的备份覆盖当前全部数据？`)) return;
    restore.disabled = true;
    try {
      await api.adminImport(backup.state);
      toast('数据已恢复，正在刷新');
      setTimeout(() => location.reload(), 800);
    } catch (e) {
      err.textContent = safeText(e?.message, '恢复失败，请稍后重试');
      restore.disabled = false;
    }
  });

  body.replaceChildren(
    h('p', {
      class: 'hint',
      text: '数据存放在平台临时目录，实例回收会清空。备份后即使被清空，也能一键恢复账号、聊天记录和动态。',
    }),
    info,
    h('div', { class: 'modal-actions' }, keep, download),
    err,
    h('div', { class: 'modal-actions' }, restore),
  );
}

/** 用户侧：提交官方认证申请 */
const VERIFY_STATUS_LABEL = {
  pending: '待审核',
  need_more: '需要补充材料',
  approved: '已通过',
  rejected: '已驳回',
};

/** 普通用户认证中心：申请、进度、驳回原因、补充材料与认证结果 */
async function verificationApplyDialog() {
  const body = h('div', { class: 'moderation-form' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  openModal({ title: '申请官方认证', body });
  let data = {};
  try {
    data = await api.myVerification();
  } catch {
    data = {};
  }
  const request = data?.request || null;
  const status = request?.status || '';
  const verified = !!state.me?.verified;
  const materials = Array.isArray(request?.materials) ? [...request.materials] : [];

  if (verified) {
    body.replaceChildren(
      h(
        'div',
        { class: 'verify-overview' },
        h('span', { class: 'mp-verify' }, h('span', { class: 'mp-verify-ico', html: verifiedSvg(16, state.me?.verifyType) }), h('span', { class: 'mp-verify-text', text: safeText(state.me?.verificationText, verifyTypeInfo(state.me?.verifyType).label) })),
        h('p', { class: 'hint', text: '您的账号已完成官方认证，认证内容由管理员填写。' }),
      ),
      h('div', { class: 'modal-actions' }, h('button', { class: 'modal-btn', type: 'button', onclick: () => closeDialog() }, '关闭')),
    );
    return;
  }

  const overview = request
    ? h(
        'div',
        { class: 'verify-overview' },
        h('p', {}, h('b', { text: '审核状态：' }), VERIFY_STATUS_LABEL[status] || '待审核'),
        h('p', {}, h('b', { text: '认证类型：' }), verifyTypeInfo(request.verifyType).label),
        h(
          'p',
          {},
          h('b', { text: '审核进度：' }),
          status === 'pending'
            ? '已提交，等待管理员审核'
            : status === 'need_more'
              ? '需要补充材料后重新提交'
              : status === 'rejected'
                ? '审核已结束，可修改资料后重新提交'
                : '审核通过',
        ),
        h('p', {}, h('b', { text: '提交时间：' }), formatDateTime(request.createdAt)),
        request.reviewedAt ? h('p', {}, h('b', { text: '审核时间：' }), formatDateTime(request.reviewedAt)) : null,
        optionalText(request.reviewNote)
          ? h('p', {}, h('b', { text: status === 'rejected' ? '驳回原因：' : '审核说明：' }), safeText(request.reviewNote))
          : null,
        optionalText(request.text) ? h('p', {}, h('b', { text: '认证内容：' }), safeText(request.text)) : null,
        request.materials?.length
          ? h(
              'div',
              { class: 'verify-materials' },
              ...request.materials.map((url) =>
                h('img', { src: asset(url), alt: '', loading: 'lazy', onclick: () => showImage(url) }),
              ),
            )
          : null,
      )
    : null;

  const typeSelect = h('select', { class: 'field' }, ...verifyTypeOptions());
  typeSelect.value = VERIFY_TYPES[request?.verifyType] ? request.verifyType : 'personal';
  const text = h('input', {
    class: 'field',
    type: 'text',
    maxlength: 120,
    value: safeText(request?.text),
    placeholder: '认证身份、机构名称或认证说明',
  });
  const note = h('textarea', {
    class: 'report-detail',
    rows: 3,
    maxlength: 300,
    value: safeText(request?.note),
    placeholder: '补充材料说明（选填）',
  });
  const materialsWrap = h('div', { class: 'verify-materials' });
  const uploadBtn = h('button', { class: 'mini plain', type: 'button', text: '上传材料图片' });
  const picker = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  const paintMaterials = () => {
    materialsWrap.replaceChildren(
      ...materials.map((url, index) =>
        h(
          'span',
          { class: 'verify-material' },
          h('img', { src: asset(url), alt: '', loading: 'lazy', onclick: () => showImage(url) }),
          h('button', {
            class: 'verify-material-del',
            type: 'button',
            'aria-label': '移除材料',
            html: svg('close', 12, 2.4),
            onclick: () => {
              materials.splice(index, 1);
              paintMaterials();
            },
          }),
        ),
      ),
    );
  };
  uploadBtn.addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const files = [...(picker.files || [])];
    picker.value = '';
    if (!files.length) return;
    uploadBtn.disabled = true;
    try {
      for (const file of files) {
        if (materials.length >= 6) break;
        const dataUrl = await compressImage(file, 1400, 0.82);
        const uploaded = await api.upload(dataUrl);
        materials.push(uploaded.url);
        paintMaterials();
      }
    } catch (e) {
      toast(safeText(e?.message, '材料上传失败'));
    } finally {
      uploadBtn.disabled = false;
    }
  });
  paintMaterials();

  const err = h('p', { class: 'error' });
  const submitLabel =
    status === 'pending'
      ? '补充材料'
      : status === 'rejected' || status === 'need_more'
        ? '提交补充材料'
        : '提交申请';
  const btn = h('button', {
    class: 'modal-btn solid',
    type: 'button',
    text: submitLabel,
  });
  btn.addEventListener('click', async () => {
    if (text.value.trim().length < 2) {
      err.textContent = '请填写认证身份或机构名称';
      return;
    }
    btn.disabled = true;
    try {
      await api.applyVerification(text.value.trim(), note.value.trim(), materials, typeSelect.value);
      toast(status === 'pending' ? '补充材料已提交，请等待审核' : '认证申请已提交，请等待审核');
      verificationApplyDialog();
    } catch (e) {
      err.textContent = safeText(e?.message, '提交失败');
      btn.disabled = false;
    }
  });

  body.replaceChildren(
    overview,
    status === 'pending'
      ? h('p', { class: 'hint', text: '申请正在审核中，如需补充材料可重新上传并提交，审核不会中断。' })
      : null,
    status === 'pending' ? null : h('p', { class: 'x-section-title', text: '认证说明' }),
    status === 'pending'
      ? null
      : h('p', { class: 'hint', text: '官方认证用于标识账号身份，认证不代表管理员权限。请确保提交的信息真实、可核验。' }),
    status === 'pending' ? null : h('p', { class: 'x-section-title', text: '认证条件' }),
    status === 'pending'
      ? null
      : h(
          'ul',
          { class: 'verify-conditions' },
          h('li', { text: '账号资料完整，且无严重违规记录' }),
          h('li', { text: '认证身份、机构名称或认证说明真实有效' }),
          h('li', { text: '可提供相关材料图片用于审核' }),
        ),
    h('p', { class: 'x-section-title', text: '认证资料' }),
    typeSelect,
    text,
    note,
    h('div', { class: 'verify-upload' }, uploadBtn, h('span', { class: 'hint', text: '最多 6 张图片' })),
    materialsWrap,
    err,
    h(
      'div',
      { class: 'modal-actions' },
      h('button', { class: 'modal-btn', type: 'button', onclick: () => closeDialog() }, t('cancel')),
      btn,
    ),
  );
}

/** 管理员与操作日志（最高管理员） */
function adminAdminsDialog() {
  const list = h('div', { class: 'admin-list' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  const auditList = h('div', { class: 'audit-list' });
  const input = h('input', {
    class: 'field',
    type: 'text',
    placeholder: '输入昵称、@名称或用户 ID',
    autocomplete: 'off',
  });
  const grantBtn = h('button', { class: 'x-submit', type: 'button', text: '查找用户' });
  const grantResults = h('div', { class: 'review-list' });
  const grant = async (user, btn) => {
    btn.disabled = true;
    try {
      await api.adminSetRole(user.id, 'admin');
      toast('已授予普通管理员');
      paint();
      grantResults.replaceChildren(
        h('p', { class: 'hint', text: `已授予 @${user.handle || user.nickname || user.id} 管理员权限` }),
      );
    } catch (e) {
      toast(e.message);
      btn.disabled = false;
    }
  };
  grantBtn.addEventListener('click', async () => {
    const q = input.value.trim().replace(/^@+/, '');
    if (!q) {
      toast('请输入昵称、@名称或用户 ID');
      return;
    }
    grantBtn.disabled = true;
    grantResults.replaceChildren(h('p', { class: 'modal-loading', text: '查询中…' }));
    try {
      const data = await api.adminVerifySearch(q);
      const items = data.items?.length ? data.items : data.user ? [data.user] : [];
      if (!items.length) {
        grantResults.replaceChildren(h('p', { class: 'follow-empty', text: '没有找到该用户' }));
        return;
      }
      grantResults.replaceChildren(
        ...items.map((item) =>
          h(
            'div',
            { class: 'review-row' },
            avatarEl(item.avatar, 40, !!item.verified, item.verifyType),
            h(
              'span',
              { class: 'review-row-main' },
              h(
                'span',
                { class: 'review-row-head' },
                h('b', { text: meierName(item) }),
                h('span', { text: `@${item.handle || item.publicId || ''}` }),
                h('span', {
                  class: 'review-badge',
                  text: item.role === 'superadmin' ? '最高管理员' : item.role === 'admin' ? '管理员' : '用户',
                }),
              ),
              h('span', { class: 'content-sub', text: `用户 ID：${item.id}` }),
            ),
            item.role === 'admin' || item.role === 'superadmin'
              ? h('span', { class: 'review-badge', text: '已是管理员' })
              : h('button', {
                  class: 'mini',
                  type: 'button',
                  text: '授予',
                  onclick: (e) => grant(item, e.currentTarget),
                }),
          ),
        ),
      );
    } catch (e) {
      grantResults.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    } finally {
      grantBtn.disabled = false;
    }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') grantBtn.click();
  });

  const paint = async () => {
    try {
      const data = await api.adminOverview();
      const rows = data.admins || [];
      list.replaceChildren(
        ...rows.map((row) =>
          h(
            'div',
            { class: 'admin-row' },
            avatarEl(row.user?.avatar, 40, !!row.user?.verified, row.user?.verifyType),
            h(
              'span',
              { class: 'admin-who' },
              h('b', { text: meierName(row.user) }),
              h('span', { text: `@${row.user?.handle || ''}` }),
            ),
            h('span', { class: 'review-badge', text: row.role === 'superadmin' ? '最高管理员' : '管理员' }),
            h('span', {
              class: 'admin-time',
              text: `${formatDateTime(row.grantedAt)} · ${row.source === 'invite' ? '邀请码' : '管理员授予'}`,
            }),
            row.role === 'admin'
              ? h('button', {
                  class: 'mini plain',
                  type: 'button',
                  text: '撤销',
                  onclick: async () => {
                    try {
                      await api.adminSetRole(row.userId, 'user');
                      toast('已撤销管理员权限');
                      paint();
                    } catch (e) {
                      toast(e.message);
                    }
                  },
                })
              : null,
          ),
        ),
      );
      auditList.replaceChildren(
        ...(data.audit || []).map((log) =>
          h(
            'div',
            { class: 'audit-row' },
            h('b', { text: log.action }),
            h('p', { text: log.detail || '' }),
            h('span', { text: formatDateTime(log.createdAt) }),
          ),
        ),
      );
    } catch (e) {
      list.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败') }));
    }
  };

  paint();
  openModal({
    title: '管理员与操作日志',
    className: 'admin-modal',
    body: h(
      'div',
      { class: 'admin-page' },
      h('div', { class: 'ban-search' }, input, grantBtn),
      grantResults,
      list,
      h('p', { class: 'x-section-title', text: '操作日志' }),
      auditList,
    ),
  });
}

/** 举报人查看审核结果 */
function reportResultDialog(reportId) {
  if (!reportId) return;
  const body = h('div', { class: 'report-result' }, h('p', { class: 'modal-loading', text: '加载中…' }));
  openModal({ title: '举报审核结果', body });
  api
    .report(reportId)
    .then(({ report } = {}) => {
      if (!report) {
        body.replaceChildren(h('p', { class: 'follow-empty', text: '举报记录不存在或已删除' }));
        return;
      }
      const reasons = (report.reasonLabels || []).map((label) => safeText(label)).filter(Boolean);
      const resultText =
        report.result === 'removed'
          ? '该内容经审核确认违规，已被下架'
          : report.result === 'rejected'
            ? '经审核未发现违规，内容保持正常显示'
            : report.result === 'checking'
              ? '举报仍在进一步核查中'
              : '审核处理中';
      body.replaceChildren(
        h(
          'div',
          { class: 'report-result-head' },
          h('span', {
            class: 'report-result-status',
            text: REPORT_STATUS_LABEL[report.status] || '待审核',
          }),
        ),
        h(
          'div',
          { class: 'report-result-meta' },
          h('p', {}, h('b', { text: '举报时间：' }), formatDateTime(report.createdAt)),
          h(
            'p',
            {},
            h('b', { text: '审核时间：' }),
            report.reviewedAt ? formatDateTime(report.reviewedAt) : '暂未审核',
          ),
          reasons.length ? h('p', {}, h('b', { text: '举报原因：' }), reasons.join('、')) : null,
          safeText(report.postSummary)
            ? h('p', {}, h('b', { text: '被举报内容摘要：' }), safeText(report.postSummary))
            : null,
          safeText(report.postAuthor?.handle)
            ? h('p', {}, h('b', { text: '被举报用户：' }), `@${safeText(report.postAuthor.handle)}`)
            : null,
        ),
        optionalText(report.detail)
          ? h('p', { class: 'report-result-detail', text: `补充说明：${safeText(report.detail)}` })
          : null,
        (report.notes || [])
          .map((note) => safeText(note?.text))
          .filter(Boolean)
          .map((text) => h('p', { class: 'report-result-detail', text: `追加说明：${text}` })),
        h('p', { class: 'report-result-detail', text: `处理结果：${resultText}` }),
        h('p', {
          class: 'hint report-result-hint',
          text: '审核过程、管理员身份和其他举报者信息不会公开。',
        }),
      );
    })
    .catch((e) => {
      body.replaceChildren(h('p', { class: 'follow-empty', text: safeText(e?.message, '加载失败，请稍后重试') }));
    });
}

/* --------------------------- 语言选择 --------------------------- */

function languageDialog() {
  const list = h(
    'div',
    { class: 'lang-list' },
    ...LANGUAGES.map((lang) =>
      h(
        'button',
        {
          class: `lang-row${lang.code === getLanguage() ? ' on' : ''}`,
          type: 'button',
          onclick: () => {
            const changed = setLanguage(lang.code);
            closeDialog();
            if (!changed) return;
          },
        },
        h('span', { class: 'lang-name', text: lang.native }),
        h('span', {
          class: 'lang-check',
          html: lang.code === getLanguage() ? svg('check', 16, 2.2) : '',
        }),
      ),
    ),
  );
  openModal({ title: t('chooseLanguage'), body: list });
}



/** 群资料/成员变化后同步本地状态与顶部信息 */
function applyGroup(group) {
  if (!group?.id) return;
  state.groups = state.groups.map((g) => (g.id === group.id ? group : g));
  if (state.groupId === group.id) {
    state.group = group;
    if (chatRefs?.name) chatRefs.name.textContent = group.name;
    renderStatus();
  }
  if (state.view === 'friends') renderFriends();
}

function menuBtn(icon, label, value, onclick, opts = {}) {
  return h(
    'button',
    { class: `x-item${opts.danger ? ' danger' : ''}`, type: 'button', onclick },
    h('span', { class: 'x-item-icon', html: svg(icon, 22, 1.7) }),
    h('span', { class: 'x-item-label', text: label }),
    value ? h('span', { class: 'x-item-value', text: value }) : null,
    h('span', { class: 'x-item-chev', html: svg('chev', 14, 2) }),
  );
}

function menuSection(title, rows) {
  return h(
    'div',
    { class: 'x-section' },
    title ? h('p', { class: 'x-section-title', text: title }) : null,
    ...rows,
  );
}

/** 群聊汉堡菜单：群信息、成员、邀请、退出 */
function groupMenu(group) {
  return openMenu((close) =>
    h(
      'div',
      { class: 'x-menu' },
      h(
        'div',
        { class: 'x-profile' },
        avatarEl(group.avatar, 56),
        h(
          'div',
          { class: 'x-profile-info' },
          h('b', { class: 'x-profile-name', text: group.name }),
          h('span', {
            class: 'x-profile-sub',
            text: `${group.memberCount || group.members?.length || 0} ${t('memberCountSuffix')}`,
          }),
        ),
      ),
      menuSection('群聊', [
        menuBtn('users', t('groupInfo'), null, () => {
          close();
          groupInfoModal(group);
        }),
        menuBtn('user', '成员', String(group.memberCount || group.members?.length || 0), () => {
          close();
          groupMembersModal(group);
        }),
        menuBtn('userplus', t('inviteMembers'), null, () => {
          close();
          inviteMembersModal(group);
        }),
        menuBtn(
          'logout',
          t('leaveGroup'),
          null,
          () => {
            close();
            leaveGroup(group);
          },
          { danger: true },
        ),
      ]),
    ),
  );
}

/** 创建群聊：群名称 + 群头像 + 选择好友 */
function createGroupModal() {
  let avatar = '';
  const nameInput = h('input', {
    class: 'field',
    type: 'text',
    maxlength: 24,
    placeholder: t('groupNameLabel'),
    autocomplete: 'off',
  });
  const emptySlot = h('span', { class: 'group-avatar-empty', html: svg('users', 26, 1.6) });
  const avatarSlot = h('span', { class: 'group-avatar-slot' }, emptySlot);
  const picker = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const clearBtn = h('button', {
    class: 'group-avatar-clear',
    type: 'button',
    hidden: true,
    'aria-label': t('delete'),
    html: svg('close', 12, 2.4),
    onclick: () => {
      avatar = '';
      avatarSlot.replaceChildren(emptySlot);
      clearBtn.hidden = true;
    },
  });
  const avatarBtn = h(
    'button',
    { class: 'group-avatar-btn', type: 'button', 'aria-label': t('changeGroupAvatar'), onclick: () => picker.click() },
    avatarSlot,
    h('span', { class: 'group-avatar-badge', html: svg('image', 13, 2) }),
  );
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    try {
      toast(t('uploading'));
      const dataUrl = await compressImage(file, 420, 0.86);
      const uploaded = await api.upload(dataUrl);
      avatar = uploaded.url;
      avatarSlot.replaceChildren(avatarEl(avatar, 64));
      clearBtn.hidden = false;
    } catch (e) {
      toast(e.message);
    }
  });

  const selected = new Set();
  const memberRows = (state.friends || [])
    .map((f) => f.user)
    .filter(Boolean)
    .map((user) => {
      const check = h('span', { class: 'gm-check', html: svg('check', 15, 2.2) });
      const row = h(
        'button',
        { class: 'group-member-row', type: 'button' },
        avatarEl(user.avatar, 40),
        h(
          'span',
          { class: 'gm-info' },
          h('b', { text: user.nickname || '好友' }),
          h('span', { text: `@${user.handle || user.publicId || ''}` }),
        ),
        check,
      );
      row.addEventListener('click', () => {
        if (selected.has(user.id)) selected.delete(user.id);
        else selected.add(user.id);
        row.classList.toggle('on', selected.has(user.id));
      });
      return row;
    });

  const submit = h('button', { class: 'x-submit', type: 'button', text: t('createGroupAction'), disabled: true });
  nameInput.addEventListener('input', () => {
    submit.disabled = !nameInput.value.trim();
  });
  submit.addEventListener('click', async () => {
    submit.disabled = true;
    submit.textContent = '创建中';
    try {
      const data = await api.createGroup(nameInput.value.trim(), avatar, [...selected]);
      state.groups = data.groups || state.groups;
      closeDialog();
      toast('群聊已创建');
      if (data.group) openGroupChat(data.group);
    } catch (e) {
      toast(e.message);
      submit.disabled = false;
      submit.textContent = t('createGroupAction');
    }
  });

  openModal({
    title: t('createGroup'),
    className: 'group-modal',
    body: h(
      'div',
      { class: 'group-form' },
      h('div', { class: 'group-avatar-row' }, avatarBtn, clearBtn, picker),
      h('p', { class: 'hint', text: t('changeGroupAvatar') }),
      nameInput,
      h('p', { class: 'x-section-title', text: t('selectMembers') }),
      memberRows.length
        ? h('div', { class: 'group-members' }, ...memberRows)
        : h('p', { class: 'follow-empty', text: '还没有好友，先去添加好友吧' }),
      submit,
    ),
  });
}

/** 群信息：群主可改群名称和群头像 */
function groupInfoModal(group) {
  const isOwner = group.ownerId === state.me?.id;
  const isManager = isOwner || (group.adminIds || []).includes(state.me?.id);
  const canEdit = isManager;
  let avatar = '';
  const nameInput = h('input', {
    class: 'field',
    type: 'text',
    maxlength: 24,
    value: group.name || '',
    disabled: !canEdit,
  });
  const avatarSlot = h('span', { class: 'group-avatar-slot' }, avatarEl(group.avatar, 64));
  const picker = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const avatarBtn = h('button', {
    class: 'group-avatar-btn',
    type: 'button',
    disabled: !canEdit,
    'aria-label': t('changeGroupAvatar'),
    onclick: () => canEdit && picker.click(),
  }, avatarSlot, canEdit ? h('span', { class: 'group-avatar-badge', html: svg('image', 13, 2) }) : null);
  picker.addEventListener('change', async () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file || !canEdit) return;
    try {
      toast(t('uploading'));
      const dataUrl = await compressImage(file, 420, 0.86);
      const uploaded = await api.upload(dataUrl);
      avatar = uploaded.url;
      avatarSlot.replaceChildren(avatarEl(avatar, 64));
    } catch (e) {
      toast(e.message);
    }
  });

  const save = h('button', { class: 'x-submit', type: 'button', text: '保存', disabled: !canEdit });
  save.addEventListener('click', async () => {
    const patch = {};
    const name = nameInput.value.trim();
    if (name && name !== group.name) patch.name = name;
    if (avatar) patch.avatar = avatar;
    if (!Object.keys(patch).length) {
      closeDialog();
      return;
    }
    save.disabled = true;
    try {
      const data = await api.updateGroup(group.id, patch);
      applyGroup(data.group);
      closeDialog();
      toast('群资料已更新');
      if (state.view === 'chat' && state.groupId === group.id) chatScreen();
    } catch (e) {
      save.disabled = false;
      toast(e.message);
    }
  });

  openModal({
    title: t('groupInfo'),
    className: 'group-modal',
    body: h(
      'div',
      { class: 'group-form' },
      h('div', { class: 'group-avatar-row' }, avatarBtn, picker),
      nameInput,
      h('p', { class: 'hint', text: `${group.memberCount || group.members?.length || 0} ${t('memberCountSuffix')}${canEdit ? '' : ` · ${t('groupOnlyOwner')}`}` }),
      canEdit ? save : null,
    ),
  });
}

/** 群成员列表：显示群主 / 协管标识，群主可设置协管，群主和协管可移出成员 */
function groupMembersModal(group) {
  const list = h('div', { class: 'group-members' });
  const paint = (g) => {
    const owner = g.ownerId === state.me?.id;
    const admin = (g.adminIds || []).includes(state.me?.id);
    list.replaceChildren(
      ...(g.members || []).map((user) => {
        const isOwner = user.id === g.ownerId;
        const isAdmin = (g.adminIds || []).includes(user.id);
        const actions = [];
        if (owner && !isOwner) {
          actions.push(
            h('button', {
              class: 'gm-remove',
              type: 'button',
              text: isAdmin ? '取消协管' : '设为协管',
              onclick: async () => {
                try {
                  const data = await api.setGroupAdmin(g.id, user.id, !isAdmin);
                  applyGroup(data.group);
                  paint(data.group);
                  toast(isAdmin ? '已取消协管' : '已设为协管');
                } catch (e) {
                  toast(e.message);
                }
              },
            }),
          );
        }
        const canRemove = (owner || admin) && !isOwner && (owner || !isAdmin);
        if (canRemove) {
          actions.push(
            h('button', {
              class: 'gm-remove danger',
              type: 'button',
              text: '移出',
              onclick: async () => {
                try {
                  const data = await api.removeGroupMember(g.id, user.id);
                  if (data.group) {
                    applyGroup(data.group);
                    paint(data.group);
                  }
                  toast('已移出成员');
                } catch (e) {
                  toast(e.message);
                }
              },
            }),
          );
        }
        return h(
          'div',
          { class: 'group-member' },
          avatarEl(user.avatar, 40, !!user.verified, user.verifyType),
          h(
            'span',
            { class: 'gm-info' },
            h('span', { class: 'gm-name-line' }, h('b', { text: user.nickname || '成员' }), user.verified ? verifiedBadge(13, user.verifyType) : null),
            h('span', { text: `@${user.handle || user.publicId || ''}` }),
          ),
          isOwner
            ? h('span', { class: 'gm-owner', text: '群主' })
            : isAdmin
              ? h('span', { class: 'gm-admin', text: '协管' })
              : null,
          ...actions,
        );
      }),
    );
  };
  paint(group);
  openModal({ title: '群成员', body: list });
}

/** 邀请好友进群 */
function inviteMembersModal(group) {
  const memberIds = new Set((group.members || []).map((u) => u.id));
  const candidates = (state.friends || [])
    .map((f) => f.user)
    .filter((u) => u && !memberIds.has(u.id));
  if (!candidates.length) {
    openModal({ title: t('inviteMembers'), body: h('p', { class: 'follow-empty', text: t('noInviteFriends') }) });
    return;
  }
  const selected = new Set();
  const rows = candidates.map((user) => {
    const row = h(
      'button',
      { class: 'group-member-row', type: 'button' },
      avatarEl(user.avatar, 40),
      h(
        'span',
        { class: 'gm-info' },
        h('b', { text: user.nickname || '好友' }),
        h('span', { text: `@${user.handle || user.publicId || ''}` }),
      ),
      h('span', { class: 'gm-check', html: svg('check', 15, 2.2) }),
    );
    row.addEventListener('click', () => {
      if (selected.has(user.id)) selected.delete(user.id);
      else selected.add(user.id);
      row.classList.toggle('on', selected.has(user.id));
      submit.disabled = selected.size === 0;
    });
    return row;
  });
  const submit = h('button', { class: 'x-submit', type: 'button', text: '邀请', disabled: true });
  submit.addEventListener('click', async () => {
    if (!selected.size) return;
    submit.disabled = true;
    try {
      const data = await api.addGroupMembers(group.id, [...selected]);
      applyGroup(data.group);
      closeDialog();
      toast(t('invitedMembers'));
    } catch (e) {
      submit.disabled = false;
      toast(e.message);
    }
  });
  const list = h('div', { class: 'group-members' }, ...rows);
  openModal({
    title: t('inviteMembers'),
    body: h('div', { class: 'group-form' }, list, h('p', { class: 'hint', text: '只能邀请自己的好友' }), submit),
  });
}

async function leaveGroup(group) {
  closeMenu();
  const ok = await confirmSheet(t('leaveGroupConfirm'), t('leaveGroup'));
  if (!ok) return;
  try {
    await api.leaveGroup(group.id);
    state.groups = state.groups.filter((g) => g.id !== group.id);
    if (state.groupId === group.id) {
      state.group = null;
      state.groupId = '';
    }
    toast(t('leftGroup'));
    friendsScreen();
  } catch (e) {
    toast(e.message);
  }
}

const HANDLE_RE = /^[A-Za-z0-9_\u4e00-\u9fa5]{3,20}$/;

function editHandleSheet(onDone) {
  const input = h('input', {
    class: 'field handle-input',
    type: 'text',
    maxlength: 20,
    autocomplete: 'off',
    autocapitalize: 'off',
    value: state.me?.handle || '',
    placeholder: '输入新的 @名称',
  });
  const hint = h('p', { class: 'handle-hint', text: '3-20 位中文、字母、数字或下划线，不能重复' });
  const err = h('p', { class: 'error' });
  const save = h('button', { class: 'x-submit', type: 'button', text: '保存' });
  let timer = 0;
  let seq = 0;
  let available = true;

  const check = async () => {
    const value = input.value.trim().replace(/^@+/, '');
    err.textContent = '';
    available = false;
    save.disabled = true;
    if (!value) {
      err.textContent = '请输入 @名称';
      return;
    }
    if (!HANDLE_RE.test(value)) {
      err.textContent = '只能使用 3-20 位中文、字母、数字或下划线';
      return;
    }
    const current = ++seq;
    try {
      const data = await api.checkHandle(value);
      if (current !== seq) return;
      if (!data.valid) {
        err.textContent = data.error || '这个 @名称不可用';
        return;
      }
      available = true;
      save.disabled = false;
    } catch (e) {
      if (current === seq) err.textContent = safeText(e?.message, '操作失败，请稍后重试');
    }
  };

  input.addEventListener('input', () => {
    input.value = input.value.replace(/\s/g, '');
    clearTimeout(timer);
    timer = setTimeout(check, 320);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      save.click();
    }
  });

  save.addEventListener('click', async () => {
    const value = input.value.trim().replace(/^@+/, '');
    if (!HANDLE_RE.test(value)) {
      err.textContent = '只能使用 3-20 位中文、字母、数字或下划线';
      return;
    }
    if (!available) {
      await check();
      if (!available) return;
    }
    save.disabled = true;
    save.textContent = '保存中';
    try {
      const data = await api.setHandle(value);
      applySession(data);
      closeDialog();
      toast('@名称已更新');
      onDone?.(state.me?.handle || value);
      if (state.view === 'friends') renderFriends();
    } catch (e) {
      err.textContent = safeText(e?.message, '操作失败，请稍后重试');
      save.disabled = false;
      save.textContent = '保存';
    }
  });

  openDialog((done) =>
    h(
      'div',
      { class: 'handle-dialog' },
      h(
        'div',
        { class: 'dialog-head' },
        h('h3', { text: '修改 @名称' }),
        h('button', {
          class: 'dialog-x',
          type: 'button',
          'aria-label': '关闭',
          html: svg('close', 16, 2.2),
          onclick: () => done(),
        }),
      ),
      input,
      hint,
      err,
      save,
    ),
  );

  setTimeout(() => {
    input.focus();
    input.select?.();
  }, 220);
  check();
}

function settingsSheet() {
  if (state.group) return groupMenu(state.group);
  const friend = state.view === 'chat' ? state.active : null;
  let menuClose = () => {};
  const days = state.couple?.startDate ? daysTogether(state.couple.startDate) : 0;
  const startDate = h('input', { type: 'date', value: state.couple?.startDate || '' });
  startDate.addEventListener('change', async () => {
    if (!startDate.value || !state.coupleId) return;
    try {
      const data = await api.updateCouple(state.coupleId, startDate.value);
      const local = friendOf(state.coupleId);
      if (local && data.friend) local.startDate = data.friend.startDate;
      if (state.active) {
        state.active.startDate = data.friend?.startDate || startDate.value;
        state.couple = { id: state.coupleId, startDate: state.active.startDate };
      }
      toast(`认识第 ${daysTogether(startDate.value)} 天`);
      menuClose();
    } catch (e) {
      toast(e.message);
    }
  });

  const avatarPicker = h('input', { type: 'file', accept: 'image/*', hidden: true });
  const profileAvatarSlot = h('span', { class: 'x-avatar-slot' }, avatarEl(state.me?.avatar, 56));
  avatarPicker.addEventListener('change', async () => {
    const file = avatarPicker.files?.[0];
    avatarPicker.value = '';
    if (!file) return;
    try {
      toast('正在上传头像');
      const dataUrl = await compressImage(file, 420, 0.86);
      const uploaded = await api.upload(dataUrl);
      const data = await api.updateMe({ avatar: uploaded.url });
      applySession(data);
      profileAvatarSlot.replaceChildren(avatarEl(state.me?.avatar, 56));
      toast('头像已更新');
    } catch (e) {
      toast(e.message);
    }
  });

  const menuRow = (icon, label, value, onclick, opts = {}) =>
    h(
      'button',
      { class: `x-item${opts.danger ? ' danger' : ''}`, type: 'button', onclick },
      h('span', { class: 'x-item-icon', html: svg(icon, 22, 1.7) }),
      h('span', { class: 'x-item-label', text: label }),
      value ? h('span', { class: 'x-item-value' }, value) : null,
      h('span', { class: 'x-item-chev', html: svg('chev', 14, 2) }),
    );

  const menuGroup = (title, rows) =>
    h(
      'div',
      { class: 'x-section' },
      title ? h('p', { class: 'x-section-title', text: title }) : null,
      ...rows,
    );

  // 「系统公告」固定放在菜单里，没有公告时整行隐藏；未读时右侧显示「新」
  const noticeValue = h('span', { class: 'x-item-value', text: '' });
  const noticeRow = menuRow('note', '系统公告', noticeValue, () => {
    const text = noticeRow.dataset.noticeText || '';
    const token = noticeRow.dataset.noticeToken || '';
    menuClose();
    if (!text) {
      toast('暂无系统公告');
      return;
    }
    if (token) markAnnouncementSeen(token);
    announcementDetail(text);
  });
  noticeRow.hidden = true;
  systemInfoOnce().then((info) => {
    const text = safeText(info?.announcement).trim();
    if (!text) return;
    const token = String(info.announcementAt || text);
    noticeRow.dataset.noticeText = text;
    noticeRow.dataset.noticeToken = token;
    noticeValue.textContent = announcementSeenToken() === token ? '' : '新';
    noticeRow.hidden = false;
  });

  const profile = friend
    ? h(
        'div',
        { class: 'x-profile' },
        avatarEl(friend.user?.avatar, 56),
        h(
          'div',
          { class: 'x-profile-info' },
          h('b', { class: 'x-profile-name', text: friend.user?.nickname || '好友' }),
          h('span', { class: 'x-profile-sub', text: `@${friend.user?.handle || friend.user?.publicId || ''}` }),
          h('span', {
            class: 'x-profile-sub',
            text: `${state.online ? '在线' : '离线'}${days ? ` · 认识第 ${days} 天` : ''}`,
          }),
        ),
      )
    : h(
        'div',
        { class: 'x-profile' },
        h(
          'button',
          {
            class: 'x-profile-avatar',
            type: 'button',
            'aria-label': '更换头像',
            onclick: () => avatarPicker.click(),
          },
          profileAvatarSlot,
          h('span', { class: 'x-profile-edit', html: svg('image', 12, 2.2) }),
        ),
        h(
          'div',
          { class: 'x-profile-info' },
          h('b', { class: 'x-profile-name', text: state.me?.nickname || '我' }),
          h('span', { class: 'x-profile-sub', text: `@${state.me?.handle || state.me?.publicId || ''}` }),
        ),
      );

  const groups = [];
  const chatGroups = [];
  const inChat = state.view === 'chat';
  const activeGroup = state.groupId
    ? (state.groups || []).find((g) => g.id === state.groupId) || null
    : null;
  if (friend) {
    chatGroups.push(
      menuGroup('聊天', [
        menuRow('user', '查看主页', null, () => {
          menuClose();
          spaceScreen(friend.user, { profile: true });
        }),
        menuRow('space', 'Ta 的 Meier 时刻', null, () => {
          menuClose();
          spaceScreen(friend.user, { profile: true });
        }),
        h(
          'div',
          { class: 'x-item' },
          h('span', { class: 'x-item-icon', html: svg('calendar', 22, 1.7) }),
          h('span', { class: 'x-item-label', text: '开始日期' }),
          h('span', { class: 'x-item-value' }, startDate),
        ),
        menuRow(
          'trash',
          '删除好友',
          null,
          async () => {
            menuClose();
            const ok = await confirmSheet('删除好友后聊天记录和空间都会清空', '删除好友');
            if (!ok) return;
            try {
              await api.removeFriend(state.coupleId);
              state.friends = state.friends.filter((f) => f.coupleId !== state.coupleId);
              toast('已删除好友');
              friendsScreen();
            } catch (e) {
              toast(e.message);
            }
          },
          { danger: true },
        ),
        menuRow('note', '备注', remarkOf(friend.user?.id) || '未设置', () => {
          menuClose();
          remarkSheet(friend.user);
        }),
      ]),
    );
  }

  if (activeGroup) {
    chatGroups.push(
      menuGroup('群聊', [
        h(
          'div',
          { class: 'x-item' },
          h('span', { class: 'x-item-icon', html: svg('users', 22, 1.7) }),
          h('span', { class: 'x-item-label', text: '群名称' }),
          h('span', { class: 'x-item-value' }, activeGroup.name || ''),
        ),
        menuRow('users', '群成员', String((activeGroup.members || []).length || ''), () => {
          menuClose();
          groupMenu(activeGroup);
        }),
        menuRow(
          'logout',
          t('leaveGroup'),
          null,
          () => {
            menuClose();
            leaveGroup(activeGroup);
          },
          { danger: true },
        ),
      ]),
    );
  }

  // 账号与密码单独成组，两行紧挨着，视觉上是一对
  groups.push(
    menuGroup('账号与密码', [
      menuRow('user', '登录账号', state.me?.account || '', () => {
        menuClose();
        accountSheet();
      }),
      menuRow('key', '登录密码', '••••••••', () => {
        menuClose();
        passwordSheet();
      }),
    ]),
  );

  groups.push(
    menuGroup(t('accountSection'), [
      menuRow('user', t('nicknameRow'), state.me?.nickname || '', () => {
        menuClose();
        renameSheet();
      }),
      menuRow('userplus', t('addFriend'), null, () => {
        menuClose();
        addFriendSheet();
      }),
      menuRow(
        'users',
        t('friendRequests'),
        state.friendRequestCount ? String(state.friendRequestCount) : '',
        () => {
          menuClose();
          friendRequestsDialog();
        },
      ),
      !isAdmin()
        ? menuRow('badge', '申请认证', state.me?.verified ? '已认证' : '', () => {
            menuClose();
            verificationApplyDialog();
          })
        : null,
      menuRow('users', t('createGroup'), null, () => {
        menuClose();
        createGroupModal();
      }),
    ]),
    menuGroup(t('meierSection'), [
      menuRow(
        'user',
        t('meierNickname'),
        state.me?.meierNickname || t('meierNicknameUnset'),
        () => {
          menuClose();
          editMeierNicknameSheet();
        },
      ),
      menuRow('id', t('editHandle'), state.me?.handle ? `@${state.me.handle}` : '', () => {
        menuClose();
        editHandleSheet();
      }),
      menuRow('users', t('follows'), null, () => {
        menuClose();
        followsDialog();
      }),
      menuRow('repost', t('reposts'), null, () => {
        menuClose();
        repostsDialog();
      }),
    ]),
    isAdmin()
      ? menuGroup('管理', [
          menuRow('shield', '举报审核', null, () => {
            menuClose();
            adminReviewDialog();
          }),
          menuRow('space', '内容管理', null, () => {
            menuClose();
            adminContentDialog();
          }),
          menuRow('ban', '封禁管理', null, () => {
            menuClose();
            adminBansDialog();
          }),
          menuRow('badge', '认证', null, () => {
            menuClose();
            adminVerifyDialog();
          }),
          isSuperAdmin()
            ? menuRow('user', '用户管理', null, () => {
                menuClose();
                adminUsersDialog();
              })
            : null,
          isSuperAdmin()
            ? menuRow('shield', '敏感词与规则', null, () => {
                menuClose();
                adminModerationDialog();
              })
            : null,
          isSuperAdmin()
            ? menuRow('note', '系统设置与统计', null, () => {
                menuClose();
                adminSystemDialog();
              })
            : null,
          isSuperAdmin()
            ? menuRow('key', '管理员与日志', null, () => {
                menuClose();
                adminAdminsDialog();
              })
            : null,
          isSuperAdmin()
            ? menuRow('download', '数据备份与恢复', null, () => {
                menuClose();
                adminBackupDialog();
              })
            : null,
        ])
      : null,
    menuGroup(t('settingsSection'), [
      menuRow('globe', t('languageRow'), LANGUAGES.find((l) => l.code === getLanguage())?.native || '', () => {
        menuClose();
        languageDialog();
      }),
      menuRow('palette', t('personalization'), themeLabel(), () => {
        themeSheet();
        menuClose();
      }),
      menuRow('bell', t('notifications'), notifyStateText(), async () => {
        menuClose();
        await enableNotifications();
      }),
      menuRow('download', t('addToHome'), null, () => {
        addToHomeSheet();
        menuClose();
      }),
      noticeRow,
      menuRow('doc', '更新记录', CHANGELOG[0]?.version || '', () => {
        menuClose();
        changelogDialog();
      }),
      menuRow(
        'logout',
        t('logout'),
        null,
        async () => {
          menuClose();
          const ok = await confirmSheet(t('logoutConfirm'), t('logout'));
          if (ok) logout();
        },
        { danger: true },
      ),
    ]),
  );

  // 聊天 / 群聊页面只展示对应的选项，其它页面才展示 Meier 时刻、设置等
  const shownGroups = inChat ? chatGroups : groups;

  menuClose = openMenu((close) =>
    h('div', { class: 'x-menu' }, inChat && activeGroup ? null : profile, ...shownGroups, avatarPicker),
  );
  void menuClose;
}

function themeSheet() {
  const options = [
    ['', t('themeSystem')],
    ['light', t('themeLight')],
    ['dark', t('themeDark')],
  ];
  openDialog((close) =>
    h(
      'div',
      {},
      h('h3', { text: t('personalization') }),
      h('p', { class: 'hint', text: t('themeHint') }),
      h(
        'div',
        { class: 'rows' },
        options.map(([value, label]) =>
          h(
            'button',
            {
              class: 'item',
              onclick: () => {
                applyTheme(value);
                close();
                settingsSheet();
              },
            },
            h('span', { text: label }),
            h('span', { class: 'val', text: getTheme() === value ? t('selected') : '' }),
          ),
        ),
      ),
    ),
  );
}

function addToHomeSheet() {
  if (isStandalone()) {
    toast('已经在桌面模式下运行');
    return;
  }
  if (installPrompt) {
    const evt = installPrompt;
    installPrompt = null;
    evt.prompt();
    evt.userChoice?.then((res) => {
      if (res?.outcome === 'accepted') toast(t('addedHome'));
    });
    return;
  }
  const ua = navigator.userAgent;
  const hint = /iPhone|iPad|iPod/i.test(ua)
    ? '点浏览器底部的「分享」按钮，选择「添加到主屏幕」。'
    : /Android/i.test(ua)
      ? '点浏览器右上角菜单，选择「添加到主屏幕」或「安装应用」。'
      : t('installHint');
  openDialog((close) =>
    h(
      'div',
      {},
      h('h3', { text: t('addToHome') }),
      h('p', { class: 'hint', text: hint }),
      h('div', { class: 'row-btns' }, h('button', { class: 'primary', onclick: () => close() }, t('gotIt'))),
    ),
  );
}

function remarkSheet(user) {
  if (!user?.id) return;
  const input = h('input', {
    class: 'field',
    type: 'text',
    value: remarkOf(user.id),
    maxlength: 20,
    placeholder: user.nickname || '',
  });
  const save = async (close) => {
    try {
      const data = await api.updateMe({ remarks: { [user.id]: input.value.trim() } });
      applySession(data);
      toast(t('saved'));
      close();
      chatScreen();
    } catch (e) {
      toast(e.message);
    }
  };
  openDialog((close) =>
    h(
      'div',
      {},
      h('h3', { text: '备注' }),
      h('p', { class: 'hint', text: '备注只在你这端显示，对方看不到' }),
      input,
      h(
        'div',
        { class: 'row-btns' },
        h('button', { class: 'plain', onclick: () => close() }, t('cancel')),
        h('button', { class: 'primary', onclick: () => save(close) }, t('save')),
      ),
    ),
  );
}

function accountSheet() {
  const account = h('input', {
    class: 'field',
    type: 'text',
    value: state.me?.account || '',
    maxlength: 24,
    autocapitalize: 'none',
    autocomplete: 'username',
  });
  const err = h('p', { class: 'error' });
  const tip = h('p', { class: 'form-tip', text: '账号不能与他人重复。账号用于登录，3–24 位字母、数字或下划线。' });
  const save = async () => {
    const value = account.value.trim();
    if (value === (state.me?.account || '')) {
      err.textContent = '新账号与当前账号相同';
      return;
    }
    try {
      const data = await api.changeAccount(value, '');
      applySession(data);
      toast('账号已更新');
      closeDialog();
    } catch (e) {
      err.textContent = e.message;
    }
  };
  openModal({
    title: '修改登录账号',
    body: h(
      'div',
      { class: 'form-stack' },
      h('label', { class: 'form-label' }, h('span', { text: '新账号' }), account),
      tip,
      err,
    ),
    className: 'form-modal',
    headExtra: h('button', {
      class: 'modal-btn solid',
      type: 'button',
      text: '保存',
      onclick: () => save(),
    }),
  });
}

function passwordSheet() {
  const oldInput = h('input', {
    class: 'field',
    type: 'password',
    placeholder: '原密码',
    autocomplete: 'current-password',
  });
  const newInput = h('input', {
    class: 'field',
    type: 'password',
    placeholder: '至少 6 位',
    autocomplete: 'new-password',
  });
  const againInput = h('input', {
    class: 'field',
    type: 'password',
    placeholder: '再输入一次',
    autocomplete: 'new-password',
  });
  const err = h('p', { class: 'error' });
  const save = async () => {
    if (newInput.value.length < 6) {
      err.textContent = '新密码至少 6 位';
      return;
    }
    if (newInput.value !== againInput.value) {
      err.textContent = '两次输入的新密码不一致';
      return;
    }
    try {
      const data = await api.changePassword(oldInput.value, newInput.value);
      applySession(data);
      toast('密码已更新');
      closeDialog();
    } catch (e) {
      err.textContent = e.message;
    }
  };
  openModal({
    title: '修改登录密码',
    body: h(
      'div',
      { class: 'form-stack' },
      h('label', { class: 'form-label' }, h('span', { text: '原密码' }), oldInput),
      h('label', { class: 'form-label' }, h('span', { text: '新密码' }), newInput),
      h('label', { class: 'form-label' }, h('span', { text: '确认新密码' }), againInput),
      h('p', { class: 'form-tip', text: '修改后当前设备保持登录，其他设备需要重新登录。' }),
      err,
    ),
    className: 'form-modal',
    headExtra: h('button', {
      class: 'modal-btn solid',
      type: 'button',
      text: '保存',
      onclick: () => save(),
    }),
  });
}

function renameSheet() {
  const input = h('input', { class: 'field', type: 'text', value: state.me?.nickname || '', maxlength: 16 });
  const save = async (close) => {
    const nickname = input.value.trim();
    if (!nickname || nickname === state.me?.nickname) return close();
    try {
      const data = await api.updateMe({ nickname });
      applySession(data);
      toast(t('saved'));
      close();
    } catch (e) {
      toast(e.message);
    }
  };

  openDialog((close) =>
    h(
      'div',
      {},
      h('h3', { text: t('nicknameRow') }),
      input,
      h(
        'div',
        { class: 'row-btns' },
        h('button', { class: 'plain', onclick: () => close() }, t('cancel')),
        h('button', { class: 'primary', onclick: () => save(close) }, t('save')),
      ),
    ),
  );
  setTimeout(() => input.focus(), 200);
}

/* ------------------------------- 启动 ------------------------------- */

window.addEventListener('meier:langchange', () => {
  closeMenu();
  closeDialog();
  sheetCloser?.();
  toast(t('languageChanged'));
  const view = state.view;
  if (view === 'auth') authScreen();
  else if (view === 'friends') friendsScreen();
  else if (view === 'chat') chatScreen();
  else if (view === 'space') spaceScreen();
});

async function boot() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE }).catch(() => {});
  }

  if (!getToken()) return authScreen();

  // 已登录设备：只要没有主动退出，就一直保持登录（网络抖动会重试，不清 token）
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const data = await api.me();
      applySession(data);
      if (new URLSearchParams(location.search).get('post')) spaceScreen();
      else friendsScreen();
      return;
    } catch (e) {
      if (e.status === 401) {
        authScreen();
        return;
      }
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
        continue;
      }
      authScreen();
      toast('连接失败，请检查网络后重试');
      return;
    }
  }
}

boot();
