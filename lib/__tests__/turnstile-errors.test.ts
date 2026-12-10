import { getTurnstileErrorCode, isVisitorSideTurnstileError } from '../turnstile-errors';

describe('lib/turnstile-errors', () => {
  describe('getTurnstileErrorCode', () => {
    it('returns the six-digit code Turnstile passes to its error callback', () => {
      expect(getTurnstileErrorCode('300010')).toBe('300010');
      expect(getTurnstileErrorCode(' 600010 ')).toBe('600010');
      expect(getTurnstileErrorCode(110200)).toBe('110200');
    });

    it('returns null for anything else', () => {
      expect(getTurnstileErrorCode(new Error('Could not load Turnstile script'))).toBeNull();
      expect(getTurnstileErrorCode(undefined)).toBeNull();
      expect(getTurnstileErrorCode('')).toBeNull();
      expect(getTurnstileErrorCode('Network error')).toBeNull();
      expect(getTurnstileErrorCode('30001')).toBeNull();
    });
  });

  describe('isVisitorSideTurnstileError', () => {
    it('is true when the Turnstile script was blocked or failed to load', () => {
      expect(isVisitorSideTurnstileError('Failed to load Turnstile.')).toBe(true);
      expect(isVisitorSideTurnstileError(new Error('Failed to load Turnstile.'))).toBe(true);
    });

    it('is true for generic challenge failures (300*, 600*)', () => {
      expect(isVisitorSideTurnstileError('300010')).toBe(true);
      expect(isVisitorSideTurnstileError('300030')).toBe(true);
      expect(isVisitorSideTurnstileError('600010')).toBe(true);
    });

    it('is true for clock, timeout and iframe problems on the visitor side', () => {
      expect(isVisitorSideTurnstileError('200100')).toBe(true);
      expect(isVisitorSideTurnstileError('110600')).toBe(true);
      expect(isVisitorSideTurnstileError('110620')).toBe(true);
      expect(isVisitorSideTurnstileError('200500')).toBe(true);
    });

    it('is false for configuration errors, unknown codes and real errors', () => {
      expect(isVisitorSideTurnstileError('110100')).toBe(false); // Invalid sitekey
      expect(isVisitorSideTurnstileError('110200')).toBe(false); // Domain not authorized
      expect(isVisitorSideTurnstileError('400020')).toBe(false); // Invalid sitekey
      expect(isVisitorSideTurnstileError('999999')).toBe(false);
      expect(isVisitorSideTurnstileError(new Error('Could not load Turnstile script'))).toBe(false);
      expect(isVisitorSideTurnstileError(new Error('Something else'))).toBe(false);
      expect(isVisitorSideTurnstileError(undefined)).toBe(false);
    });
  });
});
