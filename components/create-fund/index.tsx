import React, { Component } from 'react';
import type { MutationFunction } from '@apollo/client';
import { graphql } from '@apollo/client/react/hoc';
import { omit, pick } from 'lodash-es';
import type { Router } from 'next/router';
import { withRouter } from 'next/router';
import type { IntlShape } from 'react-intl';
import { FormattedMessage } from 'react-intl';

import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type { CreateFundMutation, CreateFundMutationVariables } from '../../lib/graphql/types/v2/graphql';
import injectIntl from '@/lib/injectIntl';

import { Box, Flex } from '../Grid';
import SignInOrJoinFree from '../SignInOrJoinFree';
import { H1, P } from '../Text';
import { withUser } from '../UserProvider';

import CategoryPicker from './CategoryPicker';
import Form from './Form';

type CreateFundFormValues = {
  name: string;
  description: string;
  slug: string;
};

type CreateFundHost = {
  slug: string;
  name: string;
  termsUrl: string;
};

type CreateFundProps = {
  host?: CreateFundHost;
  /** @ignore from injectIntl */
  intl: IntlShape;
  /** from withUser */
  LoggedInUser?: Record<string, unknown>;
  /** from withUser */
  refetchLoggedInUser: () => Promise<unknown>;
  /** from withRouter */
  router: Router;
  /** addCreateFundMutation */
  createFund: MutationFunction<CreateFundMutation, CreateFundMutationVariables>;
};

type CreateFundState = {
  error: string | null;
  creating: boolean;
};

class CreateFund extends Component<CreateFundProps, CreateFundState> {
  constructor(props: CreateFundProps) {
    super(props);

    this.state = {
      error: null,
      creating: false,
    };

    this.createFund = this.createFund.bind(this);
  }

  getHost(): CreateFundHost | undefined {
    if (this.props.router.query.category === 'opensource') {
      return {
        slug: 'opensource',
        name: 'Open Source Collective',
        termsUrl:
          'https://docs.google.com/document/u/1/d/e/2PACX-1vQbiyK2Fe0jLdh4vb9BfHY4bJ1LCo4Qvy0jg9P29ZkiC8y_vKJ_1fNgIbV0p6UdvbcT8Ql1gVto8bf9/pub',
      };
    }
    if (this.props.router.query.category === 'europe') {
      return {
        slug: 'europe',
        name: 'Open Collective Europe',
        termsUrl: 'https://docs.opencollective.com/oceurope/terms-of-service',
      };
    }
    if (this.props.router.query.category === 'oce-foundation') {
      return {
        slug: 'oce-foundation',
        name: 'Open Collective Europe Foundation',
        termsUrl: 'https://docs.opencollective.com/oceurope/terms-of-service',
      };
    }
  }

  async createFund(fund: CreateFundFormValues) {
    const host = this.getHost();

    // set state to loading
    this.setState({ creating: true });

    // try mutation
    try {
      const res = await this.props.createFund({
        variables: {
          // omit only drops keys that the form values never have
          fund: omit(fund, ['tos', 'hostTos']) as CreateFundFormValues,
          host: pick(host, ['slug']),
        },
      });
      await this.props.refetchLoggedInUser();
      this.props.router
        .push({
          pathname: `/${res.data!.createFund!.slug}`,
          query: {
            status: 'fundCreated',
          },
        })
        .then(() => window.scrollTo(0, 0));
    } catch (err) {
      const errorMsg = i18nGraphqlException(this.props.intl, err);
      this.setState({ error: errorMsg, creating: false });
    }
  }

  render() {
    const { LoggedInUser, router } = this.props;
    const { creating, error } = this.state;
    const { category } = router.query;

    if (!LoggedInUser) {
      return (
        <Flex flexDirection="column" alignItems="center" mb={5} p={2}>
          <Flex flexDirection="column" p={4} mt={2}>
            <Box mb={3}>
              <H1 fontSize="32px" lineHeight="36px" fontWeight="bold" textAlign="center">
                <FormattedMessage id="collective.create.join" defaultMessage="Join Open Collective" />
              </H1>
            </Box>
            <Box textAlign="center">
              <P fontSize="14px" color="black.600" mb={1}>
                <FormattedMessage
                  id="collective.create.createOrSignIn"
                  defaultMessage="Create an account (or sign in) to start a collective."
                />
              </P>
            </Box>
          </Flex>
          <SignInOrJoinFree />
        </Flex>
      );
    }

    if (!category) {
      return <CategoryPicker />;
    }

    return <Form host={this.getHost()} onSubmit={this.createFund} loading={creating} error={error} />;
  }
}

const createFundMutation = gql`
  mutation CreateFund($fund: FundCreateInput!, $host: AccountReferenceInput) {
    createFund(fund: $fund, host: $host) {
      id
      name
      slug
      tags
      description
    }
  }
`;

const addCreateFundMutation = graphql<
  Omit<CreateFundProps, 'createFund' | 'intl'>,
  CreateFundMutation,
  CreateFundMutationVariables,
  Pick<CreateFundProps, 'createFund'>
>(createFundMutation, {
  name: 'createFund',
});

export default withRouter(withUser(addCreateFundMutation(injectIntl(CreateFund))));
