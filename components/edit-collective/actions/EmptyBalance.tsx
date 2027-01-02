import React from 'react';
import { FormattedMessage } from 'react-intl';

import { CollectiveType } from '../../../lib/constants/collectives';
import type { DashboardAccountSettingsQuery } from '../../../lib/graphql/types/v2/graphql';
import type LoggedInUserType from '../../../lib/LoggedInUser';

import Container from '../../Container';
import { P } from '../../Text';
import SettingsSectionTitle from '../sections/SettingsSectionTitle';
import SendFundsToCollectiveSection from '../SendFundsToCollectiveSection';

type EmptyBalanceProps = {
  collective: NonNullable<DashboardAccountSettingsQuery['account']>;
  LoggedInUser: LoggedInUserType;
};

const EmptyBalance = ({ collective, LoggedInUser }: EmptyBalanceProps) => {
  const host = 'host' in collective ? collective.host : null;
  const parent = 'parent' in collective ? collective.parent : null;
  if (!host || host.id === collective.id) {
    return null;
  }

  return (
    <Container display="flex" flexDirection="column" width={1} alignItems="flex-start" mb={50}>
      <SettingsSectionTitle>
        <FormattedMessage
          id="collective.balance.title"
          defaultMessage="Empty {type, select, EVENT {Event} PROJECT {Project} FUND {Fund} COLLECTIVE {Collective} other {account}} balance"
          values={{ type: collective.type }}
        />
      </SettingsSectionTitle>
      <P mb={2} lineHeight="16px" fontSize="14px">
        <FormattedMessage
          id="collective.balance.description"
          defaultMessage="Transfer remaining balance to {type, select, PROJECT {the Collective} EVENT {the Collective} other {the Fiscal Host}}. {type, select, EVENT {Event} PROJECT {Project} FUND {Fund} COLLECTIVE {Collective} other {account}} balance must be zero to archive {type, select, EVENT {the Event} PROJECT {the Project} other {or change Hosts}}. {type, select, EVENT {} PROJECT {} other {Alternatively, you can submit an expense or donate to another Collective to zero the balance.}}"
          values={{ type: collective.type }}
        />
      </P>
      {([CollectiveType.FUND, CollectiveType.COLLECTIVE] as string[]).includes(collective.type) && (
        <SendFundsToCollectiveSection LoggedInUser={LoggedInUser} collective={collective} toCollective={host} />
      )}
      {([CollectiveType.PROJECT, CollectiveType.EVENT] as string[]).includes(collective.type) && parent && (
        <SendFundsToCollectiveSection LoggedInUser={LoggedInUser} collective={collective} toCollective={parent} />
      )}
    </Container>
  );
};

export default EmptyBalance;
