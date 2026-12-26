import React from 'react';

import { getWebsiteUrl } from '../../../lib/utils';
import { FEATURES } from '@/lib/allowed-features';

import FeatureNotSupported from '@/components/FeatureNotSupported';

import Container from '../../Container';
import ExportImages from '../../ExportImages';
import { Box } from '../../Grid';

type ExportProps = {
  collective: React.ComponentProps<typeof ExportImages>['collective'] & { features: Record<string, string> };
};

const Export = ({ collective }: ExportProps) => {
  if (collective.features[FEATURES.PUBLIC_PROFILE] === 'UNSUPPORTED') {
    return <FeatureNotSupported />;
  }

  const websiteUrl = getWebsiteUrl();
  const widgetCode = `<script src="${websiteUrl}/${collective.slug}/banner.js"></script>`;
  return (
    <div>
      <Container as="pre" fontSize="11px" whiteSpace="pre-wrap" mb={4}>
        {widgetCode}
      </Container>
      <Box my={4}>
        <ExportImages collective={collective} />
      </Box>
    </div>
  );
};

export default Export;
