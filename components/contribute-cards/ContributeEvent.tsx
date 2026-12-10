import React from 'react';
import { Calendar } from '@styled-icons/feather/Calendar';
import { Clock } from '@styled-icons/feather/Clock';
import { truncate } from 'lodash-es';
import { FormattedDate, FormattedMessage } from 'react-intl';

import { ContributionTypes } from '../../lib/constants/contribution-types';
import DayJs from '../../lib/dayjs';
import { isPastEvent } from '../../lib/events';
import { getCollectivePageRoute } from '../../lib/url-helpers';

import Container from '../Container';
import { Box } from '../Grid';
import Link from '../Link';
import StyledLink from '../StyledLink';
import { Span } from '../Text';

import type { CardContributors, ContributeCardOverrides } from './Contribute';
import Contribute from './Contribute';

type ContributeEventProps = ContributeCardOverrides & {
  collective: NonNullable<Parameters<typeof getCollectivePageRoute>[0]>;
  event: {
    slug: string;
    name: string;
    description?: string;
    startsAt?: string;
    endsAt?: string;
    backgroundImageUrl?: string;
    contributors?: CardContributors;
    stats: { backers?: { all?: number } };
  };
};

const ContributeEvent = ({ collective, event, ...props }: ContributeEventProps) => {
  const { startsAt, endsAt } = event;
  const description = truncate(event.description, { length: 100 });
  const isTruncated = description && description.length < (event.description?.length ?? 0);
  const isPassed = isPastEvent(event);
  const takesMultipleDays = startsAt && endsAt && !DayJs(startsAt).isSame(endsAt, 'day');
  const showYearOnStartDate = !endsAt || !takesMultipleDays ? 'numeric' : undefined; // only if there's no end date

  return (
    <Contribute
      route={`${getCollectivePageRoute(collective)}/events/${event.slug}`}
      type={isPassed ? ContributionTypes.EVENT_PASSED : ContributionTypes.EVENT_PARTICIPATE}
      contributors={event.contributors}
      stats={event.stats.backers}
      image={event.backgroundImageUrl}
      title={
        <StyledLink as={Link} color="black.800" href={`/${collective.slug}/events/${event.slug}`}>
          {event.name}
        </StyledLink>
      }
      {...props}
    >
      {(startsAt || endsAt) && (
        <Box mb={3}>
          <Container display="flex" alignItems="center" fontSize="12px">
            <Calendar size="1.3em" color="#4E5052" />
            <Span ml={2} color="black.700">
              {startsAt && (
                <time suppressHydrationWarning dateTime={startsAt}>
                  <FormattedDate value={startsAt} month="short" day="numeric" year={showYearOnStartDate} />
                </time>
              )}
              {takesMultipleDays && ' → '}
              {(takesMultipleDays || (!startsAt && endsAt)) && (
                <time suppressHydrationWarning dateTime={endsAt}>
                  <FormattedDate value={endsAt} month="short" day="numeric" year="numeric" />
                </time>
              )}
            </Span>
          </Container>
          {startsAt && (
            <Container display="flex" alignItems="center" fontSize="12px" mt={1}>
              <Clock size="1.3em" color="#4E5052" />
              <Span ml={2} color="black.700">
                {!takesMultipleDays ? (
                  <React.Fragment>
                    <span suppressHydrationWarning>
                      <FormattedDate value={startsAt} hour="2-digit" minute="2-digit" />
                    </span>
                    {endsAt && (
                      <React.Fragment>
                        {`-`}
                        <span suppressHydrationWarning>
                          <FormattedDate value={endsAt} hour="2-digit" minute="2-digit" timeZoneName="short" />
                        </span>
                      </React.Fragment>
                    )}
                  </React.Fragment>
                ) : (
                  <span suppressHydrationWarning>
                    <FormattedDate value={startsAt} hour="2-digit" minute="2-digit" timeZoneName="short" />
                  </span>
                )}
              </Span>
            </Container>
          )}
        </Box>
      )}
      {description}
      {isTruncated && (
        <Link href={`/${collective.slug}/events/${event.slug}`}>
          <Span textTransform="capitalize" whiteSpace="nowrap">
            <FormattedMessage id="ContributeCard.ReadMore" defaultMessage="Read more" />
          </Span>
        </Link>
      )}
    </Contribute>
  );
};

export default ContributeEvent;
