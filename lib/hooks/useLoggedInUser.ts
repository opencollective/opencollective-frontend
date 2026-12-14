import React from 'react';

import { UserContext } from '../../components/UserProvider';

import type LoggedInUser from '../LoggedInUser';

export type UserContextProps = {
  errorLoggedInUser?: Error | string;
  loadingLoggedInUser: boolean;
  LoggedInUser: LoggedInUser | null;
  login: (token?: string) => Promise<LoggedInUser>;
  logout: (arg?: { redirect?: string; skipQueryRefetch?: boolean }) => Promise<void>;
  refetchLoggedInUser: () => Promise<unknown>;
  updateLoggedInUserFromCache: () => void;
};

const useLoggedInUser = (): UserContextProps =>
  // The provider's `errorLoggedInUser` can be null, and its `login`/`logout` can resolve to null/undefined
  // (no-provider default). The narrower type below is what callers have always relied on.
  React.useContext(UserContext) as UserContextProps;

export default useLoggedInUser;
