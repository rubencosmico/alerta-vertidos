import { describe, it, expect } from 'vitest';
import { ELCHE_MUNICIPALITY, resolveMunicipalityConfig } from './elcheDirectory.js';
import {
  buildWhatsappUrl,
  buildSepronaMailto,
  buildAlertCopsClipboardText,
  getRecommendedActions
} from './routingEngine.js';

describe('routingEngine & elcheDirectory', () => {
  const sampleReport = {
    id: 'rep-1',
    municipalityCode: '03065',
    municipalityName: 'Elche / Elx',
    placeName: 'Barranco de Barbasena',
    cadastralPolygon: '14',
    cadastralParcel: '220',
    cadastralRef: '03065A01400220',
    wasteTypes: ['escombros', 'amianto'],
    isHazardous: true,
    volume: 'camion',
    vehicleAccess: 'furgoneta_4x4',
    inWatercourse: true,
    location: { lat: 38.2661, lng: -0.6865, acc: 3 },
    description: 'Placas rotas junto al cauce'
  };

  it('resolves Elche official directory and falls back cleanly for other towns', () => {
    expect(resolveMunicipalityConfig('03065').dir3Ayuntamiento).toBe('L01030651');
    expect(resolveMunicipalityConfig('03065').basinAuthority.dir3).toBe('EA0043800');
    const other = resolveMunicipalityConfig('28079', 'Madrid');
    expect(other.channels.seprona.email).toBe('seprona@guardiacivil.org');
    expect(other.channels.cleaningWhatsapp).toBeNull();
  });

  it('builds prefilled WhatsApp, SEPRONA mailto, AlertCops text and prioritizes hazardous routes', () => {
    const wa = buildWhatsappUrl(ELCHE_MUNICIPALITY.channels.cleaningWhatsapp.phone, sampleReport, 'https://alertavertidos.es/v/rep-1');
    expect(wa).toContain('https://wa.me/34680363774?text=');
    expect(decodeURIComponent(wa)).toContain('Polígono 14, Parcela 220');
    expect(decodeURIComponent(wa)).toContain('https://alertavertidos.es/v/rep-1');

    const mailto = buildSepronaMailto(ELCHE_MUNICIPALITY, sampleReport, 'https://alertavertidos.es/v/rep-1');
    expect(mailto).toContain('mailto:seprona%40guardiacivil.org');

    expect(buildAlertCopsClipboardText(sampleReport)).toContain('AlertCops');

    const actions = getRecommendedActions(sampleReport, ELCHE_MUNICIPALITY, 'https://alertavertidos.es/v/rep-1');
    expect(actions[0].id).toBe('seprona_email');
    expect(actions[0].priority).toBe('high');
    expect(actions.some((a) => a.id === 'call_062')).toBe(true);
    expect(actions.some((a) => a.id === 'whatsapp_ute')).toBe(true);
  });
});
