import React from 'react';
import type { IntlShape } from 'react-intl';

const SSRIntlContext = React.createContext<{ intl: IntlShape } | null>(null);

export function SSRIntlProvider({ children, intl }: { children: React.ReactNode; intl: IntlShape }) {
  return <SSRIntlContext.Provider value={{ intl }}>{children}</SSRIntlContext.Provider>;
}

export function useSSRIntlContext() {
  return React.useContext(SSRIntlContext);
}
