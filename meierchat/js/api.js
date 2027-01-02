import { apiUrl } from './env.js';

const TOKEN_KEY = 'twoofus.token';
const DEVICE_KEY = 'twoofus.device';

/** 设备指纹：每台设备一个稳定 ID，用于服务器识别登录设备 */
export function deviceId() {
  let id = '';
  try {
    id = localStorage.getItem(DEVICE_KEY) || '';
  } catch {
    id = '';
  }
  if (!id) {
    id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      localStorage.setItem(DEVICE_KEY, id);
    } catch {
      /* 隐私模式下忽略 */
    }
  }
  return id;
}

let token = localStorage.getItem(TOKEN_KEY) || '';
let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getToken() {
  return token;
}

export function setToken(value) {
  token = value || '';
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = 'GET', body, timeout = 20000, retried = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(apiUrl(path), {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Id': deviceId(),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // 登录接口的 401 是密码错误；其余 401 先重试一次，避免实例切换造成误退出
      if (res.status === 401 && !path.startsWith('/api/login')) {
        if (!retried) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
          return request(path, { method, body, timeout, retried: true });
        }
        try {
          unauthorizedHandler?.();
        } catch {
          /* 忽略回调异常 */
        }
      }
      const fallback = res.status === 413 ? '文件太大了，换个小一点的' : `请求失败（${res.status}）`;
      const error = new Error(data.error || fallback);
      error.status = res.status;
      error.code = data.code || '';
      error.ban = data.ban || null;
      if (data.code === 'banned' && data.ban) {
        window.dispatchEvent(new CustomEvent('meier:ban', { detail: data.ban }));
      }
      throw error;
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('网络有点慢，请再试一次');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  register: (account, password, nickname, inviteCode) =>
    request('/api/register', { method: 'POST', body: { account, password, nickname, inviteCode } }),
  checkInvite: (code) => request(`/api/invites/check?code=${encodeURIComponent(code)}`),
  login: (account, password) => request('/api/login', { method: 'POST', body: { account, password } }),
  me: () => request('/api/me'),
  updateMe: (patch) => request('/api/me', { method: 'PATCH', body: patch }),
  changePassword: (oldPassword, newPassword) =>
    request('/api/me/password', { method: 'POST', body: { oldPassword, newPassword } }),
  changeAccount: (account, password) =>
    request('/api/me/account', { method: 'POST', body: { account, password } }),
  checkHandle: (handle) => request(`/api/handle/check?handle=${encodeURIComponent(handle)}`),
  setHandle: (handle) => request('/api/me/handle', { method: 'PATCH', body: { handle } }),
  setMeierNickname: (nickname) =>
    request('/api/me/meier-nickname', { method: 'PATCH', body: { nickname } }),

  friendRequests: (box = 'incoming') =>
    request(`/api/friend-requests?box=${encodeURIComponent(box)}`),
  acceptFriendRequest: (id) =>
    request(`/api/friend-requests/${encodeURIComponent(id)}/accept`, { method: 'POST' }),
  rejectFriendRequest: (id) =>
    request(`/api/friend-requests/${encodeURIComponent(id)}/reject`, { method: 'POST' }),
  cancelFriendRequest: (id) =>
    request(`/api/friend-requests/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),

  translate: (text, target) =>
    request('/api/translate', { method: 'POST', body: { text, target }, timeout: 15000 }),

  friends: () => request('/api/friends'),
  searchUsers: (q) => request(`/api/users/search?q=${encodeURIComponent(q)}`),
  addFriend: (userId) => request('/api/friends', { method: 'POST', body: { userId } }),
  removeFriend: (coupleId) => request(`/api/friends/${coupleId}`, { method: 'DELETE' }),
  updateCouple: (coupleId, startDate) =>
    request('/api/couple', { method: 'PATCH', body: { coupleId, startDate } }),

  messages: (coupleId, before) =>
    request(`/api/messages?coupleId=${encodeURIComponent(coupleId)}${before ? `&before=${before}` : ''}`),
  sync: (coupleId, after) =>
    request(`/api/sync?coupleId=${encodeURIComponent(coupleId)}&after=${after || 0}`),
  sendMessage: (coupleId, type, content, quote) =>
    request('/api/messages', { method: 'POST', body: { coupleId, type, content, quote } }),
  read: (coupleId, ts) => request('/api/read', { method: 'POST', body: { coupleId, ts } }),
  upload: (dataUrl) => request('/api/media', { method: 'POST', body: { dataUrl }, timeout: 600000 }),
  uploadFile: (name, dataUrl) =>
    request('/api/files', { method: 'POST', body: { name, dataUrl }, timeout: 120000 }),
  asr: (url) => request('/api/asr', { method: 'POST', body: { url }, timeout: 60000 }),
  poke: (coupleId, kind) => request('/api/poke', { method: 'POST', body: { coupleId, kind } }),

  anniversaries: (coupleId) => request(`/api/anniversaries?coupleId=${encodeURIComponent(coupleId)}`),
  addAnniversary: (coupleId, title, date, yearly) =>
    request('/api/anniversaries', { method: 'POST', body: { coupleId, title, date, yearly } }),
  removeAnniversary: (coupleId, id) =>
    request(`/api/anniversaries/${id}?coupleId=${encodeURIComponent(coupleId)}`, { method: 'DELETE' }),

  photos: (coupleId) => request(`/api/photos?coupleId=${encodeURIComponent(coupleId)}`),
  addPhoto: (coupleId, url, caption) =>
    request('/api/photos', { method: 'POST', body: { coupleId, url, caption } }),
  removePhoto: (coupleId, id) =>
    request(`/api/photos/${id}?coupleId=${encodeURIComponent(coupleId)}`, { method: 'DELETE' }),

  moods: (coupleId) => request(`/api/moods?coupleId=${encodeURIComponent(coupleId)}`),
  setMood: (coupleId, mood, note) => request('/api/moods', { method: 'POST', body: { coupleId, mood, note } }),

  space: (userId) => request(`/api/space${userId ? `?userId=${encodeURIComponent(userId)}` : ''}`),
  post: (id) => request(`/api/space/${encodeURIComponent(id)}`),
  feed: (before) => request(`/api/feed${before ? `?before=${before}` : ''}`),
  search: (q) => request(`/api/search?q=${encodeURIComponent(q)}`),
  reposts: () => request('/api/reposts'),
  follows: () => request('/api/follows'),
  follow: (userId) => request('/api/follows', { method: 'POST', body: { userId } }),
  unfollow: (userId) => request(`/api/follows/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  notifications: () => request('/api/notifications'),
  readNotifications: () => request('/api/notifications/read', { method: 'POST' }),
  repost: (id, text = '') =>
    request(`/api/space/${encodeURIComponent(id)}/repost`, { method: 'POST', body: { text } }),
  unrepost: (id) => request(`/api/space/${encodeURIComponent(id)}/repost`, { method: 'DELETE' }),
  spaceEvents: (after) => request(`/api/space/events?after=${after || 0}`),
  addPost: (text, media, visibility) =>
    request('/api/space', { method: 'POST', body: { text, media, visibility } }),
  setVisibility: (id, visibility) =>
    request(`/api/space/${encodeURIComponent(id)}`, { method: 'PATCH', body: { visibility } }),
  removePost: (id) => request(`/api/space/${id}`, { method: 'DELETE' }),
  likePost: (id) => request(`/api/space/${id}/like`, { method: 'POST' }),
  addComment: (id, text, opts = {}) =>
    request(`/api/space/${id}/comments`, {
      method: 'POST',
      body: { text, parentId: opts.parentId || '', mentions: opts.mentions || [] },
    }),
  removeComment: (id, commentId) => request(`/api/space/${id}/comments/${commentId}`, { method: 'DELETE' }),
  uploadVideo: (dataUrl) => request('/api/video', { method: 'POST', body: { dataUrl }, timeout: 1800000 }),

  groups: () => request('/api/groups'),
  createGroup: (name, avatar, memberIds) =>
    request('/api/groups', { method: 'POST', body: { name, avatar, memberIds } }),
  group: (id) => request(`/api/groups/${encodeURIComponent(id)}`),
  updateGroup: (id, patch) =>
    request(`/api/groups/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),
  addGroupMembers: (id, memberIds) =>
    request(`/api/groups/${encodeURIComponent(id)}/members`, { method: 'POST', body: { memberIds } }),
  removeGroupMember: (id, userId) =>
    request(`/api/groups/${encodeURIComponent(id)}/remove`, { method: 'POST', body: { userId } }),
  leaveGroup: (id) => request(`/api/groups/${encodeURIComponent(id)}/leave`, { method: 'POST' }),
  groupMessages: (id, after) =>
    request(`/api/groups/${encodeURIComponent(id)}/messages${after ? `?after=${after}` : ''}`),
  sendGroupMessage: (id, type, content, quote) =>
    request(`/api/groups/${encodeURIComponent(id)}/messages`, {
      method: 'POST',
      body: { type, content, quote },
    }),
  readGroup: (id, ts) =>
    request(`/api/groups/${encodeURIComponent(id)}/read`, { method: 'POST', body: { ts } }),
  setGroupAdmin: (id, userId, enabled) =>
    request(`/api/groups/${encodeURIComponent(id)}/admins`, {
      method: 'POST',
      body: { userId, enabled },
    }),

  reportPost: (postId, reasons, detail) =>
    request('/api/reports', { method: 'POST', body: { postId, reasons, detail } }),
  myReports: () => request('/api/reports/mine'),
  report: (id) => request(`/api/reports/${encodeURIComponent(id)}`),
  recallMessage: (id) => request(`/api/messages/${encodeURIComponent(id)}/recall`, { method: 'POST' }),

  adminOverview: () => request('/api/admin/overview'),
  adminSetRole: (userId, role) =>
    request(`/api/admin/users/${encodeURIComponent(userId)}/role`, { method: 'POST', body: { role } }),
  adminAudit: () => request('/api/admin/audit'),
  adminReports: (status = '') =>
    request(`/api/admin/reports${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminReview: (postId, action, reason, note) =>
    request('/api/admin/reports/review', {
      method: 'POST',
      body: { postId, action, reason, note },
    }),
  adminHidePost: (id, reason, note = '') =>
    request(`/api/admin/posts/${encodeURIComponent(id)}/hide`, {
      method: 'POST',
      body: { reason, note },
    }),
  adminRestorePost: (id) =>
    request(`/api/admin/posts/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  adminDeletePost: (id, note) =>
    request(`/api/admin/posts/${encodeURIComponent(id)}/delete`, { method: 'POST', body: { note } }),
  adminPosts: (status = '') =>
    request(`/api/admin/posts${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminBans: (status = '') =>
    request(`/api/admin/bans${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminBan: (payload) => request('/api/admin/bans', { method: 'POST', body: payload }),
  adminChangeBan: (id, payload) =>
    request(`/api/admin/bans/${encodeURIComponent(id)}/duration`, { method: 'POST', body: payload }),
  adminLiftBan: (id, reason) =>
    request(`/api/admin/bans/${encodeURIComponent(id)}/lift`, { method: 'POST', body: { reason } }),
  adminVerifySearch: (handle) =>
    request(`/api/admin/verify?handle=${encodeURIComponent(handle)}`),
  adminVerify: (payload) => request('/api/admin/verify', { method: 'POST', body: payload }),

  system: () => request('/api/system'),
  applyVerification: (text, note, materials = [], verifyType = '') =>
    request('/api/verification/requests', { method: 'POST', body: { text, note, materials, verifyType } }),
  myVerification: () => request('/api/verification/requests/mine'),

  adminVerificationRequests: (status = '') =>
    request(`/api/admin/verification/requests${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  adminReviewVerification: (id, payload) =>
    request(`/api/admin/verification/requests/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      body: payload,
    }),
  adminUsers: (q = '') => request(`/api/admin/users?q=${encodeURIComponent(q)}`),
  adminUpdateUser: (id, payload) =>
    request(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  adminStats: () => request('/api/admin/stats'),
  adminModeration: () => request('/api/admin/moderation'),
  adminSaveModeration: (payload) =>
    request('/api/admin/moderation', { method: 'PUT', body: payload }),
  adminSystem: () => request('/api/admin/system'),
  adminSaveSystem: (payload) => request('/api/admin/system', { method: 'PUT', body: payload }),
  adminExport: () => request('/api/admin/export'),
  adminImport: (snapshot) => request('/api/admin/import', { method: 'POST', body: { state: snapshot } }),
};

/** 把图片压缩后转成 dataURL，避免手机上传过大原图 */
export function compressImage(file, maxSize = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解析失败'));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxSize / Math.max(width, height));
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const mime = file.type === 'image/png' && file.size < 900 * 1024 ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
