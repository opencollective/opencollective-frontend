import React, { Component } from 'react';
import { PaperPlane } from '@styled-icons/boxicons-regular/PaperPlane';
import { themeGet } from '@styled-system/theme-get';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import type { UserContextProps } from '../lib/hooks/useLoggedInUser';

import Container from '../components/Container';
import { Flex } from '../components/Grid';
import Page from '../components/Page';
import { H3, P } from '../components/Text';
import { withUser } from '../components/UserProvider';

const Icon = styled(PaperPlane)`
  color: ${themeGet('colors.primary.300')};
`;

type ConfirmCollectiveDeletionProps = { type?: string; logout: UserContextProps['logout'] };

class ConfirmCollectiveDeletion extends Component<ConfirmCollectiveDeletionProps> {
  static async getInitialProps({
    res,
    query = {},
    router,
  }: {
    res?: { statusCode?: number; setHeader: (key: string, value: string) => void; end: () => void };
    query?: { type?: string | string[] };
    router?: { push: (url: string) => void };
  }) {
    if (query.type) {
      return { type: query.type as string };
    }

    if (res) {
      res.statusCode = 302;
      res.setHeader('Location', '/');
      res.end();
    } else {
      router!.push('/home'); // Without a response, this is a client-side navigation: the router is always there
    }
    return {};
  }

  componentDidMount() {
    if (this.props.type === 'USER') {
      this.props.logout();
    }
  }

  getCollectiveType(type: string | undefined) {
    switch (type) {
      case 'ORGANIZATION':
        return 'organization';
      case 'COLLECTIVE':
        return 'collective';
      case 'EVENT':
        return 'event';
      case 'PROJECT':
        return 'project';
      case 'FUND':
        return 'fund';
      default:
        return 'account';
    }
  }

  render() {
    const { type } = this.props;
    const collectiveType = this.getCollectiveType(type);

    return (
      <Page title="Deletion Confirmation">
        <Container pt={4} pb={6} px={2} background="linear-gradient(180deg, #EBF4FF, #FFFFFF)" textAlign="center">
          <Flex justifyContent="center" mb={4}>
            <Icon size="60" />
          </Flex>
          <H3 as="h1" fontWeight="800">
            <FormattedMessage
              values={{
                collectiveType,
              }}
              id="confirmCollective.deletion.title"
              defaultMessage="Your {collectiveType} has been deleted."
            />
          </H3>
          {type === 'USER' ? (
            <P fontSize="16px" lineHeight="24px" color="black.900" mt={4}>
              <FormattedMessage
                id="confirmCollective.user.deletion.description"
                defaultMessage="We've deleted your user account, expenses, payment methods, and connected accounts."
              />
            </P>
          ) : (
            <P fontSize="16px" lineHeight="24px" color="black.900" mt={4}>
              <FormattedMessage
                id="confirmCollective.other.deletion.description"
                values={{ collectiveType }}
                defaultMessage="We've deleted your {collectiveType}, expenses, contributors, tiers, and all entities related to this {collectiveType}."
              />
            </P>
          )}
        </Container>
      </Page>
    );
  }
}

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(ConfirmCollectiveDeletion);
