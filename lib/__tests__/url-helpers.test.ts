import {
  addParentToURLIfMissing,
  getCollectivePageRoute,
  getContributionFlowAccountSlug,
  getDashboardMeRedirect,
  getProfileCompletionRoute,
  getWrongParentRedirect,
  isNestedUnderWrongParent,
  isRelativeHref,
  isTrustedRedirectURL,
} from '../url-helpers';

const unsafeRelativeHrefs = [
  ...Array.from({ length: 32 }, (_, code) => `${String.fromCharCode(code)}//evil.com`),
  ...Array.from({ length: 32 }, (_, code) => `/${String.fromCharCode(code)}/evil.com`),
  '\u007f//evil.com',
  '/\u007f/evil.com',
  '/\\evil.com',
  '\\evil.com',
  '//evil.com',
];

describe('isTrustedRedirectHost', () => {
  it('returns true for valid domains', () => {
    expect(isTrustedRedirectURL(new URL('https://octobox.io'))).toBe(true);
    expect(isTrustedRedirectURL(new URL('https://opencollective.com'))).toBe(true);
    expect(isTrustedRedirectURL(new URL('https://docs.opencollective.com'))).toBe(true);
    expect(isTrustedRedirectURL(new URL('https://documentation.opencollective.com'))).toBe(true);
    expect(isTrustedRedirectURL(new URL('https://www.oscollective.org'))).toBe(true);
    expect(isTrustedRedirectURL(new URL('https://gatherfor.org'))).toBe(true);
  });

  it('returns false for invalid domains', () => {
    expect(isTrustedRedirectURL(new URL('https://wowoctobox.io'))).toBe(false);
    expect(isTrustedRedirectURL(new URL('https://opencollectivez.com'))).toBe(false);
    expect(isTrustedRedirectURL(new URL('https://malicious-opencollective.com'))).toBe(false);
    // Removed after the domain changed hands
    expect(isTrustedRedirectURL(new URL('https://compassionate-revolution.net'))).toBe(false);
  });
});

describe('isRelativeHref', () => {
  it('returns true for relative URLs', () => {
    expect(isRelativeHref('/foo')).toBe(true);
    expect(isRelativeHref('/foo/bar')).toBe(true);
    expect(isRelativeHref('/foo/bar?baz=1')).toBe(true);
    expect(isRelativeHref('/foo/bar#baz')).toBe(true);
  });

  it('returns false for absolute URLs and paths without a leading slash', () => {
    expect(isRelativeHref('https://octobox.io')).toBe(false);
    expect(isRelativeHref('http://octobox.io')).toBe(false);
    expect(isRelativeHref('//octobox.io')).toBe(false);
    expect(isRelativeHref('foo')).toBe(false);
    expect(isRelativeHref('foo/bar')).toBe(false);
    expect(isRelativeHref('./foo/bar')).toBe(false);
    expect(isRelativeHref('../foo/bar')).toBe(false);
  });

  it.each(unsafeRelativeHrefs)('returns false for unsafe URL %j', href => {
    expect(isRelativeHref(href)).toBe(false);
  });
});

describe('getCollectivePageRoute', () => {
  it('returns no route for a vendor without a public profile', () => {
    const vendorWithoutPublicProfile = { type: 'VENDOR', slug: 'acme', hasPublicProfile: false };
    expect(getCollectivePageRoute(vendorWithoutPublicProfile)).toBe('');
  });

  it('returns a route for a vendor with a public profile', () => {
    const vendorWithPublicProfile = { type: 'VENDOR', slug: 'acme', hasPublicProfile: true };
    expect(getCollectivePageRoute(vendorWithPublicProfile)).toBe('/acme');
  });

  it('defaults a vendor to hidden (no route) when public-profile fields are missing', () => {
    expect(getCollectivePageRoute({ type: 'VENDOR', slug: 'acme' })).toBe('');
  });

  it('returns a route for a vendor whose PUBLIC_PROFILE feature is ACTIVE (fallback)', () => {
    const vendorWithActiveFeature = { type: 'VENDOR', slug: 'acme', features: { PUBLIC_PROFILE: 'ACTIVE' } };
    expect(getCollectivePageRoute(vendorWithActiveFeature)).toBe('/acme');
  });

  it('returns no route for a vendor whose PUBLIC_PROFILE feature is not active (fallback)', () => {
    const vendorWithDisabledFeature = { type: 'VENDOR', slug: 'acme', features: { PUBLIC_PROFILE: 'DISABLED' } };
    expect(getCollectivePageRoute(vendorWithDisabledFeature)).toBe('');
  });

  it('returns no route for a private standard account', () => {
    const privateAccount = { type: 'ORGANIZATION', slug: 'acme', isPrivate: true };
    expect(getCollectivePageRoute(privateAccount)).toBe('');
  });

  it('returns a route for a standard account with a public profile', () => {
    const standardAccountWithPublicProfile = { type: 'ORGANIZATION', slug: 'acme', hasPublicProfile: true };
    expect(getCollectivePageRoute(standardAccountWithPublicProfile)).toBe('/acme');
  });
});

describe('isNestedUnderWrongParent', () => {
  const project = { slug: 'docs', type: 'PROJECT', parent: { slug: 'babel' } };

  it('accepts URLs without a parent or with the right parent', () => {
    expect(isNestedUnderWrongParent({ collectiveSlug: 'docs' }, project)).toBe(false);
    expect(isNestedUnderWrongParent({ parentCollectiveSlug: 'babel', collectiveType: 'projects' }, project)).toBe(
      false,
    );
    expect(isNestedUnderWrongParent({ parentCollectiveSlug: 'Babel', collectiveType: 'projects' }, project)).toBe(
      false,
    );
  });

  it('rejects a wrong parent', () => {
    expect(isNestedUnderWrongParent({ parentCollectiveSlug: 'opensource', collectiveType: 'projects' }, project)).toBe(
      true,
    );
    const event = { slug: 'meetup', type: 'EVENT', parentCollective: { slug: 'babel' } };
    expect(isNestedUnderWrongParent({ parentCollectiveSlug: 'opensource' }, event)).toBe(true);
  });

  it('rejects a wrong events/projects segment', () => {
    expect(isNestedUnderWrongParent({ parentCollectiveSlug: 'babel', collectiveType: 'events' }, project)).toBe(true);
  });

  it('rejects accounts that are not events or projects', () => {
    const organization = { slug: 'stf', type: 'ORGANIZATION' };
    expect(
      isNestedUnderWrongParent({ parentCollectiveSlug: 'opensource', collectiveType: 'projects' }, organization),
    ).toBe(true);
  });

  it('handles repeated query params', () => {
    expect(
      isNestedUnderWrongParent({ parentCollectiveSlug: ['babel', 'x'], collectiveType: 'projects' }, project),
    ).toBe(false);
    expect(
      isNestedUnderWrongParent({ parentCollectiveSlug: ['x', 'babel'], collectiveType: ['projects'] }, project),
    ).toBe(true);
  });

  it('checks the legacy `/:collectiveSlug/:verb(events|projects)/:eventSlug` routes', () => {
    const event = { slug: 'meetup', type: 'EVENT', parentCollective: { slug: 'babel' } };
    expect(isNestedUnderWrongParent({ collectiveSlug: 'babel', verb: 'events', eventSlug: 'meetup' }, event)).toBe(
      false,
    );
    expect(isNestedUnderWrongParent({ collectiveSlug: 'x', verb: 'events', eventSlug: 'meetup' }, event)).toBe(true);
    expect(isNestedUnderWrongParent({ collectiveSlug: 'babel', verb: 'projects', eventSlug: 'meetup' }, event)).toBe(
      true,
    );
    expect(isNestedUnderWrongParent({ collectiveSlug: 'x', verb: 'donate', eventSlug: 'meetup' }, event)).toBe(false);
  });

  it('does not decide without the account or its parent', () => {
    expect(isNestedUnderWrongParent({ parentCollectiveSlug: 'opensource' }, null)).toBe(false);
    expect(isNestedUnderWrongParent({ parentCollectiveSlug: 'opensource' }, { slug: 'docs', type: 'PROJECT' })).toBe(
      false,
    );
  });
});

describe('addParentToURLIfMissing', () => {
  const project = { slug: 'docs', type: 'PROJECT', parent: { slug: 'babel' } };
  const mockRouter = (query: Record<string, string>, asPath: string) => ({
    query,
    asPath,
    push: jest.fn(),
    replace: jest.fn(),
  });

  it('replaces a wrong parent, keeping the whole query string', () => {
    const router = mockRouter(
      { parentCollectiveSlug: 'opensource', collectiveType: 'projects', collectiveSlug: 'docs', searchTerm: 'why?' },
      '/opensource/projects/docs/expenses?searchTerm=why?&status=APPROVED',
    );
    addParentToURLIfMissing(router, project, '/expenses');
    expect(router.replace).toHaveBeenCalledWith(
      '/babel/projects/docs/expenses?searchTerm=why%3F&status=APPROVED',
      undefined,
      {
        shallow: false,
      },
    );
    expect(router.push).not.toHaveBeenCalled();
  });

  it('keeps the hash out of the query string', () => {
    const router = mockRouter(
      { parentCollectiveSlug: 'opensource', collectiveType: 'projects', collectiveSlug: 'docs' },
      '/opensource/projects/docs/expenses?status=APPROVED#history',
    );
    addParentToURLIfMissing(router, project, '/expenses');
    expect(router.replace).toHaveBeenCalledWith('/babel/projects/docs/expenses?status=APPROVED#history', undefined, {
      shallow: false,
    });
  });

  it('keeps the hash with explicit query params', () => {
    const router = mockRouter(
      { collectiveSlug: 'x', verb: 'events', eventSlug: 'docs', tierId: '12' },
      '/x/events/docs/order/12#top',
    );
    addParentToURLIfMissing(router, project, '/contribute/tier-12/checkout', { foo: 'bar' });
    expect(router.replace).toHaveBeenCalledWith(
      {
        pathname: '/babel/projects/docs/contribute/tier-12/checkout',
        query: { foo: 'bar' },
        hash: '#top',
      },
      undefined,
      { shallow: false },
    );
  });

  it('does not duplicate a hash that is also in the sub-path', () => {
    const router = mockRouter(
      { parentCollectiveSlug: 'opensource', collectiveType: 'projects', collectiveSlug: 'docs' },
      '/embed/opensource/projects/docs/donate?a=1#top',
    );
    addParentToURLIfMissing(router, project, '/donate#top', undefined, { prefix: '/embed' });
    expect(router.replace).toHaveBeenCalledWith('/embed/babel/projects/docs/donate?a=1#top', undefined, {
      shallow: false,
    });
  });

  it('sends non-nested accounts to their top-level URL', () => {
    const router = mockRouter(
      { parentCollectiveSlug: 'opensource', collectiveType: 'projects', collectiveSlug: 'stf' },
      '/opensource/projects/stf/transactions',
    );
    addParentToURLIfMissing(router, { slug: 'stf', type: 'ORGANIZATION' }, '/transactions');
    expect(router.replace).toHaveBeenCalledWith('/stf/transactions', undefined, { shallow: false });
  });

  it('drops a `parentCollectiveSlug` query param so the redirect cannot loop', () => {
    const router = mockRouter(
      { collectiveSlug: 'stf', parentCollectiveSlug: 'x' },
      '/stf/transactions?parentCollectiveSlug=x',
    );
    addParentToURLIfMissing(router, { slug: 'stf', type: 'ORGANIZATION' }, '/transactions');
    expect(router.replace).toHaveBeenCalledWith('/stf/transactions', undefined, { shallow: false });
  });

  it('adds a missing parent with a shallow replace, without leaking route params', () => {
    const router = mockRouter({ collectiveSlug: 'docs', OrderId: '5' }, '/docs/contributions/5?foo=bar');
    addParentToURLIfMissing(router, project, '/contributions/5');
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/babel/projects/docs/contributions/5?foo=bar', undefined, {
      shallow: true,
    });
  });

  it('does nothing for correct URLs or accounts without a public route', () => {
    const router = mockRouter(
      { parentCollectiveSlug: 'babel', collectiveType: 'projects', collectiveSlug: 'docs' },
      '/babel/projects/docs/transactions',
    );
    addParentToURLIfMissing(router, project, '/transactions');
    const hiddenRouter = mockRouter({ collectiveSlug: 'docs' }, '/docs/contact');
    addParentToURLIfMissing(hiddenRouter, { ...project, isPrivate: true }, '/contact');
    [router, hiddenRouter].forEach(r => {
      expect(r.push).not.toHaveBeenCalled();
      expect(r.replace).not.toHaveBeenCalled();
    });
  });
});

describe('getWrongParentRedirect', () => {
  const project = { slug: 'docs', type: 'PROJECT', parent: { slug: 'babel' } };

  it('redirects to the right parent, keeping only the actual query string', () => {
    const query = {
      parentCollectiveSlug: 'opensource',
      collectiveType: 'projects',
      collectiveSlug: 'docs',
      ExpenseId: '42',
      status: ['APPROVED', 'PAID'],
      searchTerm: 'why?',
    };
    expect(getWrongParentRedirect(query, project, '/expenses/42', ['ExpenseId'])).toEqual({
      destination: '/babel/projects/docs/expenses/42?status=APPROVED&status=PAID&searchTerm=why%3F',
      permanent: false,
    });
  });

  it('sends non-nested accounts to their top-level URL', () => {
    const query = { parentCollectiveSlug: 'opensource', collectiveType: 'projects', slug: 'stf' };
    expect(getWrongParentRedirect(query, { slug: 'stf', type: 'ORGANIZATION' }, '', ['slug'])).toEqual({
      destination: '/stf',
      permanent: false,
    });
  });

  it('does not redirect correct URLs or accounts without a public route', () => {
    const query = { parentCollectiveSlug: 'babel', collectiveType: 'projects', collectiveSlug: 'docs' };
    expect(getWrongParentRedirect(query, project, '/transactions')).toBeNull();
    const wrongQuery = { ...query, parentCollectiveSlug: 'x' };
    expect(getWrongParentRedirect(wrongQuery, { ...project, isPrivate: true }, '/transactions')).toBeNull();
  });
});

describe('getProfileCompletionRoute', () => {
  it('preserves a relative path, query, and hash', () => {
    expect(getProfileCompletionRoute('/collective/donate?foo=bar#details')).toBe(
      '/signup/profile?next=%2Fcollective%2Fdonate%3Ffoo%3Dbar%23details',
    );
  });

  it('does not preserve an unsafe redirect', () => {
    expect(getProfileCompletionRoute('https://example.com')).toBe('/signup/profile');
  });

  it.each(unsafeRelativeHrefs)('does not preserve unsafe URL %j', href => {
    expect(getProfileCompletionRoute(href)).toBe('/signup/profile');
  });
});

describe('getDashboardMeRedirect', () => {
  it('replaces `me` with the user slug and keeps the section, subpath and query', () => {
    expect(
      getDashboardMeRedirect('/dashboard/me/outgoing-contributions?status=ACTIVE&status=ERROR&type=RECURRING', 'jane'),
    ).toBe('/dashboard/jane/outgoing-contributions?status=ACTIVE&status=ERROR&type=RECURRING');
    expect(getDashboardMeRedirect('/dashboard/me/expenses/123', 'jane')).toBe('/dashboard/jane/expenses/123');
    expect(getDashboardMeRedirect('/dashboard/me', 'jane')).toBe('/dashboard/jane');
    expect(getDashboardMeRedirect('/dashboard/me?foo=bar', 'jane')).toBe('/dashboard/jane?foo=bar');
  });

  it('handles the /workspace alias', () => {
    expect(getDashboardMeRedirect('/workspace/me/outgoing-contributions?status=ACTIVE', 'jane')).toBe(
      '/dashboard/jane/outgoing-contributions?status=ACTIVE',
    );
  });

  it('falls back to the user dashboard for an unexpected path, never to the same URL', () => {
    expect(getDashboardMeRedirect('/dashboard/meow/expenses', 'jane')).toBe('/dashboard/jane');
    expect(getDashboardMeRedirect('/other/me', 'jane')).toBe('/dashboard/jane');
  });
});

describe('getContributionFlowAccountSlug', () => {
  it('uses the account of the path on the contribution routes', () => {
    expect(getContributionFlowAccountSlug({ collectiveSlug: 'babel', verb: 'donate' }, '/babel/donate')).toBe('babel');
    expect(
      getContributionFlowAccountSlug(
        { collectiveSlug: 'babel', verb: 'donate', eventSlug: 'other' },
        '/babel/donate?eventSlug=other',
      ),
    ).toBe('babel');
    expect(
      getContributionFlowAccountSlug(
        { collectiveSlug: 'babel', verb: 'contribute', tierId: '12', eventSlug: 'other' },
        '/babel/contribute/support-12/checkout?eventSlug=other',
      ),
    ).toBe('babel');
  });

  it('uses the account of the path on routes with `events` but no `eventSlug` param', () => {
    // `/:collectiveSlug/:verb(...|events)/tier/:tierId-:tierSlug?`
    expect(
      getContributionFlowAccountSlug(
        { collectiveSlug: 'babel', verb: 'events', tierId: '12', eventSlug: 'other' },
        '/babel/events/tier/12-support?eventSlug=other',
      ),
    ).toBe('babel');
    // `/embed/:collectiveSlug/contribute/:tierSlug?-:tierId`: no `verb` route param either
    expect(
      getContributionFlowAccountSlug(
        { collectiveSlug: 'babel', tierId: '12', verb: 'events', eventSlug: 'other' },
        '/embed/babel/contribute/support-12?verb=events&eventSlug=other',
      ),
    ).toBe('babel');
  });

  it('ignores `eventSlug` without the path of the page', () => {
    expect(getContributionFlowAccountSlug({ collectiveSlug: 'babel', verb: 'events', eventSlug: 'meetup' })).toBe(
      'babel',
    );
  });

  it('uses the event or project of the legacy `/:collectiveSlug/:verb(events|projects)/:eventSlug/order` route', () => {
    expect(
      getContributionFlowAccountSlug(
        { collectiveSlug: 'babel', verb: 'events', eventSlug: 'meetup', tierId: '12' },
        '/babel/events/meetup/order/12',
      ),
    ).toBe('meetup');
    expect(
      getContributionFlowAccountSlug(
        { collectiveSlug: 'babel', verb: 'projects', eventSlug: 'docs', tierId: '12', step: 'payment' },
        '/babel/projects/docs/order/12/payment?amount=10',
      ),
    ).toBe('docs');
    expect(
      getContributionFlowAccountSlug(
        { collectiveSlug: 'babel', verb: 'Events', eventSlug: 'Meetup', tierId: '12' },
        '/babel/Events/Meetup/order/12',
      ),
    ).toBe('Meetup');
  });

  it('uses the first value of a repeated param', () => {
    expect(
      getContributionFlowAccountSlug({ collectiveSlug: ['babel', 'other'], verb: 'donate' }, '/babel/donate'),
    ).toBe('babel');
  });

  it('sends an account that is not an event of the path account to its own page', () => {
    // `/:collectiveSlug/:verb(events)/tier/:tierId` has no `eventSlug` route param
    const query = { collectiveSlug: 'babel', verb: 'events', eventSlug: 'other', tierId: '12' };
    const router = { query, asPath: '/babel/events/tier/12?eventSlug=other', push: jest.fn(), replace: jest.fn() };
    addParentToURLIfMissing(router, { slug: 'other', type: 'COLLECTIVE' }, '/donate');
    expect(router.replace).toHaveBeenCalled();
    expect(router.replace.mock.calls[0][0]).toMatch(/^\/other\/donate/);
  });
});
