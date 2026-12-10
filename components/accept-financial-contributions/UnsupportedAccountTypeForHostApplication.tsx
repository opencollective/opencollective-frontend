import React from 'react';
import { FormattedMessage } from 'react-intl';

import { getCollectivePageRoute } from '../../lib/url-helpers';

import Link from '../Link';
import { Alert, AlertDescription, AlertTitle } from '../ui/Alert';
import { Button } from '../ui/Button';

/**
 * Shown on the "apply to a fiscal host" page when the account type cannot apply to a host
 * (the API only accepts Collectives and Funds).
 */
export const UnsupportedAccountTypeForHostApplication = ({
  account,
}: {
  account: { slug: string; name?: string; type: string };
}) => {
  return (
    <div className="mx-auto my-12 flex max-w-xl flex-col items-center px-4" data-cy="host-application-unsupported-type">
      <Alert variant="info">
        <AlertTitle>
          <FormattedMessage
            id="HostApplication.UnsupportedAccountType.Title"
            defaultMessage="Only Collectives and Funds can apply to a Fiscal Host"
          />
        </AlertTitle>
        <AlertDescription>
          <FormattedMessage
            id="HostApplication.UnsupportedAccountType.Description"
            defaultMessage="{type, select, ORGANIZATION {Organizations} USER {Individual accounts} INDIVIDUAL {Individual accounts} EVENT {Events} PROJECT {Projects} other {This type of account}} cannot apply to a Fiscal Host. Events and Projects use the Fiscal Host of their parent Collective."
            values={{ type: account.type }}
          />
        </AlertDescription>
      </Alert>
      <Link href={getCollectivePageRoute(account)} className="mt-6">
        <Button variant="outline">
          <FormattedMessage
            id="goBackToCollectivePage"
            defaultMessage="Go back to {name}'s page"
            values={{ name: account.name || account.slug }}
          />
        </Button>
      </Link>
    </div>
  );
};
