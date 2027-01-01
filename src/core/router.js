export const parseRoute = (pathname = '/') => {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';
  const reportMatch = clean.match(/^\/v\/([^/]+)$/);
  if (reportMatch) {
    return { view: 'report', reportId: decodeURIComponent(reportMatch[1]) };
  }
  if (clean === '/dossiers') {
    return { view: 'dossiers', reportId: null };
  }
  if (clean === '/lista') {
    return { view: 'list', reportId: null };
  }
  return { view: 'map', reportId: null };
};

export const buildReportPublicUrl = (reportId, baseUrl = '') => {
  const cleanBase = String(
    baseUrl || (typeof window !== 'undefined' ? window.location.origin : '')
  ).replace(/\/+$/, '');
  return `${cleanBase}/v/${encodeURIComponent(String(reportId || ''))}`;
};

export const navigateTo = (path, { replace = false } = {}) => {
  if (typeof window === 'undefined') return parseRoute(path);
  if (replace) {
    window.history.replaceState({}, '', path);
  } else if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
  }
  return parseRoute(path);
};

export const onRouteChange = (callback) => {
  if (typeof window === 'undefined') return () => {};
  const handler = () => callback(parseRoute(window.location.pathname));
  window.addEventListener('popstate', handler);
  return () => window.removeEventListener('popstate', handler);
};
