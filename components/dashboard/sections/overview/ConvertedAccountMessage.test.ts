import dayjs from '../../../../lib/dayjs';
import { ActivityType } from '@/lib/graphql/types/v2/graphql';

import { shouldDisplayConvertedAccountMessage } from './ConvertedAccountMessage';

type Activity = Parameters<typeof shouldDisplayConvertedAccountMessage>[0];

const buildActivity = (type: ActivityType, createdAt: dayjs.Dayjs, { withIndividual = true } = {}): Activity => ({
  id: 'activity-1',
  type,
  createdAt: createdAt.toISOString(),
  individual: withIndividual ? { id: 'individual-1' } : null,
});

describe('shouldDisplayConvertedAccountMessage', () => {
  it('returns false without an activity', () => {
    expect(shouldDisplayConvertedAccountMessage(undefined)).toBe(false);
  });

  describe.each([ActivityType.COLLECTIVE_CONVERTED_TO_ORGANIZATION, ActivityType.ORGANIZATION_CONVERTED_TO_COLLECTIVE])(
    'manual conversion (%s)',
    type => {
      it('shows the message right after the conversion', () => {
        expect(shouldDisplayConvertedAccountMessage(buildActivity(type, dayjs().subtract(1, 'hour')))).toBe(true);
      });

      it('shows the message up to 48 hours after the conversion', () => {
        expect(shouldDisplayConvertedAccountMessage(buildActivity(type, dayjs().subtract(47, 'hour')))).toBe(true);
      });

      it('hides the message more than 48 hours after the conversion', () => {
        expect(shouldDisplayConvertedAccountMessage(buildActivity(type, dayjs().subtract(49, 'hour')))).toBe(false);
        expect(shouldDisplayConvertedAccountMessage(buildActivity(type, dayjs().subtract(1, 'year')))).toBe(false);
      });
    },
  );

  describe('automatic conversion (no individual)', () => {
    const build = (createdAt: dayjs.Dayjs) =>
      buildActivity(ActivityType.COLLECTIVE_CONVERTED_TO_ORGANIZATION, createdAt, { withIndividual: false });

    it('shows the message up to 1 month after the conversion', () => {
      expect(shouldDisplayConvertedAccountMessage(build(dayjs().subtract(3, 'day')))).toBe(true);
      expect(shouldDisplayConvertedAccountMessage(build(dayjs().subtract(27, 'day')))).toBe(true);
    });

    it('hides the message more than 1 month after the conversion', () => {
      expect(shouldDisplayConvertedAccountMessage(build(dayjs().subtract(32, 'day')))).toBe(false);
      expect(shouldDisplayConvertedAccountMessage(build(dayjs().subtract(1, 'year')))).toBe(false);
    });
  });
});
