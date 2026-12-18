import React from 'react';
import { uniqBy } from 'lodash-es';
import { Ban } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import { HostApplicationStatus, type HostApplicationThreadQuery } from '../../../../lib/graphql/types/v2/graphql';

import { Alert, AlertDescription } from '../../../ui/Alert';

/** Warns the host that some admins of an applicant are blocked, counting those who haven't accepted their invitation */
export const BlockedAdminsWarning = ({
  application,
}: {
  application: NonNullable<HostApplicationThreadQuery['hostApplication']>;
}) => {
  const { admins, memberInvitations } = application.account;
  const accounts = [
    ...(admins?.nodes?.map(admin => admin?.account) ?? []),
    ...(memberInvitations?.map(invitation => invitation?.memberAccount) ?? []),
  ];
  const blocked = uniqBy(
    accounts.filter(account => account?.hostBlocks?.length),
    'id',
  );

  if (!blocked.length) {
    return null;
  }

  return (
    <Alert className="border-red-200 bg-red-50 [&>svg]:text-red-600" data-cy="host-application-blocked-admins">
      <Ban className="size-4" />
      <AlertDescription>
        <p className="font-medium text-red-700">
          <FormattedMessage
            defaultMessage="{count, plural, one {An admin of this account is blocked} other {# admins of this account are blocked}}"
            id="HostApplication.blockedAdmins"
            values={{ count: blocked.length }}
          />
        </p>
        <ul className="mt-1">
          {blocked.map(account => (
            <li key={account!.id} className="break-words">
              <span className="font-medium">{account!.name}</span>: {account!.hostBlocks![0]!.reason}
            </li>
          ))}
        </ul>
        {application.status === HostApplicationStatus.PENDING && (
          <p className="mt-2 text-muted-foreground">
            <FormattedMessage
              defaultMessage="Approving this application would let them manage an account under your fiscal host."
              id="HostApplication.blockedAdmins.approving"
            />
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
};
