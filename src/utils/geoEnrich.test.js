import { describe, it, expect } from 'vitest';
import { parseCatastroXml, normalizeGeoEnrichPayload } from '../../api/geo-enrich.js';

describe('api/geo-enrich helpers', () => {
  it('parses rural polygon/parcel and cadastral reference from Catastro XML', () => {
    const xml = `
      <consulta_coordenadas>
        <coordenadas>
          <coord>
            <pc><pc1>03065A0</pc1><pc2>1400220</pc2></pc>
            <ldt>Polígono 14 Parcela 220 ELCHE/ELX (ALICANTE)</ldt>
          </coord>
        </coordenadas>
      </consulta_coordenadas>
    `;
    const parsed = parseCatastroXml(xml);
    expect(parsed.cadastralRef).toBe('03065A01400220');
    expect(parsed.cadastralPolygon).toBe('14');
    expect(parsed.cadastralParcel).toBe('220');

    const normalized = normalizeGeoEnrichPayload(parsed, {
      muniCode: '03065',
      muni: 'Elche',
      province: 'Alicante',
      address: 'Camino de Barbasena'
    });
    expect(normalized.municipalityCode).toBe('03065');
    expect(normalized.municipalityName).toBe('Elche');
    expect(normalized.placeName).toBe('Camino de Barbasena');
    expect(normalized.source).toEqual({ catastro: true, cartociudad: true });
  });
});
