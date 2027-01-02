/**
 * 部署环境适配：
 * - PATH_BASE：页面所在的子路径（根目录为 ''，/specialchat 部署时为 '/specialchat'）
 * - API_ORIGIN：后端地址；同域部署时为空，前端单独托管（如 GitHub Pages）时填写后端完整域名
 */
const parts = new URL('..', import.meta.url).pathname.split('/').filter(Boolean);
export const PATH_BASE = parts.length ? `/${parts.join('/')}` : '';

const meta = document.querySelector('meta[name="api-origin"]');
export const API_ORIGIN = (meta?.getAttribute('content') || '').replace(/\/+$/, '');

/** 后端接口地址 */
export function apiUrl(path) {
  return `${API_ORIGIN}${API_ORIGIN ? '' : PATH_BASE}${path}`;
}

/** 后端返回的 /uploads/xxx 等资源地址 */
export function asset(url) {
  if (!url) return url;
  if (/^(https?:|data:|blob:)/.test(url)) return url;
  const path = url.startsWith('/') ? url : `/${url}`;
  return encodeURI(`${API_ORIGIN}${API_ORIGIN ? '' : PATH_BASE}${path}`);
}

/** Socket.IO 地址与路径 */
export const SOCKET_URL = API_ORIGIN || undefined;
export const SOCKET_PATH = `${API_ORIGIN ? '' : PATH_BASE}/socket.io`;

/** Service Worker 与清单地址（跟随页面路径） */
export const SW_URL = `${PATH_BASE}/sw.js`;
export const SW_SCOPE = `${PATH_BASE}/`;
