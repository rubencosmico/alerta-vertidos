const extractTag = (xml, tagName) => {
  const re = new RegExp(`<(?:[\\w-]+:)?${tagName}[^>]*>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${tagName}>`, 'i');
  const match = String(xml || '').match(re);
  return match ? match[1].trim() : null;
};

export const parseCatastroXml = (xmlText = '') => {
  const text = String(xmlText || '');
  if (!text) {
    return {
      cadastralRef: null,
      cadastralPolygon: null,
      cadastralParcel: null,
      addressLabel: null
    };
  }

  const pc1 = extractTag(text, 'pc1') || '';
  const pc2 = extractTag(text, 'pc2') || '';
  const combinedRef = pc1 && pc2 ? `${pc1}${pc2}` : null;
  const addressLabel = extractTag(text, 'ldt');

  let cadastralPolygon = null;
  let cadastralParcel = null;

  if (addressLabel) {
    const polyMatch = addressLabel.match(/Pol[íi]gono\s+(\d+)/i);
    const parcelMatch = addressLabel.match(/Parcela\s+(\d+)/i);
    if (polyMatch) cadastralPolygon = polyMatch[1];
    if (parcelMatch) cadastralParcel = parcelMatch[1];
  }

  if (!cadastralPolygon && combinedRef && combinedRef.length >= 14) {
    const ruralMatch = combinedRef.match(/^\d{5}[A-Z](\d{3})(\d{5})$/);
    if (ruralMatch) {
      cadastralPolygon = String(parseInt(ruralMatch[1], 10));
      cadastralParcel = String(parseInt(ruralMatch[2], 10));
    }
  }

  return {
    cadastralRef: combinedRef,
    cadastralPolygon,
    cadastralParcel,
    addressLabel: addressLabel || null
  };
};

export const normalizeGeoEnrichPayload = (catastroData = {}, cartoData = {}) => {
  const muniCodeRaw = cartoData?.muniCode || cartoData?.codigoIne || cartoData?.ine || null;
  const municipalityCode = muniCodeRaw ? String(muniCodeRaw).slice(0, 5) : null;
  const municipalityName = cartoData?.muni || cartoData?.municipality || null;
  const province = cartoData?.province || null;
  const placeName =
    cartoData?.address ||
    cartoData?.poblacion ||
    catastroData?.addressLabel ||
    null;

  return {
    municipalityCode,
    municipalityName,
    province,
    placeName,
    cadastralRef: catastroData?.cadastralRef || null,
    cadastralPolygon: catastroData?.cadastralPolygon || null,
    cadastralParcel: catastroData?.cadastralParcel || null,
    source: {
      catastro: Boolean(catastroData?.cadastralRef),
      cartociudad: Boolean(municipalityName || placeName)
    }
  };
};

const fetchWithTimeout = async (url, timeoutMs = 4500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const lat = Number(req.query?.lat);
  const lng = Number(req.query?.lng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 || lat > 90 ||
    lng < -180 || lng > 180
  ) {
    res.status(400).json({ error: 'Coordenadas lat/lng inválidas' });
    return;
  }

  const catastroUrl = `https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_RCCOOR?SRS=EPSG:4326&Coordenada_X=${encodeURIComponent(lng)}&Coordenada_Y=${encodeURIComponent(lat)}`;
  const cartoUrl = `https://www.cartociudad.es/geocoder/api/geocoder/reverseGeocode?lon=${encodeURIComponent(lng)}&lat=${encodeURIComponent(lat)}&v=json`;

  const [catastroRes, cartoRes] = await Promise.allSettled([
    fetchWithTimeout(catastroUrl),
    fetchWithTimeout(cartoUrl)
  ]);

  let catastroData = {};
  if (catastroRes.status === 'fulfilled' && catastroRes.value.ok) {
    const xml = await catastroRes.value.text();
    catastroData = parseCatastroXml(xml);
  }

  let cartoData = {};
  if (cartoRes.status === 'fulfilled' && cartoRes.value.ok) {
    try {
      cartoData = await cartoRes.value.json();
    } catch {
      cartoData = {};
    }
  }

  const payload = normalizeGeoEnrichPayload(catastroData, cartoData);
  res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
  res.status(200).json(payload);
}
