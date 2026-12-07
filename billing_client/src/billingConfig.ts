const isDev: boolean = import.meta.env.DEV;

// Empty at domain root. Do not use '/' — '/' + '/login' becomes '//login' (https://login/).
let routerBaseUrl = import.meta.env.BASE_URL.replace(/\/$/, '');

const appPathHash = (path: string) => {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `#${p}`;
};

/** Hash-router URL that stays on the current document (required for Electron file://). */
const appHref = (path: string) => {
  const hash = appPathHash(path);
  if (typeof window !== 'undefined' && window.location?.href) {
    return `${window.location.href.split('#')[0]}${hash}`;
  }
  const base = routerBaseUrl === '.' ? '' : routerBaseUrl;
  return `${base}/${hash}`;
};

const goAppPath = (path: string) => {
  if (typeof window === 'undefined') return;
  const next = appHref(path);
  if (window.location.href === next) return;
  window.location.replace(next);
};

const desktopApi =
  typeof window !== 'undefined' && window.jasxDesktop?.apiBaseUrl
    ? String(window.jasxDesktop.apiBaseUrl).trim().replace(/\/$/, '')
    : '';
const envApi = desktopApi || import.meta.env.VITE_API_BASE_URL;
const apiBaseName =
  envApi && envApi !== 'auto'
    ? envApi.replace(/\/$/, '')
    : typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:9098`
      : 'http://localhost:9098';

const billingConfig = {
  apiBaseName,
  appName: import.meta.env.VITE_APP_NAME || 'JASXBILL',
};

export { routerBaseUrl, appHref, goAppPath, isDev };

export default billingConfig;
