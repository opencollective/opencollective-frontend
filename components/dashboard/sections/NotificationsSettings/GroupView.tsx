import React from 'react';
import { useRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { Box, Flex } from '../../../Grid';
import StyledLink from '../../../StyledLink';
import { P } from '../../../Text';
import { Button } from '../../../ui/Button';

import CollectiveSettings from './CollectiveSettings';
import type { NotificationsAccount } from './types';

const CollectiveContainer = styled(Flex)`
  border: 1px solid ${props => props.theme.colors.black[200]};
`;

const GroupView = ({
  accounts,
  title,
  advancedSettings,
  roleLabel,
}: {
  accounts: NotificationsAccount[];
  title: React.ReactNode;
  advancedSettings: boolean;
  roleLabel: React.ReactNode;
}) => {
  const router = useRouter();
  // Return user to parent /dashboard/user/notifications page by removing the group name from the end of the URL
  const handleBack = () => router.push(`/${router.asPath.split('/').slice(1, 4).join('/')}`);

  return (
    <Box>
      <P color="blue.800" fontSize="13px" fontWeight="500" lineHeight="16px" mb={4}>
        <StyledLink
          {...({ textDecoration: 'underline' } as Record<string, unknown>)}
          color="inherit"
          onClick={handleBack}
        >
          <FormattedMessage id="NotificationsSettings.Title" defaultMessage="Notification Settings" />
        </StyledLink>{' '}
        &gt; {title}
      </P>
      <P fontSize="24px" fontWeight="700" lineHeight="32px" mb={3}>
        {title}
      </P>
      <P lineHeight="20px" letterSpacing="0px">
        <FormattedMessage
          id="NotificationsSettings.Descripion"
          defaultMessage="We will always let you know about important changes, but you can customize other settings here. Manage email notifications for your individual profile as well as the collectives and organizations you are part of."
        />
      </P>
      <Flex mt={4} flexDirection="column">
        {accounts.map(account => (
          <CollectiveContainer key={account.id} mb={24} p={24} flexDirection="column">
            <CollectiveSettings account={account} advancedSettings={advancedSettings} roleLabel={roleLabel} big />
          </CollectiveContainer>
        ))}
      </Flex>
      <Button variant="outline" onClick={handleBack}>
        Back
      </Button>
    </Box>
  );
};

export default GroupView;
