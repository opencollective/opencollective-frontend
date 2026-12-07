import { getValidTimeZone } from '../date-utils';

describe('lib/date-utils', () => {
  describe('getValidTimeZone', () => {
    it('returns valid IANA time zones as is', () => {
      expect(getValidTimeZone('UTC')).toBe('UTC');
      expect(getValidTimeZone('America/Los_Angeles')).toBe('America/Los_Angeles');
      expect(getValidTimeZone('Europe/Paris')).toBe('Europe/Paris');
    });

    it('returns undefined for invalid or empty time zones', () => {
      expect(getValidTimeZone('America/San_Francisco')).toBeUndefined();
      expect(getValidTimeZone('Not a timezone')).toBeUndefined();
      expect(getValidTimeZone('')).toBeUndefined();
      expect(getValidTimeZone(null)).toBeUndefined();
      expect(getValidTimeZone(undefined)).toBeUndefined();
    });
  });
});
