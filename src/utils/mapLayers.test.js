import { describe, it, expect } from 'vitest';
import { DEFAULT_MAP_LAYER, MAP_LAYERS, formatGpsAccuracy, nudgeCoordinates, spreadOverlappingCoordinates } from './mapLayers.js';

describe('mapLayers', () => {
  it('defaults to IGN PNOA orthophoto and formats accuracy / nudges accurately', () => {
    expect(DEFAULT_MAP_LAYER).toBe('pnoa');
    expect(MAP_LAYERS.pnoa.maxZoom).toBe(22);
    expect(formatGpsAccuracy(0.45)).toBe('45 cm');
    expect(formatGpsAccuracy(3.2)).toBe('3.2 m');

    const next = nudgeCoordinates(38.2661, -0.6865, 'N', 1);
    expect(next.lat).toBeGreaterThan(38.2661);
  });

  it('spreads overlapping markers cleanly', () => {
    const items = [
      { id: 'a', location: { lat: 38.2661, lng: -0.6865 } },
      { id: 'b', location: { lat: 38.2661, lng: -0.6865 } }
    ];
    const spread = spreadOverlappingCoordinates(items, (i) => i.location);
    expect(spread).toHaveLength(2);
    expect(spread[0].isSpread).toBe(true);
    expect(spread[0].lat !== spread[1].lat || spread[0].lng !== spread[1].lng).toBe(true);
  });
});
