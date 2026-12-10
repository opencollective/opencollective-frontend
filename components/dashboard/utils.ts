import { compact, omit } from 'lodash-es';
import type { NextRouter } from 'next/router';

type Subpath = string | number | null | undefined;

const getRoutingOptions = (router: NextRouter, subpath: Subpath) => ({
  pathname: compact([router.pathname, router.query.slug, router.query.section, subpath]).join('/'),
  query: omit(router.query, ['slug', 'section', 'subpath']),
});

export const makePushSubpath = (router: NextRouter) => (subpath: Subpath) =>
  router.push(getRoutingOptions(router, subpath), undefined, {
    shallow: true,
    scroll: true,
  });

export const makeReplaceSubpath = (router: NextRouter) => (subpath: Subpath) => {
  router.replace(getRoutingOptions(router, subpath), undefined, {
    shallow: true,
    scroll: true,
  });
};
