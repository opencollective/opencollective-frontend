import React, { Fragment } from 'react';
import type { MutationFunction } from '@apollo/client';
import { graphql } from '@apollo/client/react/hoc';
import { get } from 'lodash-es';
import memoizeOne from 'memoize-one';
import dynamic from 'next/dynamic';
import type { IntlShape } from 'react-intl';
import { FormattedMessage } from 'react-intl';

import { CONNECTED_COLLECTIVES_ORDER_KEY } from '../../../lib/constants/collectives';
import { getErrorFromGraphqlException } from '../../../lib/errors';
import type {
  EditAccountSettingByLegacyIdMutation,
  EditAccountSettingByLegacyIdMutationVariables,
} from '../../../lib/graphql/types/v2/graphql';
import { sortConnectedCollectives, updateCollectiveInGraphQLV1Cache } from '@/lib/collective';
import { EMPTY_ARRAY } from '@/lib/constants/utils';
import injectIntl from '@/lib/injectIntl';

import Container from '../../Container';
import { CONTRIBUTE_CARD_WIDTH } from '../../contribute-cards/constants';
import { CONTRIBUTE_CARD_PADDING_X } from '../../contribute-cards/ContributeCardContainer';
import ContributeCollective from '../../contribute-cards/ContributeCollective';
import type { SortableContributeCard } from '../../contribute-cards/DraggableContributeCardWrapper';
import { Box } from '../../Grid';
import HorizontalScroller from '../../HorizontalScroller';
import Link from '../../Link';
import StyledButton from '../../StyledButton';
import { H3 } from '../../Text';
import ContainerSectionContent from '../ContainerSectionContent';
import ContributeCardsContainer from '../ContributeCardsContainer';
import { editAccountSettingMutation } from '../graphql/mutations';

// Dynamic imports
const AdminContributeCardsContainer = dynamic(() => import('../../contribute-cards/AdminContributeCardsContainer'), {
  ssr: false,
});

type ConnectedCollectiveItem = {
  id: number;
  contributors?: unknown[];
  collective: { id: number; slug: string; name: string; type: string };
};

type ConnectedCollectivesProps = {
  /** Collective */
  collective: { id: number; slug: string; name: string; isActive?: boolean | null; settings?: Record<string, unknown> };
  connectedCollectives?: ConnectedCollectiveItem[];
  isAdmin?: boolean;
  /** @ignore from injectIntl */
  intl?: IntlShape;
};

type EditAccountSettings = MutationFunction<
  EditAccountSettingByLegacyIdMutation,
  EditAccountSettingByLegacyIdMutationVariables
>;

type ConnectedCollectivesInnerProps = ConnectedCollectivesProps & { editAccountSettings: EditAccountSettings };

type ConnectedCollectivesState = {
  showConnectedCollectivesAdmin: boolean;
  isSaving: boolean;
  draggingId: number | string | null;
  error?: unknown;
};

class ConnectedCollectives extends React.PureComponent<ConnectedCollectivesInnerProps, ConnectedCollectivesState> {
  state: ConnectedCollectivesState = {
    showConnectedCollectivesAdmin: false,
    isSaving: false,
    draggingId: null,
  };

  onConnectedCollectivesAdminReady = () => {
    this.setState({ showConnectedCollectivesAdmin: true });
  };

  getContributeCardsScrollDistance = (width: number) => {
    const oneCardScrollDistance = CONTRIBUTE_CARD_WIDTH + CONTRIBUTE_CARD_PADDING_X[0] * 2;
    if (width <= oneCardScrollDistance * 2) {
      return oneCardScrollDistance;
    } else if (width <= oneCardScrollDistance * 4) {
      return oneCardScrollDistance * 2;
    } else {
      return oneCardScrollDistance * 3;
    }
  };

  onConnectedCollectivesReorder = async (cards: SortableContributeCard[]) => {
    const { collective, editAccountSettings } = this.props;
    const cardKeys = cards.map(c => c.key);

    // Save the new positions
    this.setState({ isSaving: true });
    try {
      const mutationVariables = { collectiveId: collective.id, key: CONNECTED_COLLECTIVES_ORDER_KEY, value: cardKeys };
      await editAccountSettings({
        variables: mutationVariables,
        update: (store, response) => {
          // We need to update the store manually because the response comes from API V2
          updateCollectiveInGraphQLV1Cache(store, collective.id, {
            // `update` is only called with the result of a successful mutation
            settings: response.data!.editAccountSetting.settings,
          });
        },
      });
      this.setState({ isSaving: false });
    } catch (e) {
      this.setState({ error: getErrorFromGraphqlException(e), isSaving: false });
    }
  };

  getConnectedCollectiveCards = memoizeOne((connectedCollectives: ConnectedCollectiveItem[]) => {
    return connectedCollectives.map(({ id, collective }) => ({
      key: id,
      Component: ContributeCollective,
      componentProps: {
        collective,
      },
    }));
  });

  sortConnectedCollectives = memoizeOne((connectedCollectives: ConnectedCollectiveItem[], orderKeys: string[]) => {
    return sortConnectedCollectives(connectedCollectives, orderKeys);
  });

  render() {
    const { collective, connectedCollectives, isAdmin } = this.props;
    const { showConnectedCollectivesAdmin, isSaving, draggingId } = this.state;

    if (!connectedCollectives?.length) {
      return null;
    }

    // Get order keys and sort connected collectives
    // The setting stores the keys of the cards, in the order they are displayed
    const orderKeys = get(collective.settings, CONNECTED_COLLECTIVES_ORDER_KEY, EMPTY_ARRAY) as string[];
    const sortedConnectedCollectives = this.sortConnectedCollectives(connectedCollectives, orderKeys);
    const connectedCollectiveCards = this.getConnectedCollectiveCards(sortedConnectedCollectives);

    return (
      <Box pb={4}>
        <ContainerSectionContent>
          <H3 fontSize={['20px', '24px', '32px']} fontWeight="normal" color="black.700">
            <FormattedMessage id="ConnectedCollectives" defaultMessage="Connected Collectives" />
          </H3>
        </ContainerSectionContent>
        <HorizontalScroller
          container={ContributeCardsContainer}
          getScrollDistance={this.getContributeCardsScrollDistance}
          containerProps={{ disableScrollSnapping: !!draggingId }}
        >
          <Fragment>
            {!(isAdmin && showConnectedCollectivesAdmin) &&
              sortedConnectedCollectives.map(({ id, collective }) => (
                <Box key={id} px={CONTRIBUTE_CARD_PADDING_X}>
                  <ContributeCollective collective={collective} />
                </Box>
              ))}
            {isAdmin && (
              <Container
                display={showConnectedCollectivesAdmin ? 'block' : 'none'}
                data-cy="admin-connected-collectives-cards"
              >
                <AdminContributeCardsContainer
                  collective={collective}
                  cards={connectedCollectiveCards}
                  onReorder={this.onConnectedCollectivesReorder}
                  isSaving={isSaving}
                  setDraggingId={draggingId => this.setState({ draggingId })}
                  draggingId={draggingId}
                  onMount={this.onConnectedCollectivesAdminReady}
                  enableReordering={true}
                  hideCreateNew
                />
              </Container>
            )}
          </Fragment>
        </HorizontalScroller>
        {Boolean(connectedCollectives.length > 6) && (
          <ContainerSectionContent>
            <Link href={`/${collective.slug}/connected-collectives`}>
              <StyledButton mt={4} width={1} buttonSize="small" fontSize="14px">
                <FormattedMessage id="ConnectedCollectives.ViewAll" defaultMessage="View all connected collectives" /> →
              </StyledButton>
            </Link>
          </ContainerSectionContent>
        )}
      </Box>
    );
  }
}

const addEditAccountSettingMutation = graphql<
  ConnectedCollectivesProps,
  EditAccountSettingByLegacyIdMutation,
  EditAccountSettingByLegacyIdMutationVariables,
  { editAccountSettings: EditAccountSettings }
>(editAccountSettingMutation, {
  name: 'editAccountSettings',
});

export default injectIntl(addEditAccountSettingMutation(ConnectedCollectives));
