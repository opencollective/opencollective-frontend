import React from 'react';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';

import { isIndividualAccount } from '../../../lib/collective';
import { getOauthAppSettingsRoute, getPersonalTokenSettingsRoute } from '../../../lib/url-helpers';

import OAuthApplicationSettings from '../../oauth/OAuthApplicationSettings';
import OAuthApplicationsList from '../../oauth/OAuthApplicationsList';
import PersonalTokenSettings from '../../personal-token/PersonalTokenSettings';
import PersonalTokensList from '../../personal-token/PersonalTokensList';

const ForDevelopers = ({ account }: { account: Parameters<typeof isIndividualAccount>[0] & { slug: string } }) => {
  const fallbackRouter: Pick<NextRouter, 'query' | 'asPath' | 'push'> = {
    query: {},
    asPath: '',
    push: () => Promise.resolve(true),
  };
  const router = useRouter() || fallbackRouter;
  const query = router.query;
  const [subSection, id] = query.subpath || [];
  if (subSection === 'oauth' && id) {
    return <OAuthApplicationSettings id={id} backPath={router.asPath.replace(/\/oauth\/.+/, '')} />;
  } else if (subSection === 'personal-tokens' && id) {
    return <PersonalTokenSettings id={id} backPath={router.asPath.replace(/\/personal-tokens\/.+/, '')} />;
  } else {
    return (
      <div className="flex flex-col gap-10">
        <OAuthApplicationsList
          account={account}
          offset={query.offset ? parseInt(query.offset as string) : 0}
          onApplicationCreated={(
            app: Parameters<typeof getOauthAppSettingsRoute>[1],
            account: Parameters<typeof getOauthAppSettingsRoute>[0],
          ) => router.push(getOauthAppSettingsRoute(account, app))}
        />
        {isIndividualAccount(account) && (
          <PersonalTokensList
            account={account}
            offset={query.offset ? parseInt(query.offset as string) : 0}
            onPersonalTokenCreated={(
              app: Parameters<typeof getPersonalTokenSettingsRoute>[1],
              account: Parameters<typeof getPersonalTokenSettingsRoute>[0],
            ) => router.push(getPersonalTokenSettingsRoute(account, app))}
          />
        )}
      </div>
    );
  }
};

export default ForDevelopers;
