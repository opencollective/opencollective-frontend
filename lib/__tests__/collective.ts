import { CollectiveCategory, OPENSOURCE_COLLECTIVE_ID } from '../../lib/constants/collectives';

import {
  expenseSubmissionAllowed,
  getCollectiveMainTag,
  shouldIndexAccountOnSearchEngines,
  stripPlatformUrlFromSlug,
} from '../collective';

const UNKNOWN_HOST_ID = 42;

describe('getCollectiveMainTag', () => {
  it('defaults to COLLECTIVE if no known tags or host', () => {
    expect(getCollectiveMainTag()).toBe(CollectiveCategory.COLLECTIVE);
    expect(getCollectiveMainTag(null, [])).toBe(CollectiveCategory.COLLECTIVE);
    expect(getCollectiveMainTag(UNKNOWN_HOST_ID, [])).toBe(CollectiveCategory.COLLECTIVE);
    expect(getCollectiveMainTag(UNKNOWN_HOST_ID, ['strangely-tagged'])).toBe(CollectiveCategory.COLLECTIVE);
  });

  it('returns OPEN_SOURCE for Open Source collective 501c3', () => {
    expect(getCollectiveMainTag(OPENSOURCE_COLLECTIVE_ID)).toBe(CollectiveCategory.OPEN_SOURCE);
  });

  it('gets the category based on tags', () => {
    expect(getCollectiveMainTag(UNKNOWN_HOST_ID, ['cat', 'food', 'open source'])).toBe(CollectiveCategory.OPEN_SOURCE);
    expect(getCollectiveMainTag(UNKNOWN_HOST_ID, ['cat', 'Meetup'])).toBe(CollectiveCategory.MEETUP);
  });
});

describe('shouldIndexAccountOnSearchEngines', () => {
  it('returns false when the account is not loaded', () => {
    expect(shouldIndexAccountOnSearchEngines(undefined)).toBe(false);
    expect(shouldIndexAccountOnSearchEngines(null)).toBe(false);
  });

  it('only indexes active collectives', () => {
    expect(shouldIndexAccountOnSearchEngines({ type: 'COLLECTIVE', isActive: true })).toBe(true);
    expect(shouldIndexAccountOnSearchEngines({ type: 'COLLECTIVE', isActive: false })).toBe(false);
  });

  it('never indexes individuals that are not hosts', () => {
    expect(shouldIndexAccountOnSearchEngines({ type: 'INDIVIDUAL', isHost: false })).toBe(false);
  });
});

describe('stripPlatformUrlFromSlug', () => {
  it('removes a typed or pasted opencollective.com prefix', () => {
    expect(stripPlatformUrlFromSlug('opencollective.com/')).toBe('');
    expect(stripPlatformUrlFromSlug('opencollective.com/my-collective')).toBe('my-collective');
    expect(stripPlatformUrlFromSlug('https://opencollective.com/my-collective')).toBe('my-collective');
    expect(stripPlatformUrlFromSlug('http://www.OpenCollective.com/my-collective')).toBe('my-collective');
  });

  it('leaves other values untouched', () => {
    expect(stripPlatformUrlFromSlug('my-collective')).toBe('my-collective');
    expect(stripPlatformUrlFromSlug('my-opencollective.com')).toBe('my-opencollective.com');
    expect(stripPlatformUrlFromSlug('opencollective.com')).toBe('opencollective.com');
    expect(stripPlatformUrlFromSlug('opencollective.community')).toBe('opencollective.community');
    expect(stripPlatformUrlFromSlug('')).toBe('');
  });
});

describe('expenseSubmissionAllowed', () => {
  const publicCollective = { slug: 'public', settings: {} };
  const membersOnlyCollective = { slug: 'members-only', settings: { disablePublicExpenseSubmission: true } };
  const makeUser = ({ isRoot = false, isAdmin = false, memberOf = [] as string[] } = {}) => ({
    isRoot,
    isAdminOfCollectiveOrHost: () => isAdmin,
    memberOf: memberOf.map(slug => ({ collective: { slug } })),
  });

  it('allows everyone when public expense submission is enabled', () => {
    expect(expenseSubmissionAllowed(publicCollective, null)).toBe(true);
    expect(expenseSubmissionAllowed(publicCollective, makeUser())).toBe(true);
  });

  it('lets logged-out visitors through so that they can sign in first', () => {
    expect(expenseSubmissionAllowed(membersOnlyCollective, null)).toBe(true);
    expect(expenseSubmissionAllowed(membersOnlyCollective, undefined)).toBe(true);
  });

  it('only allows members, admins and root users once logged in', () => {
    expect(expenseSubmissionAllowed(membersOnlyCollective, makeUser())).toBe(false);
    expect(expenseSubmissionAllowed(membersOnlyCollective, makeUser({ memberOf: ['other'] }))).toBe(false);
    expect(expenseSubmissionAllowed(membersOnlyCollective, makeUser({ memberOf: ['members-only'] }))).toBe(true);
    expect(expenseSubmissionAllowed(membersOnlyCollective, makeUser({ isAdmin: true }))).toBe(true);
    expect(expenseSubmissionAllowed(membersOnlyCollective, makeUser({ isRoot: true }))).toBe(true);
  });
});
