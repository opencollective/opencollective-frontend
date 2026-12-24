import { act, renderHook } from '@testing-library/react';

import { withRequiredProviders } from '../../../../test/providers';

import { usePayWiseBatch } from './usePayWiseBatch';

const mockToast = jest.fn();
jest.mock('../../../ui/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

const isWiseHelperLoaded = () => Boolean(require.cache[require.resolve('@transferwise/approve-api-action-helpers')]);

describe('usePayWiseBatch', () => {
  it('pays the expenses, and only loads the Wise helper at that time', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true });
    const { result } = renderHook(() => usePayWiseBatch(), {
      wrapper: ({ children }) => withRequiredProviders(children),
    });
    expect(isWiseHelperLoaded()).toBe(false);

    await act(async () => {
      expect(await result.current({ expenseIds: ['expense-1'], hostId: 'host-1' })).toBe(true);
    });
    expect(isWiseHelperLoaded()).toBe(true);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/services/transferwise/pay-batch'),
      expect.objectContaining({ method: 'POST', body: '{"expenseIds":["expense-1"],"hostId":"host-1"}' }),
    );
  });

  it('shows an error when the Wise helper cannot be loaded', async () => {
    jest.doMock('@transferwise/approve-api-action-helpers', () => {
      throw new Error('Loading failed');
    });
    const { result } = renderHook(() => usePayWiseBatch(), {
      wrapper: ({ children }) => withRequiredProviders(children),
    });

    await act(async () => {
      expect(await result.current({ expenseIds: ['expense-1'], hostId: 'host-1' })).toBe(false);
    });
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'error', title: 'Batch payment failed' }),
    );
  });
});
