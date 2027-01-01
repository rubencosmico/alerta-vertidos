import { describe, it, expect } from 'vitest';
import {
  calculateDistanceMeters,
  findNearbyActiveReports,
  findCleanedNearbyReports,
  computeHotspotClusters
} from './hotspotUtils.js';

describe('hotspotUtils', () => {
  const base = { lat: 38.2661, lng: -0.6865 };

  it('detects active and cleaned nearby reports within 50 m', () => {
    const reports = [
      { id: 'open-near', status: 'open', location: { lat: 38.2662, lng: -0.6865 } },
      { id: 'clean-near', status: 'cleaned_verified', location: { lat: 38.26615, lng: -0.6865 } },
      { id: 'open-far', status: 'open', location: { lat: 38.27, lng: -0.6865 } }
    ];

    expect(calculateDistanceMeters(base.lat, base.lng, base.lat, base.lng)).toBe(0);
    expect(findNearbyActiveReports(base, reports, 50).map((e) => e.report.id)).toEqual(['open-near']);
    expect(findCleanedNearbyReports(base, reports, 50).map((e) => e.report.id)).toEqual(['clean-near']);
  });

  it('computes hotspot clusters for repeated or recurrent dump sites', () => {
    const reports = [
      { id: 'r1', status: 'open', isHazardous: false, recurrenceCount: 0, location: { lat: 38.2661, lng: -0.6865 } },
      { id: 'r2', status: 'open', isHazardous: true, recurrenceCount: 1, location: { lat: 38.2663, lng: -0.6864 } },
      { id: 'isolated', status: 'open', isHazardous: false, recurrenceCount: 0, location: { lat: 38.28, lng: -0.71 } }
    ];

    const clusters = computeHotspotClusters(reports, 100);
    expect(clusters).toHaveLength(1);
    expect(clusters[0].totalReports).toBe(2);
    expect(clusters[0].recurrences).toBe(1);
    expect(clusters[0].hasHazardous).toBe(true);
    expect(clusters[0].isHotspot).toBe(true);
  });
});
