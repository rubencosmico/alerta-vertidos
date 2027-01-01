import { getWasteLabel, getVolumeLabel, getAccessLabel } from './wasteCatalog.js';

const formatCoords = (location) => {
  if (typeof location?.lat !== 'number' || typeof location?.lng !== 'number') return 'Sin GPS';
  return `${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`;
};

const formatMapsLink = (location) => {
  if (typeof location?.lat !== 'number' || typeof location?.lng !== 'number') return '';
  return `https://www.google.com/maps/search/?api=1&query=${location.lat.toFixed(6)},${location.lng.toFixed(6)}`;
};

const formatCadastre = (report) => {
  if (report?.cadastralPolygon && report?.cadastralParcel) {
    return `Polígono ${report.cadastralPolygon}, Parcela ${report.cadastralParcel}${report.cadastralRef ? ` (${report.cadastralRef})` : ''}`;
  }
  return report?.cadastralRef || 'No disponible';
};

export const buildSummaryText = (report, publicUrl = '') => {
  const wasteList = (report?.wasteTypes || []).map(getWasteLabel).join(', ') || 'Residuos sin especificar';
  const lines = [
    `ALERTA VERTIDO ILEGAL${report?.isHazardous ? ' [RESIDUO PELIGROSO]' : ''}`,
    `• Residuos: ${wasteList}`,
    `• Volumen estimado: ${getVolumeLabel(report?.volume)}`,
    `• Acceso vehículo: ${getAccessLabel(report?.vehicleAccess)}`,
    `• Ubicación GPS: ${formatCoords(report?.location)}`,
    `• Catastro: ${formatCadastre(report)}`
  ];
  if (report?.placeName) lines.push(`• Paraje / Camino: ${report.placeName}`);
  if (report?.inWatercourse) lines.push('• Ubicación en cauce / barranco (posible DPH)');
  if (report?.recurrenceCount > 0) lines.push(`• Punto reincidente (${report.recurrenceCount} reaparición/es)`);
  if (report?.description) lines.push(`• Notas: ${report.description}`);
  const maps = formatMapsLink(report?.location);
  if (maps) lines.push(`• Google Maps: ${maps}`);
  if (publicUrl) lines.push(`• Ficha con fotos: ${publicUrl}`);
  return lines.join('\n');
};

export const buildWhatsappUrl = (phone, report, publicUrl = '') => {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  const text = encodeURIComponent(buildSummaryText(report, publicUrl));
  return `https://wa.me/${digits}?text=${text}`;
};

export const buildMailtoUrl = (email, subject, body) => {
  if (!email) return '';
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

export const buildSepronaMailto = (municipalityConfig, report, publicUrl = '') => {
  const email = municipalityConfig?.channels?.seprona?.email || 'seprona@guardiacivil.org';
  const subject = `Aviso vertido ilegal${report?.isHazardous ? ' (PELIGROSO)' : ''} — ${report?.municipalityName || municipalityConfig?.name || 'España'}`;
  const body = buildSummaryText(report, publicUrl);
  return buildMailtoUrl(email, subject, body);
};

export const buildUmaMailto = (municipalityConfig, report, publicUrl = '') => {
  const email = municipalityConfig?.channels?.environmentalPolice?.email;
  if (!email) return '';
  const subject = `Aviso medioambiental vertido ilegal — ${report?.placeName || report?.municipalityName || municipalityConfig?.name}`;
  const body = buildSummaryText(report, publicUrl);
  return buildMailtoUrl(email, subject, body);
};

export const buildAlertCopsClipboardText = (report, publicUrl = '') =>
  `${buildSummaryText(report, publicUrl)}\n(Preparado para pegar en el chat de AlertCops -> Guardia Civil / SEPRONA)`;

export const getRecommendedActions = (report, municipalityConfig, publicUrl = '') => {
  const actions = [];
  const channels = municipalityConfig?.channels || {};

  if (report?.isHazardous) {
    actions.push({
      id: 'seprona_email',
      priority: 'high',
      kind: 'link',
      label: 'Enviar correo a SEPRONA',
      detail: channels.seprona?.email || 'seprona@guardiacivil.org',
      href: buildSepronaMailto(municipalityConfig, report, publicUrl)
    });
    actions.push({
      id: 'alertcops_copy',
      priority: 'high',
      kind: 'copy',
      label: 'Copiar ficha para AlertCops',
      detail: 'Pégalo en Chat -> Guardia Civil',
      text: buildAlertCopsClipboardText(report, publicUrl)
    });
    actions.push({
      id: 'call_062',
      priority: 'high',
      kind: 'link',
      label: 'Llamar 062 (Guardia Civil)',
      detail: 'Emergencia o vertido activo',
      href: 'tel:062'
    });
  }

  if (channels.cleaningWhatsapp) {
    actions.push({
      id: 'whatsapp_ute',
      priority: report?.isHazardous ? 'secondary' : 'primary',
      kind: 'link',
      external: true,
      label: channels.cleaningWhatsapp.label,
      detail: `Tel. ${channels.cleaningWhatsapp.displayPhone || channels.cleaningWhatsapp.phone}`,
      href: buildWhatsappUrl(channels.cleaningWhatsapp.phone, report, publicUrl)
    });
  }

  if (channels.environmentalPolice?.email) {
    actions.push({
      id: 'uma_email',
      priority: report?.recurrenceCount > 0 ? 'high' : 'secondary',
      kind: 'link',
      label: channels.environmentalPolice.label,
      detail: `${channels.environmentalPolice.email} · Tel. ${channels.environmentalPolice.phone}`,
      href: buildUmaMailto(municipalityConfig, report, publicUrl)
    });
  }

  if (channels.municipalWhatsapp) {
    actions.push({
      id: 'whatsapp_omac',
      priority: 'secondary',
      kind: 'link',
      external: true,
      label: channels.municipalWhatsapp.label,
      detail: `Tel. ${channels.municipalWhatsapp.displayPhone || channels.municipalWhatsapp.phone}`,
      href: buildWhatsappUrl(channels.municipalWhatsapp.phone, report, publicUrl)
    });
  }

  if (!report?.isHazardous) {
    actions.push({
      id: 'seprona_email',
      priority: 'secondary',
      kind: 'link',
      label: 'Avisar a SEPRONA (correo)',
      detail: channels.seprona?.email || 'seprona@guardiacivil.org',
      href: buildSepronaMailto(municipalityConfig, report, publicUrl)
    });
    actions.push({
      id: 'alertcops_copy',
      priority: 'secondary',
      kind: 'copy',
      label: 'Copiar ficha para AlertCops',
      detail: 'Pégalo en Chat -> Guardia Civil',
      text: buildAlertCopsClipboardText(report, publicUrl)
    });
  }

  if (channels.municipalPortalUrl) {
    actions.push({
      id: 'municipal_portal',
      priority: 'secondary',
      kind: 'link',
      external: true,
      label: 'Abrir portal municipal de incidencias',
      detail: channels.municipalPortalUrl,
      href: channels.municipalPortalUrl
    });
  }

  return actions;
};
