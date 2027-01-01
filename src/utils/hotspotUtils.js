export const calculateDistanceMeters = (lat1, lng1, lat2, lng2) => {
  if (
    typeof lat1 !== 'number' || typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' || typeof lng2 !== 'number' ||
    Number.isNaN(lat1) || Number.isNaN(lng1) ||
    Number.isNaN(lat2) || Number.isNaN(lng2)
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const formatDistanceMeters = (meters) => {
  if (typeof meters !== 'number' || Number.isNaN(meters)) return '--';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
};

const findNearby = (location, reports, thresholdMeters, predicate) => {
  if (typeof location?.lat !== 'number' || typeof location?.lng !== 'number') return [];
  return (reports || [])
    .filter((r) => r && predicate(r) && typeof r.location?.lat === 'number' && typeof r.location?.lng === 'number')
    .map((report) => ({
      report,
      distanceMeters: calculateDistanceMeters(location.lat, location.lng, report.location.lat, report.location.lng)
    }))
    .filter((entry) => entry.distanceMeters !== null && entry.distanceMeters <= thresholdMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
};

export const findNearbyActiveReports = (location, reports = [], thresholdMeters = 50) =>
  findNearby(location, reports, thresholdMeters, (r) => r.status !== 'cleaned_verified');

export const findCleanedNearbyReports = (location, reports = [], thresholdMeters = 50) =>
  findNearby(location, reports, thresholdMeters, (r) => r.status === 'cleaned_verified');

export const computeHotspotClusters = (reports = [], radiusMeters = 100) => {
  const withCoords = (reports || []).filter(
    (r) => r && typeof r.location?.lat === 'number' && typeof r.location?.lng === 'number'
  );
  const clusters = [];

  withCoords.forEach((report) => {
    const match = clusters.find(
      (c) =>
        calculateDistanceMeters(c.centerLat, c.centerLng, report.location.lat, report.location.lng) <=
        radiusMeters
    );
    if (match) {
      match.reports.push(report);
      const count = match.reports.length;
      match.centerLat = match.reports.reduce((s, r) => s + r.location.lat, 0) / count;
      match.centerLng = match.reports.reduce((s, r) => s + r.location.lng, 0) / count;
    } else {
      clusters.push({
        id: `hotspot_${report.id || clusters.length + 1}`,
        centerLat: report.location.lat,
        centerLng: report.location.lng,
        reports: [report]
      });
    }
  });

  return clusters
    .map((cluster) => {
      const totalReports = cluster.reports.length;
      const recurrences = cluster.reports.reduce((sum, r) => sum + (parseInt(r.recurrenceCount, 10) || 0), 0);
      const hasHazardous = cluster.reports.some((r) => Boolean(r.isHazardous));
      const score = totalReports + recurrences * 2 + (hasHazardous ? 2 : 0);
      return {
        ...cluster,
        totalReports,
        recurrences,
        hasHazardous,
        score,
        isHotspot: totalReports >= 2 || recurrences >= 1
      };
    })
    .filter((c) => c.isHotspot)
    .sort((a, b) => b.score - a.score);
};
