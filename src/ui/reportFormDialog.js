import L from 'leaflet';
import { X, Camera, MapPin, AlertTriangle, Shield, Check } from 'lucide';
import { el, icon, clearEl, mount } from '../core/dom.js';
import {
  WASTE_TYPES,
  VOLUME_OPTIONS,
  ACCESS_OPTIONS,
  PHOTO_TAG_OPTIONS,
  isHazardousSelection,
  getWasteLabel
} from '../utils/wasteCatalog.js';
import { ELX_DEFAULT_CENTER, MAP_LAYERS, formatGpsAccuracy, nudgeCoordinates } from '../utils/mapLayers.js';
import { compressImageStripExif } from '../utils/imageUtils.js';
import { fetchGeoEnrich } from '../utils/geoEnrichClient.js';
import { findNearbyActiveReports, formatDistanceMeters } from '../utils/hotspotUtils.js';
import { showToast } from './toast.js';
import { formatAuthError } from '../firebase.js';

export const openReportFormDialog = ({
  user,
  existingReports = [],
  onSubmit,
  onConfirmExisting
}) => {
  const dialog = el('dialog', { className: 'av-dialog', 'aria-label': 'Alertar vertido ilegal' });

  const formState = {
    location: { lat: null, lng: null, acc: null },
    geoMeta: null,
    wasteTypes: [],
    volume: 'furgoneta',
    vehicleAccess: 'camion',
    inWatercourse: false,
    description: '',
    publicPhotos: [],
    privatePhotos: [],
    privateNotes: '',
    privacyMode: 'anonymous',
    reporterPublicLabel: user && !user.isAnonymous ? (user.displayName || '') : ''
  };

  let watchId = null;
  let pickerMap = null;
  let pickerMarker = null;
  let isManuallyMoved = false;
  let isSubmitting = false;

  const cleanup = () => {
    if (watchId !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }
    if (pickerMap) {
      pickerMap.remove();
      pickerMap = null;
    }
  };

  const close = () => {
    cleanup();
    dialog.close();
    dialog.remove();
  };

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });
  dialog.addEventListener('close', cleanup);

  const gpsStatusEl = el('div', { className: 'text-xs font-black text-emerald-800' }, 'Capturando ubicación GPS...');
  const cadastreEl = el('div', { className: 'text-xs av-text-muted' }, 'Catastro: esperando coordenadas...');
  const duplicateHost = el('div', { className: 'space-y-2' });
  const hazardousWarning = el(
    'div',
    { className: 'hidden rounded-2xl border border-red-300 bg-red-50 p-3 text-xs font-bold text-red-900 flex items-start gap-2', role: 'alert' },
    icon(AlertTriangle, { size: 16, className: 'shrink-0 mt-0.5 text-red-600' }),
    el('span', null, 'Residuo peligroso detectado: NO lo manipules ni lo dejes solo en limpieza ordinaria. Al guardar te daremos acceso directo a SEPRONA (062 / AlertCops / correo) y al dossier formal.')
  );
  const mapBox = el('div', { className: 'h-48 w-full rounded-2xl overflow-hidden border av-surface' });
  const wasteHost = el('div', { className: 'grid grid-cols-2 gap-2' });
  const volumeHost = el('div', { className: 'grid grid-cols-2 gap-2' });
  const accessHost = el('div', { className: 'grid grid-cols-1 sm:grid-cols-3 gap-2' });
  const photosHost = el('div', { className: 'flex flex-wrap gap-2' });
  const privatePhotosHost = el('div', { className: 'flex flex-wrap gap-2' });

  const descInput = el('textarea', {
    rows: 2,
    maxLength: 1000,
    placeholder: 'Ej: Junto al talud del camino, sacos rotos de escombro...',
    className: 'w-full rounded-2xl border av-surface p-3 text-sm outline-none resize-none',
    onInput: (e) => {
      formState.description = e.target.value;
    }
  });

  const privateNotesInput = el('textarea', {
    rows: 2,
    maxLength: 1000,
    placeholder: 'Matrícula, hora, empresa vista descargando o facturas entre escombros...',
    className: 'w-full rounded-2xl border av-surface p-3 text-xs outline-none resize-none',
    onInput: (e) => {
      formState.privateNotes = e.target.value;
    }
  });

  const aliasInput = el('input', {
    type: 'text',
    maxLength: 80,
    placeholder: 'Tu nombre o alias público',
    value: formState.reporterPublicLabel,
    className: 'hidden w-full rounded-xl border av-surface px-3 py-2.5 text-sm font-bold outline-none',
    onInput: (e) => {
      formState.reporterPublicLabel = e.target.value;
    }
  });

  const privacyHost = el('div', { className: 'grid grid-cols-2 gap-2' });
  const watercourseBtn = el('button', {
    type: 'button',
    'aria-pressed': 'false',
    className: 'w-full rounded-2xl border av-surface px-4 py-3 text-xs font-black uppercase flex items-center justify-between',
    onClick: () => {
      formState.inWatercourse = !formState.inWatercourse;
      watercourseBtn.setAttribute('aria-pressed', String(formState.inWatercourse));
      watercourseBtn.className = formState.inWatercourse
        ? 'w-full rounded-2xl border-2 border-sky-600 bg-sky-50 px-4 py-3 text-xs font-black uppercase text-sky-950 flex items-center justify-between'
        : 'w-full rounded-2xl border av-surface px-4 py-3 text-xs font-black uppercase flex items-center justify-between';
    }
  }, '¿Está dentro o junto a un barranco / rambla?', icon(Check, { size: 15 }));

  const refreshDuplicates = () => {
    clearEl(duplicateHost);
    const matches = findNearbyActiveReports(formState.location, existingReports, 50);
    if (matches.length === 0) return;
    const nearest = matches[0];
    duplicateHost.appendChild(
      el(
        'div',
        { className: 'rounded-2xl border-2 border-amber-400 bg-amber-50 p-3.5 text-amber-950 space-y-2', role: 'alert' },
        el(
          'div',
          { className: 'text-xs font-black flex items-center gap-1.5' },
          icon(AlertTriangle, { size: 15, className: 'text-amber-700' }),
          `Ya hay un vertido abierto a ${formatDistanceMeters(nearest.distanceMeters)}`
        ),
        el('p', { className: 'text-xs' }, `${(nearest.report.wasteTypes || []).map(getWasteLabel).join(', ')} · ${nearest.report.placeName || 'Cerca de tu posición'}`),
        el(
          'button',
          {
            type: 'button',
            className: 'rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black uppercase text-slate-950 shadow-sm',
            onClick: async () => {
              await onConfirmExisting(nearest.report.id);
              close();
            }
          },
          '+1 Confirmar que sigue ahí (evita duplicado)'
        )
      )
    );
  };

  let enrichTimer = null;
  const scheduleEnrich = (lat, lng) => {
    clearTimeout(enrichTimer);
    enrichTimer = setTimeout(async () => {
      const geo = await fetchGeoEnrich(lat, lng);
      if (!geo) {
        cadastreEl.textContent = 'Catastro: se completará automáticamente al recuperar conexión.';
        return;
      }
      formState.geoMeta = geo;
      const parts = [geo.municipalityName, geo.cadastralPolygon && geo.cadastralParcel ? `Pol. ${geo.cadastralPolygon} Parc. ${geo.cadastralParcel}` : geo.cadastralRef].filter(Boolean);
      cadastreEl.textContent = parts.length > 0 ? `Catastro / Zona: ${parts.join(' · ')}` : 'Catastro: sin datos para esta coordenada.';
    }, 350);
  };

  const applyCoords = (lat, lng, acc = null, { manual = false } = {}) => {
    formState.location = { lat: Number(lat.toFixed(7)), lng: Number(lng.toFixed(7)), acc };
    gpsStatusEl.textContent = `GPS: ${formState.location.lat.toFixed(5)}, ${formState.location.lng.toFixed(5)} (±${formatGpsAccuracy(acc)})${manual ? ' · Ajustado' : ''}`;
    if (pickerMap && pickerMarker) {
      pickerMarker.setLatLng([lat, lng]);
      if (!manual) pickerMap.panTo([lat, lng]);
    }
    refreshDuplicates();
    scheduleEnrich(lat, lng);
  };

  const renderChoices = () => {
    clearEl(wasteHost);
    WASTE_TYPES.forEach((w) => {
      const active = formState.wasteTypes.includes(w.id);
      wasteHost.appendChild(
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(active),
            className: `rounded-2xl border-2 px-3 py-2.5 text-left text-xs font-black transition-all ${
              active
                ? (w.hazardous ? 'bg-red-600 border-red-600 text-white' : 'bg-emerald-700 border-emerald-700 text-white')
                : 'av-surface'
            }`,
            onClick: () => {
              formState.wasteTypes = active
                ? formState.wasteTypes.filter((id) => id !== w.id)
                : [...formState.wasteTypes, w.id];
              hazardousWarning.classList.toggle('hidden', !isHazardousSelection(formState.wasteTypes));
              renderChoices();
            }
          },
          w.label
        )
      );
    });

    clearEl(volumeHost);
    VOLUME_OPTIONS.forEach((v) => {
      const active = formState.volume === v.id;
      volumeHost.appendChild(
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(active),
            className: `rounded-xl border-2 px-3 py-2 text-xs font-black ${active ? 'bg-amber-500 border-amber-500 text-slate-950' : 'av-surface'}`,
            onClick: () => {
              formState.volume = v.id;
              renderChoices();
            }
          },
          v.label
        )
      );
    });

    clearEl(accessHost);
    ACCESS_OPTIONS.forEach((a) => {
      const active = formState.vehicleAccess === a.id;
      accessHost.appendChild(
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(active),
            className: `rounded-xl border-2 px-3 py-2 text-xs font-black ${active ? 'bg-teal-700 border-teal-700 text-white' : 'av-surface'}`,
            onClick: () => {
              formState.vehicleAccess = a.id;
              renderChoices();
            }
          },
          a.label
        )
      );
    });

    clearEl(privacyHost);
    [
      { id: 'anonymous', label: 'Anónimo ("Ciudadano anónimo")' },
      { id: 'named', label: 'Mostrar mi nombre / alias' }
    ].forEach((opt) => {
      const active = formState.privacyMode === opt.id;
      privacyHost.appendChild(
        el(
          'button',
          {
            type: 'button',
            'aria-pressed': String(active),
            className: `rounded-xl border-2 px-3 py-2.5 text-xs font-black ${active ? 'bg-slate-900 border-slate-900 text-white' : 'av-surface'}`,
            onClick: () => {
              formState.privacyMode = opt.id;
              aliasInput.classList.toggle('hidden', opt.id !== 'named');
              renderChoices();
            }
          },
          opt.label
        )
      );
    });
  };

  const renderThumbs = (host, list, scope) => {
    clearEl(host);
    list.forEach((photo, idx) => {
      host.appendChild(
        el(
          'div',
          { className: 'relative h-20 w-20 rounded-xl overflow-hidden border' },
          el('img', { src: photo.dataUrl, alt: 'Vista previa', className: 'h-full w-full object-cover' }),
          el(
            'button',
            {
              type: 'button',
              'aria-label': 'Quitar foto',
              className: 'absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white',
              onClick: () => {
                list.splice(idx, 1);
                renderThumbs(host, list, scope);
              }
            },
            icon(X, { size: 12 })
          )
        )
      );
    });
    if (list.length < 3) {
      const input = el('input', {
        type: 'file',
        accept: 'image/*',
        capture: 'environment',
        className: 'hidden',
        onChange: async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const dataUrl = await compressImageStripExif(file);
            list.push({ dataUrl, tag: scope === 'private' ? 'evidencia_privada' : (PHOTO_TAG_OPTIONS[list.length]?.id || 'general') });
            renderThumbs(host, list, scope);
          } catch {
            showToast('No se pudo procesar la foto.', 'error');
          }
        }
      });
      host.appendChild(
        el(
          'label',
          { className: 'flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-emerald-400 text-[10px] font-black uppercase text-emerald-800 hover:bg-emerald-50' },
          icon(Camera, { size: 18 }),
          `${list.length}/3`,
          input
        )
      );
    }
  };

  const errorBanner = el('div', {
    role: 'alert',
    className: 'hidden rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-800'
  });

  const submitBtn = el(
    'button',
    {
      type: 'submit',
      className: 'w-full av-btn-primary rounded-2xl py-4 text-sm font-black uppercase tracking-wide shadow-lg'
    },
    'Guardar Alerta de Vertido'
  );

  const form = el(
    'form',
    {
      className: 'flex-1 overflow-y-auto p-5 space-y-5',
      onSubmit: async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        errorBanner.textContent = '';
        errorBanner.classList.add('hidden');
        if (formState.location.lat === null) {
          showToast('Sitúa el vertido en el mapa o espera señal GPS.', 'warning');
          return;
        }
        if (formState.wasteTypes.length === 0) {
          showToast('Selecciona al menos un tipo de residuo.', 'warning');
          return;
        }
        if (formState.privacyMode === 'named' && !formState.reporterPublicLabel.trim()) {
          showToast('Escribe tu nombre/alias o elige modo Anónimo.', 'warning');
          return;
        }

        isSubmitting = true;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Guardando...';
        try {
          await onSubmit({
            payload: {
              location: formState.location,
              municipalityCode: formState.geoMeta?.municipalityCode || '03065',
              municipalityName: formState.geoMeta?.municipalityName || 'Elche / Elx',
              province: formState.geoMeta?.province || 'Alicante',
              placeName: formState.geoMeta?.placeName || null,
              cadastralRef: formState.geoMeta?.cadastralRef || null,
              cadastralPolygon: formState.geoMeta?.cadastralPolygon || null,
              cadastralParcel: formState.geoMeta?.cadastralParcel || null,
              inWatercourse: formState.inWatercourse,
              wasteTypes: formState.wasteTypes,
              volume: formState.volume,
              vehicleAccess: formState.vehicleAccess,
              description: formState.description,
              privacyMode: formState.privacyMode,
              reporterPublicLabel: formState.reporterPublicLabel
            },
            publicPhotos: formState.publicPhotos,
            privatePhotos: formState.privatePhotos,
            privateNotes: formState.privateNotes
          });
          close();
        } catch (err) {
          console.error(err);
          const msg = formatAuthError(err);
          errorBanner.textContent = msg;
          errorBanner.classList.remove('hidden');
          showToast(msg, 'error');
          isSubmitting = false;
          submitBtn.disabled = false;
          submitBtn.textContent = 'Guardar Alerta de Vertido';
        }
      }
    },
    duplicateHost,
    el(
      'div',
      { className: 'space-y-2' },
      el('div', { className: 'flex items-center justify-between gap-2' },
        el('span', { className: 'text-xs font-black uppercase tracking-wider flex items-center gap-1' }, icon(MapPin, { size: 14 }), '1. Ubicación (Ortofoto PNOA)'),
        gpsStatusEl
      ),
      mapBox,
      el(
        'div',
        { className: 'flex flex-wrap items-center justify-between gap-2' },
        cadastreEl,
        el(
          'div',
          { className: 'flex gap-1' },
          ...['W', 'N', 'S', 'E'].map((dir) =>
            el(
              'button',
              {
                type: 'button',
                className: 'rounded-lg border av-surface px-2 py-1 text-[10px] font-black',
                onClick: () => {
                  const base = formState.location.lat !== null
                    ? formState.location
                    : { lat: ELX_DEFAULT_CENTER[0], lng: ELX_DEFAULT_CENTER[1] };
                  isManuallyMoved = true;
                  const next = nudgeCoordinates(base.lat, base.lng, dir, 1);
                  applyCoords(next.lat, next.lng, formState.location.acc, { manual: true });
                }
              },
              `${dir} 1m`
            )
          )
        )
      )
    ),
    el(
      'div',
      { className: 'space-y-2' },
      el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, '2. Tipo de residuo'),
      wasteHost,
      hazardousWarning
    ),
    el(
      'div',
      { className: 'space-y-2' },
      el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, '3. Volumen estimado'),
      volumeHost
    ),
    el(
      'div',
      { className: 'space-y-2' },
      el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, '4. Acceso para limpieza'),
      accessHost
    ),
    watercourseBtn,
    el(
      'div',
      { className: 'space-y-2' },
      el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, '5. Fotos públicas (máx. 3 · sin EXIF)'),
      el('p', { className: 'text-[11px] av-text-muted' }, 'RGPD: evita mostrar caras o matrículas en fotos públicas.'),
      photosHost
    ),
    el(
      'details',
      { className: 'rounded-2xl border av-muted p-3.5 space-y-2' },
      el(
        'summary',
        { className: 'cursor-pointer text-xs font-black uppercase flex items-center gap-1.5' },
        icon(Shield, { size: 14 }),
        'Evidencia privada para Policía / SEPRONA (Opcional)'
      ),
      el('p', { className: 'text-[11px] av-text-muted pt-1' }, 'Solo visible para ti y administradores. Nunca se publica en el mapa abierto.'),
      privatePhotosHost,
      privateNotesInput
    ),
    el(
      'div',
      { className: 'space-y-2' },
      el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, '6. Tu privacidad en este reporte'),
      privacyHost,
      aliasInput
    ),
    el(
      'div',
      { className: 'space-y-1.5' },
      el('label', { className: 'text-xs font-black uppercase tracking-wider block' }, 'Notas adicionales (Opcional)'),
      descInput
    ),
    errorBanner,
    submitBtn
  );

  renderChoices();
  renderThumbs(photosHost, formState.publicPhotos, 'public');
  renderThumbs(privatePhotosHost, formState.privatePhotos, 'private');

  mount(
    dialog,
    el(
      'div',
      { className: 'flex flex-col max-h-[92dvh]' },
      el(
        'div',
        { className: 'flex items-center justify-between border-b px-5 py-4' },
        el('h2', { className: 'text-lg font-black uppercase tracking-tight' }, 'Alertar Vertido Ilegal'),
        el('button', { type: 'button', 'aria-label': 'Cerrar', className: 'p-2 rounded-xl av-muted', onClick: close }, icon(X, { size: 18 }))
      ),
      form
    )
  );

  document.body.appendChild(dialog);
  dialog.showModal();

  setTimeout(() => {
    pickerMap = L.map(mapBox, { center: ELX_DEFAULT_CENTER, zoom: 17, maxZoom: 22 });
    const cfg = MAP_LAYERS.pnoa;
    L.tileLayer(cfg.url, { maxNativeZoom: cfg.maxNativeZoom, maxZoom: cfg.maxZoom }).addTo(pickerMap);
    pickerMarker = L.marker(ELX_DEFAULT_CENTER, { draggable: true }).addTo(pickerMap);
    pickerMarker.on('dragend', (e) => {
      isManuallyMoved = true;
      const p = e.target.getLatLng();
      applyCoords(p.lat, p.lng, formState.location.acc, { manual: true });
    });
    pickerMap.on('click', (e) => {
      isManuallyMoved = true;
      applyCoords(e.latlng.lat, e.latlng.lng, formState.location.acc, { manual: true });
    });
    formState.location = { lat: ELX_DEFAULT_CENTER[0], lng: ELX_DEFAULT_CENTER[1], acc: null };
    gpsStatusEl.textContent = 'Toca el mapa o espera GPS...';

    if ('geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (isManuallyMoved) return;
          applyCoords(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, { manual: false });
        },
        () => {
          gpsStatusEl.textContent = 'GPS no disponible · mueve el pin en el mapa';
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    }
  }, 50);
};
