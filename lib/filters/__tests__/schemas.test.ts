import { DEFAULT_MAX_LIMIT, limit, limitWithMax } from '../schemas';

describe('lib/filters/schemas', () => {
  describe('limit', () => {
    it('parses limits from the URL', () => {
      expect(limit.parse(undefined)).toBe(20);
      expect(limit.parse('50')).toBe(50);
    });

    it('caps the limit to the maximum accepted by the API', () => {
      expect(limit.parse('944869441')).toBe(DEFAULT_MAX_LIMIT);
      expect(limitWithMax(10_000).parse('15000')).toBe(10_000);
      expect(limitWithMax(10_000).parse('5000')).toBe(5000);
    });

    it('can still be given another default', () => {
      expect(limit.default(10).parse(undefined)).toBe(10);
    });
  });
});
