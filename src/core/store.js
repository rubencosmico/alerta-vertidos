export const createStore = (initialState = {}) => {
  let state = { ...initialState };
  const listeners = new Set();

  const getState = () => state;

  const setState = (patch) => {
    const partial = typeof patch === 'function' ? patch(state) : patch;
    if (!partial || typeof partial !== 'object') return state;
    state = { ...state, ...partial };
    listeners.forEach((fn) => fn(state));
    return state;
  };

  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  return { getState, setState, subscribe };
};

export const INITIAL_APP_STATE = {
  user: null,
  theme: 'light',
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  pendingOfflineCount: 0,
  reports: [],
  dossiers: [],
  filters: {
    status: 'active',
    wasteType: '',
    hazardousOnly: false,
    watercourseOnly: false,
    hotspotsOnly: false,
    query: ''
  },
  activeTab: 'map',
  selectedReportId: null,
  dossierSelection: [],
  userLocation: null,
  isLoadingReports: true
};
