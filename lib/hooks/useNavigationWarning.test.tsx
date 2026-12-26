import React from 'react';
import { renderHook } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import { IgnorableError } from '../errors';

import { useNavigationWarning } from './useNavigationWarning';

const handlers: Record<string, (...args: unknown[]) => void> = {};
const mockRouter = {
  events: {
    on: jest.fn((event, handler) => (handlers[event] = handler)),
    off: jest.fn(),
    emit: jest.fn(),
  },
};

jest.mock('next/router', () => ({ useRouter: () => mockRouter }));

const wrapper = ({ children }: { children: React.ReactNode }) => <IntlProvider locale="en">{children}</IntlProvider>;

describe('useNavigationWarning', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('aborts the navigation with an ignorable error when the user cancels', () => {
    jest.spyOn(window, 'confirm').mockReturnValue(false);
    renderHook(() => useNavigationWarning({ enabled: true }), { wrapper });
    expect(() => handlers.routeChangeStart('/collective/expenses', { shallow: false })).toThrow(IgnorableError);
    expect(mockRouter.events.emit).toHaveBeenCalledWith('routeChangeError');
  });

  it('lets the navigation through when the user confirms', () => {
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    renderHook(() => useNavigationWarning({ enabled: true }), { wrapper });
    expect(() => handlers.routeChangeStart('/collective/expenses', { shallow: false })).not.toThrow();
    expect(mockRouter.events.emit).not.toHaveBeenCalled();
  });
});
