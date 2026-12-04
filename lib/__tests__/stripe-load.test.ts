import { getStripe, isStripeLoadError, loadStripeJs, StripeLoadError } from '../stripe';
import { loadScriptAsync } from '../utils';

jest.mock('../utils', () => ({ loadScriptAsync: jest.fn() }));

const mockLoadScriptAsync = loadScriptAsync as jest.Mock;

describe('loadStripeJs', () => {
  beforeEach(() => {
    mockLoadScriptAsync.mockReset();
    delete window.Stripe;
  });

  it('throws a StripeLoadError when the script cannot be loaded, and retries on the next call', async () => {
    mockLoadScriptAsync.mockRejectedValueOnce(new Error('Failed to load https://js.stripe.com/dahlia/stripe.js'));
    const error = await loadStripeJs().catch(e => e);
    expect(error).toBeInstanceOf(StripeLoadError);
    expect(isStripeLoadError(error)).toBe(true);
    expect(error.cause.message).toContain('Failed to load');

    mockLoadScriptAsync.mockResolvedValueOnce(undefined);
    await expect(loadStripeJs()).resolves.toBeUndefined();
    expect(mockLoadScriptAsync).toHaveBeenCalledTimes(2);
  });

  it('does not load the script again once Stripe is available', async () => {
    window.Stripe = jest.fn() as unknown as typeof window.Stripe;
    await loadStripeJs();
    expect(mockLoadScriptAsync).not.toHaveBeenCalled();
  });

  it('makes getStripe reject with a StripeLoadError', async () => {
    mockLoadScriptAsync.mockRejectedValueOnce(new Error('Failed to load'));
    await expect(getStripe('pk_test_123')).rejects.toBeInstanceOf(StripeLoadError);
  });
});

describe('isStripeLoadError', () => {
  it('only matches Stripe load errors', () => {
    expect(isStripeLoadError(new Error('Failed to load'))).toBe(false);
    expect(isStripeLoadError(null)).toBe(false);
    expect(isStripeLoadError(undefined)).toBe(false);
  });
});
