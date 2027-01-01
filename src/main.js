import './styles/main.css';
import { createStore, INITIAL_APP_STATE } from './core/store.js';
import { parseRoute, navigateTo, onRouteChange } from './core/router.js';
import { mount, el } from './core/dom.js';
import { auth, db, storage, ensureSignedIn, onAuthStateChanged } from './firebase.js';
import { createOfflineQueue } from './utils/offlineQueue.js';
import {
  subscribeReports,
  subscribeDossiers,
  subscribeReportEvents,
  fetchReportById,
  createReport,
  confirmReportStillThere,
  markReportCleaned,
  recordChannelNotification,
  createDossier
} from './services/reportService.js';
import { renderHeader } from './ui/header.js';
import { createMapView } from './ui/mapView.js';
import { createReportListView } from './ui/reportListView.js';
import { createDossierView } from './ui/dossierView.js';
import { openReportFormDialog } from './ui/reportFormDialog.js';
import { openReportDetailDialog } from './ui/reportDetailDialog.js';
import { openAuthDialog } from './ui/authDialog.js';
import { showToast } from './ui/toast.js';

const savedTheme = typeof localStorage !== 'undefined' ? localStorage.getItem('av_theme') : null;
const initialTheme = savedTheme === 'dark' ? 'dark' : 'light';
document.documentElement.dataset.theme = initialTheme;

const initialRoute = parseRoute(window.location.pathname);
const store = createStore({
  ...INITIAL_APP_STATE,
  theme: initialTheme,
  activeTab: initialRoute.view === 'list' ? 'list' : (initialRoute.view === 'dossiers' ? 'dossiers' : 'map'),
  selectedReportId: initialRoute.reportId
});

const appRoot = document.getElementById('app');
const headerHost = el('div');
const bodyHost = el('main');
mount(appRoot, headerHost, bodyHost);

const offlineQueue = createOfflineQueue({
  storage,
  db,
  onCountChange: (count) => store.setState({ pendingOfflineCount: count })
});

const openCreateReport = () => {
  openReportFormDialog({
    user: store.getState().user,
    existingReports: store.getState().reports,
    onConfirmExisting: async (reportId) => {
      await confirmReportStillThere(reportId, {
        actorLabel: store.getState().user?.displayName || 'Ciudadano anónimo'
      });
      showToast('+1 Confirmación añadida al vertido existente.', 'success');
    },
    onSubmit: async (args) => {
      const created = await createReport({
        ...args,
        existingReports: store.getState().reports,
        offlineQueue
      });
      showToast(
        created.isRecurrence
          ? 'Vertido registrado y marcado como REINCIDENTE.'
          : 'Alerta registrada. Elige ahora un canal oficial si quieres avisar.',
        'success'
      );
      openDetail(created.id);
    }
  });
};

let unsubEvents = null;
let detailHandle = null;

const openDetail = async (reportId) => {
  if (unsubEvents) {
    unsubEvents();
    unsubEvents = null;
  }
  const state = store.getState();
  const report = state.reports.find((r) => r.id === reportId) || await fetchReportById(reportId);
  if (!report) {
    showToast('No se encontró la ficha de este vertido.', 'warning');
    return;
  }
  navigateTo(`/v/${encodeURIComponent(reportId)}`);
  store.setState({ selectedReportId: reportId });

  detailHandle = openReportDetailDialog({
    report,
    events: [],
    onClose: () => {
      if (unsubEvents) {
        unsubEvents();
        unsubEvents = null;
      }
      detailHandle = null;
      store.setState({ selectedReportId: null });
      const tab = store.getState().activeTab;
      navigateTo(tab === 'list' ? '/lista' : (tab === 'dossiers' ? '/dossiers' : '/'), { replace: true });
    },
    onConfirm: async (id, opts) => {
      await confirmReportStillThere(id, {
        ...opts,
        actorLabel: store.getState().user?.displayName || 'Ciudadano anónimo'
      });
    },
    onMarkCleaned: async (id, opts) => {
      await markReportCleaned(id, {
        ...opts,
        actorLabel: store.getState().user?.displayName || 'Ciudadano anónimo'
      });
    },
    onNotifyChannel: async (id, opts) => {
      await recordChannelNotification(id, {
        ...opts,
        actorLabel: store.getState().user?.displayName || 'Ciudadano anónimo'
      });
    }
  });

  unsubEvents = subscribeReportEvents(reportId, (events) => {
    detailHandle?.updateEvents(events);
  });
};

const handleFilterChange = (patch) => {
  const prev = store.getState().filters;
  store.setState({ filters: { ...prev, ...patch } });
};

const handleTabChange = (tab) => {
  store.setState({ activeTab: tab });
  navigateTo(tab === 'list' ? '/lista' : (tab === 'dossiers' ? '/dossiers' : '/'));
};

const mapView = createMapView({
  onSelectReport: openDetail,
  onCreateReport: openCreateReport,
  onFilterChange: handleFilterChange
});

const listView = createReportListView({
  onSelectReport: openDetail,
  onCreateReport: openCreateReport,
  onFilterChange: handleFilterChange
});

const dossierView = createDossierView({
  onSaveDossier: (payload) => createDossier(payload)
});

let lastRenderedTab = null;

const render = (state) => {
  mount(
    headerHost,
    renderHeader({
      state,
      onTabChange: handleTabChange,
      onToggleTheme: () => {
        const next = state.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem('av_theme', next);
        } catch {
          // Ignore storage restrictions
        }
        store.setState({ theme: next });
      },
      onOpenAuth: () => openAuthDialog({ user: state.user })
    })
  );

  if (lastRenderedTab !== state.activeTab) {
    lastRenderedTab = state.activeTab;
    const activeNode = state.activeTab === 'list'
      ? listView.root
      : state.activeTab === 'dossiers'
        ? dossierView.root
        : mapView.root;
    mount(bodyHost, activeNode);
  }

  if (state.activeTab === 'map') mapView.update(state);
  else if (state.activeTab === 'list') listView.update(state);
  else if (state.activeTab === 'dossiers') dossierView.update(state);
};

store.subscribe(render);
render(store.getState());

window.addEventListener('online', () => {
  store.setState({ isOnline: true });
  offlineQueue.processQueue();
});
window.addEventListener('offline', () => store.setState({ isOnline: false }));

onRouteChange((route) => {
  if (route.view === 'report' && route.reportId) {
    openDetail(route.reportId);
  } else {
    store.setState({ activeTab: route.view === 'list' ? 'list' : (route.view === 'dossiers' ? 'dossiers' : 'map') });
  }
});

onAuthStateChanged(auth, (u) => {
  if (u) {
    store.setState({ user: u });
  } else {
    ensureSignedIn().catch((err) => console.warn('Anon sign-in pending:', err));
  }
});

subscribeReports(
  (reports) => {
    store.setState({ reports, isLoadingReports: false });
  },
  (err) => {
    console.warn('Error cargando reportes:', err);
    store.setState({ isLoadingReports: false });
  }
);

subscribeDossiers((dossiers) => store.setState({ dossiers }));
offlineQueue.refreshCount().then(() => offlineQueue.processQueue());

if (initialRoute.view === 'report' && initialRoute.reportId) {
  setTimeout(() => openDetail(initialRoute.reportId), 200);
}
