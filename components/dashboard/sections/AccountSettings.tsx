import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { isArray, omit, pick } from 'lodash-es';
import { useRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import { defaultBackgroundImage } from '../../../lib/constants/collectives';
import { getErrorFromGraphqlException } from '../../../lib/errors';
import { API_V1_CONTEXT } from '../../../lib/graphql/helpers';
import { editCollectivePageMutation } from '../../../lib/graphql/v1/mutations';
import { editCollectivePageQuery } from '../../../lib/graphql/v1/queries';
import useLoggedInUser from '../../../lib/hooks/useLoggedInUser';

import SettingsForm from '../../edit-collective/Form';
import Loading from '../../Loading';
import { useToast } from '../../ui/useToast';
import { ALL_SECTIONS } from '../constants';
import { adminPanelQuery } from '../queries';
import type { DashboardSectionProps } from '../types';

type SaveState = {
  status: 'loading' | 'saved' | null | undefined;
  result: { error: React.ReactNode } | undefined;
};

const AccountSettings = ({
  account,
  section,
}: {
  account: DashboardSectionProps['account'];
  section: string | undefined;
}) => {
  const { LoggedInUser, refetchLoggedInUser } = useLoggedInUser();
  const router = useRouter();
  const [state, setState] = React.useState<SaveState>({ status: undefined, result: undefined });
  const { toast } = useToast();

  const { data, loading } = useQuery(editCollectivePageQuery, {
    // The dashboard only renders its sections once the account is loaded
    variables: { slug: account!.slug },
    fetchPolicy: 'network-only',
    // Keeps the query out of server-side rendering. Not in the browser: there, Apollo returns a frozen loading state
    // to components rendered during `ssrForceFetchDelay` (see `lib/apollo-client.ts`), and nothing renders them again
    // when the delay ends, which left the settings sections on their loader (opencollective/opencollective#9163).
    ssr: typeof window !== 'undefined',
    skip: !LoggedInUser,
    context: API_V1_CONTEXT,
  });
  const collective = data?.Collective;
  const [editCollective] = useMutation(editCollectivePageMutation, { context: API_V1_CONTEXT });

  const handleEditCollective = async (updatedCollective: Record<string, unknown>) => {
    const collective: Record<string, unknown> = { ...updatedCollective };

    if (typeof collective.tags === 'string') {
      collective.tags = collective.tags.split(',').map(t => t.trim());
    }
    if (collective.backgroundImage === defaultBackgroundImage[collective.type as keyof typeof defaultBackgroundImage]) {
      delete collective.backgroundImage;
    }

    collective.settings = {
      ...(collective.settings as object | undefined),
      tos: collective.tos,
    };

    delete collective.tos;

    const collectiveFields = [
      'id',
      'type',
      'slug',
      'name',
      'legalName',
      'company',
      'description',
      'longDescription',
      'tags',
      'expensePolicy',
      'website',
      'twitterHandle',
      'repositoryUrl',
      'socialLinks',
      'location',
      'privateInstructions',
      'startsAt',
      'endsAt',
      'timezone',
      'currency',
      'quantity',
      'ParentCollectiveId',
      'HostCollectiveId',
      'image',
      'backgroundImage',
      'hostFeePercent',
      'isActive',
    ];

    if (![ALL_SECTIONS.TIERS, ALL_SECTIONS.TICKETS].includes(section!)) {
      collectiveFields.push('settings');
    }

    const CollectiveInputType = pick(collective, collectiveFields);

    if (isArray(collective.socialLinks)) {
      CollectiveInputType.socialLinks = collective.socialLinks.map((sl: object) => omit(sl, '__typename'));
    }

    if (collective.location === null) {
      CollectiveInputType.location = null;
    } else {
      CollectiveInputType.location = pick(collective.location as object | undefined, [
        'name',
        'address',
        'lat',
        'long',
        'country',
        'structured',
      ]);
    }
    setState({ ...state, status: 'loading' });
    try {
      const response = await editCollective({
        variables: { collective: CollectiveInputType },
        // It's heavy, but we need to refetch the information of the account after a mutation as fundamental
        // properties like its name or whether it's a fiscal host can change.
        refetchQueries: [{ query: adminPanelQuery, variables: { slug: account!.slug } }],
      });
      const updatedCollective = response.data.editCollective;
      setState({ ...state, status: 'saved', result: { error: null } });
      const currentSlug = router.query.slug;
      if (currentSlug !== updatedCollective.slug) {
        router.replace({
          pathname: `/dashboard/${updatedCollective.slug}`,
          query: {
            ...router.query,
          },
        });
        await refetchLoggedInUser();
      } else {
        setTimeout(() => {
          setState({ ...state, status: null });
        }, 3000);
      }
      toast({
        variant: 'success',
        message: <FormattedMessage id="Settings.Updated" defaultMessage="Settings updated." />,
      });
    } catch (err) {
      const errorMsg = getErrorFromGraphqlException(err).message || (
        <FormattedMessage id="Settings.Updated.Fail" defaultMessage="Update failed." />
      );
      toast({
        variant: 'error',
        message: errorMsg,
      });
      setState({ ...state, status: null, result: { error: errorMsg } });
    }
  };

  if (loading) {
    return <Loading />;
  } else if (!collective) {
    return null;
  }

  return (
    <SettingsForm
      collective={collective}
      host={'host' in account! ? account.host : undefined}
      account={account!}
      LoggedInUser={LoggedInUser!} // the collective is only loaded for a logged in user
      onSubmit={handleEditCollective}
      status={state.status}
      section={section}
    />
  );
};

export default AccountSettings;
