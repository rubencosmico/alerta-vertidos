export const ELCHE_MUNICIPALITY = {
  ineCode: '03065',
  name: 'Elche / Elx',
  province: 'Alicante',
  autonomousCommunity: 'Comunitat Valenciana',
  dir3Ayuntamiento: 'L01030651',
  nifAyuntamiento: 'P0306500J',
  basinAuthority: {
    name: 'Confederación Hidrográfica del Segura (CHS)',
    dir3: 'EA0043800',
    nif: 'ESQ3017001C'
  },
  channels: {
    cleaningWhatsapp: {
      id: 'whatsapp_ute',
      label: 'WhatsApp UTE Elche (Elx Verda i Neta)',
      phone: '34680363774',
      displayPhone: '680 363 774'
    },
    municipalWhatsapp: {
      id: 'whatsapp_omac',
      label: 'WhatsApp Ayto. Elche (OMAC)',
      phone: '34966658050',
      displayPhone: '966 658 050'
    },
    municipalPortalUrl: 'https://aplicaciones.elche.es/incidencias',
    environmentalPolice: {
      id: 'uma_email',
      label: 'Policía Local de Elche — UMA',
      phone: '966658092',
      shortPhone: '092',
      email: 'policia@elche.es'
    },
    seprona: {
      id: 'seprona_email',
      label: 'SEPRONA (Guardia Civil)',
      email: 'seprona@guardiacivil.org',
      emergencyPhone: '062',
      generalEmergency: '112'
    },
    recUrl: 'https://reg.redsara.es'
  }
};

export const GENERIC_SPAIN_FALLBACK = {
  ineCode: null,
  name: 'Municipio de España',
  province: '',
  autonomousCommunity: '',
  dir3Ayuntamiento: null,
  basinAuthority: {
    name: 'Confederación Hidrográfica correspondiente',
    dir3: null
  },
  channels: {
    cleaningWhatsapp: null,
    municipalWhatsapp: null,
    municipalPortalUrl: null,
    environmentalPolice: null,
    seprona: {
      id: 'seprona_email',
      label: 'SEPRONA (Guardia Civil)',
      email: 'seprona@guardiacivil.org',
      emergencyPhone: '062',
      generalEmergency: '112'
    },
    recUrl: 'https://reg.redsara.es'
  }
};

const DIRECTORIES = {
  '03065': ELCHE_MUNICIPALITY
};

export const resolveMunicipalityConfig = (municipalityCode = '', municipalityName = '') => {
  const cleanCode = String(municipalityCode || '').trim().slice(0, 5);
  if (cleanCode && DIRECTORIES[cleanCode]) return DIRECTORIES[cleanCode];

  const cleanName = String(municipalityName || '').toLowerCase();
  if (!cleanCode || cleanName.includes('elche') || cleanName.includes('elx')) {
    return ELCHE_MUNICIPALITY;
  }

  return {
    ...GENERIC_SPAIN_FALLBACK,
    ineCode: cleanCode || null,
    name: municipalityName || 'Municipio'
  };
};
