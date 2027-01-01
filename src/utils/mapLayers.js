import L from 'leaflet';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

if (typeof L?.icon === 'function' && L?.Marker?.prototype?.options) {
  try {
    L.Marker.prototype.options.icon = L.icon({
      iconUrl,
      shadowUrl,
      iconSize: [25, 41],
      iconAnchor: [12, 41]
    });
  } catch {
    // Headless test environment fallback
  }
}

export const ELX_DEFAULT_CENTER = [38.2661, -0.6865];

export const DEFAULT_MAP_LAYER = 'pnoa';

export const MAP_LAYERS = {
  pnoa: {
    id: 'pnoa',
    label: 'Satélite (IGN)',
    shortLabel: 'Satélite IGN',
    url: 'https://www.ign.es/wmts/pnoa-ma?request=GetTile&service=WMTS&Version=1.0.0&Layer=OI.OrthoimageCoverage&Style=default&Format=image/jpeg&TileMatrixSet=GoogleMapsCompatible&TileMatrix={z}&TileRow={y}&TileCol={x}',
    attribution: '&copy; <a href="https://www.ign.es/">IGN España - PNOA</a>',
    maxNativeZoom: 19,
    maxZoom: 22
  },
  esri: {
    id: 'esri',
    label: 'Satélite (Global)',
    shortLabel: 'Satélite Global',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; <a href="https://www.esri.com/">Esri World Imagery</a>',
    maxNativeZoom: 19,
    maxZoom: 22
  },
  osm: {
    id: 'osm',
    label: 'Callejero / Rutas',
    shortLabel: 'Mapa',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxNativeZoom: 19,
    maxZoom: 22
  }
};

export const MAP_LAYERS_LIST = [MAP_LAYERS.pnoa, MAP_LAYERS.esri, MAP_LAYERS.osm];

export const formatGpsAccuracy = (accuracyMeters) => {
  if (typeof accuracyMeters !== 'number' || Number.isNaN(accuracyMeters)) return '--';
  if (accuracyMeters < 1) return `${Math.round(accuracyMeters * 100)} cm`;
  if (accuracyMeters < 10) return `${accuracyMeters.toFixed(1)} m`;
  return `${Math.round(accuracyMeters)} m`;
};

export const nudgeCoordinates = (lat, lng, direction, stepMeters = 1) => {
  const metersPerDegreeLat = 111111;
  const latRad = (lat * Math.PI) / 180;
  const metersPerDegreeLng = 111320 * Math.max(Math.cos(latRad), 0.1);
  const deltaLat = stepMeters / metersPerDegreeLat;
  const deltaLng = stepMeters / metersPerDegreeLng;

  let nextLat = lat;
  let nextLng = lng;
  if (direction === 'N') nextLat += deltaLat;
  else if (direction === 'S') nextLat -= deltaLat;
  else if (direction === 'E') nextLng += deltaLng;
  else if (direction === 'W') nextLng -= deltaLng;

  return {
    lat: Number(nextLat.toFixed(7)),
    lng: Number(nextLng.toFixed(7))
  };
};

const approxDistanceMeters = (lat1, lng1, lat2, lng2) => {
  const metersPerDegreeLat = 111320;
  const avgLatRad = (((lat1 + lat2) / 2) * Math.PI) / 180;
  const metersPerDegreeLng = 111320 * Math.max(Math.cos(avgLatRad), 0.1);
  return Math.hypot((lat2 - lat1) * metersPerDegreeLat, (lng2 - lng1) * metersPerDegreeLng);
};

export const spreadOverlappingCoordinates = (
  items = [],
  getCoords,
  { thresholdMeters = 15, radiusMeters = 20 } = {}
) => {
  if (!Array.isArray(items) || typeof getCoords !== 'function') return [];
  const validEntries = items
    .map((item) => {
      const coords = getCoords(item);
      if (!coords) return null;
      const lat = Array.isArray(coords) ? coords[0] : coords.lat;
      const lng = Array.isArray(coords) ? coords[1] : coords.lng;
      if (typeof lat !== 'number' || typeof lng !== 'number' || Number.isNaN(lat) || Number.isNaN(lng)) {
        return null;
      }
      return { item, lat, lng };
    })
    .filter(Boolean);

  const clusters = [];
  validEntries.forEach((entry) => {
    const match = clusters.find(
      (c) => approxDistanceMeters(c.anchorLat, c.anchorLng, entry.lat, entry.lng) <= thresholdMeters
    );
    if (match) match.entries.push(entry);
    else clusters.push({ anchorLat: entry.lat, anchorLng: entry.lng, entries: [entry] });
  });

  return clusters.flatMap((cluster) => {
    if (cluster.entries.length === 1) {
      const { item, lat, lng } = cluster.entries[0];
      return [{ item, lat, lng, isSpread: false }];
    }
    const centerLat = cluster.entries.reduce((sum, e) => sum + e.lat, 0) / cluster.entries.length;
    const centerLng = cluster.entries.reduce((sum, e) => sum + e.lng, 0) / cluster.entries.length;
    const metersPerDegreeLat = 111320;
    const metersPerDegreeLng = 111320 * Math.max(Math.cos((centerLat * Math.PI) / 180), 0.1);
    return cluster.entries.map((entry, idx) => {
      const angle = (2 * Math.PI * idx) / cluster.entries.length;
      return {
        item: entry.item,
        lat: Number((centerLat + (radiusMeters * Math.sin(angle)) / metersPerDegreeLat).toFixed(7)),
        lng: Number((centerLng + (radiusMeters * Math.cos(angle)) / metersPerDegreeLng).toFixed(7)),
        originalLat: entry.lat,
        originalLng: entry.lng,
        isSpread: true
      };
    });
  });
};
