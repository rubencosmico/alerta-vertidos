export const WASTE_TYPES = [
  { id: 'escombros', label: 'Escombros / Obra', hazardous: false },
  { id: 'enseres', label: 'Muebles / Enseres', hazardous: false },
  { id: 'poda', label: 'Restos de poda', hazardous: false },
  { id: 'electrodomesticos', label: 'Electrodomésticos', hazardous: false },
  { id: 'neumaticos', label: 'Neumáticos', hazardous: false },
  { id: 'basura_domestica', label: 'Basura doméstica', hazardous: false },
  { id: 'industrial', label: 'Residuo industrial', hazardous: false },
  { id: 'amianto', label: 'Amianto / Uralita', hazardous: true },
  { id: 'quimicos_aceites', label: 'Químicos / Aceites', hazardous: true },
  { id: 'vehiculo', label: 'Vehículo abandonado', hazardous: false }
];

export const VOLUME_OPTIONS = [
  { id: 'bolsa_maletero', label: 'Bolsas / Maletero' },
  { id: 'furgoneta', label: 'Furgoneta' },
  { id: 'camion', label: 'Camión' },
  { id: 'vertedero_masivo', label: 'Vertedero masivo' }
];

export const ACCESS_OPTIONS = [
  { id: 'camion', label: 'Entra camión' },
  { id: 'furgoneta_4x4', label: 'Solo 4×4 / Furgoneta' },
  { id: 'solo_pie', label: 'Solo a pie' }
];

export const REPORT_STATUSES = {
  open: {
    id: 'open',
    label: 'Abierto',
    color: '#ef4444',
    badgeClass: 'bg-red-100 text-red-900 border-red-300'
  },
  notified_agile: {
    id: 'notified_agile',
    label: 'Avisado (UTE / Canal rápido)',
    color: '#f59e0b',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300'
  },
  filed_formal: {
    id: 'filed_formal',
    label: 'Denunciado formalmente',
    color: '#7c3aed',
    badgeClass: 'bg-violet-100 text-violet-950 border-violet-300'
  },
  cleaned_verified: {
    id: 'cleaned_verified',
    label: 'Limpiado (verificado)',
    color: '#10b981',
    badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-300'
  },
  reoccurred: {
    id: 'reoccurred',
    label: 'Reincidente',
    color: '#be123c',
    badgeClass: 'bg-rose-200 text-rose-950 border-rose-400'
  }
};

export const PHOTO_TAG_OPTIONS = [
  { id: 'general', label: 'Vista general / Acceso' },
  { id: 'detalle', label: 'Detalle residuo' },
  { id: 'entorno', label: 'Barranco / Entorno' }
];

export const ASSOCIATION_PRESETS = [
  {
    id: 'margallo-elx',
    name: 'Margalló – Ecologistes en Acció',
    shortLabel: 'Margalló',
    defaultMunicipalityCode: '03065'
  },
  {
    id: 'arba-elx',
    name: 'ARBA Elx',
    shortLabel: 'ARBA Elx',
    defaultMunicipalityCode: '03065'
  },
  {
    id: 'particular',
    name: 'Ciudadano / Particular',
    shortLabel: 'Particular',
    defaultMunicipalityCode: '03065'
  }
];

export const TARGET_BODIES = [
  { id: 'ayuntamiento_limpieza', label: 'Ayuntamiento (Limpieza / UTE)' },
  { id: 'uma', label: 'Policía Local — UMA' },
  { id: 'chs', label: 'Confederación Hidrográfica (CHS)' },
  { id: 'seprona', label: 'Guardia Civil — SEPRONA' }
];

export const isHazardousSelection = (wasteTypes = []) =>
  (wasteTypes || []).some((id) => WASTE_TYPES.find((w) => w.id === id)?.hazardous);

export const getWasteLabel = (id) =>
  WASTE_TYPES.find((w) => w.id === id)?.label || String(id || '');

export const getVolumeLabel = (id) =>
  VOLUME_OPTIONS.find((v) => v.id === id)?.label || String(id || '');

export const getAccessLabel = (id) =>
  ACCESS_OPTIONS.find((a) => a.id === id)?.label || String(id || '');

export const getStatusInfo = (status) =>
  REPORT_STATUSES[status] || REPORT_STATUSES.open;
