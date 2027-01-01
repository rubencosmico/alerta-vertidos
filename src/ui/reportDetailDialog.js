import { X, ExternalLink, Copy, CheckCircle2, ThumbsUp, AlertTriangle, FileDown, Share2, MapPin } from 'lucide';
import { el, icon, clearEl, mount } from '../core/dom.js';
import { buildReportPublicUrl } from '../core/router.js';
import { resolveMunicipalityConfig } from '../utils/elcheDirectory.js';
import { getRecommendedActions } from '../utils/routingEngine.js';
import { getStatusInfo, getWasteLabel, getVolumeLabel, getAccessLabel } from '../utils/wasteCatalog.js';
import { generateDossierPDF } from '../utils/dossierExporter.js';
import { compressImageStripExif } from '../utils/imageUtils.js';
import { showToast } from './toast.js';

export const openReportDetailDialog = ({
  report,
  events = [],
  onClose,
  onConfirm,
  onMarkCleaned,
  onNotifyChannel
}) => {
  const existing = document.getElementById('av-detail-dialog');
  if (existing) existing.remove();

  const dialog = el('dialog', {
    id: 'av-detail-dialog',
    className: 'av-dialog',
    'aria-label': 'Ficha de vertido'
  });

  const close = () => {
    dialog.close();
    dialog.remove();
    onClose?.();
  };

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });

  const status = getStatusInfo(report.status);
  const publicUrl = buildReportPublicUrl(report.id);
  const muni = resolveMunicipalityConfig(report.municipalityCode, report.municipalityName);
  const actions = getRecommendedActions(report, muni, publicUrl);
  const coordsText = typeof report.location?.lat === 'number'
    ? `${report.location.lat.toFixed(6)}, ${report.location.lng.toFixed(6)}`
    : 'Sin GPS';
  const mapsUrl = typeof report.location?.lat === 'number'
    ? `https://www.google.com/maps/search/?api=1&query=${report.location.lat.toFixed(6)},${report.location.lng.toFixed(6)}`
    : '';

  const eventsHost = el('div', { className: 'space-y-2' });
  const renderEvents = (list) => {
    clearEl(eventsHost);
    if (!list || list.length === 0) {
      eventsHost.appendChild(el('p', { className: 'text-xs av-text-muted italic' }, 'Aún no hay confirmaciones ni avisos registrados.'));
      return;
    }
    const labels = {
      confirm_still_there: 'Confirmado: sigue ahí',
      worsened: 'Ha empeorado',
      notified_channel: 'Aviso lanzado',
      cleaned_verified: 'Limpiado (verificado)',
      reoccurred: 'Reaparición detectada',
      added_to_dossier: 'Incluido en denuncia formal'
    };
    list.forEach((ev) => {
      eventsHost.appendChild(
        el(
          'div',
          { className: 'rounded-xl border av-muted p-3 text-xs space-y-1' },
          el('div', { className: 'flex justify-between font-black' },
            el('span', null, labels[ev.type] || ev.type),
            el('span', { className: 'av-text-muted' }, ev.actorLabel || 'Ciudadano anónimo')
          ),
          ev.notes ? el('p', { className: 'av-text-muted' }, ev.notes) : null,
          ev.photoUrl ? el('img', { src: ev.photoUrl, alt: 'Evidencia verificación', className: 'h-24 w-full rounded-lg object-cover' }) : null
        )
      );
    });
  };
  renderEvents(events);

  const cleanFileInput = el('input', {
    type: 'file',
    accept: 'image/*',
    capture: 'environment',
    className: 'hidden',
    onChange: async (e) => {
      const file = e.target.files?.[0];
      let photoDataUrl = null;
      if (file) {
        try {
          photoDataUrl = await compressImageStripExif(file);
        } catch {
          photoDataUrl = null;
        }
      }
      await onMarkCleaned(report.id, { photoDataUrl });
      showToast('Gracias: punto marcado como limpiado.', 'success');
      close();
    }
  });

  mount(
    dialog,
    el(
      'div',
      { className: 'flex flex-col max-h-[92dvh]' },
      el(
        'div',
        { className: 'flex items-start justify-between gap-3 border-b px-5 py-4' },
        el(
          'div',
          { className: 'space-y-1 min-w-0' },
          el(
            'div',
            { className: 'flex flex-wrap items-center gap-1.5' },
            el('span', { className: `rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${status.badgeClass}` }, status.label),
            report.isHazardous
              ? el('span', { className: 'inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-black text-white' }, icon(AlertTriangle, { size: 11 }), 'Peligroso')
              : null,
            report.inWatercourse
              ? el('span', { className: 'rounded-full bg-sky-100 border border-sky-300 px-2.5 py-0.5 text-[10px] font-black text-sky-900' }, 'Barranco / Cauce')
              : null
          ),
          el('h2', { className: 'text-lg font-black leading-snug' }, (report.wasteTypes || []).map(getWasteLabel).join(', ') || 'Vertido ilegal'),
          el('p', { className: 'text-xs av-text-muted' }, `Reportado por: ${report.reporterPublicLabel || 'Ciudadano anónimo'}`)
        ),
        el('button', { type: 'button', 'aria-label': 'Cerrar', className: 'p-2 rounded-xl av-muted shrink-0', onClick: close }, icon(X, { size: 18 }))
      ),
      el(
        'div',
        { className: 'flex-1 overflow-y-auto p-5 space-y-5' },
        report.publicPhotos?.length
          ? el(
              'div',
              { className: 'grid grid-cols-1 sm:grid-cols-2 gap-2' },
              ...report.publicPhotos.map((p) =>
                el('img', { src: p.url, alt: 'Foto pública del vertido', className: 'h-48 w-full rounded-2xl object-cover border' })
              )
            )
          : null,
        el(
          'div',
          { className: 'grid grid-cols-2 gap-2 text-xs' },
          el('div', { className: 'rounded-2xl av-muted p-3' }, el('span', { className: 'block text-[10px] font-black uppercase av-text-muted' }, 'Volumen'), el('span', { className: 'font-bold' }, getVolumeLabel(report.volume))),
          el('div', { className: 'rounded-2xl av-muted p-3' }, el('span', { className: 'block text-[10px] font-black uppercase av-text-muted' }, 'Acceso'), el('span', { className: 'font-bold' }, getAccessLabel(report.vehicleAccess))),
          el('div', { className: 'rounded-2xl av-muted p-3 col-span-2' }, el('span', { className: 'block text-[10px] font-black uppercase av-text-muted' }, 'Ubicación y Catastro'), el('span', { className: 'font-mono font-bold block' }, coordsText), el('span', { className: 'block' }, report.cadastralPolygon && report.cadastralParcel ? `Polígono ${report.cadastralPolygon}, Parcela ${report.cadastralParcel}${report.cadastralRef ? ` (${report.cadastralRef})` : ''}` : (report.placeName || report.municipalityName || 'Catastro pendiente'))),
          report.description
            ? el('div', { className: 'rounded-2xl av-muted p-3 col-span-2 italic' }, report.description)
            : null
        ),
        el(
          'div',
          { className: 'flex flex-wrap gap-2' },
          mapsUrl
            ? el('a', { href: mapsUrl, target: '_blank', rel: 'noreferrer', className: 'inline-flex items-center gap-1.5 rounded-xl border av-surface px-3.5 py-2.5 text-xs font-black' }, icon(MapPin, { size: 14 }), 'Cómo llegar')
            : null,
          el(
            'button',
            {
              type: 'button',
              className: 'inline-flex items-center gap-1.5 rounded-xl border av-surface px-3.5 py-2.5 text-xs font-black',
              onClick: async () => {
                await navigator.clipboard?.writeText(publicUrl);
                showToast('Enlace público copiado.', 'success');
              }
            },
            icon(Share2, { size: 14 }),
            'Compartir enlace'
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'inline-flex items-center gap-1.5 rounded-xl border av-surface px-3.5 py-2.5 text-xs font-black',
              onClick: () => {
                const pdf = generateDossierPDF({
                  title: `Informe Vertido ${report.id}`,
                  organizationName: report.reporterPublicLabel || 'Ciudadano anónimo',
                  municipalityConfig: muni,
                  reports: [report],
                  targetBodies: report.inWatercourse ? ['ayuntamiento_limpieza', 'uma', 'chs'] : ['ayuntamiento_limpieza', 'uma']
                });
                pdf.save(`alerta_vertido_${report.id}.pdf`);
              }
            },
            icon(FileDown, { size: 14 }),
            'PDF Denuncia'
          )
        ),
        el(
          'div',
          { className: 'space-y-2' },
          el('h3', { className: 'text-xs font-black uppercase tracking-wider' }, `Canales oficiales (${muni.name})`),
          el(
            'div',
            { className: 'grid gap-2' },
            ...actions.map((action) => {
              const btnClass = action.priority === 'high'
                ? 'flex items-center justify-between rounded-2xl bg-red-600 px-4 py-3 text-left text-xs font-black text-white shadow'
                : action.priority === 'primary'
                  ? 'flex items-center justify-between rounded-2xl bg-emerald-700 px-4 py-3 text-left text-xs font-black text-white shadow'
                  : 'flex items-center justify-between rounded-2xl border av-surface px-4 py-3 text-left text-xs font-bold';
              if (action.kind === 'copy') {
                return el(
                  'button',
                  {
                    type: 'button',
                    className: btnClass,
                    onClick: async () => {
                      await navigator.clipboard?.writeText(action.text);
                      await onNotifyChannel(report.id, { channel: action.id, label: action.label });
                      showToast('Ficha copiada. Abre AlertCops y pégala en el chat.', 'success');
                    }
                  },
                  el('span', null, el('span', { className: 'block' }, action.label), el('span', { className: 'block text-[11px] opacity-80 font-medium' }, action.detail)),
                  icon(Copy, { size: 16 })
                );
              }
              return el(
                'a',
                {
                  href: action.href,
                  target: action.external ? '_blank' : null,
                  rel: action.external ? 'noreferrer' : null,
                  className: btnClass,
                  onClick: () => {
                    onNotifyChannel(report.id, { channel: action.id, label: action.label });
                  }
                },
                el('span', null, el('span', { className: 'block' }, action.label), el('span', { className: 'block text-[11px] opacity-80 font-medium' }, action.detail)),
                icon(ExternalLink, { size: 16 })
              );
            })
          )
        ),
        el(
          'div',
          { className: 'space-y-2 border-t pt-4' },
          el('h3', { className: 'text-xs font-black uppercase tracking-wider' }, 'Verificación comunitaria'),
          el(
            'div',
            { className: 'flex flex-wrap gap-2' },
            el(
              'button',
              {
                type: 'button',
                className: 'flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-3 text-xs font-black uppercase text-slate-950',
                onClick: async () => {
                  await onConfirm(report.id, { worsened: false });
                  showToast('Confirmado: gracias por verificar.', 'success');
                }
              },
              icon(ThumbsUp, { size: 15 }),
              `+1 Sigue ahí (${report.confirmationsCount || 1})`
            ),
            el(
              'label',
              { className: 'flex-1 cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-black uppercase text-white' },
              icon(CheckCircle2, { size: 15 }),
              'Confirmar limpiado',
              cleanFileInput
            )
          )
        ),
        el(
          'div',
          { className: 'space-y-2 border-t pt-4' },
          el('h3', { className: 'text-xs font-black uppercase tracking-wider' }, 'Historial'),
          eventsHost
        )
      )
    )
  );

  document.body.appendChild(dialog);
  dialog.showModal();
  return { updateEvents: renderEvents };
};
