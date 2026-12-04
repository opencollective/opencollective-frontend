import { CollectiveCategory, OPENSOURCE_COLLECTIVE_ID } from '../../lib/constants/collectives';

import { getCollectiveMainTag, shouldIndexAccountOnSearchEngines } from '../collective';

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
