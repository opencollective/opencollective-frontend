import React from 'react';
import { get, groupBy, mapValues } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { exportRSVPs } from '../../../lib/export_file';
import type LoggedInUser from '../../../lib/LoggedInUser';
import { TierType } from '@/lib/graphql/types/v2/graphql';

import { Box } from '../../Grid';
import Responses from '../../Responses';
import Sponsors from '../../Sponsors';
import StyledLinkButton from '../../StyledLinkButton';
import ContainerSectionContent from '../ContainerSectionContent';
import SectionTitle from '../SectionTitle';

const StyledAdminActions = styled.div`
  text-align: center;
  text-transform: uppercase;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.05rem;
  ul {
    overflow: hidden;
    text-align: center;
    margin: 0 auto;
    padding: 0;
    display: flex;
    justify-content: center;
    flex-direction: row;
    list-style: none;

    li {
      margin: 0 1.25rem;
    }
  }
`;

type ParticipantsEvent = Parameters<typeof exportRSVPs>[0] & Parameters<LoggedInUser['canEditEvent']>[0];

type ParticipantOrder = ParticipantsEvent['orders'][number] & {
  tier?: { type?: string; name?: string } | null;
  fromCollective: { id?: number } & ParticipantsEvent['orders'][number]['fromCollective'];
};

const Participants = ({
  collective: event,
  LoggedInUser,
  refetch,
}: {
  collective: ParticipantsEvent & { orders: ParticipantOrder[] };
  LoggedInUser?: LoggedInUser | null;
  refetch: () => Promise<unknown>;
}) => {
  const [isRefetched, setIsRefetched] = React.useState(false);
  const orders = [...event.orders]
    .filter(order => order.tier && order.tier.type === TierType.TICKET)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const guestOrders: ParticipantOrder[] = [];
  const sponsorOrders: ParticipantOrder[] = [];
  orders.forEach(order => {
    if (get(order, 'tier.name', '').match(/sponsor/i)) {
      sponsorOrders.push(order);
    } else {
      guestOrders.push(order);
    }
  });
  const responses = Object.values(
    mapValues(
      groupBy(guestOrders, order => order.fromCollective && order.fromCollective.id),
      orders => ({
        user: orders[0].fromCollective,
        createdAt: orders[0].createdAt,
        status: 'YES',
        count: orders.length,
      }),
    ),
  );

  const sponsors = sponsorOrders.map(order => {
    return Object.assign({}, order.fromCollective, { tier: order.tier, createdAt: new Date(order.createdAt) });
  });

  const canEditEvent = LoggedInUser && LoggedInUser.canEditEvent(event);

  React.useEffect(() => {
    const refreshData = async () => {
      if (canEditEvent) {
        await refetch();
        setIsRefetched(true);
      }
    };

    refreshData();
  }, [LoggedInUser]);

  return (
    <Box pb={4}>
      {sponsors.length > 0 && (
        <ContainerSectionContent pt={[4, 5]}>
          <SectionTitle textAlign="center">
            <FormattedMessage id="event.sponsors.title" defaultMessage="Sponsors" />
          </SectionTitle>
          <Sponsors sponsors={sponsors} />
        </ContainerSectionContent>
      )}
      {responses.length > 0 && (
        <ContainerSectionContent pt={[4, 5]}>
          <SectionTitle textAlign="center">
            <FormattedMessage
              id="event.responses.title.going"
              values={{ n: guestOrders.length }}
              defaultMessage="{n} {n, plural, one {person going} other {people going}}"
            />
          </SectionTitle>
          {canEditEvent && isRefetched && (
            <StyledAdminActions>
              <ul>
                <li>
                  <StyledLinkButton onClick={() => exportRSVPs(event)}>
                    <FormattedMessage id="Export.Format" defaultMessage="Export {format}" values={{ format: 'CSV' }} />
                  </StyledLinkButton>
                </li>
              </ul>
            </StyledAdminActions>
          )}
          <Responses responses={responses} />
        </ContainerSectionContent>
      )}
    </Box>
  );
};

export default Participants;
