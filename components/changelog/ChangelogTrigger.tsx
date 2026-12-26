import React from 'react';
import type { MutationFunction } from '@apollo/client';
import { useQuery } from '@apollo/client';
import { graphql, withApollo } from '@apollo/client/react/hoc';
import { cloneDeep } from 'lodash-es';
import { Megaphone } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import { API_V1_CONTEXT, gql } from '../../lib/graphql/helpers';
import { changelogTriggerLoggedInUserQuery } from '../../lib/graphql/v1/queries';

import { WebsiteName } from '../I18nFormatters';
import { withNewsAndUpdates } from '../NewsAndUpdatesProvider';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/Tooltip';

type ChangelogTriggerProps = {
  setShowNewsAndUpdates: (show: boolean) => void;
  setChangelogViewDate: MutationFunction;
};

const ChangelogTrigger = ({ setShowNewsAndUpdates, setChangelogViewDate }: ChangelogTriggerProps) => {
  const { data } = useQuery(changelogTriggerLoggedInUserQuery, { fetchPolicy: 'cache-only', context: API_V1_CONTEXT });
  const LoggedInUser = data?.LoggedInUser;
  const hasSeenNewUpdates = LoggedInUser?.hasSeenLatestChangelogEntry;

  const handleShowNewUpdates = () => {
    setShowNewsAndUpdates(true);
    setChangelogViewDate({
      variables: { changelogViewDate: new Date() },
      update: store => {
        const data = cloneDeep(
          store.readQuery<{ LoggedInUser: { hasSeenLatestChangelogEntry: boolean } }>({
            query: changelogTriggerLoggedInUserQuery,
          }),
        );
        // The query is read from the cache, as the trigger only renders for a logged in user
        data!.LoggedInUser.hasSeenLatestChangelogEntry = true;
        store.writeQuery({ query: changelogTriggerLoggedInUserQuery, data });
      },
    });
  };

  if (!LoggedInUser) {
    return null;
  }

  return (
    <Tooltip>
      <TooltipTrigger
        className="relative flex h-8 w-8 items-center justify-center rounded-full border text-slate-500 ring-black ring-offset-2 hover:bg-slate-50 focus:outline-hidden focus-visible:ring-2"
        onClick={handleShowNewUpdates}
      >
        <Megaphone size={18} />
        {!hasSeenNewUpdates && <div className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-primary" />}
      </TooltipTrigger>
      <TooltipContent>
        <FormattedMessage
          id="ChangelogTrigger.tooltip.content"
          defaultMessage="What's new with {WebsiteName}"
          values={{ WebsiteName }}
        />
      </TooltipContent>
    </Tooltip>
  );
};

const setChangelogViewDateMutation = gql`
  mutation SetChangelogViewDate($changelogViewDate: DateTime!) {
    setChangelogViewDate(changelogViewDate: $changelogViewDate) {
      id
      hasSeenLatestChangelogEntry
    }
  }
`;

const addSetChangelogViewDateMutation = graphql<
  Omit<ChangelogTriggerProps, 'setChangelogViewDate'>,
  object,
  object,
  Pick<ChangelogTriggerProps, 'setChangelogViewDate'>
>(setChangelogViewDateMutation, {
  name: 'setChangelogViewDate',
});

export default withNewsAndUpdates(addSetChangelogViewDateMutation(withApollo<ChangelogTriggerProps>(ChangelogTrigger)));
