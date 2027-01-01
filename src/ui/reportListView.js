import { Search, Flame, AlertTriangle, MapPin, Plus } from 'lucide';
import { el, icon, clearEl } from '../core/dom.js';
import { filterReports } from './mapView.js';
import { getStatusInfo, getWasteLabel, getVolumeLabel } from '../utils/wasteCatalog.js';
import { computeHotspotClusters } from '../utils/hotspotUtils.js';

export const createReportListView = ({ onSelectReport, onCreateReport, onFilterChange }) => {
  const listHost = el('div', { className: 'grid gap-3 md:grid-cols-2' });
  const countEl = el('span', { className: 'text-xs font-black uppercase av-text-muted' }, '0 vertidos');

  const searchInput = el('input', {
    type: 'search',
    placeholder: 'Buscar por paraje, residuo o referencia catastral...',
    className: 'w-full rounded-2xl border av-surface pl-10 pr-4 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500/40',
    onInput: (e) => onFilterChange({ query: e.target.value })
  });

  const root = el(
    'section',
    { className: 'mx-auto max-w-5xl p-4 sm:p-6 space-y-4 pb-24' },
    el(
      'div',
      { className: 'flex flex-wrap items-center justify-between gap-3' },
      el('div', null,
        el('h1', { className: 'text-2xl font-black tracking-tight' }, 'Vertidos Registrados'),
        countEl
      ),
      el(
        'button',
        {
          type: 'button',
          className: 'av-btn-primary flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-black uppercase shadow',
          onClick: () => onCreateReport()
        },
        icon(Plus, { size: 16 }),
        'Alertar Vertido'
      )
    ),
    el(
      'div',
      { className: 'relative' },
      el('span', { className: 'pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 av-text-muted' }, icon(Search, { size: 16 })),
      searchInput
    ),
    listHost
  );

  const update = (state) => {
    if (searchInput.value !== state.filters.query) {
      searchInput.value = state.filters.query || '';
    }
    const filtered = filterReports(state.reports, state.filters);
    const hotspotIds = new Set(
      computeHotspotClusters(state.reports, 100).flatMap((h) => h.reports.map((r) => r.id))
    );

    countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'vertido' : 'vertidos'}`;
    clearEl(listHost);

    if (filtered.length === 0) {
      listHost.appendChild(
        el(
          'div',
          { className: 'col-span-full rounded-3xl border border-dashed av-surface p-10 text-center text-sm av-text-muted' },
          'No hay vertidos que coincidan con el filtro actual.'
        )
      );
      return;
    }

    filtered.forEach((report) => {
      const status = getStatusInfo(report.status);
      const isHotspot = hotspotIds.has(report.id);
      const thumb = report.publicPhotos?.[0]?.url;

      listHost.appendChild(
        el(
          'article',
          {
            role: 'button',
            tabIndex: 0,
            className: 'av-surface flex gap-3.5 rounded-3xl border p-4 cursor-pointer transition-all hover:border-emerald-500 shadow-sm',
            onClick: () => onSelectReport(report.id),
            onKeydown: (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectReport(report.id);
              }
            }
          },
          thumb
            ? el('img', { src: thumb, alt: 'Foto del vertido', className: 'h-20 w-20 shrink-0 rounded-2xl object-cover border' })
            : el('div', { className: 'flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl av-muted av-text-muted' }, icon(MapPin, { size: 22 })),
          el(
            'div',
            { className: 'min-w-0 flex-1 space-y-1.5' },
            el(
              'div',
              { className: 'flex flex-wrap items-center gap-1.5' },
              el('span', { className: `rounded-full border px-2 py-0.5 text-[10px] font-black uppercase ${status.badgeClass}` }, status.label),
              report.isHazardous
                ? el('span', { className: 'inline-flex items-center gap-0.5 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white' }, icon(AlertTriangle, { size: 10 }), 'Peligroso')
                : null,
              isHotspot
                ? el('span', { className: 'inline-flex items-center gap-0.5 rounded-full bg-rose-700 px-2 py-0.5 text-[10px] font-black text-white' }, icon(Flame, { size: 10 }), 'Zona caliente')
                : null
            ),
            el('h3', { className: 'truncate text-sm font-black' }, (report.wasteTypes || []).map(getWasteLabel).join(', ') || 'Vertido ilegal'),
            el('p', { className: 'truncate text-xs av-text-muted' }, `${report.placeName || report.municipalityName || 'Camino rural'} · ${getVolumeLabel(report.volume)}`),
            el(
              'div',
              { className: 'flex items-center gap-3 text-[11px] font-bold av-text-muted' },
              el('span', null, `+${report.confirmationsCount || 1} confirm.`),
              report.inWatercourse ? el('span', { className: 'text-sky-700' }, 'Barranco / Cauce') : null,
              report.cadastralPolygon ? el('span', null, `Pol. ${report.cadastralPolygon} Parc. ${report.cadastralParcel || '?'}`) : null
            )
          )
        )
      );
    });
  };

  return { root, update };
};
