import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Plus, Flame, Crosshair, Layers } from 'lucide';
import { el, icon, clearEl } from '../core/dom.js';
import {
  ELX_DEFAULT_CENTER,
  DEFAULT_MAP_LAYER,
  MAP_LAYERS,
  MAP_LAYERS_LIST,
  spreadOverlappingCoordinates
} from '../utils/mapLayers.js';
import { getStatusInfo, getWasteLabel, getVolumeLabel } from '../utils/wasteCatalog.js';
import { computeHotspotClusters } from '../utils/hotspotUtils.js';

export const filterReports = (reports = [], filters = {}) => {
  const hotspots = computeHotspotClusters(reports, 100);
  const hotspotReportIds = new Set(hotspots.flatMap((h) => h.reports.map((r) => r.id)));
  const q = String(filters.query || '').trim().toLowerCase();

  return (reports || []).filter((r) => {
    if (filters.status === 'active' && r.status === 'cleaned_verified') return false;
    if (filters.status === 'cleaned' && r.status !== 'cleaned_verified') return false;
    if (filters.wasteType && !(r.wasteTypes || []).includes(filters.wasteType)) return false;
    if (filters.hazardousOnly && !r.isHazardous) return false;
    if (filters.watercourseOnly && !r.inWatercourse) return false;
    if (filters.hotspotsOnly && !hotspotReportIds.has(r.id)) return false;
    if (q) {
      const hay = [
        r.placeName,
        r.municipalityName,
        r.description,
        r.cadastralRef,
        ...(r.wasteTypes || []).map(getWasteLabel)
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
};

export const createMapView = ({ onSelectReport, onCreateReport, onFilterChange }) => {
  let map = null;
  let activeTileLayer = null;
  let markersLayer = null;
  let hotspotsLayer = null;
  let userMarker = null;
  let activeLayerId = DEFAULT_MAP_LAYER;
  let currentFilters = null;

  const filterBar = el('div', {
    className: 'flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3 py-2 av-surface border-b'
  });

  const statsLabel = el('span', { className: 'ml-auto shrink-0 text-[11px] font-black uppercase av-text-muted pl-2' }, '0 puntos');

  const mapHost = el('div', { className: 'w-full h-full min-h-[420px]' });
  const layerControlsHost = el('div', {
    className: 'absolute top-3 right-3 z-[800] flex flex-col gap-1.5'
  });

  const setBaseLayer = (layerId) => {
    if (!map || !MAP_LAYERS[layerId]) return;
    activeLayerId = layerId;
    if (activeTileLayer) map.removeLayer(activeTileLayer);
    const cfg = MAP_LAYERS[layerId];
    activeTileLayer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxNativeZoom: cfg.maxNativeZoom,
      maxZoom: cfg.maxZoom
    }).addTo(map);
    renderLayerButtons();
  };

  const renderLayerButtons = () => {
    clearEl(layerControlsHost);
    layerControlsHost.appendChild(
      el(
        'div',
        { className: 'flex flex-col gap-1 rounded-2xl bg-slate-900/90 p-1.5 text-white shadow-xl border border-white/15 backdrop-blur' },
        el('div', { className: 'flex items-center gap-1 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-300' }, icon(Layers, { size: 12 }), 'Capas'),
        ...MAP_LAYERS_LIST.map((layer) =>
          el(
            'button',
            {
              type: 'button',
              'aria-pressed': activeLayerId === layer.id ? 'true' : 'false',
              className: `rounded-xl px-2.5 py-1.5 text-left text-[11px] font-bold transition-colors ${
                activeLayerId === layer.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-200 hover:bg-white/10'
              }`,
              onClick: () => setBaseLayer(layer.id)
            },
            layer.shortLabel
          )
        )
      )
    );
  };

  const renderFilterBar = (filters, count) => {
    currentFilters = filters;
    clearEl(filterBar);

    const chip = (label, active, onClick, extraClass = '') =>
      el(
        'button',
        {
          type: 'button',
          'aria-pressed': active ? 'true' : 'false',
          className: `shrink-0 rounded-full border px-3 py-1.5 text-xs font-black transition-all ${
            active
              ? (extraClass || 'bg-emerald-700 border-emerald-700 text-white shadow-sm')
              : 'av-surface av-text-muted hover:opacity-100'
          }`,
          onClick
        },
        label
      );

    filterBar.appendChild(
      chip('Activos', filters.status === 'active', () => onFilterChange({ status: 'active' }))
    );
    filterBar.appendChild(
      chip('Todos', filters.status === 'all', () => onFilterChange({ status: 'all' }))
    );
    filterBar.appendChild(
      chip('Peligrosos', filters.hazardousOnly, () => onFilterChange({ hazardousOnly: !filters.hazardousOnly }), 'bg-red-600 border-red-600 text-white')
    );
    filterBar.appendChild(
      chip('Barrancos', filters.watercourseOnly, () => onFilterChange({ watercourseOnly: !filters.watercourseOnly }), 'bg-sky-700 border-sky-700 text-white')
    );
    filterBar.appendChild(
      chip('Zonas calientes', filters.hotspotsOnly, () => onFilterChange({ hotspotsOnly: !filters.hotspotsOnly }), 'bg-rose-700 border-rose-700 text-white')
    );
    filterBar.appendChild(
      chip('Limpiados', filters.status === 'cleaned', () => onFilterChange({ status: filters.status === 'cleaned' ? 'active' : 'cleaned' }), 'bg-emerald-600 border-emerald-600 text-white')
    );

    statsLabel.textContent = `${count} ${count === 1 ? 'punto' : 'puntos'}`;
    filterBar.appendChild(statsLabel);
  };

  const centerOnUser = () => {
    if (!map || !('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (userMarker) map.removeLayer(userMarker);
        userMarker = L.circleMarker([latitude, longitude], {
          radius: 7,
          color: '#ffffff',
          weight: 2,
          fillColor: '#2563eb',
          fillOpacity: 1
        }).addTo(map);
        map.setView([latitude, longitude], Math.max(map.getZoom(), 16));
      },
      () => {},
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const root = el(
    'section',
    { className: 'flex flex-col h-[calc(100dvh-64px)]' },
    filterBar,
    el(
      'div',
      { className: 'relative flex-1 min-h-0' },
      mapHost,
      layerControlsHost,
      el(
        'button',
        {
          type: 'button',
          'aria-label': 'Centrar en mi ubicación GPS',
          className: 'absolute bottom-24 right-4 z-[800] flex h-12 w-12 items-center justify-center rounded-2xl av-surface border shadow-xl',
          onClick: centerOnUser
        },
        icon(Crosshair, { size: 20 })
      ),
      el(
        'button',
        {
          type: 'button',
          className: 'absolute bottom-6 left-1/2 -translate-x-1/2 z-[800] flex items-center gap-2 rounded-2xl bg-emerald-700 hover:bg-emerald-800 px-6 py-3.5 text-sm font-black uppercase tracking-wide text-white shadow-2xl border-2 border-white pb-safe',
          onClick: () => onCreateReport()
        },
        icon(Plus, { size: 20, strokeWidth: 2.5 }),
        'Alertar Vertido'
      )
    )
  );

  const ensureMap = () => {
    if (map) return;
    map = L.map(mapHost, {
      center: ELX_DEFAULT_CENTER,
      zoom: 13,
      maxZoom: 22,
      zoomControl: true
    });
    hotspotsLayer = L.layerGroup().addTo(map);
    markersLayer = L.layerGroup().addTo(map);
    setBaseLayer(DEFAULT_MAP_LAYER);
  };

  const update = (state) => {
    const filtered = filterReports(state.reports, state.filters);
    renderFilterBar(state.filters, filtered.length);
    ensureMap();

    hotspotsLayer.clearLayers();
    markersLayer.clearLayers();

    const hotspots = computeHotspotClusters(state.reports, 100);
    hotspots.forEach((h) => {
      L.circle([h.centerLat, h.centerLng], {
        radius: 90,
        color: '#be123c',
        weight: 2,
        dashArray: '6 4',
        fillColor: '#f43f5e',
        fillOpacity: 0.16
      }).addTo(hotspotsLayer);
    });

    const hotspotIds = new Set(hotspots.flatMap((h) => h.reports.map((r) => r.id)));
    const spread = spreadOverlappingCoordinates(filtered, (r) => r.location, {
      thresholdMeters: 15,
      radiusMeters: 20
    });

    spread.forEach(({ item: report, lat, lng }) => {
      const status = getStatusInfo(report.status);
      const isHotspot = hotspotIds.has(report.id);
      const fillColor = report.isHazardous ? '#dc2626' : status.color;

      const marker = L.circleMarker([lat, lng], {
        radius: isHotspot ? 11 : 9,
        color: isHotspot ? '#1e293b' : '#ffffff',
        weight: isHotspot ? 3 : 2,
        fillColor,
        fillOpacity: 0.94
      }).addTo(markersLayer);

      const popupNode = el(
        'div',
        { className: 'space-y-1.5 text-slate-900 min-w-[190px]' },
        el(
          'div',
          { className: 'flex items-center gap-1.5 flex-wrap' },
          el('span', { className: `rounded-full border px-2 py-0.5 text-[10px] font-black uppercase ${status.badgeClass}` }, status.label),
          isHotspot
            ? el('span', { className: 'inline-flex items-center gap-0.5 rounded-full bg-rose-700 px-2 py-0.5 text-[10px] font-black text-white' }, icon(Flame, { size: 10 }), 'Caliente')
            : null
        ),
        el('div', { className: 'text-xs font-black' }, (report.wasteTypes || []).map(getWasteLabel).join(', ') || 'Vertido'),
        el('div', { className: 'text-[11px] text-slate-600' }, `${report.placeName || report.municipalityName || 'Ubicación rural'} · ${getVolumeLabel(report.volume)}`),
        el(
          'button',
          {
            type: 'button',
            className: 'mt-1 w-full rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-black uppercase text-white',
            onClick: () => onSelectReport(report.id)
          },
          'Abrir ficha / Denunciar'
        )
      );
      marker.bindPopup(popupNode);
    });

    setTimeout(() => map?.invalidateSize(), 60);
  };

  const getCurrentFilters = () => currentFilters;

  return { root, update, getCurrentFilters };
};
