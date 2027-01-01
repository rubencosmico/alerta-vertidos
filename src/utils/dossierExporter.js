import { jsPDF } from 'jspdf';
import { getWasteLabel, getVolumeLabel, getAccessLabel, getStatusInfo, TARGET_BODIES } from './wasteCatalog.js';
import { buildReportPublicUrl } from '../core/router.js';

const formatDateEs = (ts) => {
  if (!ts) return new Date().toLocaleDateString('es-ES');
  const d = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
  return Number.isNaN(d.getTime()) ? new Date().toLocaleDateString('es-ES') : d.toLocaleDateString('es-ES');
};

export const buildFormalInstanceText = ({
  organizationName = 'Margalló – Ecologistes en Acció',
  municipalityConfig = {},
  reports = [],
  targetBodies = ['ayuntamiento_limpieza', 'uma'],
  notes = ''
}) => {
  const targetsLabel = targetBodies
    .map((id) => TARGET_BODIES.find((t) => t.id === id)?.label || id)
    .join(', ');
  const hazardousCount = reports.filter((r) => r.isHazardous).length;
  const watercourseCount = reports.filter((r) => r.inWatercourse).length;
  const recurrentCount = reports.filter((r) => (r.recurrenceCount || 0) > 0).length;

  const lines = [
    `ASUNTO: Denuncia y solicitud de retirada y vigilancia de ${reports.length} vertido(s) ilegal(es) en ${municipalityConfig?.name || 'el término municipal'}`,
    '',
    `ENTIDAD / REMITENTE: ${organizationName}`,
    `DIRIGIDO A: ${targetsLabel}`,
    municipalityConfig?.dir3Ayuntamiento ? `DIR3 Ayuntamiento: ${municipalityConfig.dir3Ayuntamiento}` : null,
    targetBodies.includes('chs') && municipalityConfig?.basinAuthority?.dir3
      ? `DIR3 ${municipalityConfig.basinAuthority.name}: ${municipalityConfig.basinAuthority.dir3}`
      : null,
    '',
    'EXPONGO:',
    `Que en fecha reciente se han localizado y georreferenciado ${reports.length} punto(s) de vertido ilegal de residuos en el término municipal de ${municipalityConfig?.name || 'referencia'} (${hazardousCount} con indicios de residuo peligroso, ${watercourseCount} situados en cauce o barranco y ${recurrentCount} reincidentes), constituyendo posibles infracciones conforme a la Ley 7/2022, de 8 de abril, de residuos y suelos contaminados para una economía circular.`,
    '',
    'RELACIÓN DE PUNTOS:'
  ].filter((line) => line !== null);

  reports.forEach((r, idx) => {
    const coords = typeof r.location?.lat === 'number'
      ? `${r.location.lat.toFixed(6)}, ${r.location.lng.toFixed(6)}`
      : 'Sin GPS';
    const cat = r.cadastralPolygon && r.cadastralParcel
      ? `Pol. ${r.cadastralPolygon} Parc. ${r.cadastralParcel}`
      : (r.cadastralRef || 'Catastro pendiente');
    const wastes = (r.wasteTypes || []).map(getWasteLabel).join(', ');
    lines.push(
      `${idx + 1}. [${coords}] ${cat} · ${wastes} · ${getVolumeLabel(r.volume)}${r.inWatercourse ? ' · CAUCE/BARRANCO' : ''}${r.isHazardous ? ' · PELIGROSO' : ''} — ${r.placeName || 'Paraje rural'}`
    );
  });

  if (notes.trim()) {
    lines.push('', `OBSERVACIONES ADICIONALES: ${notes.trim()}`);
  }

  lines.push(
    '',
    'SOLICITO:',
    '1. Que se proceda a la inspección, caracterización y retirada prioritaria de los residuos indicados (empleando gestor autorizado en los casos de residuos peligrosos o amianto).',
    '2. Que se dé traslado del presente expediente a la Policía Local (Unidad de Medio Ambiente) y, en su caso, al organismo de cuenca y/o SEPRONA para vigilancia de los puntos reincidentes y depuración de responsabilidades.',
    '3. Que se informe a esta parte del número de expediente y actuaciones practicadas conforme a la Ley 39/2015, del Procedimiento Administrativo Común de las Administraciones Públicas.'
  );

  return lines.join('\n');
};

export const generateReportsGeoJSON = (reports = [], name = 'alerta-vertidos') => {
  const features = (reports || [])
    .filter((r) => typeof r.location?.lat === 'number' && typeof r.location?.lng === 'number')
    .map((r) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [r.location.lng, r.location.lat]
      },
      properties: {
        id: r.id || null,
        status: r.status || 'open',
        statusLabel: getStatusInfo(r.status).label,
        municipalityCode: r.municipalityCode || null,
        municipalityName: r.municipalityName || null,
        placeName: r.placeName || null,
        cadastralRef: r.cadastralRef || null,
        cadastralPolygon: r.cadastralPolygon || null,
        cadastralParcel: r.cadastralParcel || null,
        inWatercourse: Boolean(r.inWatercourse),
        wasteTypes: r.wasteTypes || [],
        isHazardous: Boolean(r.isHazardous),
        volume: r.volume || null,
        vehicleAccess: r.vehicleAccess || null,
        confirmationsCount: r.confirmationsCount || 0,
        recurrenceCount: r.recurrenceCount || 0,
        description: r.description || '',
        publicUrl: r.id ? buildReportPublicUrl(r.id) : null
      }
    }));

  return JSON.stringify({ type: 'FeatureCollection', name, features }, null, 2);
};

export const generateDossierPDF = ({
  title = 'Dossier de Vertidos Ilegales',
  organizationName = 'Margalló – Ecologistes en Acció',
  municipalityConfig = {},
  reports = [],
  targetBodies = ['ayuntamiento_limpieza', 'uma'],
  notes = ''
}) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 15;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed = 12) => {
    if (y + needed > 282) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFillColor(6, 95, 70);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text('ALERTA VERTIDOS — DOSSIER DE DENUNCIA', margin, 13);
  doc.setFontSize(10);
  doc.text(`${title} · ${organizationName} · ${new Date().toLocaleDateString('es-ES')}`, margin, 21);

  y = 38;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  const instanceText = buildFormalInstanceText({
    organizationName,
    municipalityConfig,
    reports,
    targetBodies,
    notes
  });

  const wrapped = doc.splitTextToSize(instanceText, maxWidth);
  wrapped.forEach((line) => {
    ensureSpace(6);
    doc.text(line, margin, y);
    y += 5.2;
  });

  y += 6;
  reports.forEach((r, idx) => {
    ensureSpace(34);
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    doc.setFontSize(11);
    doc.setTextColor(6, 95, 70);
    doc.text(
      `Punto ${idx + 1} · ${r.placeName || r.municipalityName || 'Ubicación rural'}${r.isHazardous ? ' [PELIGROSO]' : ''}`,
      margin,
      y
    );
    y += 5.5;
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const coords = typeof r.location?.lat === 'number'
      ? `${r.location.lat.toFixed(6)}, ${r.location.lng.toFixed(6)}`
      : 'Sin GPS';
    const meta = [
      `Fecha: ${formatDateEs(r.createdAt)} | Estado: ${getStatusInfo(r.status).label}`,
      `GPS: ${coords} | Catastro: ${r.cadastralPolygon && r.cadastralParcel ? `Pol. ${r.cadastralPolygon} Parc. ${r.cadastralParcel}` : (r.cadastralRef || 'Pendiente')}`,
      `Residuos: ${(r.wasteTypes || []).map(getWasteLabel).join(', ')} | Volumen: ${getVolumeLabel(r.volume)} | Acceso: ${getAccessLabel(r.vehicleAccess)}`,
      r.description ? `Notas: ${r.description}` : null,
      r.id ? `Ficha online: ${buildReportPublicUrl(r.id)}` : null
    ].filter(Boolean);
    meta.forEach((line) => {
      const split = doc.splitTextToSize(line, maxWidth);
      split.forEach((s) => {
        ensureSpace(5);
        doc.text(s, margin, y);
        y += 4.6;
      });
    });
    y += 3;
  });

  return doc;
};
