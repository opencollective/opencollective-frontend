import React from 'react';

import type { BanAccountsMutation } from '../../lib/graphql/types/v2/graphql';

import Container from '../Container';
import LinkCollective from '../LinkCollective';
import { P } from '../Text';

const BanAccountsSummary = ({ dryRunData }: { dryRunData: BanAccountsMutation['banAccount'] }) => {
  return (
    <React.Fragment>
      <P whiteSpace="pre-wrap" lineHeight="24px">
        {dryRunData.message}
      </P>
      {Boolean(dryRunData.accounts.length) && (
        <Container fontSize="13px" mt={2} maxHeight="300px" overflowY="auto">
          List of impacted accounts:{' '}
          {dryRunData.accounts.map((account, index) => (
            <span key={account.id}>
              {index > 0 && ', '}
              <LinkCollective collective={account} openInNewTab />
            </span>
          ))}
        </Container>
      )}
    </React.Fragment>
  );
};

export default BanAccountsSummary;
