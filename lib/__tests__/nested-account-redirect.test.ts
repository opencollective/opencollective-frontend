import { getNestedAccountRedirectPath, parseNestedAccountPath } from '../nested-account-redirect';

describe('lib/nested-account-redirect', () => {
  describe('parseNestedAccountPath', () => {
    it('parses project, event and embed paths', () => {
      expect(parseNestedAccountPath('/opensource/projects/stf')).toEqual({
        prefix: '',
        parentSlug: 'opensource',
        collectiveType: 'projects',
        slug: 'stf',
        rest: '',
      });
      expect(parseNestedAccountPath('/babel/events/meetup/transactions')).toMatchObject({
        parentSlug: 'babel',
        slug: 'meetup',
        rest: '/transactions',
      });
      expect(parseNestedAccountPath('/embed/babel/projects/docs/donate')).toMatchObject({
        prefix: '/embed',
        parentSlug: 'babel',
        slug: 'docs',
        rest: '/donate',
      });
    });

    it('ignores non-nested and creation paths', () => {
      expect(parseNestedAccountPath('/babel')).toBeNull();
      expect(parseNestedAccountPath('/babel/transactions')).toBeNull();
      expect(parseNestedAccountPath('/babel/projects')).toBeNull();
      expect(parseNestedAccountPath('/babel/projects/new')).toBeNull();
      expect(parseNestedAccountPath('/babel/events/create')).toBeNull();
    });
  });

  describe('getNestedAccountRedirectPath', () => {
    const path = parseNestedAccountPath('/opensource/projects/stf/transactions');

    it('does not redirect when the parent matches', () => {
      const account = { slug: 'stf', type: 'PROJECT', parent: { slug: 'opensource' } };
      expect(getNestedAccountRedirectPath(path, account)).toBeNull();
      expect(getNestedAccountRedirectPath(parseNestedAccountPath('/OpenSource/projects/stf'), account)).toBeNull();
    });

    it('does not redirect when the account is not found', () => {
      expect(getNestedAccountRedirectPath(path, null)).toBeNull();
    });

    it('redirects to the real parent', () => {
      const account = { slug: 'stf', type: 'PROJECT', parent: { slug: 'stf-org' } };
      expect(getNestedAccountRedirectPath(path, account)).toBe('/stf-org/projects/stf/transactions');
    });

    it('uses the right path segment for the account type', () => {
      const account = { slug: 'stf', type: 'EVENT', parent: { slug: 'stf-org' } };
      expect(getNestedAccountRedirectPath(path, account)).toBe('/stf-org/events/stf/transactions');
    });

    it('redirects non-nested accounts to their top-level URL', () => {
      const account = { slug: 'stf', type: 'COLLECTIVE', parent: null };
      expect(getNestedAccountRedirectPath(path, account)).toBe('/stf/transactions');
    });

    it('keeps the embed prefix', () => {
      const embedPath = parseNestedAccountPath('/embed/opensource/projects/stf/donate');
      const account = { slug: 'stf', type: 'PROJECT', parent: { slug: 'stf-org' } };
      expect(getNestedAccountRedirectPath(embedPath, account)).toBe('/embed/stf-org/projects/stf/donate');
    });
  });
});
