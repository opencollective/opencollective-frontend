import React from 'react';
import type { NextRouter } from 'next/router';
import { withRouter } from 'next/router';

import { addCollectiveNavbarData } from '../lib/graphql/queries';
import { isHiddenAccount } from '@/lib/collective';
import { addParentToURLIfMissing } from '@/lib/url-helpers';

import CollectiveNavbar from '../components/collective-navbar';
import Container from '../components/Container';
import { Box } from '../components/Grid';
import OrdersWithData from '../components/orders/OrdersWithData';
import Page from '../components/Page';
import { withUser } from '../components/UserProvider';

import Custom404 from './404';

type OrdersPageProps = {
  slug?: string;
  filter?: string;
  value?: string;
  data?: { account?: Record<string, unknown>; loading?: boolean };
  LoggedInUser?: { isAdminOfCollective?: (account: unknown) => boolean };
  router: NextRouter;
};

class OrdersPage extends React.Component<OrdersPageProps> {
  static getInitialProps({ query: { collectiveSlug, filter, value } }) {
    return { slug: collectiveSlug, filter, value };
  }

  componentDidMount() {
    addParentToURLIfMissing(this.props.router, this.props.data?.account, '/orders');
  }

  componentDidUpdate(prevProps: OrdersPageProps) {
    if (prevProps.data?.account !== this.props.data?.account) {
      addParentToURLIfMissing(this.props.router, this.props.data?.account, '/orders');
    }
  }

  render() {
    const { slug, data, LoggedInUser } = this.props;
    const collective = data?.account;
    if (data && !data.loading) {
      if (!data.account || isHiddenAccount(data.account)) {
        return <Custom404 />;
      }
    }

    return (
      <Page>
        {(data?.loading || data?.account) && (
          <Container mb={4}>
            <CollectiveNavbar
              isLoading={data.loading}
              collective={data.account}
              isAdmin={LoggedInUser?.isAdminOfCollective(collective)}
            />
          </Container>
        )}
        <Box py={4}>
          <OrdersWithData accountSlug={slug} />
        </Box>
      </Page>
    );
  }
}

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(addCollectiveNavbarData(withRouter(OrdersPage)));
