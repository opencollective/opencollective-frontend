import React from 'react';

import { getWebsiteUrl } from '../../../lib/utils';
import { FEATURES, isFeatureSupported } from '@/lib/allowed-features';
import type { DashboardAccountSettingsQuery } from '@/lib/graphql/types/v2/graphql';

import FeatureNotSupported from '@/components/FeatureNotSupported';

import Container from '../../Container';
import ExportImages from '../../ExportImages';
import { Box } from '../../Grid';

type ExportProps = {
  collective: NonNullable<DashboardAccountSettingsQuery['account']>;
};

const Export = ({ collective }: ExportProps) => {
  if (!isFeatureSupported(collective, FEATURES.PUBLIC_PROFILE)) {
    return <FeatureNotSupported />;
  }

  const websiteUrl = getWebsiteUrl();
  const tiers = (('tiers' in collective ? collective.tiers.nodes : null) ?? [])
    .filter(tier => tier !== null)
    .map(tier => ({ id: tier.id, slug: tier.slug ?? '', name: tier.name ?? '' }));
  const widgetCode = `<script src="${websiteUrl}/${collective.slug}/banner.js"></script>`;
  return (
    <div>
      <Container as="pre" fontSize="11px" whiteSpace="pre-wrap" mb={4}>
        {widgetCode}
      </Container>
      <Box my={4}>
        <ExportImages collective={{ slug: collective.slug, tiers }} />
      </Box>
    </div>
  );
};

export default Export;
