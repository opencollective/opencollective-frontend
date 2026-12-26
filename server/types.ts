import type { Request } from 'express';

/** Express request, with the properties added by Hyperwatch and the limiters */
export type HyperwatchRequest = Request & {
  identity?: string;
  identityOrIp?: string;
  hyperwatch?: {
    augmentedLog?: { getIn: (path: string[]) => string | undefined };
    getAugmentedLog: (options: { fast: boolean }) => Promise<{ getIn: (path: string[]) => string | undefined }>;
    getIdentity: () => Promise<string | undefined>;
    getIdentityOrIp: () => Promise<string | undefined>;
  };
};
