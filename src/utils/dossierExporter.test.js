import { describe, it, expect } from 'vitest';
import { ELCHE_MUNICIPALITY } from './elcheDirectory.js';
import { buildFormalInstanceText, generateReportsGeoJSON, generateDossierPDF } from './dossierExporter.js';

describe('dossierExporter', () => {
  const reports = [
    {
      id: 'r1',
      status: 'open',
      municipalityCode: '03065',
      municipalityName: 'Elche / Elx',
      placeName: 'Camino del Pantano',
      cadastralPolygon: '10',
      cadastralParcel: '45',
      wasteTypes: ['escombros', 'neumaticos'],
      isHazardous: false,
      inWatercourse: true,
      volume: 'camion',
      vehicleAccess: 'camion',
      location: { lat: 38.28, lng: -0.7 }
    }
  ];

  it('builds formal EXPONGO/SOLICITO instance text with DIR3 codes and legal basis', () => {
    const txt = buildFormalInstanceText({
      organizationName: 'Margalló – Ecologistes en Acció',
      municipalityConfig: ELCHE_MUNICIPALITY,
      reports,
      targetBodies: ['ayuntamiento_limpieza', 'uma', 'chs']
    });
    expect(txt).toContain('Margalló – Ecologistes en Acció');
    expect(txt).toContain('L01030651');
    expect(txt).toContain('EA0043800');
    expect(txt).toContain('Ley 7/2022');
    expect(txt).toContain('CAUCE/BARRANCO');
  });

  it('exports valid GeoJSON FeatureCollection and builds jsPDF document', () => {
    const geo = JSON.parse(generateReportsGeoJSON(reports, 'Dossier Elche'));
    expect(geo.type).toBe('FeatureCollection');
    expect(geo.features).toHaveLength(1);
    expect(geo.features[0].geometry.coordinates).toEqual([-0.7, 38.28]);

    const pdf = generateDossierPDF({
      title: 'Dossier Prueba',
      organizationName: 'ARBA Elx',
      municipalityConfig: ELCHE_MUNICIPALITY,
      reports
    });
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });
});
