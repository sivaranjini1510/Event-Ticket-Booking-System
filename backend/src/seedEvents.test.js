import { describe, expect, it } from 'vitest';
import { createSeedEvents } from './scripts/seedEventsData.js';

describe('Indian sample events', () => {
  it('covers all categories and includes the requested special cases', () => {
    const now = new Date('2026-12-12T00:00:00.000Z');
    const events = createSeedEvents(now);

    expect(events.length).toBeGreaterThanOrEqual(20);
    expect(new Set(events.map((event) => event.category))).toHaveProperty('size', 7);
    expect(events.some((event) => event.seatsAvailable === 0)).toBe(true);
    expect(events.some((event) => event.startDateTime < now)).toBe(true);
    expect(events.some((event) => event.category === 'ONLINE_HYBRID')).toBe(true);
    expect(events.some((event) => event.category === 'MOVIES' && event.categoryDetails.format === 'IMAX')).toBe(true);
    expect(events.some((event) => ['NIGHTLIFE_CELEBRATION', 'WORKSHOP_CLASS', 'CONFERENCE_SUMMIT'].includes(event.category))).toBe(false);
    expect(events.some((event) => event.categoryDetails.isMultiDay && event.endDateTime >= event.startDateTime)).toBe(true);
  });
});
