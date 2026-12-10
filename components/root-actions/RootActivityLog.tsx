import React from 'react';
import { omit } from 'lodash-es';
import { useRouter } from 'next/router';

import CollectivePickerAsync from '../CollectivePickerAsync';
import DashboardHeader from '../dashboard/DashboardHeader';
import ActivityLog from '../dashboard/sections/ActivityLog';
import { Box } from '../Grid';
import StyledInputField from '../StyledInputField';

import type { PickerOption } from './types';

const RootActivityLog = () => {
  const router = useRouter();
  const accountSlug = router.query.account;

  const handleAccountChange = ({ value }: PickerOption) => {
    const basePath = router.asPath.split('?')[0];
    router.push(
      {
        pathname: basePath,
        query: { ...omit(router.query, ['slug', 'section']), account: value!.slug },
      },
      undefined, // Same as null for Next.js: both fall back to the url
      { scroll: false },
    );
  };

  return (
    <Box>
      <DashboardHeader title="Activity Log" className="mb-10" />
      <StyledInputField htmlFor="activity-log-account" label="Account" flex="1 1">
        {({ id }) => (
          <CollectivePickerAsync
            inputId={id}
            onChange={handleAccountChange}
            collective={{ slug: accountSlug }}
            skipGuests={false}
            includeArchived
          />
        )}
      </StyledInputField>
      {accountSlug && <ActivityLog accountSlug={accountSlug} />}
    </Box>
  );
};

export default RootActivityLog;
