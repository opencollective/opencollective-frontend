import React, { useState } from 'react';
import { useQuery } from '@apollo/client';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import type { MessageDescriptor } from 'react-intl';
import { defineMessages, useIntl } from 'react-intl';

import { CollectiveType, IGNORED_TAGS } from '../lib/constants/collectives';
import { i18nGraphqlException } from '../lib/errors';
import { gql } from '../lib/graphql/helpers';
import type {
  OscCollectiveApplicationPageQuery,
  OscCollectiveApplicationPageQueryVariables,
  OscHostApplicationPageQuery,
  OscHostApplicationPageQueryVariables,
} from '../lib/graphql/types/v2/graphql';

const ApplicationForm = dynamic(() => import('../components/osc-host-application/ApplicationForm'));
import type { ApplicationFormValues } from '../components/osc-host-application/ApplicationForm';
import ConnectGithub from '../components/osc-host-application/ConnectGithub';
import TermsOfFiscalSponsorship from '../components/osc-host-application/TermsOfFiscalSponsorship';
import YourInitiativeIsNearlyThere from '../components/osc-host-application/YourInitiativeIsNearlyThere';
import Page from '../components/Page';
import { useToast } from '../components/ui/useToast';
import { withUser } from '../components/UserProvider';

const oscCollectiveApplicationQuery = gql`
  query OscCollectiveApplicationPage($slug: String) {
    account(slug: $slug) {
      id
      slug
      isActive
      description
      name
      type
      isAdmin
      ... on AccountWithHost {
        host {
          id
          name
        }
      }
    }
  }
`;

const oscHostApplicationPageQuery = gql`
  query OscHostApplicationPage {
    account(slug: "opensource") {
      id
      slug
      settings
      policies {
        id
        COLLECTIVE_MINIMUM_ADMINS {
          numberOfAdmins
        }
      }
    }
    tagStats(host: { slug: "opensource" }, limit: 6) {
      nodes {
        id
        tag
      }
    }
  }
`;

const messages = defineMessages({
  'error.title': {
    id: 'error.title',
    defaultMessage: 'Validation Failed',
  },
  'error.unauthorized.description': {
    id: 'error.unauthorized.description',
    defaultMessage: 'You have to be an admin of {name} to apply with this initiative.',
  },
  'error.existingHostApplication.description': {
    id: 'error.existingHostApplication.description',
    defaultMessage: 'This collective already has a pending application to {hostName}.',
  },
  'error.existingHost.description': {
    id: 'error.existingHost.description',
    defaultMessage: 'This collective is already hosted by {hostName}.',
  },
});

const formValues: ApplicationFormValues = {
  user: {
    name: '',
    email: '',
  },
  collective: {
    name: '',
    slug: '',
    description: '',
    tags: [],
  },
  applicationData: {
    typeOfProject: null,
    repositoryUrl: '',
    licenseSpdxId: null,
    extraLicenseInfo: '',
    amountOfMembers: '',
    linksToPreviousEvents: '',
    hasLegalEntity: false,
  },
  termsOfServiceOC: false,
  inviteMembers: [],
};

const formatNameFromSlug = (repoName: string) => {
  // replaces dash and underscore with space, then capitalises the words
  return repoName.replace(/[-_]/g, ' ').replace(/(?:^|\s)\S/g, (words: string) => words.toUpperCase());
};

const OSCHostApplication = ({
  loadingLoggedInUser,
  LoggedInUser,
  refetchLoggedInUser,
}: Pick<
  React.ComponentProps<typeof ApplicationForm>,
  'loadingLoggedInUser' | 'LoggedInUser' | 'refetchLoggedInUser'
>) => {
  const [checkedTermsOfFiscalSponsorship, setCheckedTermsOfFiscalSponsorship] = useState(false);
  const [initialValues, setInitialValues] = useState<ApplicationFormValues>(formValues);

  const resetApplicationFormValues = () => {
    setInitialValues({
      ...formValues,
      user: { ...formValues.user },
      collective: { ...formValues.collective, tags: [] },
      applicationData: { ...formValues.applicationData },
      inviteMembers: [],
    });
  };

  const intl = useIntl();
  const router = useRouter();
  const { toast } = useToast();

  const step = router.query.step || 'intro';
  const collectiveSlug = router.query.collectiveSlug;

  const { data: hostData } = useQuery<OscHostApplicationPageQuery, OscHostApplicationPageQueryVariables>(
    oscHostApplicationPageQuery,
  );

  const { data, loading: loadingCollective } = useQuery<
    OscCollectiveApplicationPageQuery,
    OscCollectiveApplicationPageQueryVariables
  >(oscCollectiveApplicationQuery, {
    variables: { slug: collectiveSlug as string }, // A single query parameter
    skip: !(LoggedInUser && collectiveSlug && step === 'form'),
    onError: error => {
      toast({
        variant: 'error',
        title: intl.formatMessage(messages['error.title']),
        message: i18nGraphqlException(intl, error),
      });
    },
  });
  const collective = data?.account;
  const canApplyWithCollective = collective && collective.isAdmin && collective.type === CollectiveType.COLLECTIVE;
  const host = collective && 'host' in collective ? collective.host : undefined;
  const hasHost = collective && host?.id;
  const popularTags =
    hostData?.tagStats?.nodes
      ?.map(stat => stat!.tag)
      .filter(tag => !(IGNORED_TAGS as readonly string[]).includes(tag)) || [];

  React.useEffect(() => {
    if (step === 'form' && collectiveSlug && collective && (!canApplyWithCollective || hasHost)) {
      toast({
        variant: 'error',
        title: intl.formatMessage(messages['error.title']),
        message: hasHost
          ? intl.formatMessage(
              collective.isActive
                ? (messages['error.existingHost.description'] as MessageDescriptor)
                : (messages['error.existingHostApplication.description'] as MessageDescriptor),
              { hostName: host!.name }, // `hasHost` is set
            )
          : intl.formatMessage(messages['error.unauthorized.description'] as MessageDescriptor, {
              name: collective.name,
            }),
      });
    }
  }, [collectiveSlug, collective]);

  return (
    <Page
      title="Open Source Collective application"
      primaryColor={hostData?.account?.settings?.collectivePage?.primaryColor}
    >
      {step === 'intro' && (
        <TermsOfFiscalSponsorship
          checked={checkedTermsOfFiscalSponsorship}
          onChecked={setCheckedTermsOfFiscalSponsorship}
        />
      )}
      {step === 'pick-repo' && (
        <ConnectGithub
          setGithubInfo={({ handle, licenseSpdxId }: { handle?: string; licenseSpdxId?: string } = {}) => {
            const [owner, repo] = handle?.split('/') || [];

            setInitialValues({
              ...initialValues,
              collective: {
                ...initialValues.collective,
                name: handle ? formatNameFromSlug(repo ?? owner) : '',
                slug: handle ? (repo ?? owner) : '',
              },
              applicationData: {
                ...initialValues.applicationData,
                typeOfProject: handle ? 'CODE' : null,
                repositoryUrl: handle ? `https://github.com/${handle}` : '',
                licenseSpdxId,
                useGithubValidation: Boolean(handle),
              },
            });
          }}
          nextDisabled={!initialValues.applicationData.repositoryUrl}
        />
      )}
      {step === 'form' && (
        <ApplicationForm
          initialValues={initialValues}
          onBack={resetApplicationFormValues}
          loadingLoggedInUser={loadingLoggedInUser}
          LoggedInUser={LoggedInUser}
          collective={collective}
          // `numberOfAdmins` is set on the policy when the policy is
          host={hostData?.account as React.ComponentProps<typeof ApplicationForm>['host']}
          loadingCollective={loadingCollective}
          canApplyWithCollective={canApplyWithCollective && !hasHost}
          refetchLoggedInUser={refetchLoggedInUser}
          popularTags={popularTags}
        />
      )}
      {step === 'success' && <YourInitiativeIsNearlyThere />}
    </Page>
  );
};

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(OSCHostApplication);
