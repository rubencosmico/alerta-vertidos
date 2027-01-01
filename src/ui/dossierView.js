import { FileDown, Copy, ExternalLink, CheckSquare, Square, Save } from 'lucide';
import { el, icon, clearEl } from '../core/dom.js';
import { ASSOCIATION_PRESETS, TARGET_BODIES, getWasteLabel, getStatusInfo } from '../utils/wasteCatalog.js';
import { resolveMunicipalityConfig } from '../utils/elcheDirectory.js';
import { buildFormalInstanceText, generateReportsGeoJSON, generateDossierPDF } from '../utils/dossierExporter.js';
import { showToast } from './toast.js';

export const createDossierView = ({ onSaveDossier }) => {
  const localState = {
    orgId: ASSOCIATION_PRESETS[0].id,
    title: `Dossier mensual Elche — ${new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}`,
    targetBodies: ['ayuntamiento_limpieza', 'uma'],
    selectedIds: new Set(),
    registryNumber: '',
    notes: ''
  };

  const listHost = el('div', { className: 'space-y-2' });
  const orgHost = el('div', { className: 'flex flex-wrap gap-2' });
  const targetsHost = el('div', { className: 'flex flex-wrap gap-2' });
  const summaryEl = el('p', { className: 'text-xs font-black uppercase av-text-muted' }, '0 seleccionados');
  const historyHost = el('div', { className: 'space-y-2' });

  const titleInput = el('input', {
    type: 'text',
    value: localState.title,
    className: 'w-full rounded-xl border av-surface px-3.5 py-2.5 text-sm font-bold outline-none',
    onInput: (e) => {
      localState.title = e.target.value;
    }
  });

  const registryInput = el('input', {
    type: 'text',
    placeholder: 'N.º registro de entrada REC/Sede (opcional)',
    className: 'w-full rounded-xl border av-surface px-3.5 py-2.5 text-sm font-bold outline-none',
    onInput: (e) => {
      localState.registryNumber = e.target.value;
    }
  });

  const notesInput = el('textarea', {
    rows: 2,
    placeholder: 'Observaciones adicionales para la instancia...',
    className: 'w-full rounded-xl border av-surface px-3.5 py-2.5 text-xs outline-none resize-none',
    onInput: (e) => {
      localState.notes = e.target.value;
    }
  });

  let latestReports = [];

  const getSelectedReports = () => latestReports.filter((r) => localState.selectedIds.has(r.id));
  const getOrg = () => ASSOCIATION_PRESETS.find((o) => o.id === localState.orgId) || ASSOCIATION_PRESETS[0];

  const downloadBlob = (content, mime, filename) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const renderSelectors = () => {
    clearEl(orgHost);
    ASSOCIATION_PRESETS.forEach((org) => {
      const active = localState.orgId === org.id;
      orgHost.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: `rounded-xl border-2 px-3 py-2 text-xs font-black ${active ? 'bg-emerald-700 border-emerald-700 text-white' : 'av-surface'}`,
            onClick: () => {
              localState.orgId = org.id;
              renderSelectors();
            }
          },
          org.name
        )
      );
    });

    clearEl(targetsHost);
    TARGET_BODIES.forEach((t) => {
      const active = localState.targetBodies.includes(t.id);
      targetsHost.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: `rounded-xl border-2 px-3 py-2 text-xs font-black ${active ? 'bg-slate-900 border-slate-900 text-white' : 'av-surface'}`,
            onClick: () => {
              localState.targetBodies = active
                ? localState.targetBodies.filter((id) => id !== t.id)
                : [...localState.targetBodies, t.id];
              renderSelectors();
            }
          },
          t.label
        )
      );
    });
  };

  const root = el(
    'section',
    { className: 'mx-auto max-w-4xl p-4 sm:p-6 space-y-6 pb-24' },
    el(
      'div',
      { className: 'space-y-1' },
      el('h1', { className: 'text-2xl font-black tracking-tight' }, 'Dossieres de Denuncia en Lote'),
      el('p', { className: 'text-sm av-text-muted' }, 'Agrupa varios vertidos en una única Instancia General para registrar desde Margalló, ARBA Elx o como particular en la Sede Electrónica / REC.')
    ),
    el(
      'div',
      { className: 'rounded-3xl border av-surface p-5 space-y-4 shadow-sm' },
      el('div', { className: 'space-y-1.5' }, el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, 'Entidad remitente'), orgHost),
      el('div', { className: 'space-y-1.5' }, el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, 'Título del expediente'), titleInput),
      el('div', { className: 'space-y-1.5' }, el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, 'Organismos destinatarios'), targetsHost),
      notesInput,
      el(
        'div',
        { className: 'flex flex-wrap gap-2 pt-2' },
        el(
          'button',
          {
            type: 'button',
            className: 'av-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-3 text-xs font-black uppercase',
            onClick: () => {
              const selected = getSelectedReports();
              if (selected.length === 0) {
                showToast('Selecciona al menos un vertido.', 'warning');
                return;
              }
              const pdf = generateDossierPDF({
                title: localState.title,
                organizationName: getOrg().name,
                municipalityConfig: resolveMunicipalityConfig('03065', 'Elche / Elx'),
                reports: selected,
                targetBodies: localState.targetBodies,
                notes: localState.notes
              });
              pdf.save(`dossier_alerta_vertidos_${Date.now()}.pdf`);
              showToast('Dossier PDF descargado.', 'success');
            }
          },
          icon(FileDown, { size: 15 }),
          'Descargar PDF'
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'inline-flex items-center gap-1.5 rounded-2xl border av-surface px-4 py-3 text-xs font-black uppercase',
            onClick: () => {
              const selected = getSelectedReports();
              if (selected.length === 0) {
                showToast('Selecciona al menos un vertido.', 'warning');
                return;
              }
              downloadBlob(generateReportsGeoJSON(selected, localState.title), 'application/geo+json', `dossier_vertidos_${Date.now()}.geojson`);
              showToast('Archivo GeoJSON descargado.', 'success');
            }
          },
          icon(FileDown, { size: 15 }),
          'GeoJSON (GIS)'
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'inline-flex items-center gap-1.5 rounded-2xl border av-surface px-4 py-3 text-xs font-black uppercase',
            onClick: async () => {
              const selected = getSelectedReports();
              if (selected.length === 0) {
                showToast('Selecciona al menos un vertido.', 'warning');
                return;
              }
              const txt = buildFormalInstanceText({
                organizationName: getOrg().name,
                municipalityConfig: resolveMunicipalityConfig('03065', 'Elche / Elx'),
                reports: selected,
                targetBodies: localState.targetBodies,
                notes: localState.notes
              });
              await navigator.clipboard?.writeText(txt);
              showToast('Texto EXPONGO / SOLICITO copiado.', 'success');
            }
          },
          icon(Copy, { size: 15 }),
          'Copiar Instancia'
        ),
        el(
          'a',
          {
            href: 'https://reg.redsara.es',
            target: '_blank',
            rel: 'noreferrer',
            className: 'inline-flex items-center gap-1.5 rounded-2xl border av-surface px-4 py-3 text-xs font-black uppercase'
          },
          icon(ExternalLink, { size: 15 }),
          'Abrir REC'
        )
      ),
      el(
        'div',
        { className: 'flex flex-col sm:flex-row gap-2 pt-3 border-t' },
        registryInput,
        el(
          'button',
          {
            type: 'button',
            className: 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2.5 text-xs font-black uppercase text-white shrink-0',
            onClick: async () => {
              const selected = getSelectedReports();
              if (selected.length === 0) {
                showToast('Selecciona al menos un vertido.', 'warning');
                return;
              }
              const org = getOrg();
              await onSaveDossier({
                orgId: org.id,
                orgName: org.name,
                municipalityCode: '03065',
                title: localState.title,
                reportIds: selected.map((r) => r.id),
                targetBodies: localState.targetBodies,
                registryNumber: localState.registryNumber
              });
              localState.registryNumber = '';
              registryInput.value = '';
              showToast('Dossier guardado en el historial.', 'success');
            }
          },
          icon(Save, { size: 15 }),
          'Guardar expediente'
        )
      )
    ),
    el(
      'div',
      { className: 'space-y-3' },
      el(
        'div',
        { className: 'flex flex-wrap items-center justify-between gap-2' },
        el('h2', { className: 'text-sm font-black uppercase tracking-wider' }, 'Vertidos activos para incluir'),
        summaryEl
      ),
      listHost
    ),
    el(
      'div',
      { className: 'space-y-2' },
      el('h2', { className: 'text-sm font-black uppercase tracking-wider' }, 'Expedientes registrados'),
      historyHost
    )
  );

  renderSelectors();

  const update = (state) => {
    latestReports = (state.reports || []).filter((r) => r.status !== 'cleaned_verified');
    summaryEl.textContent = `${localState.selectedIds.size} seleccionado(s) de ${latestReports.length}`;

    clearEl(listHost);
    if (latestReports.length === 0) {
      listHost.appendChild(el('p', { className: 'text-xs av-text-muted italic' }, 'No hay vertidos activos todavía.'));
    } else {
      latestReports.forEach((r) => {
        const checked = localState.selectedIds.has(r.id);
        listHost.appendChild(
          el(
            'button',
            {
              type: 'button',
              className: `w-full flex items-center gap-3 rounded-2xl border p-3.5 text-left ${checked ? 'border-emerald-600 bg-emerald-50/70' : 'av-surface'}`,
              onClick: () => {
                if (checked) localState.selectedIds.delete(r.id);
                else localState.selectedIds.add(r.id);
                update(state);
              }
            },
            icon(checked ? CheckSquare : Square, { size: 18, className: checked ? 'text-emerald-700 shrink-0' : 'av-text-muted shrink-0' }),
            el(
              'div',
              { className: 'min-w-0 flex-1' },
              el('div', { className: 'truncate text-xs font-black' }, (r.wasteTypes || []).map(getWasteLabel).join(', ')),
              el('div', { className: 'truncate text-[11px] av-text-muted' }, `${r.placeName || r.municipalityName || 'Ubicación rural'} · ${getStatusInfo(r.status).label}`)
            )
          )
        );
      });
    }

    clearEl(historyHost);
    if (!state.dossiers || state.dossiers.length === 0) {
      historyHost.appendChild(el('p', { className: 'text-xs av-text-muted italic' }, 'Aún no hay expedientes guardados.'));
    } else {
      state.dossiers.forEach((d) => {
        historyHost.appendChild(
          el(
            'div',
            { className: 'rounded-2xl border av-surface p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs' },
            el('div', null,
              el('div', { className: 'font-black' }, d.title),
              el('div', { className: 'av-text-muted' }, `${d.orgName} · ${(d.reportIds || []).length} punto(s)`)
            ),
            el(
              'span',
              { className: `rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${d.status === 'filed' ? 'bg-violet-100 text-violet-900' : 'av-muted'}` },
              d.registryNumber ? `Reg: ${d.registryNumber}` : 'Borrador'
            )
          )
        );
      });
    }
  };

  return { root, update };
};
