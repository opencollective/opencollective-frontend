import React from 'react';
import { useMutation } from '@apollo/client';
import { useIntl } from 'react-intl';

import { i18nGraphqlException } from '../../lib/errors';
import type {
  ProcessHostApplicationMutation,
  ProcessHostApplicationMutationVariables,
} from '../../lib/graphql/types/v2/graphql';
import { ProcessHostApplicationAction } from '../../lib/graphql/types/v2/graphql';

import AcceptRejectButtons from '../dashboard/sections/collectives/AcceptRejectButtons';
import { processApplicationMutation } from '../dashboard/sections/collectives/queries';
import { Flex } from '../Grid';
import { NotificationBarButton } from '../NotificationBar';
import { useToast } from '../ui/useToast';

interface PendingApplicationActionsProps {
  refetch?(...args: unknown[]): unknown;
  collective: { id: number; host?: { id: number } | null } & React.ComponentProps<
    typeof AcceptRejectButtons
  >['collective'];
}

export default function PendingApplicationActions({ collective, refetch }: PendingApplicationActionsProps) {
  const intl = useIntl();
  const { toast } = useToast();
  const [callProcessApplication, { loading }] = useMutation<
    ProcessHostApplicationMutation,
    ProcessHostApplicationMutationVariables
  >(processApplicationMutation);

  const processApplication = async (action: ProcessHostApplicationAction, message?: string) => {
    try {
      await callProcessApplication({
        variables: {
          host: { legacyId: collective.host!.id },
          account: { legacyId: collective.id },
          action,
          message,
        },
      });

      if (refetch) {
        await refetch();
      }
    } catch (e) {
      toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
    }
  };

  return (
    <Flex flexWrap="wrap" alignItems="center" justifyContent="center">
      <AcceptRejectButtons
        collective={collective}
        isLoading={loading}
        onApprove={() => processApplication(ProcessHostApplicationAction.APPROVE)}
        onReject={(message: string) => processApplication(ProcessHostApplicationAction.REJECT, message)}
        customButton={(props: {
          onClick: () => void;
          disabled?: boolean;
          loading?: boolean;
          children: React.ReactNode;
        }) => <NotificationBarButton {...props} />}
      />
    </Flex>
  );
}
