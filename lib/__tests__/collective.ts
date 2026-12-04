import { CollectiveCategory, OPENSOURCE_COLLECTIVE_ID } from '../../lib/constants/collectives';

import { getCollectiveMainTag, stripPlatformUrlFromSlug } from '../collective';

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
